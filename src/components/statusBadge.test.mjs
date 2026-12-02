// ตรวจป้ายสถานะ POS (pos_pending / pos_parked) ที่ไม่อยู่ใน STATUS หลัก · รัน: node src/components/statusBadge.test.mjs
// ไม่เพิ่มใน STATUS เพราะ STATUS ใช้เป็นชิปกรองและรายการนับในหน้าออร์เดอร์
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const consts = read('../lib/constants.js')
const badge = read('./StatusBadge.vue')
let fail = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fail++; console.log(`FAIL ${name}: ${e.message}`) } }

t('POS_STATUS มีป้ายภาษาไทยของ pos_pending และ pos_parked', () => {
  assert.match(consts, /export const POS_STATUS = \{/)
  assert.match(consts, /pos_pending: \{ label: 'รอชำระ \(หน้าร้าน\)'/)
  assert.match(consts, /pos_parked: \{ label: 'พักบิล'/)
})
t('STATUS หลักไม่ถูกเพิ่มสถานะ POS (กันชิปกรองซ้ำ)', () => {
  const block = consts.slice(consts.indexOf('export const STATUS = {'), consts.indexOf('\n}', consts.indexOf('export const STATUS = {')))
  assert.doesNotMatch(block, /pos_pending|pos_parked/)
})
t('StatusBadge ใช้ POS_STATUS เป็นค่าสำรอง', () => {
  assert.match(badge, /import \{ STATUS, POS_STATUS \} from '\.\.\/lib\/constants'/)
  assert.match(badge, /\(STATUS\[status\] \|\| POS_STATUS\[status\]\)/)
})

if (fail) { console.log(`ไม่ผ่าน ${fail} กรณี`); process.exit(1) }
console.log('ผ่านทั้งหมด')
