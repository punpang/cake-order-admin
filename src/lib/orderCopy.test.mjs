// ทดสอบการคัดลอกรายการสั่งซ้ำ (src/lib/orderCopy.js): ตัดโปรแถม/บริการที่ระบบสร้าง · ไม่ใช้ข้อมูลอ้างอิงร่วม
// รัน: node src/lib/orderCopy.test.mjs
import assert from 'node:assert/strict'
import { reorderItemsFrom, isGeneratedLine } from './orderCopy.js'

const cake = { id: 'i1', kind: 'cake', name: 'เค้กส้ม 1 ปอนด์', qty: 2, note: 'ไม่หวาน', images: ['a.jpg'], selections: { size: 's1' }, tiers: [{ n: 1 }] }
const gift = { id: 'g1', name: 'ของแถม', qty: 1, promoGift: true }
const svc = { id: 'svc-hold-i1', name: 'บริการ', qty: 1, forItem: 'i1' }
const order = { id: 'o1', items: [cake, gift, svc] }

let fails = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }

t('คัดลอกเฉพาะสินค้าจริง ตัดโปรแถมและบริการที่ระบบสร้าง', () => {
  const r = reorderItemsFrom(order)
  assert.equal(r.length, 1)
  assert.equal(r[0].id, 'i1')
  assert.equal(r[0].qty, 2)
  assert.equal(r[0].note, 'ไม่หวาน')
})

t('ไม่ใช้ร่วมอ็อบเจกต์กับออเดอร์เดิม (แก้ของใหม่ไม่กระทบของเดิม)', () => {
  const [copy] = reorderItemsFrom(order)
  copy.images.push('b.jpg')
  copy.selections.size = 's2'
  copy.tiers[0].n = 9
  assert.deepEqual(cake.images, ['a.jpg'])
  assert.equal(cake.selections.size, 's1')
  assert.equal(cake.tiers[0].n, 1)
})

t('ออเดอร์ว่างหรือไม่มีรายการคืนอาร์เรย์ว่าง', () => {
  assert.deepEqual(reorderItemsFrom(null), [])
  assert.deepEqual(reorderItemsFrom({ items: [] }), [])
})

t('isGeneratedLine จับเฉพาะรายการที่ระบบสร้าง', () => {
  assert.equal(isGeneratedLine(cake), false)
  assert.equal(isGeneratedLine(gift), true)
  assert.equal(isGeneratedLine(svc), true)
})

console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
process.exit(fails ? 1 : 0)
