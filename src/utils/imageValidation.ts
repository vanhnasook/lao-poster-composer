export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_PIXELS = 50_000_000;
export const MAX_EDGE = 2400;

export type ImageMime = (typeof ALLOWED_MIME)[number];
export type ValidationResult =
  | { ok: true; mime: ImageMime }
  | { ok: false; code: 'EMPTY_FILE' | 'FILE_TOO_LARGE' | 'UNSUPPORTED_TYPE' };

interface Dimensions {
  width: number;
  height: number;
}

function hasBytes(bytes: Uint8Array, signature: readonly number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

function hasTag(bytes: Uint8Array, offset: number, tag: string) {
  return [...tag].every((character, index) => bytes[offset + index] === character.charCodeAt(0));
}

export function sniffMime(bytes: Uint8Array): ImageMime | 'image/svg+xml' | 'image/gif' | null {
  if (hasBytes(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (hasBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (hasTag(bytes, 0, 'RIFF') && hasTag(bytes, 8, 'WEBP')) return 'image/webp';
  if (hasTag(bytes, 0, 'GIF87a') || hasTag(bytes, 0, 'GIF89a')) return 'image/gif';

  const text = new TextDecoder().decode(bytes.subarray(0, 1024)).trimStart();
  return /^(?:<\?xml\s[^?]*\?>\s*)?<svg(?:\s|\/?>)/i.test(text) ? 'image/svg+xml' : null;
}

function validateSize(size: number): 'EMPTY_FILE' | 'FILE_TOO_LARGE' | undefined {
  if (size <= 0) return 'EMPTY_FILE';
  if (size > MAX_FILE_BYTES) return 'FILE_TOO_LARGE';
}

export function validateImageHeader(file: { size: number; type: string }, head: Uint8Array): ValidationResult {
  const sizeError = validateSize(file.size);
  if (sizeError) return { ok: false, code: sizeError };
  const mime = sniffMime(head);
  if (mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp') return { ok: true, mime };
  return { ok: false, code: 'UNSUPPORTED_TYPE' };
}

const jpegFrames = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function jpegDimensions(bytes: Uint8Array, view: DataView): Dimensions | undefined {
  let offset = 2;
  while (offset < bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) break;
    const length = view.getUint16(offset);
    if (length < 2 || offset + length > bytes.length) break;
    if (jpegFrames.has(marker) && length >= 8) {
      return { width: view.getUint16(offset + 5), height: view.getUint16(offset + 3) };
    }
    offset += length;
  }
}

export function readImageDimensions(bytes: Uint8Array, mime: ImageMime): Dimensions | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (mime === 'image/jpeg') return jpegDimensions(bytes, view);
  if (mime === 'image/png') {
    if (bytes.length >= 33 && view.getUint32(8) === 13 && hasTag(bytes, 12, 'IHDR')) {
      return { width: view.getUint32(16), height: view.getUint32(20) };
    }
    return;
  }

  if (bytes.length < 25 || view.getUint32(4, true) + 8 !== bytes.length) return;
  const chunkSize = view.getUint32(16, true);
  if (20 + chunkSize > bytes.length) return;
  if (chunkSize === 10 && hasTag(bytes, 12, 'VP8X')) {
    return {
      width: 1 + view.getUint16(24, true) + bytes[26] * 65_536,
      height: 1 + view.getUint16(27, true) + bytes[29] * 65_536,
    };
  }
  if (chunkSize >= 5 && hasTag(bytes, 12, 'VP8L') && bytes[20] === 0x2f) {
    const dimensions = view.getUint32(21, true);
    return { width: 1 + (dimensions & 0x3fff), height: 1 + ((dimensions >>> 14) & 0x3fff) };
  }
  if (chunkSize >= 10 && hasTag(bytes, 12, 'VP8 ') && hasBytes(bytes, [0x9d, 0x01, 0x2a], 23)) {
    return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
  }
}

const validationMessages = {
  EMPTY_FILE: 'ໄຟລ໌ຮູບວ່າງເປົ່າ.',
  FILE_TOO_LARGE: 'ໄຟລ໌ຮູບຕ້ອງບໍ່ເກີນ 25 MB.',
  UNSUPPORTED_TYPE: 'ກະລຸນາເລືອກຮູບ JPEG, PNG ຫຼື WebP.',
};

export async function inspectImage(blob: Blob, expectedMime?: ImageMime): Promise<ImageMime> {
  const sizeError = validateSize(blob.size);
  if (sizeError) throw new Error(validationMessages[sizeError]);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const result = validateImageHeader(blob, bytes);
  if (!result.ok) throw new Error(validationMessages[result.code]);
  if (expectedMime && result.mime !== expectedMime) throw new Error(validationMessages.UNSUPPORTED_TYPE);
  const dimensions = readImageDimensions(bytes, result.mime);
  if (!dimensions?.width || !dimensions.height) throw new Error('ອ່ານຂະໜາດຮູບບໍ່ໄດ້.');
  validatePixelCount(dimensions.width, dimensions.height);
  return result.mime;
}

export function validatePixelCount(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > MAX_PIXELS) {
    throw new Error('ຮູບຕ້ອງມີຂະໜາດບໍ່ເກີນ 50 ລ້ານພິກເຊວ.');
  }
}

export function fitWithin(width: number, height: number, maxEdge: number): Dimensions {
  if (![width, height, maxEdge].every((value) => Number.isSafeInteger(value) && value > 0)) {
    throw new RangeError('Image dimensions must be positive integers.');
  }
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Use bounded chunks for syntax checks and bytes so large valid files never stress the regexp stack.
const base64Block = /^[A-Za-z0-9+/]+$/;
const base64ChunkLength = 32_768;

export function isBase64(value: string) {
  if (value.length === 0 || value.length % 4 !== 0) return false;
  const end = value.length - (value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0);
  for (let offset = 0; offset < end; offset += base64ChunkLength) {
    const chunk = value.slice(offset, Math.min(offset + base64ChunkLength, end));
    if (!base64Block.test(chunk) || /\s/.test(chunk)) return false;
  }
  return true;
}

export function base64ByteLength(value: string) {
  return value.length / 4 * 3 - (value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0);
}

const dataUrlPrefix = /^data:(image\/(?:jpeg|png|webp));base64,/;

export function parseRasterDataUrl(value: string): { mime: ImageMime; dataBase64: string } | undefined {
  const match = dataUrlPrefix.exec(value);
  if (!match) return;
  const dataBase64 = value.slice(match[0].length);
  if (base64ByteLength(dataBase64) > MAX_FILE_BYTES || !isBase64(dataBase64)) return;
  return { mime: match[1] as ImageMime, dataBase64 };
}

export function isSafeDataUrl(value: string) {
  return parseRasterDataUrl(value) !== undefined;
}

export const assetIdPattern = /^[A-Za-z0-9_-]{1,128}$/;

export function readAssetId(value: string): string | undefined {
  const id = value.slice(6);
  if (value.startsWith('asset:') && assetIdPattern.test(id) && !/[^A-Za-z0-9_-]/.test(id)) return id;
}

const hexColor = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;
const rgbColor = /^(rgb|rgba)\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(\d{1,3}(?:\.\d{1,6})?|\.\d{1,6}))?\s*\)$/i;

export function isSafeColor(value: string) {
  if (value.length > 80 || /[\r\n\u2028\u2029]/.test(value)) return false;
  if (hexColor.test(value) || value === 'transparent') return true;
  const match = rgbColor.exec(value);
  return Boolean(match && match.slice(2, 5).every((part) => Number(part) <= 255) &&
    (match[1].toLowerCase() === 'rgb' ? match[5] === undefined : match[5] !== undefined && Number(match[5]) <= 1));
}

const gradientStop = /^\s*(#[\da-f]+|rgba?\([^()]+\)|transparent)\s+(\d{1,3}(?:\.\d{1,6})?)%\s*(,|$)/i;
const gradientStart = /^linear-gradient\(\s*([-+]?\d{1,6}(?:\.\d{1,6})?)deg\s*,/;
export const MAX_GRADIENT_STOPS = 16;

export function parseLinearGradient(value: string) {
  if (value.length > 1600 || !value.endsWith(')') || /[\r\n\u2028\u2029]/.test(value)) return;
  const start = gradientStart.exec(value);
  if (!start) return;
  let remaining = value.slice(start[0].length, -1);
  const stops: { offset: number; color: string }[] = [];
  while (remaining && stops.length < MAX_GRADIENT_STOPS) {
    const stop = gradientStop.exec(remaining);
    if (!stop || !isSafeColor(stop[1]) || Number(stop[2]) > 100) return;
    const offset = Math.max((stops.at(-1)?.offset ?? 0), Number(stop[2]) / 100);
    stops.push({ color: stop[1], offset });
    remaining = remaining.slice(stop[0].length);
    if (stop[3] === ',' && !remaining.trim()) return;
  }
  if (!remaining && stops.length >= 2) return { angle: Number(start[1]), stops };
}

export function isSafeBackgroundValue(type: 'solid' | 'gradient' | 'image', value: string) {
  if (type === 'solid') return isSafeColor(value);
  if (type === 'gradient') return parseLinearGradient(value) !== undefined;
  return isSafeDataUrl(value) || readAssetId(value) !== undefined;
}
