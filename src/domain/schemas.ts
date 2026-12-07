import './zodConfig';
import { z } from 'zod';
import { PLACEHOLDER_DRINK_SVG, PLACEHOLDER_GADGET_SVG, PLACEHOLDER_PRODUCT_SVG, PLACEHOLDER_QR_SVG } from '../utils/defaultImages';
import { ALLOWED_MIME, assetIdPattern, isSafeColor, MAX_GRADIENT_STOPS } from '../utils/imageValidation';

export const SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 30 * 1024 * 1024;
export const MAX_ELEMENTS = 100;

const builtinKeys = ['drink', 'product', 'gadget', 'qr'] as const;
export type BuiltinImageKey = (typeof builtinKeys)[number];

const builtins: Record<BuiltinImageKey, string> = {
  drink: PLACEHOLDER_DRINK_SVG,
  product: PLACEHOLDER_PRODUCT_SVG,
  gadget: PLACEHOLDER_GADGET_SVG,
  qr: PLACEHOLDER_QR_SVG,
};

export function builtinImage(key: BuiltinImageKey): string {
  return builtins[key];
}

export function findBuiltinImage(src: string) {
  return builtinKeys.find((key) => src === builtins[key]);
}

export const presetSchema = z.enum(['fb-square', 'fb-portrait', 'fb-landscape']);
export const colorSchema = z.string().refine(isSafeColor);
const fontSchema = z.enum(['Noto Sans Lao', 'Noto Sans Lao Looped', 'Noto Serif Lao', 'Phetsarath']);
export const assetIdSchema = z.string().max(128).regex(assetIdPattern).refine((id) => !/[^A-Za-z0-9_-]/.test(id));
const id = z.string().min(1).max(128);
const label = z.string().max(256);
const timestamp = z.number().int().nonnegative();

function boundedNumber(min: number, max: number) {
  return z.number().finite().transform((value) => Math.max(min, Math.min(max, value)));
}

export const sourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('asset'), assetId: assetIdSchema }),
  z.object({ kind: z.literal('builtin'), key: z.enum(builtinKeys) }),
]);

export const backgroundSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('solid'), color: colorSchema }),
  z.object({
    type: z.literal('linear'),
    angle: boundedNumber(-999_999, 999_999),
    stops: z.array(z.object({ offset: z.number().min(0).max(1), color: colorSchema })).min(2).max(MAX_GRADIENT_STOPS)
      .refine((stops) => stops.every((stop, index) => index === 0 || stops[index - 1].offset <= stop.offset)),
  }),
  z.object({ type: z.literal('image'), source: sourceSchema, fit: z.literal('cover') }),
]);

const safeShadow = z.string().max(128).refine((value) => {
  if (value === 'none') return true;
  const match = /^(-?\d{1,3}(?:\.\d{1,3})?(?:px)?)[ \t]+(-?\d{1,3}(?:\.\d{1,3})?(?:px)?)[ \t]+(?:(\d{1,3}(?:\.\d{1,3})?(?:px)?)[ \t]+)?(.+)$/.exec(value);
  return Boolean(match && match[0] === value && match.slice(1, 4).every((part) => part === undefined || part === '0' || part.endsWith('px')) && isSafeColor(match[4]));
});

const size = boundedNumber(1, 8192);
const decorationSize = boundedNumber(0, 8192).optional();
const baseElement = {
  id,
  name: label,
  x: boundedNumber(-16_384, 16_384),
  y: boundedNumber(-16_384, 16_384),
  width: size,
  height: size,
  rotation: boundedNumber(-3600, 3600).optional(),
  opacity: boundedNumber(0, 1).optional(),
  locked: z.boolean().optional(),
  brandBinding: z.enum(['logo', 'colorPrimary', 'colorAccent', 'phone', 'whatsapp', 'facebookPage', 'shopName', 'paymentQr']).optional(),
};

const textElement = z.object({
  ...baseElement,
  type: z.literal('text'),
  text: z.string().max(10_000),
  fontFamily: fontSchema,
  fontSize: boundedNumber(1, 512),
  fontWeight: boundedNumber(100, 900),
  lineHeight: boundedNumber(0.5, 5),
  letterSpacing: boundedNumber(-64, 64),
  color: colorSchema,
  backgroundColor: colorSchema.optional(),
  paddingX: decorationSize,
  paddingY: decorationSize,
  borderRadius: decorationSize,
  textAlign: z.enum(['left', 'center', 'right']),
  textDecoration: z.enum(['none', 'line-through']).optional(),
  textShadow: safeShadow.optional(),
  autoWrapLao: z.boolean().default(true),
  safeLaoBox: z.boolean().default(true),
});

const imageElement = z.object({
  ...baseElement,
  type: z.literal('image'),
  source: sourceSchema,
  objectFit: z.enum(['cover', 'contain']),
  borderRadius: boundedNumber(0, 8192),
  borderWidth: boundedNumber(0, 8192),
  borderColor: colorSchema,
  shadow: z.boolean(),
});

const shapeElement = z.object({
  ...baseElement,
  type: z.literal('shape'),
  shapeKind: z.enum(['rect', 'pill', 'circle']),
  fill: colorSchema,
  strokeColor: colorSchema.optional(),
  strokeWidth: decorationSize,
  borderRadius: boundedNumber(0, 8192).default(0),
  shadow: z.boolean().optional(),
});

function uniqueElementIds(elements: { id: string }[]) {
  return new Set(elements.map((element) => element.id)).size === elements.length;
}

export const documentSchema = z.object({
  background: backgroundSchema,
  elements: z.array(z.discriminatedUnion('type', [textElement, imageElement, shapeElement])).max(MAX_ELEMENTS).refine(uniqueElementIds),
});

export const projectDocumentSchema = documentSchema.extend({ presetId: presetSchema, sourceTemplateId: id.optional() });

// Only local legacy records can still contain an inline raster image. The migration validates its bytes separately.
export const legacySceneSchema = z.object({
  activeTemplateId: z.string().max(128).optional(),
  sourceTemplateId: id.optional(),
  presetId: presetSchema,
  background: z.object({ type: z.enum(['solid', 'gradient', 'image']), value: z.string() }),
  elements: z.array(z.discriminatedUnion('type', [textElement, imageElement.omit({ source: true }).extend({
    src: z.string(),
    isPlaceholder: z.boolean().optional(),
  }), shapeElement])).max(MAX_ELEMENTS).refine(uniqueElementIds),
});

export const versionSchema = z.literal(SCHEMA_VERSION);
export const syncMetaSchema = z.object({
  id: assetIdSchema,
  createdAt: timestamp,
  updatedAt: timestamp,
  revision: z.number().int().positive(),
  deletedAt: timestamp.nullable(),
});

export const projectSchema = projectDocumentSchema.extend({
  ...syncMetaSchema.shape,
  schemaVersion: versionSchema,
  name: label,
  brandKitId: assetIdSchema.optional(),
  thumbnailAssetId: assetIdSchema.optional(),
});

export const templateSchema = z.object({
  ...syncMetaSchema.shape,
  schemaVersion: versionSchema,
  name: label,
  category: z.enum(['price', 'promo', 'hiring']),
  presetId: presetSchema,
  badgeText: label,
  accentColor: colorSchema,
  document: documentSchema,
  origin: z.enum(['user', 'fork-builtin']),
  thumbnailAssetId: assetIdSchema.optional(),
});

export const brandKitRecordSchema = syncMetaSchema.extend({
  schemaVersion: versionSchema,
  name: label,
  isDefault: z.literal(true),
  logo: sourceSchema.optional(),
  colors: z.object({ primary: z.union([z.literal(''), colorSchema]), accent: z.union([z.literal(''), colorSchema]) }),
  contacts: z.object({ phone: label, whatsapp: label, facebookPage: label }),
});

export const assetFileSchema = z.object({ id: assetIdSchema, mime: z.enum(ALLOWED_MIME), dataBase64: z.string().min(4).max(MAX_BACKUP_BYTES) });
export const backupSchema = z.object({
  format: z.literal('lao-poster'),
  version: versionSchema,
  exportedAt: timestamp,
  project: projectSchema,
  assets: z.array(assetFileSchema).max(MAX_ELEMENTS + 1),
});

export const exportEngineSchema = z.enum(['canvas', 'html']);
export type ExportEngine = z.infer<typeof exportEngineSchema>;
export type ImageSource = z.infer<typeof sourceSchema>;
export type StoredDocument = z.infer<typeof documentSchema>;
export type StoredProjectDocument = z.infer<typeof projectDocumentSchema>;
export type ProjectRecord = z.infer<typeof projectSchema>;
export type SyncMeta = z.infer<typeof syncMetaSchema>;
export type CustomTemplateRecord = z.infer<typeof templateSchema>;
export type BrandKitRecord = z.infer<typeof brandKitRecordSchema>;
export type BackupAsset = z.infer<typeof assetFileSchema>;
