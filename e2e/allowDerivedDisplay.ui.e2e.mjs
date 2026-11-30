// ทดสอบการแสดงชิป allow ที่ถูกปิดจากอีกฝั่ง: ตั้งท็อปปิ้ง A ไม่ให้ใช้ร่วมกับ "สตรอว์เบอร์รี" แล้วเปิดตัวเลือกสตรอว์เบอร์รี ต้องเห็นชิป A ปิดและกดไม่ได้
// ข้อมูลจำลองในหน่วยความจำ เปลี่ยนหน้าภายในแอป · รัน: node e2e/allowDerivedDisplay.ui.e2e.mjs -- --trace off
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

const listItem = (name) => page.locator('button.min-w-0.flex-1.items-center', { hasText: name }).first()
const chipIn = (label, name) => page.locator('.label', { hasText: label }).locator('xpath=following-sibling::div[1]').locator('button.chip', { hasText: name }).first()

try {
  await page.goto(`${base}/#/admin/settings/options/g_topping`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  // ท็อปปิ้งตัวแรกเป็น A
  const first = page.locator('button.min-w-0.flex-1.items-center', { hasText: /./ }).first()
  const aName = (await first.innerText()).split('\n')[0].trim()
  await first.click()
  const fillingLabel = 'สอดไส้ ที่ใช้ร่วมกับตัวเลือกนี้ได้'
  await page.locator('.label', { hasText: fillingLabel }).waitFor({ timeout: 15000 })
  // ปิดสตรอว์เบอร์รีในกลุ่มสอดไส้ของ A แล้วบันทึก
  const strawberryChip = chipIn(fillingLabel, 'สตรอว์เบอร์รี')
  assert.match(await strawberryChip.getAttribute('class'), /chip-on/, 'ชิปสตรอว์เบอร์รีต้องติดตั้งต้น')
  await strawberryChip.click()
  await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().click()
  await page.waitForTimeout(500)

  // เปิดตัวเลือกสตรอว์เบอร์รี: ชิป A ต้องปิดและกดไม่ได้
  await page.goto(`${base}/#/admin/settings/options/g_filling`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await listItem('สตรอว์เบอร์รี').click()
  const toppingLabel = 'On top / ท็อปปิ้ง ที่ใช้ร่วมกับตัวเลือกนี้ได้'
  await page.locator('.label', { hasText: toppingLabel }).waitFor({ timeout: 15000 })
  const aChip = chipIn(toppingLabel, aName)
  assert.match(await aChip.getAttribute('class'), /chip-off/, 'ชิปท็อปปิ้ง A ต้องปิดเมื่อสตรอว์เบอร์รีไม่ใช้ร่วมกับ A')
  assert.equal(await aChip.isDisabled(), true, 'ชิปที่ปิดจากอีกฝั่งต้องกดไม่ได้')
  // ท็อปปิ้งอื่นที่ไม่ได้ตั้งจำกัดต้องยังติด
  const other = page.locator('.label', { hasText: toppingLabel }).locator('xpath=following-sibling::div[1]').locator('button.chip').nth(1)
  assert.match(await other.getAttribute('class'), /chip-on/, 'ท็อปปิ้งอื่นที่ไม่ได้จำกัดต้องยังติด')

  assert.deepEqual(errors, [])
  console.log('✓ ชิปที่ถูกปิดจากอีกฝั่งแสดงเป็นปิดและกดไม่ได้ ตัวเลือกอื่นยังติดปกติ')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('allowDerivedDisplay')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
