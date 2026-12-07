import type { ImageElement, ShapeElement } from '../types/poster';

export const IMAGE_MATTE = '#f8fafc';

export const IMAGE_SHADOW = { x: 0, y: 18, blur: 40, color: 'rgba(15, 23, 42, 0.16)' };
export const SHAPE_SHADOW = { x: 0, y: 18, blur: 42, color: 'rgba(15, 23, 42, 0.14)' };

export function shadowCss(shadow: typeof IMAGE_SHADOW): string {
  return shadow.x + 'px ' + shadow.y + 'px ' + shadow.blur + 'px ' + shadow.color;
}

export function readTextShadow(value?: string) {
  if (!value || value === 'none') return null;
  const match = value.match(/^(?:(-?[\d.]+)px|0)\s+(?:(-?[\d.]+)px|0)(?:\s+(?:([\d.]+)px|0))?\s+(.+)$/u);
  if (!match) throw new Error('ບໍ່ຮອງຮັບເງົາຂໍ້ຄວາມນີ້');
  return { x: Number(match[1] ?? 0), y: Number(match[2] ?? 0), blur: Number(match[3] ?? 0), color: match[4] };
}

export function borderWidth(element: ImageElement | ShapeElement): number {
  const width = element.type === 'image' ? element.borderWidth : element.strokeColor ? element.strokeWidth ?? 0 : 0;
  return Math.min(width, element.width / 2, element.height / 2);
}

export function shapeRadius(element: ShapeElement): number | string {
  if (element.shapeKind === 'circle') return '50%';
  if (element.shapeKind === 'pill') return Math.min(element.width, element.height) / 2;
  return element.borderRadius;
}
