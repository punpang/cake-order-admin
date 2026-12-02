// ของเสียวัตถุดิบ: คำนวณต้นทุนและการตัดสต็อก (ไม่มีผลข้างเคียง ใช้ทดสอบได้ตรง ๆ)
// ต้นทุนต่อหน่วย = ราคาแพ็ค / ขนาดแพ็ค · ของเสียไม่ติดลบสต็อก · ยังไม่เคยนับ (stock = null) ไม่ตัดสต็อก

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100

export function unitCostOf(ing) {
  const size = Number(ing?.packSize) || 0
  return size > 0 ? (Number(ing?.packPrice) || 0) / size : 0
}

// คืน { ok:true, entry } หรือ { ok:false, error }
export function wasteEntryOf(ing, { qty, reason = '', by = '', date }) {
  if (!ing) return { ok: false, error: 'ไม่พบวัตถุดิบ' }
  const q = Number(qty)
  if (!Number.isFinite(q) || q <= 0) return { ok: false, error: 'จำนวนต้องมากกว่า 0' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return { ok: false, error: 'วันที่ไม่ถูกต้อง' }
  return {
    ok: true,
    entry: {
      ingredientId: ing.id,
      name: ing.name || '',
      unit: ing.unit || '',
      qty: q,
      reason: String(reason || '').trim(),
      cost: round2(q * unitCostOf(ing)),
      by: String(by || ''),
      wasteDate: date,
    },
  }
}

// สต็อกหลังของเสีย: ไม่ติดลบ · ยังไม่เคยนับ (null) คงเป็น null
export function stockAfterWaste(stock, qty) {
  if (stock == null) return null
  return Math.max(0, (Number(stock) || 0) - (Number(qty) || 0))
}

// รวมต้นทุนของเสียในช่วงวันที่ (รวมปลายทั้งสองข้าง · วันที่รูปแบบ YYYY-MM-DD)
export function wasteCostOf(entries, from, to) {
  return round2((entries || [])
    .filter((e) => e.wasteDate >= from && e.wasteDate <= to)
    .reduce((s, e) => s + (Number(e.cost) || 0), 0))
}
