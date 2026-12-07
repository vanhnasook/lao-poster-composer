import { expect, test } from '@playwright/test';
import { artboardSelector, downloadPoster, imageSize, openPoster, titleLayerSelector } from './poster';

test('generates a Flash Sale poster from a sample prompt, edits Lao text, exports PNG, and supports Undo', async ({ page }) => {
  await openPoster(page);
  const originalTitle = await page.locator(artboardSelector).locator(titleLayerSelector).innerText();

  await page.getByRole('button', { name: 'ພິມສ້າງໂປສເຕີ' }).click();
  const dialog = page.getByRole('dialog', { name: /ພິມສ້າງໂປສເຕີ/ });
  await expect(dialog).toBeVisible();

  const textarea = dialog.getByRole('textbox', { name: 'ພິມລາຍລະອຽດໂປສເຕີພາສາລາວ' });
  await expect(textarea).toHaveCSS('font-size', '16px');

  // Exposes strictly 3 Facebook preset buttons (1:1, 4:5, 16:9)
  const presetGroup = dialog.getByRole('group', { name: 'ເລືອກຂະໜາດໂພສ Facebook' });
  await expect(presetGroup.getByRole('button')).toHaveCount(3);
  await expect(presetGroup).not.toContainText('9:16');

  // Click sample Flash Sale prompt and verify live preview summary
  await dialog.getByRole('button', { name: 'Flash Sale' }).click();
  const preview = dialog.getByRole('region', { name: 'ສະຫຼຸບໂຄງສ້າງໂປສເຕີ' });
  await expect(preview).toContainText('ໂປຣໂມຊັນ');
  await expect(preview).toContainText('180,000 ₭');
  await expect(preview).toContainText('89,000 ₭');

  await dialog.getByRole('button', { name: 'ສ້າງໂປສເຕີ' }).click();
  await expect(dialog).toBeHidden();

  const artboard = page.locator(artboardSelector);
  await expect(artboard.locator('[data-element-id="el-price"]')).toContainText('89,000 ₭');
  const oldPrice = artboard.locator('[data-element-id="el-old-price"]');
  await expect(oldPrice).toContainText('180,000 ₭');
  await expect(oldPrice.locator('.poster-text-strike').first()).toBeVisible();

  // Every generated layer stays strictly inside the artboard bounds
  const outOfBounds = await page.evaluate((sel) => {
    const art = document.querySelector(sel)!.getBoundingClientRect();
    const bad: string[] = [];
    document.querySelectorAll(`${sel} .poster-element`).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.left < art.left - 1.5 || r.right > art.right + 1.5 || r.top < art.top - 1.5 || r.bottom > art.bottom + 1.5) {
        bad.push((el as HTMLElement).dataset.elementId ?? 'unknown');
      }
    });
    return bad;
  }, artboardSelector);
  expect(outOfBounds).toEqual([]);

  // Edit generated headline inline and export 2x PNG
  const title = artboard.locator(titleLayerSelector);
  await title.dblclick();
  const editor = title.getByRole('textbox');
  await editor.fill('ກະເປົາແຟຊັ່ນສຸດພິເສດ');
  await editor.blur();
  await expect(title).toContainText('ກະເປົາແຟຊັ່ນສຸດພິເສດ');

  const png = await downloadPoster(page);
  expect(png.filename).toBe('lao-poster-2160x2160.png');
  expect(await imageSize(page, png.bytes, 'png')).toEqual({ width: 2160, height: 2160 });

  // Undo restores the pre-prompt scene (2 undo steps: inline edit + prompt generation)
  await page.getByRole('button', { name: 'ຍ້ອນຄືນ' }).click();
  await page.getByRole('button', { name: 'ຍ້ອນຄືນ' }).click();
  await expect(artboard.locator(titleLayerSelector)).toContainText(originalTitle.trim());
});

test('keeps Facebook-only preset and displays a helpful Lao note when prompt asks for 9:16 or TikTok', async ({ page }) => {
  await openPoster(page);
  await page.getByRole('button', { name: 'ພິມສ້າງໂປສເຕີ' }).click();
  const dialog = page.getByRole('dialog', { name: /ພິມສ້າງໂປສເຕີ/ });
  const textarea = dialog.getByRole('textbox', { name: 'ພິມລາຍລະອຽດໂປສເຕີພາສາລາວ' });

  await textarea.fill('ກາເຟເຢັນ 20,000 ₭ ສົ່ງຟຣີ ຂະໜາດ 9:16 tiktok ໂທ 020 5555 1234');
  await expect(dialog).toContainText('ຮອງຮັບສະເພາະຂະໜາດ Facebook (1:1, 4:5, 16:9)');

  await dialog.getByRole('button', { name: 'ສ້າງໂປສເຕີ' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.studio-stage-dimensions')).toHaveText('1080 × 1080');
  await expect(page.locator(artboardSelector).locator('[data-element-id="el-price"]')).toContainText('20,000 ₭');
  await expect(page.locator('.toast-banner')).toContainText('ຮອງຮັບສະເພາະຂະໜາດ Facebook');
});
