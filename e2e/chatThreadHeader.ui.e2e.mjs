// ทดสอบหัวเธรดแชทแอดมิน: ปุ่ม "ลงออร์เดอร์ในแชทนี้" ต้องไม่ถูกปุ่มส่วนกลาง (กระดิ่ง/เมนู) บัง ที่ความกว้างมือถือ 390px
// ข้อมูลจำลองในหน่วยความจำ · รัน: node e2e/chatThreadHeader.ui.e2e.mjs -- --trace off
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })

const cases = [
  ['มือถือ 390px', 390, 844],
  ['แท็บเล็ต 768px', 768, 1024],
  ['เดสก์ท็อป 1280px', 1280, 900],
]

let fail = 0
for (const [name, width, height] of cases) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 768, hasTouch: width < 768 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  try {
    await page.goto(`${base}/#/admin/chat/ch1046`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
    await page.waitForTimeout(800)
    const btn = page.getByRole('button', { name: 'ลงออร์เดอร์ในแชทนี้' })
    await btn.waitFor({ timeout: 15000 })
    const covered = await btn.evaluate((b) => {
      const r = b.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return !(hit === b || b.contains(hit))
    })
    assert.equal(covered, false, 'ปุ่มลงออร์เดอร์ถูกปุ่มอื่นบัง')
    await btn.click({ timeout: 5000 })
    assert.deepEqual(errors, [])
    console.log(`PASS ${name}: ปุ่มลงออร์เดอร์แตะได้`)
  } catch (e) {
    fail++
    console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`)
  } finally {
    await ctx.close()
  }
}

await browser.close()
await server.close()
if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exitCode = 1
} else {
  console.log('✓ ผ่านทั้งหมด')
}
