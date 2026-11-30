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

// ซิงก์ฝั่งตรงข้ามของกติกา allow (ใช้เฉพาะตัวเลือกทั่วไป) · คืนรายการตัวเลือกอื่นที่ต้องเปลี่ยน allow ของกลุ่มเจ้าของ
// กติกา: ฝั่งตรงข้ามถูกเปลี่ยนเฉพาะเมื่อมีรายการจำกัดกลุ่มเจ้าของอยู่แล้ว (ไม่จำกัด = ไม่เพิ่มอะไรให้)
// ถ้า X ใช้ร่วมกับ o → ต้องมี X ใน allow ของ o · ถ้า X ไม่ใช้ร่วมกับ o → ต้องไม่มี X ใน allow ของ o
// ถ้าการเอาออกทำให้ o ไม่เหลือตัวเลือกในกลุ่มเจ้าของ → คืน error
export function mirrorAllowUpdates(groups, ownGroupId, option) {
  const updates = []
  const own = option?.id
  if (!own) return { updates, error: '' }
  for (const g of groups || []) {
    if (g.id === ownGroupId) continue
    const xs = Array.isArray(option.allow?.[g.id]) ? option.allow[g.id] : null
    for (const o of g.options || []) {
      const ol = o.allow?.[ownGroupId]
      if (!Array.isArray(ol)) continue
      const want = xs ? xs.includes(o.id) : true
      const has = ol.includes(own)
      if (want === has) continue
      const next = want ? [...ol, own] : ol.filter((id) => id !== own)
      if (!next.length) return { updates: [], error: `ไม่เหลือตัวเลือกที่ใช้ร่วมกับ "${o.name}" ได้ · เปิดอย่างน้อย 1 อย่าง` }
      updates.push({ groupId: g.id, optionId: o.id, allow: { ...o.allow, [ownGroupId]: next } })
    }
  }
  return { updates, error: '' }
}

// ตัวเลือกผู้สมัคร (candidate) ปิดการใช้ร่วมกับตัวเลือกของเจ้าของหรือไม่ · จำกัดกลุ่มของเจ้าของไว้แล้วและไม่รวมตัวเลือกนี้ = true
// ใช้แสดงชิปที่ถูกปิดจากอีกฝั่งในหน้าตัวเลือก (ข้อมูลไม่เปลี่ยน) · ไม่มี ownOptionId (ตัวเลือกใหม่) = false
export function excludedBy(groups, ownGroupId, ownOptionId, candidateGroupId, candidateOptionId) {
  if (!ownOptionId) return false
  const g = (groups || []).find((x) => x.id === candidateGroupId)
  const c = (g?.options || []).find((y) => y.id === candidateOptionId)
  const list = c?.allow?.[ownGroupId]
  return Array.isArray(list) && !list.includes(ownOptionId)
}
