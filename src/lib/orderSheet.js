// แถวใบสั่งทำ: หัวข้อบังคับที่ใช้ได้กับรูปแบบที่เลือก พร้อมค่าที่เลือก และเสร็จหรือยัง
// เสร็จ = หัวข้อนั้นไม่อยู่ในรายการ "ยังขาด" ตัวเดียวกับที่บล็อกการคัดลอก (ไม่นับแยกเอง)
// ฟังก์ชันล้วน ไม่พึ่ง Vue เพื่อทดสอบด้วย node ได้

const idsOf = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v])

// groups: กลุ่มทั้งหมด · tiers: [{ selections }] · wholeSels: ตัวเลือกระดับเค้กทั้งหมด
// allowFor(tier) → (g, o) => boolean · missing: ชื่อหัวข้อที่ยังขาดหรือเลือกไม่เข้ากับรูปแบบ
// typeNames: ชื่อประเภทที่เลือกไว้แล้ว (หัวข้อประเภทแยกจากตัวเลือก)
export function sheetRows({ groups, tiers, wholeSels, allowFor, missing, typeNames = [] }) {
  const lacking = new Set(missing)
  return groups
    .filter((g) => g.required && g.type !== 'text')
    .map((g) => {
      if (g.key === 'type') return { id: g.id, name: g.name, values: typeNames, applies: true, done: !lacking.has(g.name) }
      const scopes = g.perTier ? tiers.map((t) => ({ sels: t.selections, allow: allowFor(t) })) : [{ sels: wholeSels, allow: allowFor(tiers[0]) }]
      const applies = scopes.some((s) => s.allow(g, null))
      const values = []
      for (const s of scopes) {
        for (const id of idsOf(s.sels?.[g.id])) {
          const n = g.options.find((o) => o.id === id)?.name
          if (n && !values.includes(n)) values.push(n)
        }
      }
      return { id: g.id, name: g.name, values, applies, done: !lacking.has(g.name) }
    })
    .filter((r) => r.applies)
}
