import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deliverPoster } from '../../src/export/deliver';

const poster = new Blob(['test'], { type: 'image/png' });
const url = 'blob:poster';
const anchor = { href: '', download: '', hidden: false, click: vi.fn(), remove: vi.fn() };
const canShare = vi.fn();
const share = vi.fn();
const showModal = vi.fn();
const matchMedia = vi.fn();

const desktopUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36';
const mobileUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  canShare.mockReturnValue(true);
  matchMedia.mockReturnValue({ matches: false });
  vi.stubGlobal('navigator', { userAgent: mobileUA, canShare, share });
  vi.stubGlobal('document', { createElement: () => anchor, body: { append: vi.fn() } });
  vi.stubGlobal('window', { setTimeout, matchMedia });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue(url);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('downloads immediately on desktop even when navigator.canShare supports files', async () => {
  vi.stubGlobal('navigator', { userAgent: desktopUA, canShare, share });
  matchMedia.mockReturnValue({ matches: false });
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('download');
  expect(share).not.toHaveBeenCalled();
  expect(canShare).not.toHaveBeenCalled();
  expect(anchor.download).toBe('poster.png');
  expect(anchor.href).toBe(url);
  expect(anchor.click).toHaveBeenCalledOnce();
  expect(anchor.remove).toHaveBeenCalledOnce();
});

it('prefers native file share on mobile user agents when supported', async () => {
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('share');
  expect(share).toHaveBeenCalledWith({ files: [expect.objectContaining({ name: 'poster.png', type: 'image/png' })] });
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it('prefers native file share on coarse-pointer touch devices even with a desktop-style user agent', async () => {
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', canShare, share });
  matchMedia.mockReturnValue({ matches: true });
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('share');
  expect(matchMedia).toHaveBeenCalledWith('(pointer: coarse)');
  expect(share).toHaveBeenCalledOnce();
});

it('honors share dismissal without opening other save options', async () => {
  share.mockRejectedValueOnce(new DOMException('Dismissed', 'AbortError'));
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('cancelled');
  expect(anchor.click).not.toHaveBeenCalled();
  expect(showModal).not.toHaveBeenCalled();
});

it('downloads when mobile sharing fails and releases the object URL after the browser can read it', async () => {
  share.mockRejectedValueOnce(new DOMException('Activation expired', 'NotAllowedError'));
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('download');
  expect(anchor.download).toBe('poster.png');
  expect(anchor.href).toBe(url);
  expect(anchor.click).toHaveBeenCalledOnce();
  expect(anchor.remove).toHaveBeenCalledOnce();
  expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(URL.revokeObjectURL).toHaveBeenCalledWith(url);
});

it('goes directly to the long-press modal in Facebook and WebView in-app browsers even if canShare is true', async () => {
  for (const userAgent of [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) [FBAN/FBIOS;FBAV/1.0]',
    'Mozilla/5.0 (Linux; Android 13) Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0]',
    'Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 Mobile Safari/537.36',
  ]) {
    vi.stubGlobal('navigator', { canShare, share, userAgent });
    showModal.mockClear();
    share.mockClear();
    anchor.click.mockClear();
    await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('modal');
    expect(share).not.toHaveBeenCalled();
    expect(anchor.click).not.toHaveBeenCalled();
    expect(showModal).toHaveBeenCalledWith(url);
  }
});

it('uses the long-press preview if the download click fails', async () => {
  vi.stubGlobal('navigator', { userAgent: desktopUA, canShare, share });
  anchor.click.mockImplementationOnce(() => { throw new Error('Blocked'); });
  await expect(deliverPoster(poster, 'poster.png', showModal)).resolves.toBe('modal');
  expect(showModal).toHaveBeenCalledWith(url);
});
