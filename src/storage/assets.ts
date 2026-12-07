import { brandKitRecordSchema, findBuiltinImage, projectSchema, SCHEMA_VERSION, templateSchema } from '../domain/schemas';
import { ALLOWED_MIME, MAX_EDGE, MAX_FILE_BYTES, readAssetId } from '../utils/imageValidation';
import type { ImageMime } from '../utils/imageValidation';
import { compressImage } from '../workers/imageCompressClient';
import type { CompressedImage } from '../workers/imageCompressClient';
import { newRecordId, nextMetadata, openStorage, storageErrors, writeStorage } from './db';
import type { AssetRecord } from './db';
import { getAssetIds, missingAsset } from './sceneCodec';
import type { PreparedAsset } from './sceneCodec';

interface AssetWriter {
  get(id: string): Promise<AssetRecord | undefined>;
  put(record: AssetRecord): Promise<string>;
  index(name: 'hash'): { get(hash: string): Promise<AssetRecord | undefined> };
}

export interface StorableImage {
  hash: string;
  buffer: ArrayBuffer;
  mime: ImageMime;
  width: number;
  height: number;
}

export interface StorablePreparedAsset {
  id: string;
  image: StorableImage;
}

export interface MemoryAsset extends StorableImage {
  id: string;
  blob: Blob;
  bytes: number;
  origin: AssetRecord['origin'];
}

export interface ImportImageOptions {
  origin?: AssetRecord['origin'];
  onFallback?: (error: unknown) => void;
}

export const memoryFallbackWarning = 'ບັນທຶກອັດຕະໂນມັດບໍ່ໄດ້ — ກະລຸນາ Export ໄວ້';

// Leave time for uncommitted uploads, undo history and drafts from other tabs.
const retentionMs = 7 * 24 * 60 * 60 * 1000;
const objectUrls = new Map<string, Promise<string>>();
const memoryAssets = new Map<string, MemoryAsset>();
let scheduledMaintenance = false;

function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return value instanceof ArrayBuffer || Object.prototype.toString.call(value) === '[object ArrayBuffer]';
}

export async function toStorableImage(image: CompressedImage): Promise<StorableImage> {
  const buffer = isArrayBuffer(image.buffer) ? image.buffer : await image.blob.arrayBuffer();
  return {
    hash: image.hash,
    buffer,
    mime: image.mime,
    width: image.width,
    height: image.height,
  };
}

export async function prepareStorableAssets(assets: readonly PreparedAsset[]): Promise<StorablePreparedAsset[]> {
  return Promise.all(assets.map(async ({ id, image }) => ({ id, image: await toStorableImage(image) })));
}

export function assetBlob(record: AssetRecord): Blob {
  if (isArrayBuffer(record.buffer)) {
    return new Blob([record.buffer], { type: record.mime });
  }
  if (record.blob instanceof Blob) {
    return record.blob.type === record.mime ? record.blob : new Blob([record.blob], { type: record.mime });
  }
  throw new Error(missingAsset);
}

export function getMemoryAsset(id: string): MemoryAsset | undefined {
  return memoryAssets.get(id);
}

function saveMemoryAsset(image: StorableImage, blob: Blob, origin: AssetRecord['origin']): string {
  for (const entry of memoryAssets.values()) {
    if (entry.hash === image.hash) return entry.id;
  }
  const id = newRecordId();
  const safeBlob = blob.type === image.mime ? blob : new Blob([image.buffer], { type: image.mime });
  memoryAssets.set(id, {
    id,
    hash: image.hash,
    buffer: image.buffer,
    blob: safeBlob,
    mime: image.mime,
    width: image.width,
    height: image.height,
    bytes: image.buffer.byteLength,
    origin,
  });
  return id;
}

export async function putAsset(store: AssetWriter, image: StorableImage, origin: AssetRecord['origin'] = 'upload') {
  const existing = await store.index('hash').get(image.hash);
  if (existing && existing.schemaVersion !== SCHEMA_VERSION) throw new Error(missingAsset);
  const meta = nextMetadata(existing);
  const record: AssetRecord = {
    ...meta,
    schemaVersion: SCHEMA_VERSION,
    hash: image.hash,
    buffer: image.buffer,
    mime: image.mime,
    width: image.width,
    height: image.height,
    bytes: image.buffer.byteLength,
    origin: existing?.origin ?? origin,
  };
  await store.put(record);
  return meta.id;
}

export async function storePreparedAssets(store: AssetWriter, assets: readonly StorablePreparedAsset[]): Promise<Map<string, string>> {
  const mapping = new Map<string, string>();
  for (const { id, image } of assets) mapping.set(id, await putAsset(store, image));
  return mapping;
}

export async function syncMemoryAssets(store: AssetWriter, ids: Iterable<string>): Promise<Map<string, string>> {
  const mapping = new Map<string, string>();
  for (const id of ids) {
    const memory = memoryAssets.get(id);
    if (!memory) continue;
    const current = await store.get(id);
    if (usableAsset(current)) continue;
    const existing = await store.index('hash').get(memory.hash);
    if (existing) {
      if (existing.schemaVersion !== SCHEMA_VERSION) throw new Error(missingAsset);
      mapping.set(id, existing.id);
      continue;
    }
    const meta = nextMetadata(undefined, id);
    await store.put({
      ...meta,
      schemaVersion: SCHEMA_VERSION,
      hash: memory.hash,
      buffer: memory.buffer,
      mime: memory.mime,
      width: memory.width,
      height: memory.height,
      bytes: memory.bytes,
      origin: memory.origin,
    });
  }
  return mapping;
}

export async function requireAssetIds(store: Pick<AssetWriter, 'get'>, ids: Iterable<string>) {
  const records = await Promise.all(Array.from(ids, (id) => store.get(id)));
  if (!records.every(usableAsset)) throw new Error(missingAsset);
}

export function usableAsset(record: AssetRecord | undefined): record is AssetRecord {
  if (!record || record.schemaVersion !== SCHEMA_VERSION || record.deletedAt !== null) return false;
  if (!ALLOWED_MIME.includes(record.mime)) return false;
  if (![record.width, record.height].every((size) => Number.isInteger(size) && size > 0 && size <= MAX_EDGE)) return false;
  if (isArrayBuffer(record.buffer)) {
    return record.buffer.byteLength > 0 && record.buffer.byteLength <= MAX_FILE_BYTES && record.bytes === record.buffer.byteLength;
  }
  return record.blob instanceof Blob && record.blob.size > 0 && record.blob.size <= MAX_FILE_BYTES &&
    record.bytes === record.blob.size && record.blob.type === record.mime;
}

export async function importImage(file: File, options: ImportImageOptions = {}): Promise<string> {
  const origin = options.origin ?? 'upload';
  const image = await compressImage(file);
  const storable = await toStorableImage(image);
  try {
    const id = await writeStorage(['assets'], (transaction) => putAsset(transaction.objectStore('assets'), storable, origin));
    return `asset:${id}`;
  } catch (error) {
    const id = saveMemoryAsset(storable, image.blob, origin);
    options.onFallback?.(error);
    return `asset:${id}`;
  }
}

export function resolveSource(ref: string): Promise<string> {
  if (!ref || findBuiltinImage(ref)) return Promise.resolve(ref);
  const id = readAssetId(ref);
  if (!id) return Promise.reject(new Error(missingAsset));
  const cached = objectUrls.get(id);
  if (cached) return cached;

  const memory = memoryAssets.get(id);
  if (memory) {
    const url = URL.createObjectURL(memory.blob);
    const resolved = Promise.resolve(url);
    objectUrls.set(id, resolved);
    return resolved;
  }

  const pending = storageErrors(async () => {
    const db = await openStorage();
    const record = await db.get('assets', id);
    if (!usableAsset(record)) throw new Error(missingAsset);
    return URL.createObjectURL(assetBlob(record));
  }).catch((error: unknown) => {
    if (objectUrls.get(id) === pending) objectUrls.delete(id);
    throw error;
  });
  objectUrls.set(id, pending);
  return pending;
}

export function releaseSource(ref: string) {
  const id = readAssetId(ref);
  if (id) releaseAssetUrl(id);
}

function releaseAssetUrl(id: string) {
  const pending = objectUrls.get(id);
  if (!pending) return;
  objectUrls.delete(id);
  void pending.then((url) => URL.revokeObjectURL(url), () => {});
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      for (const id of objectUrls.keys()) releaseAssetUrl(id);
      memoryAssets.clear();
    }
  });
}

async function collectUnusedAssets() {
  const removed = await writeStorage(['projects', 'assets', 'brandKits', 'customTemplates'], async (transaction) => {
    const assets = transaction.objectStore('assets');
    const cutoff = Date.now() - retentionMs;
    let cursor = await assets.index('createdAt').openCursor(IDBKeyRange.upperBound(cutoff));
    if (!cursor) return [];

    const refs = new Set([...objectUrls.keys(), ...memoryAssets.keys()]);
    const projects = await transaction.objectStore('projects').getAll();
    for (const record of projects) {
      const parsed = projectSchema.safeParse(record);
      if (!parsed.success) return []; // An unmigrated record may still own assets.
      if (parsed.data.deletedAt !== null) continue;
      for (const id of getAssetIds(parsed.data)) refs.add(id);
      if (parsed.data.thumbnailAssetId) refs.add(parsed.data.thumbnailAssetId);
    }
    const templates = await transaction.objectStore('customTemplates').getAll();
    for (const record of templates) {
      const parsed = templateSchema.safeParse(record);
      if (!parsed.success) return [];
      if (parsed.data.deletedAt !== null) continue;
      for (const id of getAssetIds(parsed.data.document)) refs.add(id);
      if (parsed.data.thumbnailAssetId) refs.add(parsed.data.thumbnailAssetId);
    }
    const brandKits = await transaction.objectStore('brandKits').getAll();
    for (const record of brandKits) {
      const parsed = brandKitRecordSchema.safeParse({ ...record, isDefault: record.isDefault === 1 });
      if (!parsed.success) return [];
      if (parsed.data.deletedAt === null && parsed.data.logo?.kind === 'asset') refs.add(parsed.data.logo.assetId);
    }

    const deleted: string[] = [];
    while (cursor) {
      const id = cursor.primaryKey;
      if (cursor.value.updatedAt <= cutoff && !refs.has(id) && !objectUrls.has(id)) {
        await assets.delete(id);
        deleted.push(id);
      }
      cursor = await cursor.continue();
    }
    return deleted;
  });
  for (const id of removed) releaseAssetUrl(id);
}

export function scheduleAssetMaintenance() {
  if (scheduledMaintenance || typeof window === 'undefined') return;
  scheduledMaintenance = true;
  const collect = () => { void collectUnusedAssets().catch(() => {}); };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(collect, { timeout: 10_000 });
  else window.setTimeout(collect, 5_000);
}
