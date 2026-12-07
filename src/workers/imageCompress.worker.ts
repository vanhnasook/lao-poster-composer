import { decodeBitmap, drawImage, encodeImage, prepareImageSize } from './imageEncoding';
import type { EncodedImage } from './imageEncoding';
import type { ImageMime } from '../utils/imageValidation';

export type CompressionReply =
  | { type: 'unavailable' }
  | { type: 'success'; image: EncodedImage }
  | { type: 'failure'; message: string };

async function compress(blob: Blob, mime: ImageMime): Promise<CompressionReply> {
  if (typeof OffscreenCanvas === 'undefined' || typeof OffscreenCanvas.prototype.convertToBlob !== 'function' ||
      typeof createImageBitmap !== 'function') return { type: 'unavailable' };

  const bitmap = await decodeBitmap(blob);
  try {
    const { width, height } = prepareImageSize(bitmap.width, bitmap.height);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) return { type: 'unavailable' };
    drawImage(context, bitmap, width, height);
    const image = await encodeImage(context, width, height, mime, (type, quality) => canvas.convertToBlob({ type, quality }));
    return { type: 'success', image };
  } finally {
    bitmap.close();
  }
}

self.addEventListener('message', async ({ data }: MessageEvent<{ blob: Blob; mime: ImageMime }>) => {
  let reply: CompressionReply;
  try {
    reply = await compress(data.blob, data.mime);
  } catch (error) {
    reply = { type: 'failure', message: error instanceof Error ? error.message : 'ບີບອັດຮູບບໍ່ສຳເລັດ.' };
  }
  self.postMessage(reply);
});
