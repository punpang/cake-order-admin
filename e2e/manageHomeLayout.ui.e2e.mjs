// ทดสอบหน้าตั้งค่าหลังปรับเป็นรายการ: ไม่ล้นแนวนอนบนมือถือ ค้นหาได้ และลิงก์ยังพาไปหน้าย่อย · ข้อมูลจำลองในหน่วยความจำ
// รัน: node e2e/manageHomeLayout.ui.e2e.mjs -- --trace off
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
  await page.waitForSelector('ul.divide-y a', { timeout: 15000 })
  await page.waitForTimeout(300)
}

try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)
  const rows = await phone.locator('ul.divide-y a').count()
  assert.ok(rows >= 20, `ต้องมีรายการตั้งค่าอย่างน้อย 20 รายการ (ได้ ${rows})`)
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)
  const box = await phone.locator('ul.divide-y a').first().boundingBox()
  assert.ok(box.height >= 44, `แถวต้องสูงอย่างน้อย 44px (ได้ ${box.height}px)`)
  await phone.screenshot({ path: `${SHOTS}/settings-390.png` })

  await phone.getByRole('searchbox').fill('พร้อมเพย์')
  await phone.waitForTimeout(200)
  assert.ok((await phone.locator('ul.divide-y a').count()) >= 1, 'ค้นหา "พร้อมเพย์" ต้องเจอรายการ')
  await phone.getByRole('searchbox').fill('zzzzzz')
  await phone.waitForTimeout(200)
  assert.match(await phone.locator('body').innerText(), /ไม่พบการตั้งค่าที่ตรงกับ/)
  await phone.getByRole('searchbox').fill('')
  await phone.waitForTimeout(200)

  await phone.locator('ul.divide-y a', { hasText: 'ตั้งค่าร้าน' }).first().click()
  await phone.waitForFunction(() => location.hash.includes('/admin/settings/shop'), null, { timeout: 15000 })
  await phone.close()

  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/settings-1280.png` })
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ หน้าตั้งค่าแสดงเป็นรายการ ค้นหาได้ ไม่ล้นบนมือถือ และลิงก์พาไปหน้าย่อย')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('manageHomeLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
