// ทดสอบหน้าแก้ไขบันเดิ้ล: ค้นหาชุดต้นทางเพื่อคัดลอกส่วนลด และแสดงชื่อกลุ่มของแต่ละชุด
// รัน: node e2e/bundleCopySearch.ui.e2e.mjs
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })
let failed = 0
const test = async (name, fn) => {
  try { await fn(); console.log('PASS', name) } catch (e) { failed++; console.log('FAIL', name, '\n  ', e.message) }
}

const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(`${base}/#/admin/settings/bundles`, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
const S = await page.evaluate(async () => (await import('/src/data/store.js')).db)
const withItems = S.bundles.filter((b) => (b.items || []).length > 0)
// หน้าแก้ไขจะไม่แสดงชุดที่กำลังแก้เอง จึงแก้ชุดแรก แล้วค้นหาชุดอื่น
const target = withItems[0]
const other = withItems.find((b) => b.id !== target?.id)
const srcNameKey = other?.name || ''

await test('มีชุดข้อมูลพอสำหรับทดสอบ (อย่างน้อยสองชุดที่มีตัวเลือก)', async () => {
  assert.ok(withItems.length >= 2, `มีชุดที่มีตัวเลือกเพียง ${withItems.length} ชุด`)
  assert.ok(srcNameKey.length > 0)
})

await page.goto(`${base}/#/admin/settings/bundles/${target?.id}`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('[data-discount-copy-search]', { timeout: 30000 })

await test('ค้นหาชุดต้นทางแล้วแสดงชื่อกลุ่มของชุดนั้น', async () => {
  await page.getByPlaceholder('ค้นหาชุดที่จะคัดลอกส่วนลดของแท็บนี้').fill(srcNameKey)
  const picks = page.locator('[data-copy-pick]')
  assert.ok(await picks.count() > 0, 'ต้องมีผลการค้นหาอย่างน้อยหนึ่งชุด')
  assert.ok(await page.locator(`[data-copy-pick="${other.id}"]`).count() > 0, 'ต้องพบชุดที่ค้นหาโดยตรง')
  const groupsText = await page.locator(`[data-copy-pick="${other.id}"] [data-copy-pick-groups]`).innerText()
  assert.ok(groupsText.trim().length > 0, 'ชื่อกลุ่มต้องไม่ว่าง')
})

await test('ไม่พบชุดเมื่อค้นคำที่ไม่มีอยู่จริง แล้วปุ่มคัดลอกยังกดไม่ได้', async () => {
  await page.getByPlaceholder('ค้นหาชุดที่จะคัดลอกส่วนลดของแท็บนี้').fill('xyz-ไม่มีจริง-999')
  assert.equal(await page.locator('[data-copy-pick]').count(), 0)
  assert.ok(await page.locator('[data-copy-empty]').count() > 0)
  assert.ok(await page.locator('[data-discount-copy-btn]').isDisabled())
})

await test('ไม่มี error ฝั่งหน้า', async () => {
  assert.deepEqual(errors, [])
})

await browser.close()
await server.close()
console.log(failed ? `ล้มเหลว ${failed} ข้อ` : 'ผ่านทั้งหมด')
process.exit(failed ? 1 : 0)
