import { assetIdSchema, projectSchema, SCHEMA_VERSION } from '../domain/schemas';
import type { ProjectRecord, StoredProjectDocument } from '../domain/schemas';
import type { Scene } from '../editor/store';
import { prepareStorableAssets, requireAssetIds, scheduleAssetMaintenance, storePreparedAssets, syncMemoryAssets } from './assets';
import { nextMetadata, openStorage, setting, storageErrors, writeStorage } from './db';
import { getAssetIds, invalidScene, prepareScene, remapAssetIds, toEditorScene } from './sceneCodec';
import { scheduleThumbnail } from './thumbnails';

const unsupportedVersion = 'ບໍ່ຮອງຮັບເວີຊັນຂອງໂປສເຕີທີ່ບັນທຶກໄວ້.';
type PreparedScene = Awaited<ReturnType<typeof prepareScene>>;

export function makeProject(document: StoredProjectDocument, previous?: ProjectRecord, name = previous?.name ?? 'ໂປສເຕີ'): ProjectRecord {
  return { ...nextMetadata(previous), ...document, schemaVersion: SCHEMA_VERSION, name };
}

function readProject(record: unknown) {
  const parsed = projectSchema.safeParse(record);
  if (!parsed.success) throw new Error(invalidScene);
  return parsed.data;
}

function readLegacyRecord(record: unknown) {
  if (!record || typeof record !== 'object') throw new Error(invalidScene);
  if ('schemaVersion' in record && record.schemaVersion !== undefined && record.schemaVersion !== 0) {
    throw new Error(record.schemaVersion === SCHEMA_VERSION ? invalidScene : unsupportedVersion);
  }
  // The pre-schema format used the editor's string fields. The MVP had no localStorage draft.
  return 'scene' in record ? record.scene : record;
}

function selectedProjectId(setting: unknown) {
  if (!setting) return 'draft';
  const version = typeof setting === 'object' && 'schemaVersion' in setting ? setting.schemaVersion : undefined;
  if (version !== undefined && version !== 0 && version !== SCHEMA_VERSION) throw new Error(unsupportedVersion);
  if (typeof setting !== 'object' || !('key' in setting) || setting.key !== 'lastOpenedProjectId' ||
      !('value' in setting)) throw new Error(invalidScene);
  const id = assetIdSchema.safeParse(setting.value);
  if (!id.success) throw new Error(invalidScene);
  return id.data;
}

async function getSelectedProject() {
  const db = await openStorage();
  const transaction = db.transaction(['settings', 'projects'], 'readonly');
  const selected = await transaction.objectStore('settings').get('lastOpenedProjectId');
  const id = selectedProjectId(selected);
  const record = await transaction.objectStore('projects').get(id);
  await transaction.done;
  return { id, record };
}

async function persistProject(prepared: PreparedScene, options: { migrationId?: string; restoreName?: string; thumbnailId?: string } = {}) {
  const { migrationId, restoreName, thumbnailId } = options;
  const storableAssets = await prepareStorableAssets(prepared.assets);
  return writeStorage(['projects', 'assets', 'settings'], async (transaction) => {
    const projects = transaction.objectStore('projects');
    const settings = transaction.objectStore('settings');
    const assets = transaction.objectStore('assets');
    const selected = await settings.get('lastOpenedProjectId');
    const previousId = selectedProjectId(selected);
    const previous = await projects.get(previousId);
    if (migrationId && (migrationId !== previousId || previous?.schemaVersion === SCHEMA_VERSION)) {
      // Another tab finished migrating or selected a different draft while this one decoded images.
      if (!previous) throw new Error(invalidScene);
      return readProject(previous);
    }

    const mapping = await storePreparedAssets(assets, storableAssets);
    let document = remapAssetIds(prepared.document, mapping);
    const memoryMapping = await syncMemoryAssets(assets, getAssetIds(document));
    if (memoryMapping.size) document = remapAssetIds(document, memoryMapping);
    await requireAssetIds(assets, getAssetIds(document));
    const active = !migrationId && restoreName === undefined && previous ? readProject(previous) : undefined;
    const prior = active?.deletedAt === null ? active : undefined;
    const project = makeProject(document, prior, restoreName);
    if (thumbnailId) project.thumbnailAssetId = mapping.get(thumbnailId);
    else if (prior?.thumbnailAssetId) project.thumbnailAssetId = prior.thumbnailAssetId;
    await projects.put(project);
    if (migrationId) await projects.delete(migrationId);
    await settings.put(setting('lastOpenedProjectId', project.id));
    return project;
  });
}

let pendingSave: Promise<unknown> = Promise.resolve();

export function saveDraft(scene: Scene): Promise<void> {
  // Keep call order even if a legacy image in one draft takes longer to encode.
  const result = pendingSave.then(async () => {
    const prepared = await prepareScene(scene);
    scheduleThumbnail(await persistProject(prepared));
  });
  pendingSave = result.catch(() => undefined);
  return result;
}

export async function loadDraft(): Promise<Scene | undefined> {
  await pendingSave;
  return storageErrors(async () => {
    const { id, record } = await getSelectedProject();
    if (!record) {
      scheduleAssetMaintenance();
      return undefined;
    }

    const project = record.schemaVersion === SCHEMA_VERSION
      ? readProject(record)
      : await persistProject(await prepareScene(readLegacyRecord(record)), { migrationId: id });
    scheduleAssetMaintenance();
    return project.deletedAt === null ? toEditorScene(project) : undefined;
  });
}

export async function saveRestoredProject(prepared: PreparedScene, name: string, thumbnailId?: string): Promise<Scene> {
  // Serialize the restore with local autosaves that were already requested.
  const result = pendingSave.then(() => persistProject(prepared, { restoreName: name, thumbnailId }));
  pendingSave = result.catch(() => undefined);
  return toEditorScene(await result);
}
