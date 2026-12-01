// ทดสอบพื้นที่กดบนจอสัมผัส (390px): ปุ่มกลับบนหัวหน้าหลังบ้านและแท็บส่วนของหน้า ต้องสูงอย่างน้อย 44px
// รัน: node e2e/headerTabsTouchTarget.supabase.e2e.mjs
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

await go('/admin/settings/gallery')
await page.waitForTimeout(800)

await test('โหมดสัมผัสทำงานจริง (pointer: coarse)', async () => {
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true)
})

await test('ปุ่มกลับบนหัวหน้าสูงและกว้างอย่างน้อย 44px', async () => {
  const r = await page.evaluate(() => {
    const b = document.querySelector('a[aria-label="กลับ"]')?.getBoundingClientRect()
    return b && { h: b.height, w: b.width }
  })
  assert.ok(r, 'ไม่พบปุ่มกลับ')
  assert.ok(r.h >= 43.9 && r.w >= 43.9, `ปุ่มกลับ ${r.w}x${r.h}px`)
})

await test('แท็บส่วนของหน้าทุกแท็บสูงอย่างน้อย 44px', async () => {
  const hs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"][data-tab]')]
    .map((t) => ({ k: t.dataset.tab, h: t.getBoundingClientRect().height })))
  assert.ok(hs.length > 0, 'ไม่พบแท็บ')
  for (const t of hs) assert.ok(t.h >= 43.9, `แท็บ ${t.k} สูง ${t.h}px`)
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
