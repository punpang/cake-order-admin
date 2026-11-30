// ทดสอบการตั้ง allow ของตัวเลือกทั่วไปจากหน้าตัวเลือก: ปิดชิปหนึ่ง บันทึก แล้วเปิดกลับมาต้องยังปิดอยู่ · ไม่มี error ของหน้า
// ข้อมูลจำลองในหน่วยความจำ จึงเปลี่ยนหน้าภายในแอปแทนการรีโหลด · รัน: node e2e/optionAllowEverywhere.ui.e2e.mjs -- --trace off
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
  await page.goto(`${base}/#/admin/settings/options/g_filling`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  // เปิดตัวเลือกแรกของกลุ่มนี้
  await page.locator('button.min-w-0.flex-1.items-center', { hasText: /./ }).first().click()
  const label = page.locator('.label', { hasText: 'เนื้อเค้ก ที่ใช้ร่วมกับตัวเลือกนี้ได้' })
  await label.waitFor({ timeout: 15000 })
  const chips = label.locator('xpath=following-sibling::div[1]').locator('button.chip')
  const target = chips.first()
  const name = (await target.innerText()).trim()
  assert.equal(await target.getAttribute('class').then((c) => /chip-on/.test(c)), true, 'ชิปเริ่มต้นต้องติด')
  await target.click()
  await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().click()
  await page.waitForTimeout(500)
  // เปิดตัวเลือกเดิมกลับมา ชิปนั้นต้องยังปิดอยู่
  await page.locator('button.min-w-0.flex-1.items-center', { hasText: /./ }).first().click()
  await label.waitFor({ timeout: 15000 })
  const again = label.locator('xpath=following-sibling::div[1]').locator('button.chip', { hasText: name }).first()
  assert.match(await again.getAttribute('class'), /chip-off/, 'ชิปที่ปิดไว้ต้องยังปิดหลังบันทึก')
  assert.deepEqual(errors, [])
  console.log('✓ ตั้ง allow ของตัวเลือกทั่วไปจากหน้าตัวเลือกได้ และค่ายังอยู่หลังเปิดกลับมา')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('optionAllowEverywhere')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
