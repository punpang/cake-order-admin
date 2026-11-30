// สถิติตัวเลือกเค้กสั่งทำสำหรับหน้าร้านสาธารณะ: อันดับขายดี 1–3 ต่อหัวข้อ และตัวเลือกที่มักสั่งคู่กัน
// เป็นตัวเลขรวมไม่มีรหัสลูกค้า · อันดับนับต่อออร์เดอร์ · คู่นับต่อเค้ก (เค้กเดียวกันเท่านั้น)
// ฟังก์ชันในไฟล์นี้ล้วน ไม่พึ่ง store/Vue เพื่อให้ทดสอบด้วย node ได้

export const CAKE_STATS = { days: 30, groupMin: 5, optionMin: 2, rankTop: 3, pairMin: 3 }
const SKIP = ['draft', 'cancelled']

// ตัวเลือกทั้งหมดของเค้กหนึ่งชิ้น (ระดับเค้กรวมทุกชั้น) เป็นรายการ { g, o }
function optionsOfItem(it) {
  const out = new Map()
  const add = (sels) => {
    for (const [g, v] of Object.entries(sels || {})) {
      const ids = Array.isArray(v) ? v : v == null || v === '' ? [] : [v]
      for (const o of ids) if (o != null && o !== '') out.set(`${g}:${o}`, { g, o })
    }
  }
  add(it.selections)
  for (const t of it.tiers || []) add(t?.selections)
  return [...out.entries()]
}

// ออร์เดอร์ที่นับ = ไม่ใช่ร่าง/ยกเลิก และอยู่ในช่วงวันย้อนหลัง
// คืน { ranks: { [groupId]: { [optionId]: 1|2|3 } }, pairs: { [groupId:optionId]: { g, o, n } } }
export function computeCakeStats(orders, { now = new Date(), days = CAKE_STATS.days } = {}) {
  const since = now.getTime() - days * 86400e3
  const optOrders = new Map() // key -> จำนวนออร์เดอร์ที่มีตัวเลือกนั้น
  const groupOrders = new Map() // groupId -> จำนวนออร์เดอร์ที่มีหัวข้อนั้น
  const meta = new Map() // key -> { g, o }
  const co = new Map() // key -> Map(key -> จำนวนเค้กที่มีทั้งคู่)
  for (const o of orders || []) {
    if (!o || SKIP.includes(o.status)) continue
    const t = new Date(o.createdAt).getTime()
    if (!(t >= since)) continue // วันที่ผิดรูปแบบ (NaN) หรือเก่ากว่าช่วงจะไม่นับ
    const seenOpt = new Map() // ใช้นับต่อออร์เดอร์ (ซ้ำหลายเค้กในออร์เดอร์เดียวนับครั้งเดียว)
    for (const it of o.items || []) {
      if (it?.kind !== 'custom') continue
      const opts = optionsOfItem(it)
      for (const [k, v] of opts) { seenOpt.set(k, v); meta.set(k, v) }
      if (opts.length >= 2) {
        for (const [a] of opts) {
          if (!co.has(a)) co.set(a, new Map())
          for (const [b] of opts) {
            if (a === b || meta.get(a).g === meta.get(b).g) continue
            co.get(a).set(b, (co.get(a).get(b) || 0) + 1)
          }
        }
      }
    }
    for (const [k, v] of seenOpt) optOrders.set(k, (optOrders.get(k) || 0) + 1)
    for (const g of new Set([...seenOpt.values()].map((x) => x.g))) groupOrders.set(g, (groupOrders.get(g) || 0) + 1)
  }

  const ranks = {}
  const byGroup = new Map()
  for (const [k, n] of optOrders) {
    if (n < CAKE_STATS.optionMin) continue
    const { g, o } = meta.get(k)
    if ((groupOrders.get(g) || 0) < CAKE_STATS.groupMin) continue
    if (!byGroup.has(g)) byGroup.set(g, [])
    byGroup.get(g).push([o, n])
  }
  for (const [g, list] of byGroup) {
    ranks[g] = {}
    list.sort((x, y) => y[1] - x[1]).slice(0, CAKE_STATS.rankTop).forEach(([o], i) => { ranks[g][o] = i + 1 })
  }

  const pairs = {}
  for (const [a, m] of co) {
    let best = null
    for (const [b, n] of m) if (n >= CAKE_STATS.pairMin && (!best || n > best[1])) best = [b, n]
    if (best) pairs[a] = { g: meta.get(best[0]).g, o: meta.get(best[0]).o, n: best[1] }
  }
  return { ranks, pairs }
}
