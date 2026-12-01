// ทดสอบหน้ากลุ่มตัวเลือก (#/admin/settings/options/g_topping) หลัง redesign: รายการลำดับ เลื่อนลำดับได้ปุ่มขนาด 44px · โมดัลแบ่งหัวข้อ และตารางราคาคอลัมน์แรกติดซ้าย
// รัน: node e2e/optionGroupLayout.ui.e2e.mjs -- --trace off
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
const rows = (page) => page.locator('ol > li')
const firstName = async (page, i) => (await rows(page).nth(i).locator('button.min-w-0.flex-1.items-center').innerText()).split('\n')[0].trim()

try {
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings/options/g_topping`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)

  const count = await rows(phone).count()
  assert.ok(count >= 2, `ต้องมีตัวเลือกอย่างน้อย 2 รายการ (ได้ ${count})`)
  assert.equal((await rows(phone).first().locator('span').first().innerText()).trim(), '1', 'แถวแรกต้องเป็นลำดับ 1')

  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)

  const btn = await rows(phone).first().locator('button[aria-label="เลื่อนลง"]').boundingBox()
  assert.ok(btn.width >= 44 && btn.height >= 44, `ปุ่มเลื่อนต้องอย่างน้อย 44px (ได้ ${btn.width}x${btn.height})`)
  await phone.screenshot({ path: `${SHOTS}/topping-list-390.png` })

  // เลื่อนแถวแรกลงหนึ่งลำดับ: ชื่อแถวที่สองต้องขึ้นมาเป็นแถวแรก
  const first = await firstName(phone, 0)
  const second = await firstName(phone, 1)
  await rows(phone).first().locator('button[aria-label="เลื่อนลง"]').click()
  await phone.waitForTimeout(200)
  assert.equal(await firstName(phone, 0), second, 'หลังเลื่อนลง แถวที่สองต้องขึ้นมาเป็นแถวแรก')
  assert.equal(await firstName(phone, 1), first, 'แถวเดิมต้องลงมาเป็นลำดับ 2')

  // โมดัล: หัวข้อครบและตารางราคาคอลัมน์แรกติดซ้ายเมื่อเลื่อนแนวนอน
  await rows(phone).first().locator('button.min-w-0.flex-1.items-center').click()
  await phone.locator('.label', { hasText: 'ชื่อตัวเลือก' }).waitFor({ timeout: 15000 })
  for (const h of ['ราคา', 'ใช้กับ', 'สูตรและการแสดงผล']) {
    assert.equal(await phone.locator('h3', { hasText: new RegExp(`^${h}$`) }).count(), 1, `ต้องมีหัวข้อ "${h}"`)
  }
  const priceBtns = phone.locator('button[data-main-price-type], button:text-is("คงที่"), button:text-is("ตามขนาด"), button:text-is("คงที่ × ขนาด")')
  const n = await priceBtns.count()
  for (let i = 0; i < n; i++) {
    const bb = await priceBtns.nth(i).boundingBox()
    if (bb && bb.height > 0) assert.ok(bb.height >= 44, `ปุ่มรูปแบบราคาต้องสูงอย่างน้อย 44px (ได้ ${bb.height})`)
  }
  const sticky = await phone.locator('td.sticky, th.sticky').first().evaluate((el) => getComputedStyle(el).position)
  assert.equal(sticky, 'sticky', 'คอลัมน์ชื่อประเภทในตารางราคาต้องติดซ้าย')
  await phone.screenshot({ path: `${SHOTS}/topping-modal-390.png` })
  await phone.close()

  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings/options/g_topping`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/topping-list-1280.png` })
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ รายการเป็นลำดับ เลื่อนได้ ปุ่ม 44px · โมดัลแบ่งหัวข้อ และตารางราคาติดซ้าย')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('optionGroupLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
