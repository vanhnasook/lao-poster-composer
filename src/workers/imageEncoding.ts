import { fitWithin, MAX_EDGE, validatePixelCount } from '../utils/imageValidation';
import type { ImageMime } from '../utils/imageValidation';

export interface EncodedImage {
  blob: Blob;
  mime: ImageMime;
  width: number;
  height: number;
}

type DrawingContext = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const imageDecodeError = 'ບໍ່ສາມາດເປີດຮູບນີ້ໄດ້. ກະລຸນາລອງໄຟລ໌ອື່ນ.';
const imageEncodeError = 'ບໍ່ສາມາດບີບອັດຮູບນີ້ໄດ້.';

export function prepareImageSize(width: number, height: number) {
  validatePixelCount(width, height);
  return fitWithin(width, height, MAX_EDGE);
}

export function drawImage(ctx: DrawingContext | null, image: CanvasImageSource, width: number, height: number) {
  if (!ctx) throw new Error(imageEncodeError);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  return ctx;
}

function hasTransparency(ctx: DrawingContext, width: number, height: number) {
  for (let y = 0; y < height; y += 64) {
    const { data } = ctx.getImageData(0, y, width, Math.min(64, height - y));
    for (let alpha = 3; alpha < data.length; alpha += 4) {
      if (data[alpha] !== 255) return true;
    }
  }
  return false;
}

export async function encodeImage(
  ctx: DrawingContext,
  width: number,
  height: number,
  sourceMime: ImageMime,
  encode: (mime: ImageMime, quality?: number) => Promise<Blob | null>,
): Promise<EncodedImage> {
  const webp = await encode('image/webp', 0.85).catch(() => null);
  if (webp?.type === 'image/webp' && webp.size) return { blob: webp, mime: 'image/webp', width, height };

  const mime = sourceMime !== 'image/jpeg' && hasTransparency(ctx, width, height) ? 'image/png' : 'image/jpeg';
  const blob = mime === 'image/png' && webp?.type === mime && webp.size ? webp : await encode(mime, 0.9);
  if (!blob?.size || blob.type !== mime) throw new Error(imageEncodeError);
  return { blob, mime, width, height };
}

export async function decodeBitmap(blob: Blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(imageDecodeError);
  }
}
