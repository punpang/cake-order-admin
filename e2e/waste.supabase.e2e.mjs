// บันทึกของเสียวัตถุดิบบนแอปจริงที่เชื่อม Supabase (เซิร์ฟเวอร์จำลองในเครื่อง · ไม่แตะฐานข้อมูลจริง)
// W1: บันทึกของเสียแล้วสต็อกลด และยอดของเสียวันนี้ขึ้น · W2: รายการถูกส่งไปตาราง punpang_waste
// รัน: node e2e/waste.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at, kv } from './_supabaseApp.mjs'

const app = await startApp({
  tables: {
    punpang_kv: [kv('shop', {}), kv('scheduled', { server: true }), { collection: 'materials', id: 'ingredients', data: { v: [{ id: 'm1', name: 'เนย', unit: 'g', packSize: 500, packPrice: 250, stock: 1000, active: true }] }, updated_at: at(10), created_at: at(10) }],
    punpang_acct_state: [{ id: 1, closed_through: null }],
    punpang_waste: [],
  },
})
const { page, mock, go } = app
const { step, finish } = stepper(page)
const wasteRows = () => mock.db.punpang_waste || []
const stockOf = () => (mock.db.punpang_kv || []).find((r) => r.collection === 'materials' && r.id === 'ingredients')?.data?.v?.[0]?.stock

try {
  await step('W1: บันทึกของเสีย 120 g → สต็อกเหลือ 880 และยอดของเสียวันนี้ขึ้น', async () => {
    await go('/admin/materials')
    await page.getByLabel('วัตถุดิบ').selectOption('m1')
    await page.getByLabel('จำนวนของเสีย').fill('120')
    await page.getByLabel('เหตุผล').fill('หมดอายุ')
    await page.getByRole('button', { name: 'บันทึกของเสีย', exact: true }).click()
    await page.getByText(/ต้นทุนของเสียวันนี้ 60\.00 ฿/).waitFor({ timeout: 10000 })
    let s = null
    for (let i = 0; i < 40 && s !== 880; i++) { await page.waitForTimeout(250); s = stockOf() }
    assert.equal(s, 880, 'สต็อกต้องลดเป็น 880')
  })

  await step('W2: รายการถูกส่งไปตาราง punpang_waste', async () => {
    let rows = []
    for (let i = 0; i < 40 && rows.length < 1; i++) { await page.waitForTimeout(250); rows = wasteRows() }
    assert.equal(rows.length, 1, 'ต้องมีแถวของเสีย 1 แถวบนเซิร์ฟเวอร์')
    assert.equal(rows[0].data.qty, 120)
    assert.equal(rows[0].data.reason, 'หมดอายุ')
    assert.equal(rows[0].data.cost, 60)
  })

  await step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(finish() ? 1 : 0)
