import { expect, test } from '@playwright/test';
import { PNG } from 'pngjs';
import { artboardSelector, downloadPoster, imageSize, openPoster } from './poster';

const STRICT_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

function samplePng(width: number, height: number, r = 211, g = 100, b = 60) {
  const image = new PNG({ width, height });
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = r;
    image.data[i + 1] = g;
    image.data[i + 2] = b;
    image.data[i + 3] = 255;
  }
  return PNG.sync.write(image);
}

test('uploads an image into IndexedDB as ArrayBuffer, survives reload, and exports PNG + JPG across engines including WebKit', async ({ page }) => {
  await openPoster(page);
  await page.getByLabel('ອັບໂຫຼດຮູບ', { exact: true }).setInputFiles({
    name: 'webkit-photo.png',
    mimeType: 'image/png',
    buffer: samplePng(2500, 120),
  });

  const photo = page.locator(`${artboardSelector} img[alt="webkit-photo.png"]`);
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(2400);

  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('lao-poster-composer', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const rows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) => {
        const read = db.transaction('assets', 'readonly').objectStore('assets').getAll();
        read.onsuccess = () => resolve(read.result as Array<Record<string, unknown>>);
        read.onerror = () => reject(read.error);
      });
      return rows.map((row) => ({
        id: row.id,
        mime: row.mime,
        width: row.width,
        bytes: row.bytes,
        isArrayBuffer: row.buffer instanceof ArrayBuffer,
        bufferLength: row.buffer instanceof ArrayBuffer ? row.buffer.byteLength : 0,
        hasBlob: 'blob' in row && row.blob !== undefined,
      }));
    } finally {
      db.close();
    }
  });
  expect(stored.length).toBeGreaterThanOrEqual(1);
  expect(stored[0]).toMatchObject({ width: 2400, isArrayBuffer: true, hasBlob: false });
  expect(stored[0].bufferLength).toBe(stored[0].bytes);
  expect(String(stored[0].mime)).toMatch(/^image\/(webp|png|jpeg)$/);

  const png = await downloadPoster(page);
  expect(await imageSize(page, png.bytes, 'png')).toEqual({ width: 2160, height: 2160 });

  await page.locator('.format-select').selectOption('jpg');
  const jpg = await downloadPoster(page);
  expect(await imageSize(page, jpg.bytes, 'jpg')).toEqual({ width: 2160, height: 2160 });

  await expect(page.locator('.studio-saved')).toContainText('ບັນທຶກໃນເຄື່ອງແລ້ວ');
  await page.reload();
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(2400);
});

test('falls back to in-memory asset cache with a non-blocking Lao toast when IndexedDB asset put fails', async ({ page }) => {
  await page.addInitScript(() => {
    const originalPut = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'assets') {
        throw new DOMException('Simulated WebKit tx-error', 'UnknownError');
      }
      return originalPut.apply(this, args);
    };
  });

  await openPoster(page);
  await page.getByLabel('ອັບໂຫຼດຮູບ', { exact: true }).setInputFiles({
    name: 'fallback-photo.png',
    mimeType: 'image/png',
    buffer: samplePng(320, 240, 16, 185, 129),
  });

  await expect(page.locator('.toast-banner')).toContainText('ບັນທຶກອັດຕະໂນມັດບໍ່ໄດ້ — ກະລຸນາ Export ໄວ້');
  const photo = page.locator(`${artboardSelector} img[alt="fallback-photo.png"]`);
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(320);

  const exported = await downloadPoster(page);
  expect(await imageSize(page, exported.bytes, 'png')).toEqual({ width: 2160, height: 2160 });
});

test('enforces strict CSP without unsafe-eval with zero securitypolicyviolation events including Zod parsing', async ({ page }) => {
  const consoleCsp: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) consoleCsp.push(message.text());
  });
  await page.route(/^https?:\/\//, async (route) => {
    if (route.request().resourceType() !== 'document') {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const headers = { ...response.headers(), 'content-security-policy': STRICT_CSP };
    await route.fulfill({ response, headers });
  });
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      (window as unknown as { __csp: string[] }).__csp.push(
        `${event.violatedDirective} ${event.blockedURI} @${event.sourceFile}:${event.lineNumber}:${event.columnNumber}`,
      );
    });
  });

  await openPoster(page);
  await page.getByLabel('ອັບໂຫຼດຮູບ', { exact: true }).setInputFiles({
    name: 'csp-photo.png',
    mimeType: 'image/png',
    buffer: samplePng(200, 200, 245, 158, 11),
  });
  await expect(page.locator(`${artboardSelector} img[alt="csp-photo.png"]`)).toBeVisible();
  const exported = await downloadPoster(page);
  expect(await imageSize(page, exported.bytes, 'png')).toEqual({ width: 2160, height: 2160 });

  // Also exercise Zod backupSchema parsing via the backup restore input.
  const backup = {
    format: 'lao-poster',
    version: 1,
    exportedAt: Date.now(),
    project: {
      id: 'csp-check',
      createdAt: 1,
      updatedAt: 1,
      revision: 1,
      deletedAt: null,
      schemaVersion: 1,
      name: 'CSP Test',
      presetId: 'fb-square',
      background: { type: 'solid', color: '#ffffff' },
      elements: [],
    },
    assets: [],
  };
  await page.getByLabel('ເປີດໄຟລ໌ສຳຮອງ', { exact: true }).setInputFiles({
    name: 'csp-check.laoposter.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator('.toast-banner')).toContainText('ເປີດໄຟລ໌ສຳຮອງແລ້ວ');

  const violations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
  expect(violations).toEqual([]);
  expect(consoleCsp).toEqual([]);
});
