// ทดสอบหน้า "บันเดิ้ล" หลัง redesign: แถวต่อชุดมีส่วนลดรายขนาด ไม่ล้นแนวนอนบนมือถือ · ข้อมูลจำลองในหน่วยความจำ
// รัน: node e2e/manageBundlesLayout.ui.e2e.mjs -- --trace off
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SHOTS = process.env.SHOTS_DIR || '/tmp/claude-0/shots'
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })
const errors = []
const waitReady = async (page) => {
  await page.waitForFunction(() => !/กำลังเตรียมข้อมูล|กำลังโหลดข้อมูล/.test(document.body.innerText), null, { timeout: 60000 })
  await page.waitForSelector('[data-bundle-card]', { timeout: 15000 })
  await page.waitForTimeout(300)
}

try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings/bundles`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)
  const cards = phone.locator('[data-bundle-card]')
  assert.ok((await cards.count()) >= 1, 'ต้องมีชุดแสดงอย่างน้อย 1 ชุด')
  const first = cards.first()
  const sizeLabels = await first.locator('span.md\\:text-center, div > span.text-xs').allInnerTexts()
  assert.ok(sizeLabels.length >= 1, 'แต่ละชุดต้องมีป้ายขนาดอย่างน้อย 1 ช่อง')
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)
  const up = await first.locator('button[aria-label="เลื่อนลง"]').boundingBox()
  assert.ok(up.width >= 44 && up.height >= 44, `ปุ่มเลื่อนต้องอย่างน้อย 44px (ได้ ${up.width}x${up.height})`)
  await phone.screenshot({ path: `${SHOTS}/bundles-390.png` })
  await phone.close()

  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings/bundles`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/bundles-1280.png` })
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ หน้าบันเดิ้ลแสดงเป็นแถวส่วนลดรายขนาด ไม่ล้นบนมือถือ และปุ่มเลื่อนใช้งานได้')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('manageBundlesLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
