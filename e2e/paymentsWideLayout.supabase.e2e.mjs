// หน้าชำระเงิน (/admin/payments) จอ 1280: แท็บ แถบยอดค้าง และช่องค้นหากว้างเท่ากับกริดการ์ด · ป้ายสถานะอยู่มุมขวาบนของการ์ด
// 390px: ไม่มีแนวนอนล้น · โหมดเชื่อม Supabase · เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/paymentsWideLayout.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

const pick = () => new Date(Date.now() + 3 * 3600e3).toISOString()
const cust = (id, name) => ({ id, name, phone: '0850001111', note: '', data: { memberCode: 'M' + id, points: [] }, updated_at: at(5), created_at: at(30) })
const row = (id, code, c, total) => ({ id, code, customer_id: c, status: 'new', fulfillment: 'pickup', channel: 'store', updated_at: at(1), created_at: at(1), data: { pickupAt: pick(), total, items: [{ id: 'l' + id, name: 'เค้กทดสอบ', qty: 1, unitPrice: total, lineTotal: total }], createdAt: at(1), payments: [], balance: total } })

const app = await startApp({ tables: { punpang_customers: [cust('c1', 'มาลี ทดสอบ'), cust('c2', 'สมชาย ทดสอบ')], punpang_orders: [row('o1', 'ORD-0001', 'c1', 450), row('o2', 'ORD-0002', 'c2', 900), row('o3', 'ORD-0003', 'c1', 1350)] } })
const { page, go } = app
const s = stepper(page)
try {
  await go('/admin/payments')
  await page.getByRole('button', { name: /ค้างชำระ/ }).click()
  await page.getByText('ORD-0003').first().waitFor({ timeout: 10000 })
  await s.step('1280×800: แท็บและแถบยอดกว้างเท่ากับกริดการ์ด', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(300)
    const grid = await page.locator('ul[aria-label="รายการชำระเงิน"]').boundingBox()
    const seg = await page.locator('.seg-grid').boundingBox()
    const sum = await page.locator('section[aria-label="สรุปยอด"]').boundingBox()
    assert.ok(grid && seg && sum, 'ไม่พบองค์ประกอบครบ')
    for (const [name, b] of [['แท็บ', seg], ['สรุปยอด', sum]]) {
      assert.ok(Math.abs(b.width - grid.width) < 4, `${name} กว้าง ${b.width} ไม่เท่ากับกริด ${grid.width}`)
    }
  })
  await s.step('1280×800: ป้ายสถานะอยู่มุมขวาบนของการ์ด', async () => {
    const card = page.locator('li[data-order="ORD-0001"]')
    const cb = await card.boundingBox()
    const badge = await card.getByText('new', { exact: true }).boundingBox()
    assert.ok(cb && badge, 'ไม่พบการ์ดหรือป้ายสถานะ')
    assert.ok(badge.y - cb.y < 60, `ป้ายอยู่ต่ำจากขอบบนการ์ดเกินไป: ${badge.y - cb.y}px`)
    assert.ok(badge.x > cb.x + cb.width / 2, 'ป้ายไม่ได้อยู่ฝั่งขวาของการ์ด')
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
