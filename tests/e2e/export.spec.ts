import { expect, test } from '@playwright/test'
import pixelmatch from 'pixelmatch'
import { PNG } from 'pngjs'
import { artboardSelector, downloadPoster, exportButtonName, imageSize, openPoster, titleLayerSelector } from './poster'

const presets = [
  { id: 'fb-square', label: '1:1', width: 1080, height: 1080 },
  { id: 'fb-portrait', label: '4:5', width: 1080, height: 1350 },
  { id: 'fb-landscape', label: '16:9', width: 1200, height: 630 },
] as const

const replacement = 'ຫຼຸດ 50% · 25,000 ₭'
const presetPickerName = 'ຂະໜາດໂພສ Facebook'

function pixelDiffRatio(before: Buffer, after: Buffer) {
  const first = PNG.sync.read(before)
  const second = PNG.sync.read(after)
  expect([second.width, second.height]).toEqual([first.width, first.height])
  const pixels = pixelmatch(first.data, second.data, undefined, first.width, first.height)
  return pixels / (first.width * first.height)
}

test('offers exactly three Facebook presets with their published sizes', async ({ page }) => {
  await openPoster(page)
  const picker = page.getByRole('combobox', { name: presetPickerName })
  await expect(picker.getByRole('option')).toHaveText(presets.map(({ label }) => label))
  for (const { id, width, height } of presets) {
    await picker.selectOption(id)
    await expect(page.locator('.studio-stage-dimensions')).toHaveText(`${width} × ${height}`)
  }
})

for (const { id, width, height } of presets) {
  for (const format of ['png', 'jpg'] as const) {
    test(`downloads ${width}×${height} poster as ${format.toUpperCase()} at 2×`, async ({ page }) => {
      await openPoster(page)
      await page.getByRole('combobox', { name: presetPickerName }).selectOption(id)
      await page.getByRole('combobox', { name: 'ຮູບແບບໄຟລ໌ຮູບ' }).selectOption(format)

      const { filename, bytes } = await downloadPoster(page)
      expect(filename.endsWith(`.${format}`)).toBe(true)
      expect(await imageSize(page, bytes, format)).toEqual({ width: width * 2, height: height * 2 })
    })
  }
}

test('includes Lao text edited inline in the downloaded PNG', async ({ page }) => {
  await openPoster(page)
  const artboard = page.locator(artboardSelector)
  const title = artboard.locator(titleLayerSelector)
  const exportButton = page.getByRole('button', { name: exportButtonName })
  const original = await downloadPoster(page)

  await title.dblclick()
  const editor = title.getByRole('textbox', { name: 'ຊື່ສິນຄ້າ' })
  await expect(editor).toBeFocused()
  await editor.fill(replacement)

  await expect(exportButton).toBeEnabled()
  const whileEditing = await downloadPoster(page, () =>
    // Activating the button with focus still in the editor also covers browsers that do not blur on click.
    exportButton.evaluate((button: HTMLButtonElement) => button.click()))

  await expect(editor).toBeHidden()
  await expect(title).toContainText(replacement)
  const committed = await downloadPoster(page)
  expect(pixelDiffRatio(original.bytes, committed.bytes)).toBeGreaterThan(0.002)
  expect(pixelDiffRatio(whileEditing.bytes, committed.bytes)).toBeLessThanOrEqual(0.002)
})
