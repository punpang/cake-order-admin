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

// เพิ่มแถวใหม่ (ไม่มีการแก้ไขหรือลบ) · คืน code ของ Postgres ด้วย เพื่อแยกกรณี id ซ้ำ (23505)
export async function insertWaste(client, id, entry) {
  const r = await client.from(WASTE_TABLE).insert(wasteToRow(id, entry))
  return r.error ? { error: r.error.message, code: r.error.code || '' } : { ok: true }
}

// รายการที่เคยส่งไม่สำเร็จ (synced === false) ยังต้องคงไว้เมื่อโหลดรายการใหม่จากเซิร์ฟเวอร์
export function mergeLoadedWaste(current, loaded) {
  const pending = (current || []).filter((r) => r.synced === false)
  return [...loaded.map((r) => ({ ...r, synced: true })), ...pending]
}

// ส่งรายการที่ค้างซ้ำ (id เดิม) · id ซ้ำ (23505) ถือว่าส่งสำเร็จแล้ว · แก้ row.synced ในที่เดิม
export async function syncPendingWaste(client, rows) {
  let synced = 0
  let failed = 0
  for (const row of rows || []) {
    if (row.synced !== false) continue
    const { id, createdAt, synced: _s, ...entry } = row
    const r = await insertWaste(client, id, entry)
    if (r.ok || r.code === '23505') { row.synced = true; synced++ } else failed++
  }
  return { synced, failed }
}
