import { inspectImage } from '../utils/imageValidation';
import type { ImageMime } from '../utils/imageValidation';
import { decodeBitmap, drawImage, encodeImage, imageDecodeError, prepareImageSize } from './imageEncoding';
import type { EncodedImage } from './imageEncoding';
import type { CompressionReply } from './imageCompress.worker';

const workerTimeout = 30_000;
let pendingCompression: Promise<unknown> = Promise.resolve();

function workerCompress(blob: Blob, mime: ImageMime): Promise<EncodedImage | undefined> {
  if (typeof Worker === 'undefined') return Promise.resolve(undefined);
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./imageCompress.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve(undefined);
      return;
    }

    const stop = () => {
      clearTimeout(timeout);
      worker.terminate();
    };
    const unavailable = (event?: ErrorEvent) => {
      event?.preventDefault();
      stop();
      resolve(undefined);
    };
    const timeout = setTimeout(() => {
      stop();
      reject(new Error('ການບີບອັດຮູບໃຊ້ເວລາດົນເກີນໄປ.'));
    }, workerTimeout);
    worker.onerror = unavailable;
    worker.onmessageerror = () => unavailable();
    worker.onmessage = ({ data }: MessageEvent<CompressionReply>) => {
      stop();
      if (data.type === 'failure') reject(new Error(data.message));
      else resolve(data.type === 'success' ? data.image : undefined);
    };
    try {
      worker.postMessage({ blob, mime });
    } catch {
      unavailable();
    }
  });
}

async function drawOnMainThread(blob: Blob) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await decodeBitmap(blob);
    return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }

  const url = URL.createObjectURL(blob);
  const release = () => URL.revokeObjectURL(url);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(imageDecodeError));
      image.src = url;
    });
    return { image, width: image.naturalWidth, height: image.naturalHeight, release };
  } catch (error) {
    release();
    throw error;
  }
}

async function mainThreadCompress(blob: Blob, mime: ImageMime) {
  if (typeof document === 'undefined') throw new Error('ບຣາວເຊີນີ້ບີບອັດຮູບບໍ່ໄດ້.');
  const decoded = await drawOnMainThread(blob);
  try {
    const { width, height } = prepareImageSize(decoded.width, decoded.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = drawImage(canvas.getContext('2d'), decoded.image, width, height);
    return await encodeImage(ctx, width, height, mime, (type, quality) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality)));
  } finally {
    decoded.release();
  }
}

export interface CompressedImage extends EncodedImage {
  buffer?: ArrayBuffer;
  hash: string;
}

export function compressImage(blob: Blob, expectedMime?: ImageMime): Promise<CompressedImage> {
  // Serialize decoding so simultaneous uploads and restores cannot allocate several large bitmaps.
  const result = pendingCompression.then(async () => {
    const mime = await inspectImage(blob, expectedMime);
    const image = blob.type === mime ? blob : blob.slice(0, blob.size, mime);
    const encoded = await workerCompress(image, mime) ?? await mainThreadCompress(image, mime);
    const buffer = await encoded.blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    return { ...encoded, buffer, hash };
  });
  pendingCompression = result.catch(() => undefined);
  return result;
}
