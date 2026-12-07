export type CanvasPresetId = 'fb-square' | 'fb-portrait' | 'fb-landscape';

export interface CanvasPreset {
  id: CanvasPresetId;
  name: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export type LaoFontId =
  | 'Noto Sans Lao'
  | 'Noto Sans Lao Looped'
  | 'Noto Serif Lao'
  | 'Phetsarath';

export interface LaoFontMeta {
  id: LaoFontId;
  label: string;
  description: string;
  recommendedLineHeight: number;
  safePaddingEm: number;
  weights: number[];
}

export type ElementType = 'text' | 'image' | 'shape';

export interface BaseElement {
  id: string;
  type: ElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  locked?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontFamily: LaoFontId;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  color: string;
  backgroundColor?: string;
  paddingX?: number;
  paddingY?: number;
  borderRadius?: number;
  textAlign: 'left' | 'center' | 'right';
  textDecoration?: 'none' | 'line-through';
  textShadow?: string;
  autoWrapLao: boolean;
  safeLaoBox: boolean;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string;
  objectFit: 'cover' | 'contain';
  borderRadius: number;
  borderWidth: number;
  borderColor: string;
  shadow: boolean;
  isPlaceholder?: boolean;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeKind: 'rect' | 'pill' | 'circle';
  fill: string;
  strokeColor?: string;
  strokeWidth?: number;
  borderRadius: number;
  shadow?: boolean;
}

export type PosterElement = TextElement | ImageElement | ShapeElement;

export type TemplateCategory = 'all' | 'price' | 'promo' | 'hiring';

export interface PosterBackground {
  type: 'solid' | 'gradient' | 'image';
  value: string;
}

export interface PosterTemplate {
  id: string;
  name: string;
  category: Exclude<TemplateCategory, 'all'>;
  presetId: CanvasPresetId;
  badgeText: string;
  accentColor: string;
  background: PosterBackground;
  elements: PosterElement[];
}
