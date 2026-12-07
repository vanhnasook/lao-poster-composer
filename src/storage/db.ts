import { openDB, unwrap } from 'idb';
import type { DBSchema, IDBPDatabase, IDBPTransaction, StoreNames } from 'idb';
import { SCHEMA_VERSION } from '../domain/schemas';
import type { BrandKitRecord, CustomTemplateRecord, ExportEngine, ProjectRecord, SyncMeta } from '../domain/schemas';
import type { ImageMime } from '../utils/imageValidation';

export const databaseName = 'lao-poster-composer';

export interface AssetRecord extends SyncMeta {
  schemaVersion: typeof SCHEMA_VERSION;
  hash: string;
  buffer?: ArrayBuffer;
  /** Legacy field kept optional for backward-compatible reads of older IndexedDB records. */
  blob?: Blob;
  mime: ImageMime;
  width: number;
  height: number;
  bytes: number;
  origin: 'upload' | 'thumbnail' | 'logo';
}

type Setting = { key: 'schemaVersion'; value: typeof SCHEMA_VERSION } |
  { key: 'lastOpenedProjectId'; value: string } | { key: 'exportEngine'; value: ExportEngine };
type IndexedBrandKit = Omit<BrandKitRecord, 'isDefault'> & { isDefault: 1 };

interface PosterDatabase extends DBSchema {
  projects: {
    key: string;
    value: ProjectRecord;
    indexes: { updatedAt: number; deletedAt: number };
  };
  assets: {
    key: string;
    value: AssetRecord;
    indexes: { hash: string; createdAt: number };
  };
  brandKits: {
    key: string;
    value: IndexedBrandKit;
    indexes: { isDefault: number };
  };
  customTemplates: {
    key: string;
    value: CustomTemplateRecord;
    indexes: { category: string; presetId: string };
  };
  settings: {
    key: Setting['key'];
    value: Setting & { schemaVersion: typeof SCHEMA_VERSION };
  };
}

type Database = IDBPDatabase<PosterDatabase>;
type Stores = StoreNames<PosterDatabase>[];

let connection: Promise<Database> | undefined;
let persistenceRequested = false;

export function requestPersistentStorage() {
  if (persistenceRequested || !globalThis.navigator?.storage?.persist) return;
  persistenceRequested = true;
  void Promise.resolve().then(() => navigator.storage.persist()).catch(() => {});
}

export function openStorage(): Promise<Database> {
  if (connection) return connection;
  let opened: Database | undefined;
  const attempt = openDB<PosterDatabase>(databaseName, SCHEMA_VERSION, {
    upgrade(db) {
      const projects = db.createObjectStore('projects', { keyPath: 'id' });
      projects.createIndex('updatedAt', 'updatedAt');
      projects.createIndex('deletedAt', 'deletedAt');
      const assets = db.createObjectStore('assets', { keyPath: 'id' });
      assets.createIndex('hash', 'hash', { unique: true });
      assets.createIndex('createdAt', 'createdAt');
      // IndexedDB index keys must be numbers, strings, dates, binary or arrays.
      db.createObjectStore('brandKits', { keyPath: 'id' }).createIndex('isDefault', 'isDefault', { unique: true });
      const templates = db.createObjectStore('customTemplates', { keyPath: 'id' });
      templates.createIndex('category', 'category');
      templates.createIndex('presetId', 'presetId');
      const settings = db.createObjectStore('settings', { keyPath: 'key' });
      unwrap(settings).put(setting('schemaVersion', SCHEMA_VERSION));
    },
    blocking() {
      opened?.close();
      connection = undefined;
    },
    terminated() {
      connection = undefined;
    },
  }).then((db) => {
    opened = db;
    return db;
  });
  connection = attempt.catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export function setting<Key extends Setting['key']>(key: Key, value: Extract<Setting, { key: Key }>['value']) {
  return { key, value, schemaVersion: SCHEMA_VERSION } as Extract<PosterDatabase['settings']['value'], { key: Key }>;
}

export function newRecordId(now = Date.now()) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const view = new DataView(bytes.buffer);
  view.setUint16(0, Math.floor(now / 2 ** 32));
  view.setUint32(2, now);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function nextMetadata(previous?: SyncMeta, id?: string): SyncMeta {
  const now = Date.now();
  return {
    id: previous?.id ?? id ?? newRecordId(now),
    createdAt: previous?.createdAt ?? now,
    updatedAt: Math.max(previous?.updatedAt ?? now, now),
    revision: (previous?.revision ?? 0) + 1,
    deletedAt: null,
  };
}

export async function writeStorage<Names extends Stores, T>(
  stores: Names,
  operation: (transaction: IDBPTransaction<PosterDatabase, Names, 'readwrite'>) => Promise<T>,
): Promise<T> {
  return storageErrors(async () => {
    const db = await openStorage();
    const transaction = db.transaction(stores, 'readwrite');
    const done = transaction.done;
    // A request can fail before the transaction promise is awaited below.
    void done.catch(() => {});
    try {
      const result = await operation(transaction);
      await done;
      requestPersistentStorage();
      return result;
    } catch (error) {
      try { transaction.abort(); } catch { /* The transaction already ended. */ }
      await done.catch(() => {});
      throw error;
    }
  });
}

export async function storageErrors<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      throw new Error('ພື້ນທີ່ບັນທຶກເຕັມ. ກະລຸນາສຳຮອງໂປສເຕີເປັນໄຟລ໌.', { cause: error });
    }
    if (typeof indexedDB === 'undefined' || (error instanceof Error && ['InvalidStateError', 'SecurityError', 'VersionError'].includes(error.name))) {
      throw new Error('ເປີດບ່ອນບັນທຶກໃນບຣາວເຊີບໍ່ໄດ້. ກະລຸນາສຳຮອງໂປສເຕີເປັນໄຟລ໌.', { cause: error });
    }
    throw error;
  }
}
