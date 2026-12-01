// ทดสอบหน้าสินค้า (#/admin/settings/retail) หลัง redesign: รายการแถวเดียว ชื่อไม่ถูกตัด ปุ่มสต็อก/เลื่อน ≥44px โมดัลสินค้ามีหัวข้อ และช่องเติมสต็อกสูง
// รัน: node e2e/retailListLayout.ui.e2e.mjs -- --trace off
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
  await page.waitForTimeout(400)
}
const rows = (page) => page.locator('ul[aria-label="รายการสินค้า"] > li')

try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings/retail`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)

  assert.ok((await rows(phone).count()) >= 2, 'ต้องมีสินค้าแสดงอย่างน้อย 2 รายการ')
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)

  const truncated = await rows(phone).locator('span.font-medium').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).length)
  assert.equal(truncated, 0, 'ชื่อสินค้าต้องไม่ถูกตัดด้วย ...')

  const stockBtn = rows(phone).locator('button', { hasText: 'สต็อก' }).first()
  const sb = await stockBtn.boundingBox()
  assert.ok(sb && sb.height >= 44, `ปุ่มสต็อกต้องสูงอย่างน้อย 44px (ได้ ${sb?.height})`)
  await phone.screenshot({ path: `${SHOTS}/retail-list-390.png` })

  // เลื่อนตัวเลือกสินค้าแถวแรกลงหนึ่งลำดับ
  const mods = phone.locator('div.space-y-2 > div.rounded-xl')
  const firstMod = (await mods.nth(0).locator('span.font-medium').first().innerText()).trim()
  const secondMod = (await mods.nth(1).locator('span.font-medium').first().innerText()).trim()
  await mods.nth(0).locator('button[aria-label="เลื่อนลง"]').click()
  await phone.waitForTimeout(200)
  assert.equal((await mods.nth(0).locator('span.font-medium').first().innerText()).trim(), secondMod, 'หลังเลื่อนลง ตัวที่สองต้องขึ้นมาเป็นแถวแรก')
  assert.equal((await mods.nth(1).locator('span.font-medium').first().innerText()).trim(), firstMod)

  // โมดัลเพิ่มสินค้า: มีหัวข้อหลักและปุ่มบันทึก
  await phone.getByRole('button', { name: 'เพิ่มสินค้า', exact: true }).first().click()
  await phone.getByRole('dialog').waitFor({ state: 'visible', timeout: 10000 })
  for (const h of ['ข้อมูลหลัก', 'ตัวเลือกและสูตร', 'การแสดงผล']) {
    assert.equal(await phone.getByRole('dialog').locator('h3', { hasText: new RegExp(`^${h}$`) }).count(), 1, `ต้องมีหัวข้อ "${h}" ในโมดัล`)
  }
  await phone.screenshot({ path: `${SHOTS}/retail-modal-390.png` })
  await phone.keyboard.press('Escape').catch(() => {})
  await phone.close()

  // โมดัลเติมสต็อก: ช่องกรอกสูงอย่างน้อย 48px
  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings/retail`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/retail-list-1280.png` })
  await rows(desk).locator('button', { hasText: 'สต็อก' }).first().click()
  const input = desk.locator('input[v-num], input.input.h-12').first()
  await input.waitFor({ state: 'visible', timeout: 10000 })
  const ib = await input.boundingBox()
  assert.ok(ib && ib.height >= 48, `ช่องเติมสต็อกต้องสูงอย่างน้อย 48px (ได้ ${ib?.height})`)
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ รายการแถวเดียว ชื่อไม่ถูกตัด ปุ่ม ≥44px โมดัลมีหัวข้อ และช่องเติมสต็อกสูง')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('retailListLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
