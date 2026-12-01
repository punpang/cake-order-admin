// ทดสอบพื้นที่กดปุ่มช่วงวันบนจอสัมผัส (390px): ปุ่มต้องสูงอย่างน้อย 44px และหน้าไม่ล้นแนวนอน
// รัน: node e2e/retentionTouchTarget.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go, close, errors, pageErrors } = app
let failed = 0
const test = async (name, fn) => {
  try { await fn(); console.log('PASS', name) } catch (e) { failed++; console.log('FAIL', name, '\n  ', e.message) }
}

await page.setViewportSize({ width: 390, height: 844 })
// เปิดโหมดสัมผัสเพื่อให้ @media (pointer: coarse) ทำงานเหมือนมือถือจริง
const cdp = await page.context().newCDPSession(page)
await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
await go('/admin/settings/retention')
await page.waitForTimeout(800)

await test('โหมดสัมผัสทำงานจริง (pointer: coarse)', async () => {
  assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true)
})

await test('ปุ่มช่วงวันทุกปุ่มสูงอย่างน้อย 44px บนจอสัมผัส', async () => {
  const hs = await page.evaluate(() => [...document.querySelectorAll('main button')]
    .filter((b) => /^(\d+ วัน|1 ปี)$/.test(b.innerText.trim()) && b.getBoundingClientRect().height > 0)
    .map((b) => b.getBoundingClientRect().height))
  assert.ok(hs.length > 0, 'ไม่พบปุ่มช่วงวัน')
  for (const h of hs) assert.ok(h >= 43.9, `ปุ่มสูง ${h}px`)
})

await test('ไม่มีแนวนอนล้นที่ 390px', async () => {
  const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
  assert.equal(over, false)
})

await test('การ์ดล่างสุดไม่ถูกแถบบันทึกบังเมื่อเลื่อนถึงปลายหน้า', async () => {
  const r = await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight)
    return new Promise((res) => setTimeout(() => {
      const bar = document.querySelector('.save-bar')?.getBoundingClientRect()
      const cards = [...document.querySelectorAll('main .card')].filter((c) => c.getBoundingClientRect().height > 0)
      const last = cards.at(-1)?.getBoundingClientRect()
      res({ barTop: bar?.top, lastBottom: last?.bottom })
    }, 400))
  })
  assert.ok(r.barTop !== undefined && r.lastBottom !== undefined, 'ไม่พบแถบบันทึกหรือการ์ด')
  assert.ok(r.lastBottom <= r.barTop + 1, `การ์ดล่างสุดอยู่ใต้แถบ (bottom ${r.lastBottom} > top ${r.barTop})`)
})

await test('ไม่มี error ฝั่งหน้า', async () => {
  assert.deepEqual(pageErrors(), [], errors.join('\n'))
})

await close()
console.log(failed ? `ล้มเหลว ${failed} ข้อ` : 'ผ่านทั้งหมด')
process.exit(failed ? 1 : 0)
