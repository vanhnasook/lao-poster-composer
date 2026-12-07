import { backupSchema, MAX_BACKUP_BYTES, SCHEMA_VERSION } from '../domain/schemas';
import type { BackupAsset } from '../domain/schemas';
import type { Scene } from '../editor/store';
import { base64ByteLength, isBase64, MAX_FILE_BYTES } from '../utils/imageValidation';
import { compressImage } from '../workers/imageCompressClient';
import { assetBlob, getMemoryAsset, usableAsset } from './assets';
import { decodeAsset, encodeAsset } from './base64';
import { openStorage, storageErrors } from './db';
import { makeProject, saveRestoredProject } from './projects';
import { getAssetIds, missingAsset, prepareScene } from './sceneCodec';
import type { PreparedAsset } from './sceneCodec';

const sizeError = 'ໄຟລ໌ສຳຮອງຕ້ອງບໍ່ເກີນ 30 MB.';
const invalidFile = 'ໄຟລ໌ .laoposter.json ບໍ່ຖືກຕ້ອງ ຫຼື ມີເວີຊັນທີ່ບໍ່ຮອງຮັບ.';

export async function backupProject(scene: Scene): Promise<Blob> {
  const { document, assets: inlineAssets } = await prepareScene(scene);
  const project = makeProject(document);
  const content = { format: 'lao-poster', version: SCHEMA_VERSION, exportedAt: Date.now(), project, assets: [] as BackupAsset[] };
  const required = getAssetIds(project);
  const inline = new Map(inlineAssets.map(({ id, image }) => [id, { id, mime: image.mime, blob: image.blob }] as const));
  const memory = new Map<string, { id: string; mime: BackupAsset['mime']; blob: Blob }>();
  const storedIds: string[] = [];
  for (const id of required) {
    if (inline.has(id)) continue;
    const cached = getMemoryAsset(id);
    if (cached) memory.set(id, { id: cached.id, mime: cached.mime, blob: cached.blob });
    else storedIds.push(id);
  }
  const stored = await storageErrors(async () => {
    if (!storedIds.length) return [];
    const db = await openStorage();
    const transaction = db.transaction('assets', 'readonly');
    const records = await Promise.all(storedIds.map((id) => transaction.store.get(id)));
    await transaction.done;
    return records.map((record) => {
      if (!usableAsset(record)) throw new Error(missingAsset);
      return { id: record.id, mime: record.mime, blob: assetBlob(record) };
    });
  });
  const images = new Map([...stored.map((record) => [record.id, record] as const), ...memory, ...inline]);
  let size = new Blob([JSON.stringify(content)]).size;
  for (const id of required) {
    const image = images.get(id);
    if (!image) throw new Error(missingAsset);
    size += Math.ceil(image.blob.size / 3) * 4 + JSON.stringify({ id, mime: image.mime, dataBase64: '' }).length + 1;
    if (size > MAX_BACKUP_BYTES + 1) throw new Error(sizeError);
  }
  for (const id of required) {
    const image = images.get(id);
    if (!image) throw new Error(missingAsset);
    content.assets.push({ id, mime: image.mime, dataBase64: await encodeAsset(image.blob) });
  }
  const backup = new Blob([JSON.stringify(content)], { type: 'application/json' });
  if (backup.size > MAX_BACKUP_BYTES) throw new Error(sizeError);
  return backup;
}

export async function restoreProject(file: File): Promise<Scene> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error(sizeError);
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error(invalidFile);
  }

  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success || parsed.data.project.deletedAt !== null) throw new Error(invalidFile);
  const { project, assets } = parsed.data;
  const required = getAssetIds(project);
  if (project.thumbnailAssetId) required.add(project.thumbnailAssetId);
  for (const { id, dataBase64 } of assets) {
    if (!required.delete(id) || !isBase64(dataBase64) || base64ByteLength(dataBase64) > MAX_FILE_BYTES) {
      throw new Error(invalidFile);
    }
  }
  if (required.size) throw new Error(missingAsset);

  const prepared: PreparedAsset[] = [];
  let compressedBytes = 0;
  for (const { id, mime, dataBase64 } of assets) {
    const image = await compressImage(decodeAsset(dataBase64, mime), mime);
    compressedBytes += image.blob.size;
    if (compressedBytes > MAX_BACKUP_BYTES) throw new Error(sizeError);
    prepared.push({ id, image });
  }

  const document = {
    presetId: project.presetId,
    sourceTemplateId: project.sourceTemplateId,
    background: project.background,
    elements: project.elements,
  };
  return saveRestoredProject({ document, assets: prepared }, project.name, project.thumbnailAssetId);
}
