import type { CanvasPreset, PosterElement } from '../domain/poster';

// Retain the leading/trailing margin for edge-anchored objects and the
// offset from the middle for centrally anchored ones.
function anchor(center: number, oldLength: number, newLength: number, scale: number) {
  const fraction = center / oldLength;
  const origin = fraction < 1 / 3 ? 0 : fraction > 2 / 3 ? 1 : 0.5;
  return newLength * origin + (center - oldLength * origin) * scale;
}

export function reflowElement(item: PosterElement, from: CanvasPreset, to: CanvasPreset): PosterElement {
  const radians = (item.rotation ?? 0) * Math.PI / 180;
  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));
  const boundsW = item.width * cos + item.height * sin;
  const boundsH = item.width * sin + item.height * cos;
  const marginX = Math.max(48, to.width * 0.05);
  const marginY = Math.max(48, to.height * 0.05);
  const scale = Math.min(to.width / from.width, to.height / from.height,
    (to.width - 2 * marginX) / boundsW, (to.height - 2 * marginY) / boundsH);
  const width = item.width * scale;
  const height = item.height * scale;
  const clampCenter = (coordinate: number, extent: number, limit: number, margin: number) =>
    Math.min(limit - margin - extent / 2, Math.max(margin + extent / 2, coordinate));
  const centerX = anchor(item.x + item.width / 2, from.width, to.width, scale);
  const centerY = anchor(item.y + item.height / 2, from.height, to.height, scale);
  const box = { width, height,
    x: clampCenter(centerX, boundsW * scale, to.width, marginX) - width / 2,
    y: clampCenter(centerY, boundsH * scale, to.height, marginY) - height / 2 };
  const scaled = (value: number | undefined) => value === undefined ? undefined : value * scale;
  if (item.type === 'text') return { ...item, ...box, fontSize: item.fontSize * scale,
    paddingX: scaled(item.paddingX), paddingY: scaled(item.paddingY), borderRadius: scaled(item.borderRadius),
    letterSpacing: item.letterSpacing * scale };
  if (item.type === 'image') return { ...item, ...box,
    borderRadius: item.borderRadius * scale, borderWidth: item.borderWidth * scale };
  return { ...item, ...box, borderRadius: item.borderRadius * scale, strokeWidth: scaled(item.strokeWidth) };
}
