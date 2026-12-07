import { expect, test } from '@playwright/test'
import { artboardSelector, downloadPoster, imageSize, openPoster } from './poster'

const fontFamilies = ['Noto Sans Lao', 'Noto Sans Lao Looped', 'Noto Serif Lao', 'Phetsarath']

test('serves the installed app shell and Lao WOFF2 fonts offline', async ({ page, context }) => {
  await openPoster(page)
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) throw new Error('The app has no manifest link')
    return fetch(link.href).then((response) => response.json())
  })
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
    expect.objectContaining({ sizes: '512x512', purpose: 'maskable' }),
  ]))

  await context.setOffline(true)
  await page.reload()
  await expect(page.locator(artboardSelector)).toBeVisible()

  const loadedFonts = await page.evaluate(async (families) => Promise.all(families.map(async (family) => {
    const faces = await document.fonts.load(`400 32px "${family}"`, 'ຫຼຸດ ນ້ຳ')
    return faces.some((face) => face.status === 'loaded')
  })), fontFamilies)
  expect(loadedFonts).toEqual(fontFamilies.map(() => true))

  const fonts = await page.evaluate(async () => {
    const cacheNames = await caches.keys()
    const entries = await Promise.all(cacheNames.map(async (name) => (await caches.open(name)).keys()))
    return entries.flat().map(({ url }) => new URL(url).pathname).filter((path) => /\.woff2?$/.test(path))
  })
  expect(fonts.length).toBeGreaterThan(0)
  expect(fonts.every((path) => path.endsWith('.woff2'))).toBe(true)

  const { bytes } = await downloadPoster(page)
  expect(await imageSize(page, bytes, 'png')).toEqual({ width: 2160, height: 2160 })
})
