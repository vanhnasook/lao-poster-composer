import { describe, expect, it } from 'vitest';
import {
  ALLOWED_MIME,
  MAX_EDGE,
  MAX_FILE_BYTES,
  fitWithin,
  isSafeBackgroundValue,
  isSafeDataUrl,
  inspectImage,
  sniffMime,
  validateImageHeader,
} from '../../src/utils/imageValidation';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const GIF = new TextEncoder().encode('GIF89a......');
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const SVG_WITH_XML_PROLOG = new TextEncoder().encode('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"/>');
const HTML = new TextEncoder().encode('<!doctype html><script>alert(1)</script>');
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0]);
const HEIC = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);

describe('TC-V-01 sniffMime (magic bytes, never trust file.type / extension)', () => {
  it('detects JPEG, PNG, WebP', () => {
    expect(sniffMime(JPEG)).toBe('image/jpeg');
    expect(sniffMime(PNG)).toBe('image/png');
    expect(sniffMime(WEBP)).toBe('image/webp');
  });
  it('detects GIF and SVG (to be rejected later)', () => {
    expect(sniffMime(GIF)).toBe('image/gif');
    expect(sniffMime(SVG)).toBe('image/svg+xml');
    expect(sniffMime(SVG_WITH_XML_PROLOG)).toBe('image/svg+xml');
  });
  it('returns null for HTML, EXE, HEIC, empty and 1-byte input', () => {
    expect(sniffMime(HTML)).toBeNull();
    expect(sniffMime(EXE)).toBeNull();
    expect(sniffMime(HEIC)).toBeNull();
    expect(sniffMime(new Uint8Array([]))).toBeNull();
    expect(sniffMime(new Uint8Array([0xff]))).toBeNull();
  });
});

describe('image dimension preflight', () => {
  it('uses the bytes as the format authority even when the upload declares another type', async () => {
    const data = atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBykAAAAASUVORK5CYII=');
    const file = new Blob([Uint8Array.from(data, (byte) => byte.charCodeAt(0))], { type: 'application/octet-stream' });
    await expect(inspectImage(file)).resolves.toBe('image/png');
    await expect(inspectImage(file, 'image/webp')).rejects.toThrow();
  });

  it('rejects an oversized pixel count before handing the input to a browser decoder', async () => {
    const header = new Uint8Array(33);
    header.set(PNG);
    header.set(new TextEncoder().encode('IHDR'), 12);
    const view = new DataView(header.buffer);
    view.setUint32(16, 10_000);
    view.setUint32(20, 5_001);
    await expect(inspectImage(new Blob([header]))).rejects.toThrow(/50/);
  });

  it('rejects a recognizable signature with no dimensions', async () => {
    await expect(inspectImage(new Blob([JPEG]))).rejects.toThrow();
  });
});

describe('TC-V-02 validateImageHeader', () => {
  it('accepts a normal JPEG/PNG/WebP', () => {
    expect(validateImageHeader({ size: 1_000_000, type: 'image/jpeg' }, JPEG)).toEqual({ ok: true, mime: 'image/jpeg' });
    expect(validateImageHeader({ size: 1_000_000, type: 'image/png' }, PNG)).toEqual({ ok: true, mime: 'image/png' });
    expect(validateImageHeader({ size: 1_000_000, type: 'image/webp' }, WEBP)).toEqual({ ok: true, mime: 'image/webp' });
  });
  it('rejects SVG even when the browser reports image/svg+xml (XSS / canvas-taint risk)', () => {
    expect(validateImageHeader({ size: 500, type: 'image/svg+xml' }, SVG)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });
  it('rejects a script/HTML/EXE renamed to .png (type spoofing)', () => {
    expect(validateImageHeader({ size: 500, type: 'image/png' }, HTML)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
    expect(validateImageHeader({ size: 500, type: 'image/png' }, EXE)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });
  it('rejects SVG disguised with a image/png type', () => {
    expect(validateImageHeader({ size: 500, type: 'image/png' }, SVG)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });
  it('rejects GIF and HEIC', () => {
    expect(validateImageHeader({ size: 500, type: 'image/gif' }, GIF)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
    expect(validateImageHeader({ size: 500, type: 'image/heic' }, HEIC)).toEqual({ ok: false, code: 'UNSUPPORTED_TYPE' });
  });
  it('rejects an empty (0 byte) file', () => {
    expect(validateImageHeader({ size: 0, type: 'image/png' }, new Uint8Array([]))).toEqual({ ok: false, code: 'EMPTY_FILE' });
  });
  it('rejects files larger than MAX_FILE_BYTES before reading them', () => {
    expect(validateImageHeader({ size: MAX_FILE_BYTES + 1, type: 'image/jpeg' }, JPEG)).toEqual({ ok: false, code: 'FILE_TOO_LARGE' });
  });
  it('accepts a file exactly at MAX_FILE_BYTES', () => {
    expect(validateImageHeader({ size: MAX_FILE_BYTES, type: 'image/jpeg' }, JPEG)).toEqual({ ok: true, mime: 'image/jpeg' });
  });
  it('ALLOWED_MIME contains exactly jpeg, png, webp', () => {
    expect([...ALLOWED_MIME].sort()).toEqual(['image/jpeg', 'image/png', 'image/webp']);
  });
});

describe('TC-V-03 fitWithin (downscale, keep aspect ratio, never upscale)', () => {
  it('downscales a 5000x4000 photo to 2400x1920', () => {
    expect(fitWithin(5000, 4000, MAX_EDGE)).toEqual({ width: 2400, height: 1920 });
  });
  it('downscales a portrait 3000x4000 to 1800x2400', () => {
    expect(fitWithin(3000, 4000, MAX_EDGE)).toEqual({ width: 1800, height: 2400 });
  });
  it('does not upscale a small image', () => {
    expect(fitWithin(300, 200, MAX_EDGE)).toEqual({ width: 300, height: 200 });
  });
  it('keeps an image exactly at the limit', () => {
    expect(fitWithin(2400, 1600, MAX_EDGE)).toEqual({ width: 2400, height: 1600 });
  });
  it('never returns 0 for extreme panoramas (1px minimum)', () => {
    const r = fitWithin(20000, 10, MAX_EDGE);
    expect(r.width).toBe(2400);
    expect(r.height).toBeGreaterThanOrEqual(1);
  });
  it('throws or returns a safe value for 0 / negative / NaN sizes', () => {
    expect(() => fitWithin(0, 100, MAX_EDGE)).toThrow();
    expect(() => fitWithin(-5, 100, MAX_EDGE)).toThrow();
    expect(() => fitWithin(Number.NaN, 100, MAX_EDGE)).toThrow();
  });
});

describe('TC-V-04 isSafeDataUrl (project JSON import / localStorage restore)', () => {
  it('accepts base64 png/jpeg/webp data URLs', () => {
    expect(isSafeDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeDataUrl('data:image/webp;base64,UklGRg==')).toBe(true);
  });
  it('rejects svg, html, javascript, http(s), blob and file URLs', () => {
    expect(isSafeDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(false);
    expect(isSafeDataUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isSafeDataUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeDataUrl('https://evil.example/track.png')).toBe(false);
    expect(isSafeDataUrl('http://127.0.0.1/a.png')).toBe(false);
    expect(isSafeDataUrl('blob:https://x/uuid')).toBe(false);
    expect(isSafeDataUrl('file:///C:/secret.png')).toBe(false);
  });
  it('rejects non-base64 payloads and payloads with characters that could break out of url()', () => {
    expect(isSafeDataUrl('data:image/png,<svg>')).toBe(false);
    expect(isSafeDataUrl('data:image/png;base64,AAAA)");background:url(https://evil/x')).toBe(false);
    expect(isSafeDataUrl('data:image/png;base64,AAAA\n')).toBe(false);
    expect(isSafeDataUrl('')).toBe(false);
  });
});

describe('TC-V-05 isSafeBackgroundValue (value is concatenated into CSS: url(...) / background)', () => {
  it('accepts #hex colours and whitelisted linear-gradient()', () => {
    expect(isSafeBackgroundValue('solid', '#FFF8F0')).toBe(true);
    expect(isSafeBackgroundValue('solid', '#fff')).toBe(true);
    expect(isSafeBackgroundValue('gradient', 'linear-gradient(135deg, #DC2626 0%, #EA580C 55%, #F59E0B 100%)')).toBe(true);
  });
  it('rejects CSS injection / external url in solid and gradient', () => {
    expect(isSafeBackgroundValue('solid', 'red; background-image:url(https://evil/x)')).toBe(false);
    expect(isSafeBackgroundValue('solid', 'url(https://evil/x)')).toBe(false);
    expect(isSafeBackgroundValue('gradient', 'linear-gradient(red, blue), url(https://evil/x)')).toBe(false);
    expect(isSafeBackgroundValue('gradient', 'expression(alert(1))')).toBe(false);
  });
  it('image type requires a safe data URL', () => {
    expect(isSafeBackgroundValue('image', 'data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeBackgroundValue('image', 'https://evil.example/a.png')).toBe(false);
    expect(isSafeBackgroundValue('image', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBe(false);
  });
});
