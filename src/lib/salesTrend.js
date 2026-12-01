// ยอดขายรายวันตามวันนัดรับ สำหรับกราฟแนวโน้มบนแดชบอร์ด · ฟังก์ชันล้วน (ไม่แตะข้อมูลหรือเครือข่าย)
// ไม่นับออร์เดอร์ที่ยกเลิก · ยอดขายไม่รวม VAT (beforeVat) ตรงกับหน้า ยอดขาย & กำไร

import { orderTotals } from './pricing.js'

const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// days = จำนวนวันย้อนหลังรวมวันนี้ (เช่น 7 หรือ 30) · คืนอาร์เรย์เรียงจากวันเก่าไปใหม่ ทุกวันมีแถวเสมอ (ไม่มียอดได้ 0)
export function salesByDay(orders, days, today, totalOf = (o) => orderTotals(o).beforeVat) {
  const from = addDays(today, -(days - 1))
  const rows = Array.from({ length: days }, (_, i) => ({ day: addDays(from, i), sales: 0, count: 0 }))
  const byDay = new Map(rows.map((r) => [r.day, r]))
  for (const o of orders || []) {
    if (!o || o.status === 'cancelled' || typeof o.pickupAt !== 'string') continue
    const row = byDay.get(o.pickupAt.slice(0, 10))
    if (!row) continue
    row.sales += Number(totalOf(o)) || 0
    row.count += 1
  }
  return rows
}
