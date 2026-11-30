// ทดสอบหน้า "ตัวเลือก + ราคา" หลัง redesign: รายการลำดับ เลื่อนลำดับได้ ไม่ล้นแนวนอนบนมือถือ · ข้อมูลจำลองในหน้าจอ
// รัน: node e2e/manageOptionsLayout.ui.e2e.mjs -- --trace off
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

const waitReady = async (page) => { await page.waitForFunction(() => !/กำลังเตรียมข้อมูล|กำลังโหลดข้อมูล/.test(document.body.innerText), null, { timeout: 60000 }); await page.waitForTimeout(400) }
const rows = (page) => page.locator('ol > li')

try {
  // มือถือ 390px
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(`${base}/#/admin/settings/options`, { waitUntil: 'domcontentloaded' })
  await waitReady(phone)
  const count = await rows(phone).count()
  assert.ok(count >= 5, `ต้องมีกลุ่มตัวเลือกแสดงอย่างน้อย 5 แถว (ได้ ${count})`)
  assert.equal(await rows(phone).first().locator('span').first().innerText(), '1', 'แถวแรกต้องเป็นลำดับ 1')
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)
  const btn = await rows(phone).first().locator('button[aria-label="เลื่อนลง"]').boundingBox()
  assert.ok(btn.width >= 44 && btn.height >= 44, `ปุ่มเลื่อนต้องอย่างน้อย 44px (ได้ ${btn.width}x${btn.height})`)
  await phone.screenshot({ path: `${SHOTS}/options-390.png`, fullPage: false })

  // เลื่อนแถวแรกลงหนึ่งลำดับ: ชื่อแถวแรกต้องเปลี่ยน
  const firstName = (await rows(phone).nth(0).locator('a').innerText()).split('\n')[0]
  const secondName = (await rows(phone).nth(1).locator('a').innerText()).split('\n')[0]
  await rows(phone).first().locator('button[aria-label="เลื่อนลง"]').click()
  await phone.waitForTimeout(200)
  const newFirst = (await rows(phone).nth(0).locator('a').innerText()).split('\n')[0]
  assert.equal(newFirst, secondName, 'หลังเลื่อนลง แถวที่สองต้องขึ้นมาเป็นแถวแรก')
  assert.equal((await rows(phone).nth(1).locator('a').innerText()).split('\n')[0], firstName, 'แถวเดิมต้องลงมาเป็นลำดับ 2')
  await phone.close()

  // เดสก์ท็อป 1280px
  const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 })
  desk.on('pageerror', (e) => errors.push(e.message))
  await desk.goto(`${base}/#/admin/settings/options`, { waitUntil: 'domcontentloaded' })
  await waitReady(desk)
  await desk.screenshot({ path: `${SHOTS}/options-1280.png`, fullPage: false })
  await desk.close()

  assert.deepEqual(errors, [])
  console.log('✓ หน้าตัวเลือกแสดงเป็นรายการลำดับ ไม่ล้นบนมือถือ ปุ่มเลื่อนใช้งานได้ และลำดับเปลี่ยนจริง')
} catch (e) {
  console.log(`✗ ${e.message.split('\n')[0]} @ ${(e.stack.split('\n').find((l) => l.includes('manageOptionsLayout')) || '').trim()}`)
  process.exitCode = 1
} finally {
  await browser.close()
  await server.close()
}
