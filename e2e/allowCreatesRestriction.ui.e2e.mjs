// ทดสอบการสร้างการจำกัดฝั่งตรงข้าม: ปิดสตรอว์เบอร์รีจากท็อปปิ้ง A (ฝั่งสตรอว์เบอร์รียังไม่จำกัด) แล้วบันทึก
// หลังปิดจากฝั่ง A แล้วบันทึก ฝั่งสตรอว์เบอร์รีต้องแสดง A ปิดและกดเปิดได้ · ข้อมูลการจำกัดฝั่งสตรอว์เบอร์รีทดสอบในเทสระดับฟังก์ชัน
// ข้อมูลจำลองในหน่วยความจำ เปลี่ยนหน้าภายในแอป · รัน: node e2e/allowCreatesRestriction.ui.e2e.mjs -- --trace off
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
const fillingLabel = 'สอดไส้ ที่ใช้ร่วมกับตัวเลือกนี้ได้'
const toppingLabel = 'On top / ท็อปปิ้ง ที่ใช้ร่วมกับตัวเลือกนี้ได้'

try {
  await page.goto(`${base}/#/admin/settings/options/g_topping`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  const first = page.locator('button.min-w-0.flex-1.items-center', { hasText: /./ }).first()
  const aName = (await first.innerText()).split('\n')[0].trim()
  await first.click()
  await page.locator('.label', { hasText: fillingLabel }).waitFor({ timeout: 15000 })
  // สตรอว์เบอร์รียังไม่มีการจำกัดฝั่งท็อปปิ้ง: ปิดจากฝั่ง A แล้วบันทึก
  await chipIn(fillingLabel, 'สตรอว์เบอร์รี').click()
  await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().click()
  await page.waitForTimeout(500)

  await page.goto(`${base}/#/admin/settings/options/g_filling`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  // ฝั่งสตรอว์เบอร์รี: A ต้องปิดและกดได้ (มีคำอธิบายเพราะฝั่ง A ปิดไว้)
  await page.goto(`${base}/#/admin/settings/options/g_filling`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await listItem('สตรอว์เบอร์รี').click()
  await page.locator('.label', { hasText: toppingLabel }).waitFor({ timeout: 15000 })
  const aChip = chipIn(toppingLabel, aName)
  assert.match(await aChip.getAttribute('class'), /chip-off/, 'A ต้องปิดจากฝั่งสตรอว์เบอร์รี')
  assert.equal(await aChip.isDisabled(), false, 'ชิป A ต้องกดได้')
  assert.ok(await aChip.getAttribute('title'), 'ชิป A ต้องมีคำอธิบายเหตุผล')
  // เปิดสตรอว์เบอร์รีจากฝั่งนี้ (ทั้งสองฝั่งต้องเป็นเปิดหลังบันทึก) แล้วเปิดหน้า A ซ้ำ: สตรอว์เบอร์รีต้องติด
  await aChip.click()
  assert.match(await aChip.getAttribute('class'), /chip-on/, 'กดแล้วต้องเปิด')
  await page.locator('button.btn-primary', { hasText: /^บันทึก$/ }).first().click()
  await page.waitForTimeout(500)
  await page.goto(`${base}/#/admin/settings/options/g_topping`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await listItem(aName).click()
  await page.locator('.label', { hasText: fillingLabel }).waitFor({ timeout: 15000 })
  assert.match(await chipIn(fillingLabel, 'สตรอว์เบอร์รี').getAttribute('class'), /chip-on/, 'หลังบันทึก A ต้องเห็นสตรอว์เบอร์รีติดจากทั้งสองฝั่ง')

  assert.deepEqual(errors, [])
  console.log('✓ ปิดจากฝั่ง A แล้วบันทึก: อีกฝั่งแสดงผลตรงกัน และเปิดกลับได้')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('allowCreatesRestriction')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
