// ทดสอบว่าข้อผิดพลาดของการบันทึกตัวเลือกแสดงใกล้ปุ่มบันทึกเสมอ (ไม่ต้องเลื่อนหา): เคลียร์ชื่อแล้วกดบันทึก
// ข้อมูลจำลองในหน่วยความจำ · รัน: node e2e/optionEditorError.ui.e2e.mjs -- --trace off
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

try {
  await page.goto(`${base}/#/admin/settings/options/g_filling`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await page.locator('button.min-w-0.flex-1.items-center', { hasText: /./ }).first().click()
  const nameInput = page.locator('label', { hasText: 'ชื่อตัวเลือก' }).locator('xpath=following-sibling::input').first()
  await nameInput.waitFor({ timeout: 15000 })
  await nameInput.fill('')
  await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().click()
  const alert = page.locator('[role="alert"]', { hasText: 'กรอกชื่อตัวเลือก' })
  await alert.waitFor({ timeout: 5000 })
  assert.equal(await alert.isVisible(), true, 'ข้อความผิดพลาดต้องมองเห็น')
  const saveBox = await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().boundingBox()
  const alertBox = await alert.boundingBox()
  assert.ok(alertBox && saveBox && Math.abs(alertBox.y - saveBox.y) < 200, 'ข้อความต้องอยู่ใกล้ปุ่มบันทึก')
  assert.deepEqual(errors, [])
  console.log('✓ ข้อผิดพลาดของการบันทึกแสดงใกล้ปุ่มบันทึกและมองเห็นได้')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
