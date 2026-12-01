// ทดสอบขอบเขตบริการเกี่ยวกับเงิน: ตั้งจากหน้าตั้งค่าร้านได้ · ค่าที่ตั้งยังอยู่หลังเปลี่ยนหน้า · ไม่มี error ของหน้า
// ข้อมูลจำลองในหน่วยความจำ · รัน: node e2e/cashScope.ui.e2e.mjs -- --trace off (ต้องมี Chromium ของ Playwright)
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
  await page.goto(`${base}/#/admin/settings/shop`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })

  // เปิดซ่อนเงิน แล้วเลือกประเภทเค้กหนึ่งประเภทในขอบเขต
  await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
  await page.waitForFunction(() => document.body.innerText.includes('บริการเกี่ยวกับเงิน'), null, { timeout: 30000 })
  await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
  const showSwitch = page.locator('button[role="switch"]', { hasText: 'เปิดให้บริการซ่อนเงิน' })
  if ((await showSwitch.getAttribute('aria-checked')) !== 'true') await showSwitch.click()
  const typeChip = page.locator('div.mt-2.space-y-2.text-sm button.chip').first()
  await typeChip.waitFor({ timeout: 15000 })
  const chipName = (await typeChip.innerText()).trim()
  await typeChip.click()
  assert.equal(await typeChip.getAttribute('aria-pressed'), 'true', 'เลือกขอบเขตไม่ติด')
  assert.match(await page.locator('body').innerText(), /เฉพาะที่เลือก/)

  // บันทึกแล้วเปลี่ยนหน้าไปกลับมา ค่าต้องยังอยู่
  await page.locator('button.btn-primary', { hasText: /บันทึกการตั้งค่าร้าน$/ }).first().click()
  await page.waitForTimeout(800)
  // ข้อมูลจำลองอยู่ในหน่วยความจำ การรีโหลดจะล้างค่า จึงเปลี่ยนหน้าภายในแอปแทน
  await page.evaluate(() => { location.hash = '#/admin' })
  await page.waitForTimeout(300)
  await page.evaluate(() => { location.hash = '#/admin/settings/shop' })
  await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
  await page.waitForFunction(() => document.body.innerText.includes('บริการเกี่ยวกับเงิน'), null, { timeout: 30000 })
  await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
  const again = page.locator('div.mt-2.space-y-2.text-sm button.chip[aria-pressed="true"]', { hasText: chipName }).first()
  await again.waitFor({ timeout: 15000 })
  assert.equal(await again.getAttribute('aria-pressed'), 'true', 'ขอบเขตหายหลังบันทึก')
  assert.deepEqual(errors, [])
  console.log('✓ ตั้งขอบเขตบริการเกี่ยวกับเงินจากหน้าตั้งค่าร้านได้ และค่ายังอยู่หลังเปลี่ยนหน้า')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('cashScope.ui')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
