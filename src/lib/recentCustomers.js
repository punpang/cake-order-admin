// ลูกค้าล่าสุดจากออร์เดอร์ (ใช้เป็นชิปในขั้นเลือกลูกค้า) · ลูกค้าซ้ำนับครั้งเดียว · ข้ามลูกค้าที่ไม่มี/ปิดใช้งาน
export function recentCustomerIds(orders = [], customers = [], limit = 4) {
  const active = new Set(customers.filter((c) => c && c.active !== false).map((c) => c.id))
  const sorted = [...orders].filter((o) => o && o.customerId).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  const out = []
  for (const o of sorted) {
    if (!active.has(o.customerId) || out.includes(o.customerId)) continue
    out.push(o.customerId)
    if (out.length >= limit) break
  }
  return out
}
