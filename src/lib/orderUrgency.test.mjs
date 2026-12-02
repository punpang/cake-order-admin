// ทดสอบป้ายความเร่งด่วนของออร์เดอร์ (src/lib/orderUrgency.js) · รัน: node src/lib/orderUrgency.test.mjs
import assert from 'node:assert/strict'
import { urgencyOf, isOpenOrder, bangkokToday, inTodayView } from './orderUrgency.js'

let fail = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fail++; console.log(`FAIL ${name}: ${e.message}`) } }
const order = (o = {}) => ({ id: 'o1', channel: null, status: 'order_confirmed', pickupAt: '2026-12-10T10:00', ...o })
const TODAY = '2026-12-10'

t('วันนัดรับผ่านไปแล้วและยังไม่ปิด → เลยกำหนด', () => {
  assert.deepEqual(urgencyOf(order({ pickupAt: '2026-12-09T15:00' }), TODAY), { level: 'overdue', label: 'เลยกำหนด' })
})
t('วันนัดรับเป็นวันนี้ → วันนี้ (ไม่ว่าเวลาใด)', () => {
  assert.equal(urgencyOf(order({ pickupAt: '2026-12-10T08:00' }), TODAY).level, 'today')
  assert.equal(urgencyOf(order({ pickupAt: '2026-12-10T23:30' }), TODAY).level, 'today')
})
t('วันนัดรับพรุ่งนี้ → พรุ่งนี้', () => {
  assert.equal(urgencyOf(order({ pickupAt: '2026-12-11T09:00' }), TODAY).level, 'tomorrow')
})
t('ไกลกว่าพรุ่งนี้ → ไม่มีป้าย', () => {
  assert.equal(urgencyOf(order({ pickupAt: '2026-12-12T09:00' }), TODAY), null)
})
t('ออร์เดอร์ปิดแล้ว/ยกเลิก/ร่าง/บิล POS → ไม่มีป้าย', () => {
  for (const status of ['delivered', 'cancelled', 'draft']) assert.equal(urgencyOf(order({ status, pickupAt: '2026-12-01T10:00' }), TODAY), null, status)
  assert.equal(urgencyOf(order({ channel: 'pos', status: 'pos_pending', pickupAt: '2026-12-01T10:00' }), TODAY), null)
})
t('ข้ามเที่ยงคืนตามเวลาไทย: เวลา 00:30 น. วันที่ 11 ยังเป็นวันที่ 10 ตามปฏิทินนัดรับ', () => {
  assert.equal(urgencyOf(order({ pickupAt: '2026-12-10T00:30' }), TODAY).level, 'today')
})
t('isOpenOrder: เปิดอยู่เฉพาะสถานะที่ยังไม่จบและไม่ใช่บิล POS', () => {
  assert.equal(isOpenOrder(order()), true)
  assert.equal(isOpenOrder(order({ status: 'delivered' })), false)
  assert.equal(isOpenOrder(order({ channel: 'pos' })), false)
})
t('bangkokToday: คืนรูปแบบ YYYY-MM-DD', () => {
  assert.match(bangkokToday(new Date('2026-12-09T18:00:00Z')), /^2026-12-10$/) // 18:00 UTC = 01:00 น. วันที่ 10 ตามเวลาไทย
})

t('ค่าเริ่มต้นหน้ารายการ: นัดรับวันนี้ทุกสถานะ + ออร์เดอร์เปิดที่เลยกำหนด (ไม่รวมที่ปิดแล้วจากวันก่อน)', () => {
  assert.equal(inTodayView(order({ pickupAt: '2026-12-10T09:00', status: 'delivered' }), TODAY), true)
  assert.equal(inTodayView(order({ pickupAt: '2026-12-09T15:00', status: 'order_confirmed' }), TODAY), true)
  assert.equal(inTodayView(order({ pickupAt: '2026-12-09T15:00', status: 'delivered' }), TODAY), false)
  assert.equal(inTodayView(order({ pickupAt: '2026-12-11T09:00', status: 'order_confirmed' }), TODAY), false)
  assert.equal(inTodayView(order({ channel: 'pos', pickupAt: '2026-12-09T15:00', status: 'pos_pending' }), TODAY), false)
})

if (fail) { console.log(`ไม่ผ่าน ${fail} กรณี`); process.exit(1) }
console.log('ผ่านทั้งหมด')
