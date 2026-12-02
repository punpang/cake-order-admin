// ป้ายความเร่งด่วนของออร์เดอร์ในรายการ บนแอปจริงที่เชื่อม Supabase (เซิร์ฟเวอร์จำลองในเครื่อง · ไม่แตะฐานข้อมูลจริง)
// U1: ออร์เดอร์ที่เลยวันนัดรับแสดงป้าย "เลยกำหนด" ในค่าเริ่มต้น · U2: วันนัดรับวันนี้แสดงป้าย "วันนี้" · U3: ออร์เดอร์ที่ปิดแล้วจากวันก่อนไม่แสดงในค่าเริ่มต้น
// รัน: node e2e/orderUrgency.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

const bkkDay = (offsetDays) => new Date(Date.now() + 7 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10)
const cust = { id: 'c1', name: 'มาลี ทดสอบ', phone: '0850001111', note: '', data: { memberCode: 'M0001', points: [] }, updated_at: at(5), created_at: at(30) }
const order = (id, status, pickupDay, extra = {}) => ({
  id, code: `OR-${id}`, customer_id: "c1", status, fulfillment: "pickup", channel: null, pickup_at: `${pickupDay}T14:00`, updated_at: at(1), created_at: at(3),
  data: { createdAt: at(3), pickupAt: `${pickupDay}T14:00`, items: [{ name: 'เค้กส้ม 1 ปอนด์', qty: 1, unitPrice: 450, price: 450 }], payments: [], history: [{ at: at(3), by: 'พนักงาน', action: 'สร้างออร์เดอร์' }], ...extra },
})

const app = await startApp({
  tables: {
    punpang_customers: [cust],
    punpang_orders: [
      order('late', 'order_confirmed', bkkDay(-1)),
      order('today', 'preparing', bkkDay(0)),
      order('done', 'delivered', bkkDay(-1)),
    ],
  },
})
const { page, go } = app
const { step, finish } = stepper(page)

try {
  await step('U1–U2: แสดงป้ายเลยกำหนดและวันนี้ตามวันนัดรับ', async () => {
    await go('/admin/orders')
    await page.getByText('เลยกำหนด', { exact: true }).first().waitFor({ timeout: 10000 })
    assert.equal(await page.getByText('เลยกำหนด', { exact: true }).count(), 1, 'ออร์เดอร์ที่เลยกำหนดควรมีป้ายเพียง 1 ที่ (แถวตารางหรือการ์ดของขนาดจอนี้)')
    assert.ok(await page.getByText('วันนี้', { exact: true }).count() >= 1, 'ต้องมีป้ายวันนี้')
    await page.getByText(/แสดง 2 จาก 2/).first().waitFor({ timeout: 5000 }) // ตัวเลขรวมต้องนับออร์เดอร์ค้างด้วย
  })

  await step('U3: ออร์เดอร์ที่ปิดแล้วจากวันก่อนไม่แสดงในค่าเริ่มต้น', async () => {
    assert.equal(await page.getByText('OR-done', { exact: false }).count(), 0, 'ออร์เดอร์ส่งมอบแล้วจากวันก่อนต้องไม่อยู่ในค่าเริ่มต้น')
  })

  await step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(finish() ? 1 : 0)
