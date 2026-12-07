import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { openPoster } from './poster';

test('migrates legacy inline images atomically with the main-thread compression fallback', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(globalThis, 'Worker', { value: undefined }); });
  await openPoster(page);
  const raster = new PNG({ width: 2500, height: 4 });
  raster.data.fill(255);
  const url = `data:image/png;base64,${PNG.sync.write(raster).toString('base64')}`;

  await page.evaluate(async (src) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('lao-poster-composer', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const tx = db.transaction(['projects', 'settings'], 'readwrite');
      tx.objectStore('settings').put({ key: 'lastOpenedProjectId', value: 'draft', schemaVersion: 0 });
      tx.objectStore('projects').put({ id: 'draft', schemaVersion: 0, scene: {
        activeTemplateId: 'legacy-fixture', presetId: 'fb-portrait', background: { type: 'image', value: src },
        elements: [{ id: 'legacy-img', type: 'image', name: 'legacy-photo', src, x: 60, y: 90, width: 200, height: 70,
          objectFit: 'contain', borderRadius: 0, borderWidth: 0, borderColor: '#fff', shadow: false }],
      } });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }, url);

  await page.reload();
  const photo = page.locator('.poster-artboard img[alt="legacy-photo"]');
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(2400);
  const renderedUrl = await photo.getAttribute('src');
  expect(renderedUrl).toMatch(/^blob:/);
  await expect(page.locator('.poster-background-image img')).toHaveAttribute('src', renderedUrl!);

  const state = await page.evaluate(async () => {
    function readRequest<T>(request: IDBRequest<T>): Promise<T> {
      return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }
    const db = await readRequest(indexedDB.open('lao-poster-composer', 1));
    try {
      const tx = db.transaction(['projects', 'assets', 'settings'], 'readonly');
      const [projects, assets, selection] = await Promise.all([
        readRequest(tx.objectStore('projects').getAll()),
        readRequest(tx.objectStore('assets').getAll()),
        readRequest(tx.objectStore('settings').get('lastOpenedProjectId')),
      ]);
      return {
        projects, selection,
        assets: assets.map(({ id, buffer, blob, mime, bytes, width, hash }) => ({
          id, width, hash, mime, bytes,
          isArrayBuffer: buffer instanceof ArrayBuffer,
          bufferLength: buffer instanceof ArrayBuffer ? buffer.byteLength : 0,
          hasBlob: blob !== undefined,
        })),
      };
    } finally {
      db.close();
    }
  });
  expect(state.projects).toHaveLength(1);
  expect(state.assets).toHaveLength(1);
  const [project] = state.projects;
  const [asset] = state.assets;
  expect(project.id).toMatch(/^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  expect(state.selection).toMatchObject({ schemaVersion: 1, value: project.id });
  expect(project.background).toEqual({ type: 'image', fit: 'cover', source: { kind: 'asset', assetId: asset.id } });
  expect(project.elements[0].source).toEqual(project.background.source);
  expect(project.elements[0]).not.toHaveProperty('src');
  expect(asset).toMatchObject({ width: 2400, isArrayBuffer: true, hasBlob: false });
  expect(asset.bufferLength).toBeGreaterThan(0);
  expect(asset.bytes).toBe(asset.bufferLength);
  expect(asset.hash).toMatch(/^[\da-f]{64}$/);
});
