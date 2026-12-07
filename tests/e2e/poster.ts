import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'

export const exportButtonName = 'ດາວໂຫຼດຮູບ'
export const artboardSelector = '.poster-artboard'
export const titleLayerSelector = '.poster-element[data-element-id="el-title"]'

export async function openPoster(page: Page) {
  await page.goto('/')
  await expect(page.locator(artboardSelector)).toBeVisible()
  await page.evaluate(async () => { await document.fonts.ready })
}

export async function downloadPoster(page: Page, click = () =>
  page.getByRole('button', { name: exportButtonName }).click()) {
  const [download] = await Promise.all([page.waitForEvent('download'), click()])
  expect(await download.failure()).toBeNull()
  return {
    filename: download.suggestedFilename(),
    bytes: await readFile(await download.path()),
  }
}

export async function imageSize(page: Page, bytes: Buffer, format: 'png' | 'jpg') {
  if (format === 'png') {
    const { width, height } = PNG.sync.read(bytes)
    return { width, height }
  }

  expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]))
  expect(bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]))
  return page.evaluate(async (base64) => {
    const blob = new Blob([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], { type: 'image/jpeg' })
    const image = await createImageBitmap(blob)
    const size = { width: image.width, height: image.height }
    image.close()
    return size
  }, bytes.toString('base64'))
}
