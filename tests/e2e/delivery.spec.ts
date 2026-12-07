import { expect, test } from '@playwright/test';
import { downloadPoster, exportButtonName, imageSize, openPoster } from './poster';

test('HTML fallback downloads a JPEG with the selected preset dimensions', async ({ page }) => {
  await openPoster(page);
  await page.locator('.studio-top-settings').click();
  await page.getByLabel('ວິທີສ້າງຮູບ').selectOption('html');
  await page.waitForFunction(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('lao-poster-composer');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      const result = await new Promise<{ value?: string } | undefined>((resolve, reject) => {
        const read = db.transaction('settings').objectStore('settings').get('exportEngine');
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      return result?.value === 'html';
    } finally { db.close(); }
  });
  await page.reload();
  await page.locator('.format-select').selectOption('jpg');
  const { bytes } = await downloadPoster(page);
  expect(await imageSize(page, bytes, 'jpg')).toEqual({ width: 2160, height: 2160 });
});

test('offers the full-size image in an emulated in-app browser without file sharing', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 FB_IAB/FB4A' });
  try {
    await context.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }));
    const page = await context.newPage();
    await openPoster(page);
    await page.getByRole('button', { name: exportButtonName }).click();
    const dialog = page.getByRole('dialog', { name: 'ກົດຄ້າງທີ່ຮູບເພື່ອບັນທຶກ' });
    await expect(dialog).toBeVisible();
    const image = dialog.getByRole('img');
    await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(2160);
    await dialog.getByRole('button', { name: 'ປິດ' }).click();
    await expect(dialog).toHaveCount(0);
  } finally { await context.close(); }
});

test('downloads directly on desktop even when navigator.canShare supports files', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __shareCalls: number }).__shareCalls = 0;
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        (window as unknown as { __shareCalls: number }).__shareCalls += 1;
      },
    });
  });
  await openPoster(page);
  const { filename, bytes } = await downloadPoster(page);
  expect(filename).toBe('lao-poster-2160x2160.png');
  expect(await imageSize(page, bytes, 'png')).toEqual({ width: 2160, height: 2160 });
  expect(await page.evaluate(() => (window as unknown as { __shareCalls: number }).__shareCalls)).toBe(0);
});

test('opens the long-press modal in an emulated in-app browser even when navigator.canShare is true', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) [FB_IAB/FB4A;FBAV/440.0]' });
  try {
    await context.addInitScript(() => {
      (window as unknown as { __shareCalls: number }).__shareCalls = 0;
      Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          (window as unknown as { __shareCalls: number }).__shareCalls += 1;
        },
      });
    });
    const page = await context.newPage();
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await openPoster(page);
    await page.getByRole('button', { name: exportButtonName }).click();
    const dialog = page.getByRole('dialog', { name: 'ກົດຄ້າງທີ່ຮູບເພື່ອບັນທຶກ' });
    await expect(dialog).toBeVisible();
    expect(downloaded).toBe(false);
    expect(await page.evaluate(() => (window as unknown as { __shareCalls: number }).__shareCalls)).toBe(0);
  } finally { await context.close(); }
});
