// ทดสอบการแปลงแถวของเสียกับตาราง punpang_waste (src/lib/wasteSync.js) ไม่แตะฐานข้อมูลจริง
// รัน: node src/lib/wasteSync.test.mjs
import assert from 'node:assert/strict'
import { wasteToRow, rowToWaste } from './wasteSync.js'

let fails = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }
const entry = { ingredientId: 'm1', name: 'เนย', unit: 'g', qty: 120, reason: 'หมดอายุ', cost: 60, by: 'ครัว', wasteDate: '2026-12-03' }

t('แปลงเป็นแถวโดยย้าย wasteDate ไปคอลัมน์ waste_date', () => {
  const row = wasteToRow('w1', entry)
  assert.equal(row.id, 'w1')
  assert.equal(row.waste_date, '2026-12-03')
  assert.equal('wasteDate' in row.data, false)
  assert.equal(row.data.cost, 60)
})

t('แปลงกลับได้ข้อมูลเดิม (ไปกลับไม่เสียข้อมูล)', () => {
  const back = rowToWaste({ id: 'w1', ...wasteToRow('w1', entry), created_at: '2026-12-03T01:00:00Z' })
  assert.equal(back.wasteDate, '2026-12-03')
  assert.equal(back.qty, 120)
  assert.equal(back.reason, 'หมดอายุ')
  assert.equal(back.createdAt, '2026-12-03T01:00:00Z')
})

console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
process.exit(fails ? 1 : 0)
