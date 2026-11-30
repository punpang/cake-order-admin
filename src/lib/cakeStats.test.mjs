// ทดสอบสถิติตัวเลือกเค้กสั่งทำ: อันดับขายดี เกณฑ์ขั้นต่ำ และคู่ที่มักสั่งด้วยกัน
// รัน: node src/lib/cakeStats.test.mjs
import assert from 'node:assert/strict'
import { computeCakeStats, CAKE_STATS } from './cakeStats.js'

const NOW = new Date('2026-11-30T12:00:00Z')
const DAY = 86400e3
const ago = (d) => new Date(NOW.getTime() - d * DAY).toISOString()
// เค้กหนึ่งชิ้น: sels = { groupId: optionId | [optionId] } · tiers = รายการชั้น (ไม่บังคับ)
const cake = (sels, tiers) => ({ kind: 'custom', selections: sels, tiers: tiers || [] })
const order = (items, { status = 'paid', days = 1 } = {}) => ({ status, createdAt: ago(days), items })

let fails = 0
const cases = []
const t = (name, fn) => cases.push([name, fn])

t('ไม่นับร่าง ยกเลิก และออร์เดอร์นอกช่วง 30 วัน', () => {
  const orders = []
  for (let i = 0; i < 6; i++) orders.push(order([cake({ g1: 'a' })]))
  orders.push(order([cake({ g1: 'b' })], { status: 'draft' }))
  orders.push(order([cake({ g1: 'b' })], { status: 'cancelled' }))
  orders.push(order([cake({ g1: 'b' })], { days: 40 }))
  const { ranks } = computeCakeStats(orders, { now: NOW })
  assert.equal(ranks.g1?.a, 1)
  assert.equal(ranks.g1?.b, undefined)
})

t('หัวข้อที่มีออร์เดอร์น้อยกว่าเกณฑ์ไม่ติดอันดับ', () => {
  const orders = []
  for (let i = 0; i < CAKE_STATS.groupMin - 1; i++) orders.push(order([cake({ g1: 'a' })]))
  assert.deepEqual(computeCakeStats(orders, { now: NOW }).ranks, {})
})

t('ตัวเลือกที่มีออร์เดอร์น้อยกว่า optionMin ไม่ติดอันดับ', () => {
  const orders = []
  for (let i = 0; i < 5; i++) orders.push(order([cake({ g1: 'a' })]))
  orders.push(order([cake({ g1: 'rare' })]))
  const { ranks } = computeCakeStats(orders, { now: NOW })
  assert.equal(ranks.g1?.a, 1)
  assert.equal(ranks.g1?.rare, undefined)
})

t('อันดับ 1–3 เรียงตามจำนวนออร์เดอร์ ตัวที่ 4 ไม่ได้ป้าย', () => {
  const orders = []
  const counts = { a: 5, b: 4, c: 3, d: 2 }
  for (const [o, n] of Object.entries(counts)) for (let i = 0; i < n; i++) orders.push(order([cake({ g1: o })]))
  for (let i = 0; i < 2; i++) orders.push(order([cake({ g2: 'x' })]))
  const { ranks } = computeCakeStats(orders, { now: NOW })
  assert.deepEqual(ranks.g1, { a: 1, b: 2, c: 3 })
})

t('ออร์เดอร์เดียวที่มีหลายเค้กนับตัวเลือกเดียวกันครั้งเดียว', () => {
  const orders = []
  for (let i = 0; i < 4; i++) orders.push(order([cake({ g1: 'a' }), cake({ g1: 'a' })]))
  orders.push(order([cake({ g1: 'b' })]))
  const { ranks } = computeCakeStats(orders, { now: NOW })
  // a นับได้ 4 ออร์เดอร์ (ไม่ใช่ 8) · group ยังมีแค่ 5 ออร์เดอร์
  assert.equal(ranks.g1?.a, 1)
  assert.equal(ranks.g1?.b, undefined)
})

t('ตัวเลือกหลายค่า (array) และชั้นของเค้กถูกนับด้วย', () => {
  const orders = []
  for (let i = 0; i < 5; i++) orders.push(order([cake({ g1: ['a', 'z'] }, [{ selections: { g2: 'top' } }])]))
  const { ranks } = computeCakeStats(orders, { now: NOW })
  assert.equal(ranks.g1?.a, 1)
  assert.equal(ranks.g1?.z, 2)
  assert.equal(ranks.g2?.top, 1)
})

t('คู่ที่มักสั่งด้วยกันต้องร่วมเค้กเดียวกันอย่างน้อย pairMin และต่างหัวข้อ', () => {
  const orders = []
  for (let i = 0; i < 3; i++) orders.push(order([cake({ g1: 'a', g2: 'x' })]))
  // คู่ที่ไม่ถึงเกณฑ์ และคู่ภายในหัวข้อเดียวกันต้องไม่นับ
  orders.push(order([cake({ g1: 'a', g2: 'y' })]))
  orders.push(order([cake({ g1: 'a' }, [{ selections: { g1: 'b' } }])]))
  const { pairs } = computeCakeStats(orders, { now: NOW })
  assert.deepEqual(pairs['g1:a'], { g: 'g2', o: 'x', n: 3 })
  assert.deepEqual(pairs['g2:x'], { g: 'g1', o: 'a', n: 3 })
  assert.equal(pairs['g2:y'], undefined)
  assert.equal(pairs['g1:b'], undefined)
})

t('คู่ที่ร่วมกันมากที่สุดคือตัวที่ถูกเก็บต่อตัวเลือก', () => {
  const orders = []
  for (let i = 0; i < 3; i++) orders.push(order([cake({ g1: 'a', g2: 'x' })]))
  for (let i = 0; i < 5; i++) orders.push(order([cake({ g1: 'a', g2: 'y' })]))
  const { pairs } = computeCakeStats(orders, { now: NOW })
  assert.equal(pairs['g1:a'].o, 'y')
  assert.equal(pairs['g1:a'].n, 5)
})

t('วันที่ผิดรูปแบบไม่ถูกนับเข้าสถิติ', () => {
  const orders = []
  for (let i = 0; i < 6; i++) orders.push({ status: 'paid', createdAt: 'not-a-date', items: [cake({ g1: 'a' })] })
  orders.push({ status: 'paid', createdAt: undefined, items: [cake({ g1: 'a' })] })
  assert.deepEqual(computeCakeStats(orders, { now: NOW }), { ranks: {}, pairs: {} })
})

t('ข้อมูลว่างหรือไม่มีออร์เดอร์ ได้ผลว่าง', () => {
  assert.deepEqual(computeCakeStats(null, { now: NOW }), { ranks: {}, pairs: {} })
  assert.deepEqual(computeCakeStats([], { now: NOW }), { ranks: {}, pairs: {} })
})

for (const [name, fn] of cases) {
  try { fn(); console.log(`✓ ${name}`) } catch (e) { fails++; console.log(`✗ ${name}\n  ${e.message}`) }
}
if (fails) { console.log(`✗ ไม่ผ่าน ${fails} รายการ`); process.exit(1) }
console.log(`✓ ผ่านทั้งหมด ${cases.length} รายการ`)
