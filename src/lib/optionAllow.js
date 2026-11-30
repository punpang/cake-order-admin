// ตรวจความขัดแย้งของกติกา allow ของตัวเลือกหนึ่ง: ถ้าจำกัดกลุ่มไหนจนไม่เหลือตัวเลือกย่อยที่ใช้ร่วมได้ คืนข้อความ · ไม่ขัดแย้ง = ''
// id ที่ไม่มีแล้ว (ถูกลบหรือปิดใช้งาน) ถูกข้าม · ตั้ง allow ว่างหรือไม่มี = ไม่จำกัด
export function allowConflict(groups, ownGroupId, option) {
  const allow = option?.allow || {}
  for (const g of groups || []) {
    if (g.id === ownGroupId || !Array.isArray(allow[g.id])) continue
    const existing = new Set((g.options || []).filter((x) => x.active !== false).map((x) => x.id))
    const usable = allow[g.id].filter((id) => existing.has(id))
    if (!usable.length) return `ไม่เหลือ${g.name}ที่ใช้ร่วมกับตัวเลือกนี้ได้ · เปิดอย่างน้อย 1 อย่าง`
  }
  return ''
}
