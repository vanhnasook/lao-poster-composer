import { resolveSource } from '../storage';

export async function resolveImageUrl(source: string): Promise<string> {
  const url = await resolveSource(source);
  if (!url || url.startsWith('asset:')) throw new Error('ບໍ່ພົບຮູບພາບ');
  return url;
}

export async function loadImage(source: string): Promise<HTMLImageElement> {
  const url = await resolveImageUrl(source);
  const image = new Image();
  return new Promise((resolve, reject) => {
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('ເປີດຮູບພາບບໍ່ໄດ້'));
    image.src = url;
  });
}
