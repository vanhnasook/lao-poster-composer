import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'
import { artboardSelector, exportButtonName, openPoster, titleLayerSelector } from './poster'

test('opens the size sheet and applies a Facebook preset on a touch viewport', async ({ page }) => {
  await openPoster(page)
  const tools = page.getByRole('navigation', { name: 'ເຄື່ອງມືແຕ່ງໂປສເຕີ' })
  const sizeTool = tools.getByRole('button', { name: 'ຂະໜາດ', exact: true })
  const sizePanel = page.locator('[data-studio-panel="canvas"]')
  await expect(tools.getByRole('button')).toHaveCount(5)
  await expect(sizePanel).toBeHidden()
  await sizeTool.tap()
  await expect(sizeTool).toHaveAttribute('aria-expanded', 'true')
  await expect(sizePanel).toBeVisible()
  await sizePanel.getByRole('button', { name: /Facebook 4:5/ }).tap()
  await expect(page.locator('.studio-stage-dimensions')).toHaveText('1080 × 1350')
  await expect(page.locator(artboardSelector)).toHaveCSS('height', '1350px')
  await sizePanel.getByRole('button', { name: 'ປິດແຜງ' }).tap()
  await expect(sizeTool).toHaveAttribute('aria-expanded', 'false')
  await expect(sizePanel).toBeHidden()
  await expect(page.getByRole('button', { name: exportButtonName })).toBeVisible()
})

test('edits and commits Lao text in the mobile text sheet', async ({ page }) => {
  await openPoster(page)
  const title = page.locator(artboardSelector).locator(titleLayerSelector)
  await title.tap()
  const quickActions = page.getByRole('group', { name: 'ຊື່ສິນຄ້າ' })
  await quickActions.getByRole('button', { name: 'ແກ້ໄຂ', exact: true }).tap()

  const sheet = page.getByRole('dialog', { name: 'ແກ້ຂໍ້ຄວາມ' })
  const editor = sheet.getByRole('textbox')
  await expect(editor).toBeFocused()
  await expect(editor).toHaveCSS('font-size', '16px')
  await editor.fill('ນ້ຳດື່ມ 25,000 ₭')
  await sheet.getByRole('button', { name: 'ສຳເລັດ' }).tap()
  await expect(sheet).toBeHidden()
  await expect(title).toContainText('ນ້ຳດື່ມ 25,000 ₭')
})

test('uses native file share on mobile touch devices and respects share cancellation', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { __shared: { name: string; type: string; size: number }[]; __abort: boolean }
    state.__shared = []
    state.__abort = false
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { files: File[] }) => {
        state.__shared.push(...data.files.map((file) => ({ name: file.name, type: file.type, size: file.size })))
        if (state.__abort) throw new DOMException('Cancelled', 'AbortError')
      },
    })
  })

  await openPoster(page)
  await page.getByRole('button', { name: exportButtonName }).tap()
  await expect(page.locator('.toast-banner')).toContainText('ສຳເລັດ')
  const shared = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number }[] }).__shared)
  expect(shared).toHaveLength(1)
  expect(shared[0].name).toBe('lao-poster-2160x2160.png')
  expect(shared[0].type).toBe('image/png')
  expect(shared[0].size).toBeGreaterThan(10_000)

  await page.evaluate(() => { (window as unknown as { __abort: boolean }).__abort = true })
  let downloaded = false
  page.on('download', () => { downloaded = true })
  await page.getByRole('button', { name: exportButtonName }).tap()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(2)
  expect(downloaded).toBe(false)
  await expect(page.getByRole('dialog', { name: 'ກົດຄ້າງທີ່ຮູບເພື່ອບັນທຶກ' })).toHaveCount(0)
})

test('uploads an image and exports cleanly on mobile viewports including iOS WebKit', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { __shared: { name: string; type: string; size: number }[] }
    state.__shared = []
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { files: File[] }) => {
        state.__shared.push(...data.files.map((file) => ({ name: file.name, type: file.type, size: file.size })))
      },
    })
  })
  await openPoster(page)
  const image = new PNG({ width: 600, height: 400 })
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = 37
    image.data[i + 1] = 99
    image.data[i + 2] = 235
    image.data[i + 3] = 255
  }
  await page.getByLabel('ອັບໂຫຼດຮູບ', { exact: true }).setInputFiles({
    name: 'mobile-upload.png',
    mimeType: 'image/png',
    buffer: PNG.sync.write(image),
  })
  const uploaded = page.locator('.poster-artboard img[alt="mobile-upload.png"]')
  await expect(uploaded).toBeVisible()
  await expect.poll(() => uploaded.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(600)

  await page.getByRole('button', { name: exportButtonName }).tap()
  await expect(page.locator('.toast-banner')).toContainText('ສຳເລັດ')
  const shared = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number }[] }).__shared)
  expect(shared).toHaveLength(1)
  expect(shared[0].name).toBe('lao-poster-2160x2160.png')
  expect(shared[0].type).toBe('image/png')
  expect(shared[0].size).toBeGreaterThan(10_000)
})

test('creates and exports a poster from a Lao prompt on mobile via the Add sheet', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { __shared: { name: string; type: string; size: number }[] }
    state.__shared = []
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: { files: File[] }) => {
        state.__shared.push(...data.files.map((file) => ({ name: file.name, type: file.type, size: file.size })))
      },
    })
  })

  await openPoster(page)
  const tools = page.getByRole('navigation', { name: 'ເຄື່ອງມືແຕ່ງໂປສເຕີ' })
  await tools.getByRole('button', { name: 'ເພີ່ມ', exact: true }).tap()
  await page.locator('[data-studio-panel="add"]').getByRole('button', { name: /ພິມສ້າງໂປສເຕີ/ }).tap()

  const dialog = page.getByRole('dialog', { name: /ພິມສ້າງໂປສເຕີ/ })
  await expect(dialog).toBeVisible()
  const textarea = dialog.getByRole('textbox', { name: 'ພິມລາຍລະອຽດໂປສເຕີພາສາລາວ' })
  await expect(textarea).toHaveCSS('font-size', '16px')

  await dialog.getByRole('button', { name: 'ຮັບສະໝັກງານ' }).tap()
  await dialog.getByRole('button', { name: 'ສ້າງໂປສເຕີ' }).tap()
  await expect(dialog).toBeHidden()

  await expect(page.locator('.studio-stage-dimensions')).toHaveText('1080 × 1350')
  await expect(page.locator(artboardSelector).locator('[data-element-id="el-price"]')).toContainText('3,500,000 ₭')

  await page.getByRole('button', { name: exportButtonName }).tap()
  await expect(page.locator('.toast-banner')).toContainText('ສຳເລັດ')
  const shared = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number }[] }).__shared)
  expect(shared).toHaveLength(1)
  expect(shared[0].name).toBe('lao-poster-2160x2700.png')
  expect(shared[0].type).toBe('image/png')
})
