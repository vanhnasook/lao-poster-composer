import { expect, test } from '@playwright/test';
import { artboardSelector, downloadPoster, exportButtonName, imageSize, openPoster, titleLayerSelector } from './poster';

test('an active drag shows all safe guides and produces one undoable edit', async ({ page }) => {
  await openPoster(page);
  const title = page.locator(titleLayerSelector);
  const guides = page.locator('.poster-safe-side');
  const startingX = await title.evaluate((element) => (element as HTMLElement).style.left);
  const box = await title.boundingBox();
  if (!box) throw new Error('Missing title bounds');

  await expect(guides).toHaveCount(0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2, { steps: 5 });
  await expect(guides).toHaveCount(4);
  await page.mouse.up();
  await expect(guides).toHaveCount(0);
  await expect(title).not.toHaveCSS('left', startingX);

  await page.keyboard.press('Control+z');
  await expect(title).toHaveCSS('left', startingX);
});

test('HTML fallback retains edited text and excludes guides and editor chrome', async ({ page }) => {
  await openPoster(page);
  await page.locator('button[aria-label="ການຕັ້ງຄ່າ"]').first().click();
  await page.getByRole('combobox', { name: 'ວິທີສ້າງຮູບ' }).selectOption('html');
  await page.keyboard.press('Escape');

  const baseline = await downloadPoster(page);
  await expect(page.locator(artboardSelector)).toBeVisible();
  await page.getByRole('button', { name: 'ຂອບປອດໄພ 5%' }).click();
  await expect(page.locator('.poster-safe-side')).toHaveCount(4);
  const guided = await downloadPoster(page);
  expect(guided.bytes.equals(baseline.bytes)).toBe(true);

  await page.locator(titleLayerSelector).getByText(/ບຣາວ/).dblclick();
  const editor = page.locator(artboardSelector).getByRole('textbox');
  await expect(editor).toBeFocused();
  await editor.fill('ສົ່ງຟຣີ 25,000 ₭');
  const edited = await downloadPoster(page, () => page.getByRole('button', { name: exportButtonName }).evaluate(
    (button: HTMLButtonElement) => button.click(),
  ));
  await expect(editor).toBeHidden();
  const committed = await downloadPoster(page);
  expect(await imageSize(page, committed.bytes, 'png')).toEqual({ width: 2160, height: 2160 });
  expect(committed.bytes.equals(baseline.bytes)).toBe(false);
  expect(edited.bytes.equals(committed.bytes)).toBe(true);
});

test.describe('touch editing and export', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 840 } });

  test('double-tap and quick pill open one sheet with live snippets and export closes it', async ({ page }) => {
    await openPoster(page);
    const title = page.locator(titleLayerSelector).getByText(/ບຣາວ/);
    const sheet = page.getByRole('dialog', { name: 'ແກ້ຂໍ້ຄວາມ' });
    await title.tap();
    await title.tap();
    await expect(sheet).toBeVisible();
    const editor = sheet.getByRole('textbox');
    await expect(editor).toHaveCSS('font-size', '16px');
    await editor.fill('99,000');
    await sheet.getByRole('button', { name: '₭', exact: true }).tap();
    await expect(editor).toHaveValue('99,000 ₭');

    const download = await downloadPoster(page, () => page.getByRole('button', { name: exportButtonName }).evaluate(
      (button: HTMLButtonElement) => button.click(),
    ));
    expect(await imageSize(page, download.bytes, 'png')).toEqual({ width: 2160, height: 2160 });
    await expect(sheet).toBeHidden();
    const liveTitle = page.locator(titleLayerSelector).getByText('99,000 ₭');
    await expect(liveTitle).toBeVisible();
    await liveTitle.tap();
    await page.locator('.studio-quick-pill').getByRole('button', { name: 'ແກ້ໄຂ', exact: true }).tap();
    await expect(sheet).toBeVisible();
    await expect(editor).toHaveValue('99,000 ₭');
  });

  test('pinch and pan changes the stage view without moving the title layer', async ({ page, context }) => {
    await openPoster(page);
    const stage = page.locator('.poster-stage-viewport');
    const board = page.locator(artboardSelector);
    const wrapper = page.locator('.canvas-scaled-wrapper');
    const title = page.locator(titleLayerSelector);
    const originalLeft = await title.evaluate((element) => (element as HTMLElement).style.left);
    const originalTransform = await board.evaluate((element) => (element as HTMLElement).style.transform);
    const originalPan = await wrapper.evaluate((element) => (element as HTMLElement).style.transform);
    const box = await stage.boundingBox();
    if (!box) throw new Error('Missing stage bounds');
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const browser = await context.newCDPSession(page);
    const first = { x: x - 45, y, id: 1 };
    const second = { x: x + 45, y, id: 2 };
    await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] });
    await browser.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] });
    await browser.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: x - 75, y: y - 10, id: 1 }, { x: x + 110, y: y + 54, id: 2 }],
    });
    await browser.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(board).not.toHaveJSProperty('style.transform', originalTransform);
    await expect.poll(() => wrapper.evaluate((element) => (element as HTMLElement).style.transform)).not.toBe(originalPan);
    await expect(title).toHaveCSS('left', originalLeft);
  });
});
