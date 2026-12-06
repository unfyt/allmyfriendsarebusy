import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const OUT = '/cursor/stores/bc-3b782f2a-1290-4e1c-b812-a3cd479775dc/media/hang-header-variants'
const BASE = 'http://127.0.0.1:5173/allmyfriendsarebusy'
const VARIANTS = [
  { id: 'a', file: 'variant-a-tape-scrap-mobile.png' },
  { id: 'b', file: 'variant-b-chalk-underline-mobile.png' },
  { id: 'b2', file: 'variant-b2-chalk-ink-mobile.png' },
  { id: 'c', file: 'variant-c-torn-label-mobile.png' },
]

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
})
const page = await context.newPage()

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(400)

// Seed display name chip
await page.evaluate(() => {
  localStorage.setItem('amfab.displayName', 'ralph123')
})

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
await page.waitForTimeout(300)

await page.fill('#title', 'Holiday Friend Dinner')
await page.fill('#startDate', '2026-12-12')
await page.fill('#endDate', '2026-12-14')
await page.click('button.btn:has-text("Create & share")')
await page.waitForURL(/\/e\//, { timeout: 10000 })
await page.waitForTimeout(500)

// Leave share → name lobby → paint so Saved·tz shows
const continueBtn = page.locator('button:has-text("Continue to paint")')
if (await continueBtn.count()) {
  await continueBtn.click()
  await page.waitForTimeout(400)
}

const nameInput = page.locator('#displayName')
if (await nameInput.count()) {
  await nameInput.fill('ralph123')
  await page.click('button.btn:has-text("Continue")')
  await page.waitForTimeout(600)
}

const eventUrl = page.url().split('?')[0]

for (const v of VARIANTS) {
  await page.goto(`${eventUrl}?header=${v.id}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  // Clip to header region so Ralph compares titles, not whole calendar
  const header = page.locator('.header-bar')
  await header.waitFor({ state: 'visible' })
  const box = await header.boundingBox()
  const clip = box
    ? {
        x: 0,
        y: 0,
        width: 390,
        height: Math.min(844, Math.ceil(box.y + box.height + 48)),
      }
    : undefined
  await page.screenshot({
    path: path.join(OUT, v.file),
    clip,
  })
  // Also full phone frame for context
  await page.screenshot({
    path: path.join(OUT, v.file.replace('-mobile.png', '-full-mobile.png')),
  })
  console.log('wrote', v.file)
}

await browser.close()
console.log('done →', OUT)
