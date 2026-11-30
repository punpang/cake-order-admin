// ยืนยันกติกา allow ของตัวเลือก: ฝั่งเดียวมีผลสองทาง และหลายข้อจำกัดใช้ผลลัพธ์ร่วม · รัน: node src/lib/allowEverywhere.test.mjs
import assert from 'node:assert/strict'
import { allowedBy } from './pricing.js'

let fail = 0
const t = (name, fn) => {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (e) {
    fail++
    console.log(`FAIL ${name}: ${e.message}`)
  }
}

const opt = (id, extra = {}) => ({ id, name: id, active: true, ...extra })
const mkGroups = (A, B) => [{ id: 'A', options: A }, { id: 'B', options: B }]
const gB = { id: 'B' }
// ตรวจด้วยออบเจ็กต์ตัวเลือกจริงในกลุ่ม (เหมือนที่ ItemEditor ส่งเข้ามา) เพราะกติกาอ่าน allow ของตัวเลือกที่ถูกตรวจด้วย
const oB = (groups, id) => groups[1].options.find((x) => x.id === id)

t('ตัวเลือก x ไม่มี allow: ทุกตัวเลือกในกลุ่ม B ใช้ได้', () => {
  const groups = mkGroups([opt('x')], [opt('o1'), opt('o2')])
  assert.equal(allowedBy(groups, { A: 'x' })(gB, oB(groups, 'o2')), true)
})

t('x จำกัด B ให้เหลือ o1: o1 ใช้ได้ o2 ใช้ไม่ได้', () => {
  const groups = mkGroups([opt('x', { allow: { B: ['o1'] } })], [opt('o1'), opt('o2')])
  assert.equal(allowedBy(groups, { A: 'x' })(gB, oB(groups, 'o1')), true)
  assert.equal(allowedBy(groups, { A: 'x' })(gB, oB(groups, 'o2')), false)
})

t('กติกาสองทาง: o1 จำกัด A ให้เหลือ y → เลือก x แล้ว o1 ใช้ไม่ได้', () => {
  const groups = mkGroups([opt('x'), opt('y')], [opt('o1', { allow: { A: ['y'] } })])
  assert.equal(allowedBy(groups, { A: 'x' })(gB, oB(groups, 'o1')), false)
  assert.equal(allowedBy(groups, { A: 'y' })(gB, oB(groups, 'o1')), true)
})

t('หลายข้อจำกัดพร้อมกัน: ใช้ผลลัพธ์ร่วม (ผ่านทุกข้อ)', () => {
  const groups = mkGroups([opt('x', { allow: { B: ['o1'] } }), opt('y', { allow: { B: ['o2'] } })], [opt('o1'), opt('o2')])
  const ok = allowedBy(groups, { A: ['x', 'y'] })
  assert.equal(ok(gB, oB(groups, 'o1')), false)
  assert.equal(ok(gB, oB(groups, 'o2')), false)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
