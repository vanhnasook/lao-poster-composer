import { builtinImage, findBuiltinImage, legacySceneSchema, projectDocumentSchema } from '../domain/schemas';
import type { ImageSource, StoredDocument, StoredProjectDocument } from '../domain/schemas';
import type { Scene } from '../editor/store';
import type { PosterBackground } from '../types/poster';
import { parseLinearGradient, parseRasterDataUrl, readAssetId } from '../utils/imageValidation';
import { compressImage } from '../workers/imageCompressClient';
import type { CompressedImage } from '../workers/imageCompressClient';
import { decodeAsset } from './base64';
import { newRecordId } from './db';

export const invalidScene = 'ຂໍ້ມູນໂປສເຕີບໍ່ຖືກຕ້ອງ ຫຼື ມີຄ່າທີ່ບໍ່ຮອງຮັບ.';
export const missingAsset = 'ບໍ່ພົບຮູບທີ່ໂປສເຕີອ້າງອີງ.';

export interface PreparedAsset {
  id: string;
  image: CompressedImage;
}

export function toStoredSource(value: string): ImageSource {
  const assetId = readAssetId(value);
  if (assetId) return { kind: 'asset', assetId };
  const key = findBuiltinImage(value);
  if (key) return { kind: 'builtin', key };
  throw new Error(invalidScene);
}

export function toEditorSource(source: ImageSource): string {
  if (source.kind === 'asset') return `asset:${source.assetId}`;
  return builtinImage(source.key);
}

function storeBackground(background: PosterBackground, source: (value: string) => ImageSource): StoredDocument['background'] {
  if (background.type === 'solid') return { type: 'solid', color: background.value };
  if (background.type === 'image') return { type: 'image', source: source(background.value), fit: 'cover' };
  const gradient = parseLinearGradient(background.value);
  if (!gradient) throw new Error(invalidScene);
  return { type: 'linear', ...gradient };
}

function editorBackground(background: StoredDocument['background']): PosterBackground {
  if (background.type === 'solid') return { type: 'solid', value: background.color };
  if (background.type === 'image') return { type: 'image', value: toEditorSource(background.source) };
  const stops = background.stops.map(({ offset, color }) => `${color} ${Number((offset * 100).toFixed(6))}%`);
  return { type: 'gradient', value: `linear-gradient(${Number(background.angle.toFixed(6))}deg, ${stops.join(', ')})` };
}

export async function prepareScene(scene: unknown): Promise<{ document: StoredProjectDocument; assets: PreparedAsset[] }> {
  const legacy = legacySceneSchema.safeParse(scene);
  if (!legacy.success) throw new Error(invalidScene);
  const pending = new Map<string, { id: string; raster: NonNullable<ReturnType<typeof parseRasterDataUrl>> }>();
  function prepareSource(value: string): ImageSource {
    const alreadyPending = pending.get(value);
    if (alreadyPending) return { kind: 'asset', assetId: alreadyPending.id };
    const raster = parseRasterDataUrl(value);
    if (!raster) return toStoredSource(value);
    const id = newRecordId();
    pending.set(value, { id, raster });
    return { kind: 'asset', assetId: id };
  }

  const { activeTemplateId, sourceTemplateId, presetId, background, elements } = legacy.data;
  const document = projectDocumentSchema.safeParse({
    sourceTemplateId: activeTemplateId || sourceTemplateId,
    presetId,
    background: storeBackground(background, prepareSource),
    elements: elements.map((element) => {
      if (element.type !== 'image') return element;
      const { src, ...properties } = element;
      return { ...properties, source: prepareSource(src) };
    }),
  });
  if (!document.success) throw new Error(invalidScene);

  const assets: PreparedAsset[] = [];
  for (const { id, raster } of pending.values()) {
    const image = await compressImage(decodeAsset(raster.dataBase64, raster.mime), raster.mime);
    assets.push({ id, image });
  }
  return { document: document.data, assets };
}

export function toEditorScene(project: StoredProjectDocument): Scene {
  return {
    activeTemplateId: project.sourceTemplateId ?? '',
    presetId: project.presetId,
    background: editorBackground(project.background),
    elements: project.elements.map((element) => {
      if (element.type !== 'image') return element;
      const { source, ...properties } = element;
      return { ...properties, src: toEditorSource(source), isPlaceholder: source.kind === 'builtin' };
    }),
  };
}

export function getAssetIds({ background, elements }: StoredDocument): Set<string> {
  const ids = new Set<string>();
  if (background.type === 'image' && background.source.kind === 'asset') ids.add(background.source.assetId);
  for (const element of elements) {
    if (element.type === 'image' && element.source.kind === 'asset') ids.add(element.source.assetId);
  }
  return ids;
}

export function remapAssetIds<T extends StoredDocument>(document: T, mapping: ReadonlyMap<string, string>): T {
  function remap(source: ImageSource): ImageSource {
    if (source.kind !== 'asset') return source;
    const assetId = mapping.get(source.assetId);
    return assetId ? { kind: 'asset', assetId } : source;
  }

  return {
    ...document,
    background: document.background.type === 'image'
      ? { ...document.background, source: remap(document.background.source) }
      : document.background,
    elements: document.elements.map((element) => element.type === 'image'
      ? { ...element, source: remap(element.source) }
      : element),
  };
}
