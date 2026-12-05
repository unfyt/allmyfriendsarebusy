import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/cursor/stores/bc-3b782f2a-1290-4e1c-b812-a3cd479775dc/media/ui-mockups'
const BASE = 'http://127.0.0.1:5173'
const VARIANTS = ['a', 'b', 'c']
const SCREENS = ['create', 'paint', 'heatmap']

const VIEWPORTS = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1280, height: 900 },
}

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  const context = await browser.newContext({
    viewport: vp,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()

  // Gallery
  await page.goto(`${BASE}/mockups`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  await page.screenshot({
    path: path.join(OUT, `gallery-${vpName}.png`),
    fullPage: true,
  })

  for (const v of VARIANTS) {
    for (const s of SCREENS) {
      await page.goto(`${BASE}/mockups/${v}/${s}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(700)
      const file = `variant-${v}-${s}-${vpName}.png`
      await page.screenshot({
        path: path.join(OUT, file),
        fullPage: true,
      })
      console.log('wrote', file)
    }
  }

  await context.close()
}

await browser.close()
console.log('done →', OUT)
