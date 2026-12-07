import type { CanvasPreset, PosterBackground, PosterElement, TextElement } from '../types/poster';
import { borderWidth, IMAGE_MATTE, IMAGE_SHADOW, readTextShadow, SHAPE_SHADOW, shapeRadius } from '../canvas/appearance';
import { loadImage } from '../canvas/images';
import { configureTextContext, layoutText } from '../text/layoutText';
import { graphemes } from '../text/segmenter';

export interface RenderScene {
  preset: CanvasPreset;
  background: PosterBackground;
  elements: readonly PosterElement[];
}

export const EXPORT_SCALE = 2;

export async function loadSceneImages(scene: RenderScene) {
  const sources = new Set(scene.elements.flatMap((element) => element.type === 'image' ? [element.src] : []));
  if (scene.background.type === 'image') sources.add(scene.background.value);
  return new Map(await Promise.all([...sources].map(async (source) => [source, await loadImage(source)] as const)));
}

function paintGradient(ctx: CanvasRenderingContext2D, value: string, width: number, height: number) {
  const match = value.trim().match(/^linear-gradient\(\s*(-?[\d.]+)deg\s*,\s*(.+)\)$/iu);
  if (!match) throw new Error('ບໍ່ຮອງຮັບໄລ່ສີພື້ນຫຼັງນີ້');
  const radians = Number(match[1]) * Math.PI / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const halfLength = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const x = width / 2;
  const y = height / 2;
  const gradient = ctx.createLinearGradient(x - dx * halfLength, y - dy * halfLength, x + dx * halfLength, y + dy * halfLength);
  const stops = match[2].split(/,(?![^()]*\))/u);
  for (const [index, stop] of stops.entries()) {
    const [, color, percent] = stop.trim().match(/^(.+?)\s+(-?[\d.]+)%$/u) ?? [undefined, stop.trim(), undefined];
    gradient.addColorStop(percent === undefined ? index / (stops.length - 1) : Number(percent) / 100, color);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function fitImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
  fit: 'cover' | 'contain',
) {
  if (width <= 0 || height <= 0) return;
  const ratio = (fit === 'cover' ? Math.max : Math.min)(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * ratio;
  const drawHeight = image.naturalHeight * ratio;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  ctx.restore();
}

function frame(
  ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number,
  radius: number | 'ellipse',
) {
  ctx.beginPath();
  if (radius === 'ellipse') {
    ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, 2 * Math.PI);
  } else {
    ctx.roundRect(x, y, width, height, Math.max(0, radius));
  }
}

function applyShadow(ctx: CanvasRenderingContext2D, shadow: typeof IMAGE_SHADOW, scale: number) {
  ctx.shadowOffsetX = shadow.x * scale;
  ctx.shadowOffsetY = shadow.y * scale;
  ctx.shadowBlur = shadow.blur * scale;
  ctx.shadowColor = shadow.color;
}

function paintText(
  ctx: CanvasRenderingContext2D, element: TextElement, layout: ReturnType<typeof layoutText>,
  shadow: ReturnType<typeof readTextShadow>, scale: number,
) {
  if (element.backgroundColor) {
    frame(ctx, 0, 0, element.width, layout.height, element.borderRadius ?? 0);
    ctx.fillStyle = element.backgroundColor;
    ctx.fill();
  }
  configureTextContext(ctx, layout.style);
  ctx.fillStyle = element.color;
  for (const line of layout.lines) {
    if (!line.text) continue;
    ctx.save();
    if (shadow) applyShadow(ctx, shadow, scale);
    if (Reflect.has(ctx, 'letterSpacing') || !layout.style.letterSpacing) {
      ctx.fillText(line.text, line.x, line.y);
    } else {
      const clusters = graphemes(line.text);
      let prefix = '';
      for (const [index, cluster] of clusters.entries()) {
        ctx.fillText(cluster, line.x + ctx.measureText(prefix).width + index * layout.style.letterSpacing, line.y);
        prefix += cluster;
      }
    }
    if (element.textDecoration === 'line-through') {
      ctx.fillRect(line.x, line.y - element.fontSize * 0.28, line.width, Math.max(1, element.fontSize / 16));
    }
    ctx.restore();
  }
}

function paintElement(
  ctx: CanvasRenderingContext2D, element: PosterElement, images: Map<string, HTMLImageElement>,
  layout: ReturnType<typeof layoutText> | null, shadow: ReturnType<typeof readTextShadow>, scale: number,
) {
  if (element.type === 'text' && layout) {
    paintText(ctx, element, layout, shadow, scale);
    return;
  }
  if (element.type === 'text') return;

  const { width, height } = element;
  const border = borderWidth(element);
  const rawRadius = element.type === 'shape' ? shapeRadius(element) : element.borderRadius;
  const radius = typeof rawRadius === 'number' ? rawRadius : 'ellipse';
  const outline = element.type === 'shape' ? element.strokeColor : element.borderColor;
  const hasBorder = border > 0 && Boolean(outline);
  const fill = element.type === 'shape' ? element.fill : IMAGE_MATTE;

  frame(ctx, 0, 0, width, height, radius);
  ctx.save();
  if (shadow) applyShadow(ctx, shadow, scale);
  ctx.fillStyle = hasBorder ? outline! : fill;
  ctx.fill();
  ctx.restore();

  const innerBorder = hasBorder ? border : 0;
  const innerWidth = width - innerBorder * 2;
  const innerHeight = height - innerBorder * 2;
  if (innerWidth <= 0 || innerHeight <= 0) return;
  if (hasBorder || element.type === 'image') {
    frame(ctx, innerBorder, innerBorder, innerWidth, innerHeight, radius === 'ellipse' ? radius : radius - innerBorder);
    if (hasBorder) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (element.type === 'image') {
      const image = images.get(element.src);
      if (!image) throw new Error('ບໍ່ພົບຮູບພາບ');
      ctx.clip();
      fitImage(ctx, image, innerBorder, innerBorder, innerWidth, innerHeight, element.objectFit);
    }
  }
}

function drawElement(
  ctx: CanvasRenderingContext2D, element: PosterElement, images: Map<string, HTMLImageElement>,
  scale: number, scratch: HTMLCanvasElement,
) {
  const opacity = element.opacity ?? 1;
  if (opacity <= 0 || element.width <= 0 || element.height <= 0) return;
  const layout = element.type === 'text' ? layoutText(element) : null;
  const height = layout?.height ?? element.height;
  const shadow = element.type === 'text' ? readTextShadow(element.textShadow)
    : element.shadow ? (element.type === 'image' ? IMAGE_SHADOW : SHAPE_SHADOW) : null;

  ctx.save();
  try {
    ctx.translate(element.x + element.width / 2, element.y + height / 2);
    ctx.rotate((element.rotation ?? 0) * Math.PI / 180);
    ctx.translate(-element.width / 2, -height / 2);

    if (opacity === 1 && (!shadow || !element.rotation)) {
      paintElement(ctx, element, images, layout, shadow, scale);
      return;
    }

    // Group opacity and rotate the shadow together with the element, like a CSS box.
    const textOverlap = layout ? Math.max(0, ...layout.lines.map((line) => line.width - element.width)) : 0;
    const pad = Math.ceil(Math.max(2, textOverlap, shadow ? shadow.blur * 2 + Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) : 0));
    scratch.width = Math.ceil((element.width + pad * 2) * scale);
    scratch.height = Math.ceil((height + pad * 2) * scale);
    const layer = scratch.getContext('2d');
    if (!layer) throw new Error('ສ້າງ Canvas ບໍ່ໄດ້');
    layer.setTransform(scale, 0, 0, scale, pad * scale, pad * scale);
    paintElement(layer, element, images, layout, shadow, scale);
    ctx.globalAlpha = opacity;
    ctx.drawImage(scratch, -pad, -pad, scratch.width / scale, scratch.height / scale);
  } finally {
    ctx.restore();
  }
}

export function renderScene(scene: RenderScene, images: Map<string, HTMLImageElement>, whiteBackground: boolean) {
  const { width, height } = scene.preset;
  const canvas = document.createElement('canvas');
  canvas.width = width * EXPORT_SCALE;
  canvas.height = height * EXPORT_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('ສ້າງ Canvas ບໍ່ໄດ້');
  ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
  ctx.imageSmoothingQuality = 'high';
  if (whiteBackground) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  switch (scene.background.type) {
    case 'solid':
      ctx.fillStyle = scene.background.value;
      ctx.fillRect(0, 0, width, height);
      break;
    case 'gradient':
      paintGradient(ctx, scene.background.value, width, height);
      break;
    case 'image': {
      const image = images.get(scene.background.value);
      if (!image) throw new Error('ບໍ່ພົບຮູບພື້ນຫຼັງ');
      fitImage(ctx, image, 0, 0, width, height, 'cover');
      break;
    }
  }
  const scratch = document.createElement('canvas');
  try {
    for (const element of scene.elements) drawElement(ctx, element, images, EXPORT_SCALE, scratch);
  } finally {
    scratch.width = scratch.height = 0;
  }
  return canvas;
}
