import { exportEngineSchema, SCHEMA_VERSION } from '../domain/schemas';
import type { ExportEngine } from '../domain/schemas';
import { openStorage, setting, storageErrors, writeStorage } from './db';

export type { ExportEngine } from '../domain/schemas';

export async function getExportEngine(): Promise<ExportEngine> {
  return storageErrors(async () => {
    const db = await openStorage();
    const saved = await db.get('settings', 'exportEngine');
    if (!saved) return 'canvas';
    if (saved.schemaVersion !== SCHEMA_VERSION) throw new Error('ບໍ່ຮອງຮັບເວີຊັນຂອງຄ່າທີ່ບັນທຶກໄວ້.');
    return exportEngineSchema.parse(saved.value);
  });
}

export async function setExportEngine(engine: ExportEngine): Promise<void> {
  const value = exportEngineSchema.parse(engine);
  await writeStorage(['settings'], (transaction) => transaction.objectStore('settings').put(setting('exportEngine', value)));
}
