// ทดสอบพื้นที่กดชิปกลุ่ม/ตัวเลือกบนจอสัมผัส (390px) ในหน้าบันเดิ้ลตามตัวเลือก: ต้องสูงอย่างน้อย 44px
// รัน: node e2e/byOptionTouchTarget.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go, close, errors, pageErrors } = app
let failed = 0
const test = async (name, fn) => {
  try { await fn(); console.log('PASS', name) } catch (e) { failed++; console.log('FAIL', name, '\n  ', e.message) }
}

await page.setViewportSize({ width: 390, height: 844 })
const cdp = await page.context().newCDPSession(page)
await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await go('/admin/settings/bundles/by-option')
await page.waitForTimeout(800)

await test('โหมดสัมผัสทำงานจริง (pointer: coarse)', async () => {
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true)
})

await test('ชิปกลุ่มและตัวเลือกทุกอันสูงอย่างน้อย 44px บนจอสัมผัส', async () => {
  const hs = await page.evaluate(() => [...document.querySelectorAll('[data-group-picker] button, [data-option-picker] button')]
    .filter((b) => b.getBoundingClientRect().height > 0)
    .map((b) => ({ t: b.innerText.trim(), h: b.getBoundingClientRect().height })))
  assert.ok(hs.length > 0, 'ไม่พบชิป')
  for (const x of hs) assert.ok(x.h >= 43.9, `${x.t} สูง ${x.h}px`)
})

await test('ไม่มีแนวนอนล้นที่ 390px', async () => {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false)
})

await test('ไม่มี error ฝั่งหน้า', async () => {
  assert.deepEqual(pageErrors(), [], errors.join('\n'))
})

await close()
console.log(failed ? `ล้มเหลว ${failed} ข้อ` : 'ผ่านทั้งหมด')
process.exit(failed ? 1 : 0)
