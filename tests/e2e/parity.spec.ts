import { expect, test } from '@playwright/test';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { downloadPoster, openPoster } from './poster';

const templates = [
  'price-drink-1x1', 'price-beauty-4x5', 'promo-flash-sale-1x1',
  'promo-free-ship-1x1', 'hiring-staff-4x5', 'announcement-open-16x9',
];

test.use({ deviceScaleFactor: 2, viewport: { width: 1700, height: 1500 } });

for (const [index, templateId] of templates.entries()) {
  test('Canvas export matches the DOM preview for ' + templateId, async ({ page }) => {
    await openPoster(page);
    await page.locator('.studio-template-card').nth(index).click();
    const download = await downloadPoster(page);
    const exported = PNG.sync.read(download.bytes);
    // Compare both surfaces at intrinsic 2× rather than comparing a zoomed screenshot.
    const preview = await page.locator('.poster-artboard').evaluateHandle(async artboard => {
      const clone = artboard.cloneNode(true) as HTMLElement;
      Object.assign(clone.style, { transform: 'none', position: 'fixed', left: '0', top: '0', zIndex: '999999' });
      clone.querySelectorAll('[data-editor-only="true"]').forEach(el => el.remove());
      document.body.append(clone);
      await Promise.all(Array.from(clone.querySelectorAll('img'), img => img.decode()));
      return clone;
    });
    try {
      const actual = PNG.sync.read(await preview.screenshot());
      expect([actual.width, actual.height]).toEqual([exported.width, exported.height]);
      const different = pixelmatch(actual.data, exported.data, undefined, actual.width, actual.height, { threshold: 0.1 });
      expect(different / (actual.width * actual.height)).toBeLessThanOrEqual(0.002);
    } finally {
      await preview.evaluate(el => el.remove());
      await preview.dispose();
    }
  });
}
