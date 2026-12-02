// ป้ายความเร่งด่วนของออร์เดอร์ในรายการ: เทียบวันนัดรับ (ปฏิทินไทย) กับวันนี้ · ฟังก์ชันล้วน ไม่แตะฐานข้อมูล
const CLOSED = ['draft', 'delivered', 'cancelled']

// ออร์เดอร์ที่ยังต้องตาม: ไม่ใช่สถานะจบ และไม่ใช่บิลหน้าร้าน
export const isOpenOrder = (o) => !!o && o.channel !== 'pos' && !CLOSED.includes(o.status)

// วันนี้ตามเวลาไทยในรูปแบบ YYYY-MM-DD
export const bangkokToday = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' })

// ป้ายตามวันนัดรับ: เลยกำหนด / วันนี้ / พรุ่งนี้ · ไกลกว่านั้นหรือไม่ใช่ออร์เดอร์เปิด → null
const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
export function urgencyOf(o, today = bangkokToday()) {
  if (!isOpenOrder(o) || !o.pickupAt) return null
  const day = String(o.pickupAt).slice(0, 10)
  if (day < today) return { level: 'overdue', label: 'เลยกำหนด' }
  if (day === today) return { level: 'today', label: 'วันนี้' }
  if (day === addDays(today, 1)) return { level: 'tomorrow', label: 'พรุ่งนี้' }
  return null
}

// ค่าเริ่มต้นของหน้ารายการ (นัดรับวันนี้): แสดงนัดรับวันนี้ทุกสถานะ และออร์เดอร์ที่ยังเปิดอยู่ซึ่งเลยกำหนด
export function inTodayView(o, today = bangkokToday()) {
  const day = String(o?.pickupAt || '').slice(0, 10)
  return day === today || (isOpenOrder(o) && day < today)
}
