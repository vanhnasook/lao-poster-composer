import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { openPoster } from './poster';

async function settings(page: Page) {
  await page.locator('.studio-top-settings').click();
  return page.locator('[data-studio-panel="settings"]');
}

test('saves a compressed upload, reloads the draft, and restores a portable backup in a fresh profile',
  async ({ page, browser, baseURL }) => {
    await openPoster(page);
    const image = new PNG({ width: 2500, height: 64 });
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = 211;
      image.data[i + 1] = 100;
      image.data[i + 2] = 60;
      image.data[i + 3] = 255;
    }
    await page.getByLabel('ອັບໂຫຼດຮູບ', { exact: true }).setInputFiles({
      name: 'shop-photo.png', mimeType: 'image/png', buffer: PNG.sync.write(image),
    });
    const photo = page.locator('.poster-artboard img[alt="shop-photo.png"]');
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(2400);
    await expect(page.locator('.studio-saved')).toContainText('ບັນທຶກໃນເຄື່ອງແລ້ວ');
    await page.reload();
    await expect(photo).toBeVisible();
    const panel = await settings(page);
    const pending = page.waitForEvent('download');
    await panel.getByRole('button', { name: 'ບັນທຶກໄຟລ໌ສຳຮອງ' }).click();
    const download = await pending;
    const bytes = await readFile(await download.path());
    const backup = JSON.parse(bytes.toString('utf8'));
    expect(backup.assets).toHaveLength(1);
    expect(backup.project.presetId).toBe('fb-square');

    const fresh = await browser.newContext({ baseURL });
    try {
      const restoredPage = await fresh.newPage();
      await openPoster(restoredPage);
      const upload = restoredPage.locator('input[accept*="laoposter.json"]');
      await upload.setInputFiles({ name: 'poster.laoposter.json', mimeType: 'application/json', buffer: bytes });
      const restored = restoredPage.locator('.poster-artboard img[alt="shop-photo.png"]');
      await expect(restored).toBeVisible();
      await expect.poll(() => restored.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(2400);
      backup.project.presetId = 'unsupported';
      await upload.setInputFiles({ name: 'invalid.laoposter.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
      await expect(restoredPage.locator('.toast-banner')).toBeVisible();
      await expect(restored).toBeVisible();
      await restoredPage.reload();
      await expect(restored).toBeVisible();
    } finally { await fresh.close(); }
  });

test('reflow toast undoes a format change and the named custom template survives reload', async ({ page }) => {
  await openPoster(page);
  const picker = page.locator('.studio-top-preset');
  await picker.selectOption('fb-landscape');
  await expect(page.locator('.poster-artboard')).toHaveCSS('height', '630px');
  await page.locator('.toast-banner').getByRole('button', { name: 'ຍ້ອນຄືນ' }).click();
  await expect(picker).toHaveValue('fb-square');
  await page.getByRole('button', { name: 'ບັນທຶກໂພສນີ້ເປັນແມ່ແບບ' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('ຮ້ານເມນູ');
  await dialog.getByRole('button', { name: 'ບັນທຶກ', exact: true }).click();
  await expect(page.locator('.studio-template-card').filter({ hasText: 'ຮ້ານເມນູ' })).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: 'ຂອງຂ້ອຍ', exact: true }).click();
  await expect(page.locator('.studio-template-card')).toHaveCount(1);
  await page.locator('.studio-template-card').click();
  await expect(picker).toHaveValue('fb-square');
});
