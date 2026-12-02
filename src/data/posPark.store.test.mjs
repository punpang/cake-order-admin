// ทดสอบพักบิลหน้าร้านที่ระดับ store จริง (โหลดผ่าน Vite SSR แบบเดียวกับแอป)
// พัก → ไม่ตัดสต็อก ไม่ให้แต้ม สถานะ pos_parked · เรียกกลับ → คืนตะกร้า ปิดบิลพักเป็นยกเลิกแบบ resumed ไม่คืนสต็อกซ้ำ
// รัน: node src/data/posPark.store.test.mjs
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const server = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
let fails = 0
const t = async (name, fn) => {
  try { await fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) }
}
try {
  const demo = await server.ssrLoadModule('/src/data/demo.js')
  const S = await server.ssrLoadModule('/src/data/store.js')
  const { isClosedPosBill } = await server.ssrLoadModule('/src/lib/posBills.js')
  demo.seedDemo()
  const { db, session, openShift, parkPosBill, resumeParkedPosBill, posSale } = S

  session.role = 'admin'
  const item = db.retailItems.find((x) => !x.openPrice && x.price > 0) || db.retailItems[0]
  const cart = () => [{ kind: 'retail', refId: item.id, qty: 2, mods: [] }]
  const stockOf = () => item.stock

  await t('พักบิล: สถานะ pos_parked ไม่ตัดสต็อก และยังไม่นับเป็นบิลปิด', async () => {
    item.stock = 10
    openShift(0)
    const r = parkPosBill({ cart: cart(), discount: 0 })
    assert.ok(r.order, r.error)
    assert.equal(r.order.status, 'pos_parked')
    assert.equal(stockOf(), 10, 'ตอนพักต้องไม่ตัดสต็อก')
    assert.equal(r.order.pointsUsed, null)
    assert.equal(isClosedPosBill(r.order), false)
    assert.equal(r.order.parked.cart[0].qty, 2)
  })

  await t('พักบิลได้เฉพาะตอนมีกะเปิดและตะกร้าไม่ว่าง', async () => {
    assert.match(parkPosBill({ cart: [] }).error, /ตะกร้าว่าง/)
    const shift = db.shifts.find((s) => !s.closedAt)
    if (shift) shift.closedAt = new Date().toISOString()
    assert.match(parkPosBill({ cart: cart() }).error, /เปิดกะ/)
    openShift(0)
  })

  await t('เรียกกลับ: คืนตะกร้า ออร์เดอร์พักเป็นยกเลิกแบบ resumed และไม่คืนสต็อกซ้ำ', async () => {
    item.stock = 10
    const { order } = parkPosBill({ cart: cart(), discount: 5 })
    const r = resumeParkedPosBill(order)
    assert.equal(r.error, undefined)
    assert.equal(r.cart.length, 1)
    assert.equal(r.cart[0].refId, item.id)
    assert.equal(r.cart[0].qty, 2)
    assert.equal(r.discount, 5)
    assert.equal(order.status, 'cancelled')
    assert.equal(order.cancel.kind, 'resumed')
    assert.equal(stockOf(), 10, 'ไม่เคยตัดสต็อก จึงไม่ควรเปลี่ยน')
    assert.equal(isClosedPosBill(order), false)
  })

  await t('เรียกกลับซ้ำไม่ได้ และเรียกบิลที่ไม่ได้พักไม่ได้', async () => {
    const { order } = parkPosBill({ cart: cart() })
    resumeParkedPosBill(order)
    assert.match(resumeParkedPosBill(order).error, /ไม่ได้พัก/)
    const sold = posSale({ cart: cart(), method: 'cash', received: 1000 })
    assert.match(resumeParkedPosBill(sold).error, /ไม่ได้พัก/)
  })

  console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
} finally {
  await server.close()
}
process.exit(fails ? 1 : 0)
