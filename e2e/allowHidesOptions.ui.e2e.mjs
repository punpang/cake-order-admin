// ทดสอบตัวเลือกที่ถูกจำกัดด้วย allow ในหน้าสร้างออร์เดอร์: เลือกประเภท "เค้กหน้านิ่ม" แล้วเนื้อเค้กวานิลลาต้องไม่แสดง · ประเภท "เค้กครีม" ต้องยังแสดงวานิลลา
// ข้อมูลจำลองในหน่วยความจำ · รัน: node e2e/allowHidesOptions.ui.e2e.mjs -- --trace off
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

try {
  await page.goto(`${base}/#/admin/orders/new`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await page.getByRole('button', { name: /คุณมะลิ/ }).first().click()
  await page.getByRole('button', { name: 'ถัดไป' }).first().click()
  await page.waitForTimeout(400)
  const next = new Date()
  next.setDate(1)
  next.setMonth(next.getMonth() + 1)
  await page.locator('select[aria-label="วันที่ วัน"]').selectOption('1')
  await page.locator('select[aria-label="วันที่ เดือน"]').selectOption(String(next.getMonth() + 1))
  await page.locator('select[aria-label="วันที่ ปี พ.ศ."]').selectOption(String(next.getFullYear() + 543))
  await page.locator('button').filter({ hasText: /^\d{2}:\d{2}$/ }).and(page.locator(':not([disabled])')).first().click()
  await page.getByRole('button', { name: 'ถัดไป' }).first().click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'เพิ่มสินค้า' }).first().click()
  await page.waitForSelector('[data-dialog-body]', { timeout: 15000 })
  await page.getByRole('button', { name: 'สั่งทำ', exact: true }).first().click()
  await page.waitForTimeout(300)

  // เนื้อเค้กแสดงวานิลลาเมื่อประเภทเป็นเค้กครีม (ไม่มีกติกาจำกัด)
  await page.getByRole('button', { name: 'เค้กครีม' }).first().click()
  await page.waitForTimeout(300)
  const vanillaCream = page.getByRole('button', { name: 'วานิลลา' })
  assert.ok(await vanillaCream.first().isVisible(), 'เค้กครีมต้องแสดงเนื้อเค้กวานิลลา')

  // เลือกเค้กหน้านิ่ม: วานิลลาถูกจำกัดจึงต้องไม่แสดง ส่วนช็อกโกแลตยังแสดง
  await page.getByRole('button', { name: 'เค้กหน้านิ่ม' }).first().click()
  await page.waitForTimeout(300)
  assert.equal(await vanillaCream.count(), 0, 'เค้กหน้านิ่มต้องไม่แสดงเนื้อเค้กวานิลลา')
  assert.ok(await page.getByRole('button', { name: 'ช็อกโกแลต' }).first().isVisible(), 'เค้กหน้านิ่มต้องแสดงช็อกโกแลต')

  assert.deepEqual(errors, [])
  console.log('✓ ตัวเลือกที่ถูกจำกัดด้วย allow ถูกซ่อนเมื่อเลือกประเภทที่จำกัด และแสดงกลับเมื่อประเภทอื่น')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('allowHidesOptions')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
