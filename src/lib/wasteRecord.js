// บันทึกของเสียวัตถุดิบ (โหลดเฉพาะหน้าวัตถุดิบ เพื่อไม่เพิ่มขนาด main bundle)
// ตรวจจำนวน → ตัดสต็อก (ไม่ติดลบ) → เก็บรายการในหน่วยความจำ → ซิงก์ punpang_waste เบื้องหลัง
import { db, can } from '../data/store'
import { staffState } from './staffAuth'
import { supabaseEnabled, getSupabase } from './supabase'
import { wasteEntryOf, stockAfterWaste } from './wasteCost'
import { insertWaste } from './wasteSync'
import { toDateStr } from './format'

const newId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export function recordWaste({ ingredientId, qty, reason = '' } = {}) {
  if (!can('viewMaterials')) return { error: 'ไม่มีสิทธิ์บันทึกของเสีย' }
  const ing = db.ingredients.find((x) => x.id === ingredientId)
  const r = wasteEntryOf(ing, { qty, reason, by: staffState.staff?.name || '', date: toDateStr(new Date()) })
  if (!r.ok) return { error: r.error }
  const id = newId()
  ing.stock = stockAfterWaste(ing.stock, r.entry.qty)
  const row = { id, ...r.entry, createdAt: new Date().toISOString(), synced: !supabaseEnabled }
  db.waste.push(row)
  if (supabaseEnabled) {
    getSupabase().then((c) => insertWaste(c, id, r.entry)).then((res) => { if (!res.error) row.synced = true }).catch(() => {})
  }
  return { ok: true, entry: row }
}
