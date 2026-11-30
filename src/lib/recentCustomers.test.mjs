// ทดสอบลูกค้าล่าสุดสำหรับชิปในขั้นเลือกลูกค้า · รัน: node src/lib/recentCustomers.test.mjs
import assert from 'node:assert/strict'
import { recentCustomerIds } from './recentCustomers.js'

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

const customers = [
  { id: 'c1', active: true },
  { id: 'c2', active: true },
  { id: 'c3', active: true },
  { id: 'c4', active: false },
]

t('เรียงจากออร์เดอร์ล่าสุด และไม่นับลูกค้าซ้ำ', () => {
  const orders = [
    { customerId: 'c1', createdAt: '2026-11-01T10:00' },
    { customerId: 'c2', createdAt: '2026-11-20T10:00' },
    { customerId: 'c1', createdAt: '2026-11-25T10:00' },
  ]
  assert.deepEqual(recentCustomerIds(orders, customers), ['c1', 'c2'])
})

t('ข้ามลูกค้าที่ปิดใช้งานหรือไม่มีในระบบ', () => {
  const orders = [
    { customerId: 'c4', createdAt: '2026-11-30' },
    { customerId: 'ghost', createdAt: '2026-11-29' },
    { customerId: 'c3', createdAt: '2026-11-01' },
  ]
  assert.deepEqual(recentCustomerIds(orders, customers), ['c3'])
})

t('จำกัดจำนวนตาม limit และรองรับข้อมูลว่าง', () => {
  const orders = ['c1', 'c2', 'c3'].map((id, i) => ({ customerId: id, createdAt: `2026-11-0${i + 1}` }))
  assert.deepEqual(recentCustomerIds(orders, customers, 2), ['c3', 'c2'])
  assert.deepEqual(recentCustomerIds(undefined, undefined), [])
  assert.deepEqual(recentCustomerIds([{ createdAt: '2026-11-01' }], customers), [])
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
