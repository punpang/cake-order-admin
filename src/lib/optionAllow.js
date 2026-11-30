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

// รายการ allow ของตัวเลือกหนึ่งกลุ่ม ปิดตัวเลือก ownId หรือไม่ (ต้องเป็นอาร์เรย์)
export function excludedIn(list, ownId) {
  return !!ownId && Array.isArray(list) && !list.includes(ownId)
}

// ตัวเลือกผู้สมัคร (candidate) ปิดการใช้ร่วมกับตัวเลือกของเจ้าของหรือไม่ (ใช้แสดงชิปที่ถูกปิดจากอีกฝั่ง ข้อมูลไม่เปลี่ยน)
export function excludedBy(groups, ownGroupId, ownOptionId, candidateGroupId, candidateOptionId) {
  const g = (groups || []).find((x) => x.id === candidateGroupId)
  const c = (g?.options || []).find((y) => y.id === candidateOptionId)
  return excludedIn(c?.allow?.[ownGroupId], ownOptionId)
}

// allow ใหม่ของตัวเลือกผู้สมัคร หลังเปิดเจ้าของ (เอาเจ้าของออกจากรายการที่จำกัดไว้) · ครบทุกตัวเลือก = ลบ key (ไม่จำกัด)
export function includeOwnIn(groups, ownGroupId, ownOptionId, candidateGroupId, candidateOptionId) {
  const g = (groups || []).find((x) => x.id === candidateGroupId)
  const c = (g?.options || []).find((y) => y.id === candidateOptionId)
  const allow = { ...(c?.allow || {}) }
  const list = allow[ownGroupId]
  if (!Array.isArray(list)) return allow
  const next = [...new Set([...list, ownOptionId])]
  const own = (groups || []).find((x) => x.id === ownGroupId)
  const all = (own?.options || []).filter((x) => x.active !== false).map((x) => x.id)
  if (all.every((id) => next.includes(id))) delete allow[ownGroupId]
  else allow[ownGroupId] = next
  return allow
}

// ซิงก์ฝั่งตรงข้ามของกติกา allow (ใช้เฉพาะตัวเลือกทั่วไป) · คืนรายการตัวเลือกอื่นที่ต้องเปลี่ยน allow ของกลุ่มเจ้าของ
// ฝั่งตรงข้ามที่จำกัดอยู่แล้ว: เติมเมื่อใช้ร่วมได้ / เอาออกเมื่อใช้ร่วมไม่ได้
// ฝั่งตรงข้ามที่ไม่จำกัด: ไม่เพิ่มอะไร เว้นแต่เจ้าของปิดเอง (ตัวเลือกอยู่ในกลุ่มเจ้าของ) จึงสร้างการจำกัดให้ใช้ได้ทุกตัวยกเว้นเจ้าของ
// ถ้าการเอาออกทำให้ฝั่งตรงข้ามไม่เหลือตัวเลือก → คืน error
export function mirrorAllowUpdates(groups, ownGroupId, option) {
  const updates = []
  const own = option?.id
  if (!own) return { updates, error: '' }
  const ownGroup = (groups || []).find((x) => x.id === ownGroupId)
  const ownInGroup = (ownGroup?.options || []).some((x) => x.id === own)
  const ownActive = (ownGroup?.options || []).filter((x) => x.active !== false).map((x) => x.id)
  for (const g of groups || []) {
    if (g.id === ownGroupId) continue
    const xs = Array.isArray(option.allow?.[g.id]) ? option.allow[g.id] : null
    for (const o of g.options || []) {
      const ol = o.allow?.[ownGroupId]
      if (!Array.isArray(ol)) {
        // ฝั่งตรงข้ามไม่จำกัด: สร้างการจำกัดเฉพาะเมื่อเจ้าของปิดตัวเลือกนี้เอง
        if (xs && ownInGroup && !xs.includes(o.id)) {
          const next = ownActive.filter((id) => id !== own)
          if (!next.length) return { updates: [], error: `ไม่เหลือตัวเลือกที่ใช้ร่วมกับ "${o.name}" ได้ · เปิดอย่างน้อย 1 อย่าง` }
          updates.push({ groupId: g.id, optionId: o.id, allow: { ...o.allow, [ownGroupId]: next } })
        }
        continue
      }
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
