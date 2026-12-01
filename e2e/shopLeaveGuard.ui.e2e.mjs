// ตัวเตือน "ออกจากหน้านี้?" ในหน้าตั้งค่าร้าน: แก้สวิตช์แล้วออกต้องเตือน · กดยกเลิกต้องอยู่หน้าเดิม · ปรับกลับค่าเดิมแล้วออกไม่ต้องเตือน · สลิปก็เตือนแยกต่างหาก
// รัน: node e2e/shopLeaveGuard.ui.e2e.mjs -- --trace off (ต้องมี Chromium ของ Playwright)
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })

async function openShop() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}/#/admin/settings/shop`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await page.waitForFunction(() => document.body.innerText.includes('ตั้งค่าร้าน'), null, { timeout: 30000 })
  return { page, errors }
}
// เปลี่ยนหน้าภายในแอป (เหมือนกดเมนู) แล้วคืนว่ามีกล่องเตือนขึ้นหรือไม่
async function leaveAndCheckDialog(page) {
  await page.evaluate(() => { location.hash = '#/admin' })
  const dialog = page.getByRole('button', { name: 'ยกเลิก', exact: true })
  const shown = await dialog.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false)
  return { shown, dialog }
}

let fails = 0
const cases = []
const t = (name, fn) => cases.push([name, fn])

t('แก้สวิตช์ VAT แล้วออกต้องเตือน · กดยกเลิกต้องอยู่หน้าเดิม', async () => {
  const { page, errors } = await openShop()
  try {
    await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
    const vat = page.getByRole('switch', { name: 'คิด VAT กับออร์เดอร์ใหม่ (ทุกช่องทาง รวม POS)' })
    await vat.click()
    const changed = await vat.getAttribute('aria-checked')
    const { shown, dialog } = await leaveAndCheckDialog(page)
    assert.equal(shown, true, 'ไม่มีกล่องเตือนทั้งที่แก้สวิตช์แล้ว')
    await dialog.click()
    await page.waitForTimeout(300)
    assert.equal(await page.getByRole('button', { name: 'บันทึกการตั้งค่าร้าน', exact: true }).count(), 1, 'กดยกเลิกแล้วฟอร์มต้องยังอยู่')
    assert.equal(await vat.getAttribute('aria-checked'), changed, 'ค่าที่แก้ต้องยังอยู่หลังกดยกเลิก')
    assert.equal(await page.evaluate(() => location.hash), '#/admin/settings/shop', 'กดยกเลิกแล้ว URL ต้องกลับมาที่หน้าตั้งค่าร้าน')
    assert.deepEqual(errors, [])
  } finally { await page.context().close() }
})

t('ปรับสวิตช์กลับค่าเดิมแล้วออกไม่ต้องเตือน', async () => {
  const { page, errors } = await openShop()
  try {
    await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
    const vat = page.getByRole('switch', { name: 'คิด VAT กับออร์เดอร์ใหม่ (ทุกช่องทาง รวม POS)' })
    await vat.click()
    await vat.click()
    const { shown } = await leaveAndCheckDialog(page)
    assert.equal(shown, false, 'เตือนทั้งที่ค่ากลับเป็นค่าเดิมแล้ว')
    assert.deepEqual(errors, [])
  } finally { await page.context().close() }
})

t('แก้เฉพาะสลิปแล้วออกต้องเตือน และฟอร์มหลักไม่ถูกมองว่าแก้', async () => {
  const { page, errors } = await openShop()
  try {
    await page.getByRole('button', { name: 'สลิป', exact: true }).click()
    await page.getByRole('switch', { name: 'ตรวจสลิปในแชท' }).click()
    const { shown, dialog } = await leaveAndCheckDialog(page)
    assert.equal(shown, true, 'แก้สลิปแล้วไม่มีกล่องเตือน')
    await dialog.click()
    assert.deepEqual(errors, [])
  } finally { await page.context().close() }
})

t('ปุ่ม Back ของเบราว์เซอร์: กดยกเลิกต้องอยู่หน้าเดิมและกล่องเตือนขึ้นครั้งเดียว', async () => {
  const { page, errors } = await openShop()
  try {
    // ให้มีประวัติหน้าก่อนหน้า (หน้าแอป) เพื่อให้ Back ย้อนไปได้
    await page.evaluate(() => { location.hash = '#/admin' })
    await page.waitForTimeout(500)
    await page.evaluate(() => { location.hash = '#/admin/settings/shop' })
    await page.waitForFunction(() => document.body.innerText.includes('ตั้งค่าร้าน'), null, { timeout: 30000 })
    await page.getByRole('button', { name: 'การเงิน', exact: true }).click()
    await page.getByRole('switch', { name: 'คิด VAT กับออร์เดอร์ใหม่ (ทุกช่องทาง รวม POS)' }).click()
    await page.goBack()
    const dialog = page.getByRole('button', { name: 'ยกเลิก', exact: true })
    await dialog.waitFor({ state: 'visible', timeout: 3000 })
    assert.equal(await dialog.count(), 1, 'กล่องเตือนต้องมีเพียงกล่องเดียว')
    await dialog.click()
    await page.waitForTimeout(800)
    assert.equal(await page.evaluate(() => location.hash), '#/admin/settings/shop', 'กดยกเลิกแล้ว URL ต้องกลับมาที่หน้าตั้งค่า')
    assert.equal(await dialog.count(), 0, 'กล่องเตือนต้องปิดหลังกดยกเลิก')
    assert.equal(await page.getByRole('button', { name: 'บันทึกการตั้งค่าร้าน', exact: true }).count(), 1, 'ฟอร์มต้องยังอยู่')
    assert.deepEqual(errors, [])
  } finally { await page.context().close() }
})

for (const [name, fn] of cases) {
  try {
    await fn()
    console.log(`PASS ${name}`)
  } catch (e) {
    fails++
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`)
  }
}
console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : `ผ่านทุกกรณี (${cases.length})`)
await browser.close(); await server.close()
process.exitCode = fails ? 1 : 0
