// ทดสอบการตรวจความขัดแย้งของ allow (ไม่เหลือตัวเลือกย่อยให้เลือก) · รัน: node src/lib/optionAllow.test.mjs
import assert from 'node:assert/strict'
import { allowConflict } from './optionAllow.js'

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

const groups = [
  { id: 'A', name: 'กลุ่มเอ', options: [{ id: 'a1' }, { id: 'a2' }] },
  { id: 'B', name: 'กลุ่มบี', options: [{ id: 'b1' }, { id: 'b2', active: false }] },
]

t('ไม่มี allow = ไม่ขัดแย้ง', () => assert.equal(allowConflict(groups, 'A', { allow: {} }), ''))
t('จำกัดให้เหลือตัวเลือกที่เปิดอยู่อย่างน้อยหนึ่งตัว = ไม่ขัดแย้ง', () => assert.equal(allowConflict(groups, 'A', { allow: { B: ['b1'] } }), ''))
t('จำกัดจนเหลือแต่ตัวเลือกที่ปิดอยู่ = ขัดแย้ง', () => assert.match(allowConflict(groups, 'A', { allow: { B: ['b2'] } }), /กลุ่มบี/))
t('id ที่ถูกลบถูกข้าม: เหลือ id ที่ไม่มี = ขัดแย้ง', () => assert.match(allowConflict(groups, 'A', { allow: { B: ['gone'] } }), /กลุ่มบี/))
t('กลุ่มของตัวเลือกเอง (ownGroupId) ไม่ถูกตรวจ', () => assert.equal(allowConflict(groups, 'A', { allow: { A: [] } }), ''))

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
