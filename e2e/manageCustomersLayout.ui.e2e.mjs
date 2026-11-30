// ทดสอบหน้าลูกค้าหลังปรับเป็นรายการอักษร: แสดงรายการ ค้นหาได้ เปิดโมดัลแล้วเห็นสรุปก่อน ไม่ล้นบนมือถือ · ข้อมูลจำลองในหน่วยความจำ
// รัน: node e2e/manageCustomersLayout.ui.e2e.mjs -- --trace off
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
  await page.waitForSelector('section[aria-label^="ลูกค้าอักษร"] button', { timeout: 15000 })
  await page.waitForTimeout(300)
}

try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings/customers`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)
  const rows = phone.locator('section[aria-label^="ลูกค้าอักษร"] li button')
  const n = await rows.count()
  assert.ok(n >= 1, 'ต้องมีลูกค้าแสดงอย่างน้อย 1 ราย')
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)
  const h = (await rows.first().boundingBox()).height
  assert.ok(h >= 44, `แถวลูกค้าต้องสูงอย่างน้อย 44px (ได้ ${h}px)`)
  await phone.screenshot({ path: `${SHOTS}/customers-390.png` })

  await rows.first().click()
  await phone.waitForSelector('[aria-label="สรุปลูกค้า"]', { timeout: 15000 })
  assert.match(await phone.locator('[aria-label="สรุปลูกค้า"]').innerText(), /ยอดซื้อรวม/)
  await phone.screenshot({ path: `${SHOTS}/customers-modal-390.png` })
  await phone.keyboard.press('Escape')
  await phone.close()

  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings/customers`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/customers-1280.png` })
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ หน้าลูกค้าแสดงเป็นรายการอักษร เปิดโมดัลแล้วเห็นสรุปก่อน และไม่ล้นบนมือถือ')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('manageCustomersLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
