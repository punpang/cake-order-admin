// ซิงก์ของเสียวัตถุดิบกับตาราง punpang_waste (append-only: เพิ่มแถวและอ่านย้อนหลังเท่านั้น)
import { selectAll } from './tableSync.js'

export const WASTE_TABLE = 'punpang_waste'
export const WASTE_COLS = 'id,waste_date,data,created_at'

// entry (จาก wasteEntryOf) → แถวฐานข้อมูล
export function wasteToRow(id, entry) {
  const { wasteDate, ...data } = entry
  return { id, waste_date: wasteDate, data }
}

// แถวฐานข้อมูล → entry ที่ใช้ในแอป
export function rowToWaste(r) {
  return { id: r.id, ...(r.data || {}), wasteDate: r.waste_date, createdAt: r.created_at }
}

// โหลดของเสียตั้งแต่วันที่ from (YYYY-MM-DD) เป็นต้นไป
export async function loadWaste(client, from) {
  const r = await selectAll((x, y) => client.from(WASTE_TABLE).select(WASTE_COLS).gte('waste_date', from).order('waste_date').order('id').range(x, y))
  if (r.error) return { error: r.error.message || String(r.error) }
  return { rows: r.data.map(rowToWaste) }
}

// เพิ่มแถวใหม่ (ไม่มีการแก้ไขหรือลบ)
export async function insertWaste(client, id, entry) {
  const r = await client.from(WASTE_TABLE).insert(wasteToRow(id, entry))
  return r.error ? { error: r.error.message } : { ok: true }
}
