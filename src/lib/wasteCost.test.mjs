// ทดสอบต้นทุนและการตัดสต็อกของเสียวัตถุดิบ (src/lib/wasteCost.js)
// รัน: node src/lib/wasteCost.test.mjs
import assert from 'node:assert/strict'
import { unitCostOf, wasteEntryOf, stockAfterWaste, wasteCostOf } from './wasteCost.js'

const butter = { id: 'm1', name: 'เนย', unit: 'g', packSize: 500, packPrice: 250, stock: 1000 }
let fails = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }

t('ต้นทุนต่อหน่วย = ราคาแพ็ค / ขนาดแพ็ค', () => {
  assert.equal(unitCostOf(butter), 0.5)
  assert.equal(unitCostOf({ packSize: 0, packPrice: 100 }), 0)
  assert.equal(unitCostOf(null), 0)
})

t('บันทึกของเสียคำนวณต้นทุนและเก็บรายละเอียด', () => {
  const r = wasteEntryOf(butter, { qty: 120, reason: 'หมดอายุ', by: 'ครัว', date: '2026-12-03' })
  assert.equal(r.ok, true)
  assert.equal(r.entry.cost, 60)
  assert.equal(r.entry.ingredientId, 'm1')
  assert.equal(r.entry.reason, 'หมดอายุ')
  assert.equal(r.entry.wasteDate, '2026-12-03')
})

t('ปฏิเสธจำนวนไม่ถูกต้อง วันที่ผิดรูปแบบ และวัตถุดิบที่ไม่มี', () => {
  assert.match(wasteEntryOf(butter, { qty: 0, date: '2026-12-03' }).error, /มากกว่า 0/)
  assert.match(wasteEntryOf(butter, { qty: -5, date: '2026-12-03' }).error, /มากกว่า 0/)
  assert.match(wasteEntryOf(butter, { qty: 'abc', date: '2026-12-03' }).error, /มากกว่า 0/)
  assert.match(wasteEntryOf(butter, { qty: 1, date: '03/12/2026' }).error, /วันที่/)
  assert.match(wasteEntryOf(null, { qty: 1, date: '2026-12-03' }).error, /ไม่พบ/)
})

t('ตัดสต็อกไม่ติดลบ และยังไม่เคยนับคงเป็น null', () => {
  assert.equal(stockAfterWaste(1000, 120), 880)
  assert.equal(stockAfterWaste(50, 120), 0)
  assert.equal(stockAfterWaste(null, 120), null)
})

t('รวมต้นทุนตามช่วงวันที่ รวมปลายทั้งสองข้าง', () => {
  const rows = [
    { wasteDate: '2026-12-01', cost: 10 },
    { wasteDate: '2026-12-03', cost: 60.5 },
    { wasteDate: '2026-12-05', cost: 4 },
  ]
  assert.equal(wasteCostOf(rows, '2026-12-01', '2026-12-03'), 70.5)
  assert.equal(wasteCostOf(rows, '2026-11-01', '2026-11-30'), 0)
})

console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
process.exit(fails ? 1 : 0)
