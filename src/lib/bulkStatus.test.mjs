// ทดสอบการเปลี่ยนสถานะเป็นกลุ่ม · รัน: node src/lib/bulkStatus.test.mjs
import assert from 'node:assert/strict'
import { canBulkMove, runBulk } from './bulkStatus.js'

let pass = 0
const t = (name, fn) => { fn(); pass++; console.log('PASS', name) }
const allow = (...perms) => (p) => perms.includes(p)
const everyone = () => true

t('ขั้นที่ทำเป็นกลุ่มได้ตรงตามสถานะต้นทางและสิทธิ์', () => {
  assert.equal(canBulkMove({ status: 'payment_confirmed', fulfillment: 'pickup' }, 'preparing', everyone).ok, true)
  assert.equal(canBulkMove({ status: 'preparing', fulfillment: 'pickup' }, 'prepared', everyone).ok, true)
  assert.equal(canBulkMove({ status: 'prepared', fulfillment: 'delivery' }, 'ready_to_ship', everyone).ok, true)
})

t('ข้ามออร์เดอร์ที่สถานะต้นทางไม่ตรง', () => {
  const r = canBulkMove({ status: 'draft', fulfillment: 'pickup' }, 'preparing', everyone)
  assert.deepEqual(r, { ok: false, reason: 'ไม่อยู่ในขั้นก่อนหน้า' })
})

t('ไม่ให้เปลี่ยนเป็นสถานะที่ไม่อยู่ในชุดกลุ่ม (ยกเลิก/ส่งมอบ/ชำระเงิน)', () => {
  for (const target of ['cancelled', 'delivered', 'payment_confirmed', 'shipping']) {
    assert.equal(canBulkMove({ status: 'prepared', fulfillment: 'delivery' }, target, everyone).ok, false, target)
  }
})

t('ไม่มีสิทธิ์ของขั้นนั้น = ข้าม', () => {
  const r = canBulkMove({ status: 'prepared', fulfillment: 'delivery' }, 'ready_to_ship', allow('markPrepared'))
  assert.deepEqual(r, { ok: false, reason: 'ไม่มีสิทธิ์' })
})

t('พร้อมจัดส่งใช้กับงานจัดส่งเท่านั้น', () => {
  assert.deepEqual(canBulkMove({ status: 'prepared', fulfillment: 'pickup' }, 'ready_to_ship', everyone), { ok: false, reason: 'ไม่ใช่งานจัดส่ง' })
})

t('runBulk: ทำเฉพาะที่ผ่าน และนับผลสำเร็จ/ล้มเหลว/ข้าม', () => {
  const orders = [
    { id: 'a', status: 'payment_confirmed', fulfillment: 'pickup' },
    { id: 'b', status: 'payment_confirmed', fulfillment: 'pickup' },
    { id: 'c', status: 'draft', fulfillment: 'pickup' },
  ]
  const calls = []
  // b ถูกปฏิเสธจาก setStatus (สถานะไม่เปลี่ยนและคืน error)
  const fake = (o, status, text, opts) => {
    calls.push({ id: o.id, status, text, opts })
    if (o.id === 'b') return { error: 'ต้องชำระให้ครบก่อน' }
    o.status = status
  }
  const r = runBulk(orders, 'preparing', everyone, fake)
  assert.deepEqual(r.done, ['a'])
  assert.deepEqual(r.failed, [{ id: 'b', error: 'ต้องชำระให้ครบก่อน' }])
  assert.deepEqual(r.skipped, [{ id: 'c', reason: 'ไม่อยู่ในขั้นก่อนหน้า' }])
  assert.deepEqual(calls.map((c) => c.id), ['a', 'b'])
})

t('runBulk: ค่าเริ่มต้นไม่แจ้งลูกค้า (notify และ sms = false)', () => {
  const orders = [{ id: 'a', status: 'preparing', fulfillment: 'pickup' }]
  let seen = null
  runBulk(orders, 'prepared', everyone, (o, s, _t, opts) => { seen = opts; o.status = s })
  assert.deepEqual(seen, { notify: false, sms: false })
})

t('runBulk: ติ๊กแจ้งลูกค้าแล้วส่งค่าไปจริง', () => {
  const orders = [{ id: 'a', status: 'preparing', fulfillment: 'pickup' }]
  let seen = null
  runBulk(orders, 'prepared', everyone, (o, s, _t, opts) => { seen = opts; o.status = s }, { notify: true, sms: true })
  assert.deepEqual(seen, { notify: true, sms: true })
})

t('runBulk: ถือว่าไม่สำเร็จเมื่อ setStatus คืนค่าว่างและสถานะไม่เปลี่ยน', () => {
  const orders = [{ id: 'a', status: 'preparing', fulfillment: 'pickup' }]
  const r = runBulk(orders, 'prepared', everyone, () => undefined)
  assert.deepEqual(r.failed, [{ id: 'a', error: 'เปลี่ยนสถานะไม่สำเร็จ' }])
  assert.deepEqual(r.done, [])
})

t('runBulk: error ของออร์เดอร์หนึ่งไม่หยุดรายการที่เหลือ', () => {
  const orders = [
    { id: 'a', status: 'preparing', fulfillment: 'pickup' },
    { id: 'b', status: 'preparing', fulfillment: 'pickup' },
  ]
  const r = runBulk(orders, 'prepared', everyone, (o, s) => {
    if (o.id === 'a') throw new Error('บันทึกประวัติไม่ได้')
    o.status = s
  })
  assert.deepEqual(r.failed, [{ id: 'a', error: 'บันทึกประวัติไม่ได้' }])
  assert.deepEqual(r.done, ['b'])
})

console.log(`ผ่าน ${pass} กรณี`)
