// หน้า ยอดขาย & กำไร (/admin/settings/profit): ตัวเลขสรุปและจำนวนแท่งกราฟรายวันต้องตรงกับข้อมูลทดสอบ
// โหมด Supabase เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/manageProfitBuckets.ui.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

// ออร์เดอร์นัดรับวันนี้ (450) และเมื่อวาน (300) · ออร์เดอร์ยกเลิก (999) ต้องไม่นับ
// วันนัดรับเป็นเที่ยงของวันนั้น (ไม่ใช้ ตอนนี้+ชั่วโมง เพราะจะข้ามวันเมื่อผ่านเที่ยงคืน)
const ago = (days) => `${new Date(Date.now() - days * 86400e3).toISOString().slice(0, 10)}T12:00:00`
const row = (id, code, status, days, total) => ({ id, code, customer_id: 'c1', status, fulfillment: 'pickup', channel: 'store', updated_at: at(1), created_at: at(1), data: { pickupAt: ago(days), total, items: [{ id: 'l' + id, name: 'เค้กทดสอบ', qty: 1, unitPrice: total, lineTotal: total }], payments: [], history: [] } })
const cust = { id: 'c1', name: 'มาลี ทดสอบ', phone: '0850001111', note: '', data: { memberCode: 'Mc1', points: [] }, updated_at: at(5), created_at: at(30) }

const app = await startApp({
  tables: {
    punpang_customers: [cust],
    punpang_orders: [row('o1', 'ORD-0201', 'delivered', 0, 450), row('o2', 'ORD-0202', 'delivered', 0, 300), row('o3', 'ORD-0203', 'cancelled', 0, 999)],
  },
})
const { page, go } = app
const s = stepper(page)

try {
  await go('/admin/settings/profit')
  await page.waitForTimeout(1200)
  const card = (label) => page.locator('div.text-xs', { hasText: new RegExp(`^${label}`) }).first().locator('xpath=..').innerText()
  // ค่าที่ได้จากโค้ดเดิม (main ก่อนแยกตัวจัดกลุ่ม) เป็นเกณฑ์: ยอดขาย 750 (ไม่นับยกเลิก 999) · ต้นทุน 0 · กำไร 750
  // ช่วงเริ่มต้นคือวันที่ 1 ของเดือนถึงวันนี้ จึงมีแท่งรายวันเท่ากับเลขวันของวันนี้
  await s.step('ยอดขาย ต้นทุน และกำไรตรงกับข้อมูลทดสอบ (ไม่นับออร์เดอร์ยกเลิก)', async () => {
    assert.match(await card('ยอดขาย'), /750\.00/)
    assert.match(await card('ต้นทุนวัตถุดิบ'), /0\.00/)
    assert.match(await card('กำไร'), /750\.00/)
  })
  await s.step('กราฟรายวันมีแท่งเท่ากับจำนวนวันตั้งแต่วันที่ 1 ถึงวันนี้', async () => {
    const todayDay = Number(new Date().toISOString().slice(8, 10))
    assert.equal(await page.locator('.h-40').first().evaluate((el) => el.children.length), todayDay)
  })
  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally { await app.close() }
process.exit(s.finish() ? 1 : 0)
