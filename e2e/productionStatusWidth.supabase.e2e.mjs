// หน้าตารางผลิต (/admin/production): แถบสรุปตามสถานะที่ 1280px กว้างเต็มแถวโดยไม่มีคอลัมน์ว่างทางขวา (รอชำระไม่แสดงเมื่อไม่มีงาน)
// 390px: ไม่มีแนวนอนล้น · โหมดเชื่อม Supabase · เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/productionStatusWidth.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go } = app
const s = stepper(page)
const strip = () => page.locator('[role="group"][aria-label="สรุปตามสถานะ"]')
try {
  await go('/admin/production')
  await s.step('1280×800: แถบสรุป 4 ช่องกว้างเต็มแถว ช่องขวาสุดชิดขอบขวาของแถบ', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(400)
    const group = await strip().boundingBox()
    const chips = await strip().locator('button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()))
    assert.equal(chips.length, 4, `จำนวนช่องสถานะ ${chips.length}`)
    assert.ok(group, 'ไม่พบแถบสรุป')
    const right = Math.max(...chips.map((c) => c.right))
    assert.ok(Math.abs(right - (group.x + group.width)) < 4, `ช่องขวาสุดไม่ชิดขอบแถบ: ${right} vs ${group.x + group.width}`)
    const widths = chips.map((c) => c.width)
    assert.ok(Math.max(...widths) - Math.min(...widths) < 6, `ความกว้างช่องไม่เท่ากัน: ${JSON.stringify(widths)}`)
  })
  await s.step('390×844: ไม่มีแนวนอนล้น', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `ล้นแนวนอน ${over}px`)
  })
  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
