// เปลี่ยนสถานะหลายออร์เดอร์พร้อมกันที่หน้า /admin/orders: เลือก 3 รายการ (2 ใช้ได้ + 1 ข้าม) → ยืนยัน → สำเร็จ 2 ข้าม 1
// ค่าเริ่มต้นไม่แจ้งลูกค้า · ตรวจข้อมูลในเซิร์ฟเวอร์จำลองจริง · โหมด Supabase เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง
// รัน: node e2e/orderBulkStatus.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

const pick = () => new Date(Date.now() + 3 * 3600e3).toISOString()
const cust = (id, name) => ({ id, name, phone: '0850001111', note: '', data: { memberCode: 'M' + id, points: [] }, updated_at: at(5), created_at: at(30) })
const row = (id, code, status) => ({ id, code, customer_id: 'c1', status, fulfillment: 'pickup', channel: 'store', updated_at: at(1), created_at: at(1), data: { pickupAt: pick(), total: 450, items: [{ id: 'l' + id, name: 'เค้กทดสอบ', qty: 1, unitPrice: 450, lineTotal: 450 }], payments: [], history: [] } })

const app = await startApp({
  tables: {
    punpang_customers: [cust('c1', 'มาลี ทดสอบ')],
    punpang_orders: [row('o1', 'ORD-0101', 'payment_confirmed'), row('o2', 'ORD-0102', 'payment_confirmed'), row('o3', 'ORD-0103', 'draft')],
  },
})
const { page, go, mock } = app
const s = stepper(page)
const card = (id) => page.locator(`a[href="#/admin/orders/${id}"]`).first()

try {
  await go('/admin/orders')
  // หน้ารายการเริ่มที่นัดรับวันนี้ · ดูทั้งหมดก่อนเพื่อให้เห็นออร์เดอร์ทดสอบ
  await page.getByRole('button', { name: 'ดูทั้งหมด' }).click().catch(() => {})
  await page.getByText('ORD-0103').first().waitFor({ timeout: 10000 })

  await s.step('เลือก 3 รายการแล้วแถบแสดงจำนวนที่เปลี่ยนได้และที่ข้าม', async () => {
    await page.locator('[data-bulk-toggle]').click()
    for (const id of ['o1', 'o2', 'o3']) await card(id).click()
    assert.equal(await page.locator('[data-bulk-bar]').getByText('เลือกแล้ว 3 ออร์เดอร์').count(), 1)
    assert.equal(await page.locator('[data-bulk-preview]').innerText(), 'เปลี่ยนได้ 2 · ข้าม 1')
    assert.equal(await card('o1').getAttribute('aria-checked'), 'true')
    assert.equal(page.url().includes('/admin/orders/o1'), false, 'คลิกในโหมดเลือกต้องไม่พาไปหน้ารายละเอียด')
  })

  await s.step('ยืนยันแล้วเปลี่ยนได้ 2 รายการ ข้าม 1 · ค่าเริ่มต้นไม่ติ๊กแจ้งลูกค้า', async () => {
    await page.locator('[data-bulk-apply]').click()
    const dlg = page.locator('[data-dialog]')
    await dlg.waitFor({ timeout: 5000 })
    assert.equal(await dlg.getByRole('checkbox').isChecked(), false, 'แจ้งลูกค้าต้องปิดเป็นค่าเริ่มต้น')
    await dlg.getByRole('button', { name: 'เปลี่ยนสถานะ' }).click()
    await page.locator('[data-bulk-result]').waitFor({ timeout: 10000 })
    const txt = await page.locator('[data-bulk-result]').innerText()
    assert.match(txt, /สำเร็จ 2 · ข้าม 1 · ล้มเหลว 0/)
  })

  await s.step('สถานะเปลี่ยนจริงในเซิร์ฟเวอร์จำลอง และออร์เดอร์ที่ข้ามไม่ถูกแตะ', async () => {
    await page.waitForTimeout(1500)
    const rows = mock.db.punpang_orders
    assert.equal(rows.find((r) => r.id === 'o1').data?.status ?? rows.find((r) => r.id === 'o1').status, 'preparing')
    assert.equal(rows.find((r) => r.id === 'o2').data?.status ?? rows.find((r) => r.id === 'o2').status, 'preparing')
    assert.equal(rows.find((r) => r.id === 'o3').data?.status ?? rows.find((r) => r.id === 'o3').status, 'draft')
  })

  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
