// ทดสอบกราฟยอดขายรายวัน · รัน: node src/lib/salesTrend.test.mjs
import assert from 'node:assert/strict'
import { salesByDay, bucketByPickup } from './salesTrend.js'

let pass = 0
const t = (name, fn) => { fn(); pass++; console.log('PASS', name) }
const total = (o) => o.amount
const today = '2026-12-01'

t('คืนครบทุกวันตามจำนวนที่ขอ และเรียงจากเก่าไปใหม่', () => {
  const r7 = salesByDay([], 7, today, total)
  assert.equal(r7.length, 7)
  assert.equal(r7[0].day, '2026-11-25')
  assert.equal(r7[6].day, today)
  assert.equal(salesByDay([], 30, today, total).length, 30)
})

t('รวมยอดตามวันนัดรับ และนับจำนวนออร์เดอร์', () => {
  const orders = [
    { status: 'delivered', pickupAt: '2026-12-01T10:00', amount: 100 },
    { status: 'preparing', pickupAt: '2026-12-01T15:30', amount: 250 },
    { status: 'prepared', pickupAt: '2026-11-30T09:00', amount: 80 },
  ]
  const r = salesByDay(orders, 7, today, total)
  const last = r[6]
  assert.deepEqual({ d: last.day, s: last.sales, c: last.count }, { d: today, s: 350, c: 2 })
  assert.deepEqual({ s: r[5].sales, c: r[5].count }, { s: 80, c: 1 })
})

t('ไม่นับออร์เดอร์ที่ยกเลิก', () => {
  const orders = [
    { status: 'cancelled', pickupAt: '2026-12-01T10:00', amount: 999 },
    { status: 'delivered', pickupAt: '2026-12-01T10:00', amount: 40 },
  ]
  assert.equal(salesByDay(orders, 7, today, total)[6].sales, 40)
})

t('วันที่ไม่มีออร์เดอร์ได้ 0 และออร์เดอร์นอกช่วงถูกข้าม', () => {
  const orders = [{ status: 'delivered', pickupAt: '2025-01-01T10:00', amount: 500 }]
  const r = salesByDay(orders, 7, today, total)
  assert.equal(r.reduce((s, x) => s + x.sales, 0), 0)
  assert.equal(r.reduce((s, x) => s + x.count, 0), 0)
})

t('ทนข้อมูลเสีย: ข้ามค่า null, ไม่มี pickupAt, และยอดที่ไม่ใช่ตัวเลข', () => {
  const orders = [null, { status: 'delivered', amount: 10 }, { status: 'delivered', pickupAt: '2026-12-01T10:00', amount: 'x' }]
  const r = salesByDay(orders, 7, today, total)
  assert.equal(r[6].count, 1)
  assert.equal(r[6].sales, 0)
})

t('bucketByPickup: รายวัน ครบทุกวันในช่วง กลุ่มว่างได้ 0 และนับยอดตามวันนัดรับ', () => {
  const items = [
    { pickupAt: '2026-12-01T10:00', total: 100, profit: 60 },
    { pickupAt: '2026-12-01T15:00', total: 50, profit: 20 },
    { pickupAt: '2026-12-03T09:00', total: 30, profit: 5 },
  ]
  const r = bucketByPickup(items, '2026-12-01', '2026-12-03')
  assert.deepEqual(r, [
    { key: '2026-12-01', sales: 150, profit: 80, count: 2 },
    { key: '2026-12-02', sales: 0, profit: 0, count: 0 },
    { key: '2026-12-03', sales: 30, profit: 5, count: 1 },
  ])
})

t('bucketByPickup: ข้ามออร์เดอร์นอกช่วงและค่าที่ไม่ใช่ตัวเลข', () => {
  const items = [
    { pickupAt: '2026-11-30T10:00', total: 999, profit: 999 },
    { pickupAt: '2026-12-02T10:00', total: 'x', profit: undefined },
    null,
    { total: 5, profit: 5 },
  ]
  const r = bucketByPickup(items, '2026-12-01', '2026-12-02')
  assert.deepEqual(r.map((b) => [b.sales, b.profit, b.count]), [[0, 0, 0], [0, 0, 1]])
})

t('bucketByPickup: ช่วง 62 วันขึ้นไปเป็นรายเดือน (ชื่อกลุ่ม YYYY-MM)', () => {
  const items = [{ pickupAt: '2026-01-15T10:00', total: 10, profit: 4 }, { pickupAt: '2026-03-02T10:00', total: 20, profit: 8 }]
  const r = bucketByPickup(items, '2026-01-01', '2026-03-31') // 90 วัน
  assert.deepEqual(r.map((b) => b.key), ['2026-01', '2026-02', '2026-03'])
  assert.deepEqual(r.map((b) => b.sales), [10, 0, 20])
})

t('bucketByPickup: ช่วง 62 วันพอดียังเป็นรายวัน', () => {
  const r = bucketByPickup([], '2026-01-01', '2026-03-03') // 62 วัน
  assert.equal(r.length, 62)
  assert.equal(r[0].key, '2026-01-01')
})

t('bucketByPickup: เพดาน 400 กลุ่ม', () => {
  const r = bucketByPickup([], '2000-01-01', '2100-12-31')
  assert.equal(r.length, 400)
})

console.log(`ผ่าน ${pass} กรณี`)
