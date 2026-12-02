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

// ตัวจัดกลุ่มยอดตามวันนัดรับ (ใช้ร่วมกับหน้า ยอดขาย & กำไร) · from/to = 'YYYY-MM-DD' ทั้งสองปลาย
// ช่วงเกิน 62 วันเป็นรายเดือน (key = 'YYYY-MM') · ทุกกลุ่มในช่วงมีแถวเสมอ · จำกัดไม่เกิน 400 กลุ่ม
// items: { pickupAt, total, profit } · ออร์เดอร์นอกช่วงถูกข้าม · ไม่รวมการคำนวณต้นทุน (ทำที่หน้าเรียกใช้)
export const MONTHLY_AFTER_DAYS = 62
export const MAX_BUCKETS = 400

const dayIndex = (day) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / 86400e3

export function bucketByPickup(items, from, to) {
  const monthly = dayIndex(to) - dayIndex(from) + 1 > MONTHLY_AFTER_DAYS
  const keys = []
  if (monthly) {
    let y = Number(from.slice(0, 4))
    let m = Number(from.slice(5, 7))
    const endY = Number(to.slice(0, 4))
    const endM = Number(to.slice(5, 7))
    while ((y < endY || (y === endY && m <= endM)) && keys.length < MAX_BUCKETS) {
      keys.push(`${y}-${String(m).padStart(2, '0')}`)
      m += 1
      if (m > 12) { m = 1; y += 1 }
    }
  } else {
    for (let i = dayIndex(from); i <= dayIndex(to) && keys.length < MAX_BUCKETS; i += 1) {
      keys.push(new Date(i * 86400e3).toISOString().slice(0, 10))
    }
  }
  const map = new Map(keys.map((k) => [k, { key: k, sales: 0, profit: 0, count: 0 }]))
  for (const it of items || []) {
    if (!it || typeof it.pickupAt !== 'string') continue
    const b = map.get(monthly ? it.pickupAt.slice(0, 7) : it.pickupAt.slice(0, 10))
    if (!b) continue
    b.sales += Number(it.total) || 0
    b.profit += Number(it.profit) || 0
    b.count += 1
  }
  return keys.map((k) => map.get(k))
}
