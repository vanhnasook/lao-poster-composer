import type { CanvasPreset, PosterElement } from '../types/poster';

export type Point = { x: number; y: number };
export type Bounds = { left: number; right: number; top: number; bottom: number };
export type Guides = { x?: number; y?: number };
export type ResizeMode = 'resize-e' | 'resize-se';
export const SAFE_MARGIN = 0.05;

export function rotate({ x, y }: Point, degrees: number): Point {
  const angle = degrees * Math.PI / 180;
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

export function elementBounds(element: PosterElement, height = element.height): Bounds {
  const { x, y, width, rotation = 0 } = element;
  const horizontal = rotate({ x: width / 2, y: 0 }, rotation);
  const vertical = rotate({ x: 0, y: height / 2 }, rotation);
  const halfWidth = Math.abs(horizontal.x) + Math.abs(vertical.x);
  const halfHeight = Math.abs(horizontal.y) + Math.abs(vertical.y);
  return {
    left: x + width / 2 - halfWidth, right: x + width / 2 + halfWidth,
    top: y + height / 2 - halfHeight, bottom: y + height / 2 + halfHeight,
  };
}

export function safeBounds({ width, height }: CanvasPreset): Bounds {
  return { left: width * SAFE_MARGIN, right: width * (1 - SAFE_MARGIN),
    top: height * SAFE_MARGIN, bottom: height * (1 - SAFE_MARGIN) };
}

function snapAxis(start: number, end: number, limit: number, threshold: number) {
  const choices = [
    { target: limit / 2, offset: limit / 2 - (start + end) / 2 },
    { target: limit * SAFE_MARGIN, offset: limit * SAFE_MARGIN - start },
    { target: limit * (1 - SAFE_MARGIN), offset: limit * (1 - SAFE_MARGIN) - end },
  ];
  const nearest = choices.reduce((best, next) => Math.abs(next.offset) < Math.abs(best.offset) ? next : best);
  return Math.abs(nearest.offset) <= threshold ? nearest : { target: undefined, offset: 0 };
}

export function moveElement(element: PosterElement, height: number, delta: Point, preset: CanvasPreset, zoom: number) {
  const candidate = { ...element, x: element.x + delta.x, y: element.y + delta.y };
  const bounds = elementBounds(candidate, height);
  const threshold = Math.min(24, 7 / zoom);
  const horizontal = snapAxis(bounds.left, bounds.right, preset.width, threshold);
  const vertical = snapAxis(bounds.top, bounds.bottom, preset.height, threshold);
  return {
    patch: { x: Math.round(candidate.x + horizontal.offset), y: Math.round(candidate.y + vertical.offset) },
    guides: { x: horizontal.target, y: vertical.target },
  };
}

export function resizeElement(element: PosterElement, mode: ResizeMode, delta: Point): Partial<PosterElement> {
  const { rotation = 0 } = element;
  const local = rotate(delta, -rotation);
  const minWidth = Math.min(element.width, mode === 'resize-e' ? 80 : 60);
  const width = Math.max(minWidth, Math.round(element.width + local.x));
  const height = mode === 'resize-se' ? Math.max(Math.min(element.height, 40), Math.round(element.height + local.y)) : element.height;
  if (!rotation) return mode === 'resize-e' ? { width } : { width, height };

  const change = { x: (width - element.width) / 2, y: (height - element.height) / 2 };
  const center = rotate(change, rotation);
  const position = { x: element.x + center.x - change.x, y: element.y + center.y - change.y };
  return mode === 'resize-e' ? { ...position, width } : { ...position, width, height };
}
