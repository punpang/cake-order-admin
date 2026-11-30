// ทดสอบแถวใบสั่งทำ: เสร็จเมื่อพ้นจากรายการขาด · หัวข้อที่ไม่ใช้กับรูปแบบไม่นับ · หลายชั้นรวมค่าไม่ซ้ำ
// รัน: node src/lib/orderSheet.test.mjs
import assert from 'node:assert/strict'
import { sheetRows } from './orderSheet.js'

const opt = (id, name) => ({ id, name })
const groups = [
  { id: 'g_flavor', name: 'เนื้อเค้ก', required: true, perTier: false, type: 'single', options: [opt('a', 'วานิลลา'), opt('b', 'ช็อกโกแลต')] },
  { id: 'g_border', name: 'ขอบบนเค้ก', required: true, perTier: true, type: 'single', options: [opt('x', 'คิทแคท'), opt('y', 'โอริโอ้')] },
  { id: 'g_opt', name: 'เสริม', required: false, perTier: false, type: 'single', options: [opt('z', 'ไวท์ช็อก')] },
]
const allowAll = () => () => true
const byName = (rows, n) => rows.find((r) => r.name === n)

let fails = 0
const cases = []
const t = (name, fn) => cases.push([name, fn])

t('หัวข้อที่ยังขาดในรายการ missing ไม่เสร็จ และค่าที่เลือกไว้ยังแสดง', () => {
  const rows = sheetRows({ groups, tiers: [{ selections: { g_border: 'x' } }], wholeSels: { g_flavor: 'a' }, allowFor: allowAll, missing: ['ขอบบนเค้ก'] })
  assert.equal(byName(rows, 'เนื้อเค้ก').done, true)
  assert.deepEqual(byName(rows, 'เนื้อเค้ก').values, ['วานิลลา'])
  assert.equal(byName(rows, 'ขอบบนเค้ก').done, false)
  assert.deepEqual(byName(rows, 'ขอบบนเค้ก').values, ['คิทแคท'])
})

t('หลายชั้น: ชั้นที่ขาดทำให้หัวข้อไม่เสร็จ แม้ชั้นแรกเลือกแล้ว', () => {
  const rows = sheetRows({ groups, tiers: [{ selections: { g_border: 'x' } }, { selections: {} }], wholeSels: { g_flavor: 'a' }, allowFor: allowAll, missing: ['ขอบบนเค้ก'] })
  assert.equal(byName(rows, 'ขอบบนเค้ก').done, false)
  assert.deepEqual(byName(rows, 'ขอบบนเค้ก').values, ['คิทแคท'])
})

t('หลายชั้นที่เลือกครบและค่าเหมือนกันแสดงชื่อเดียว', () => {
  const rows = sheetRows({ groups, tiers: [{ selections: { g_border: 'x' } }, { selections: { g_border: 'x' } }], wholeSels: { g_flavor: 'a' }, allowFor: allowAll, missing: [] })
  assert.equal(byName(rows, 'ขอบบนเค้ก').done, true)
  assert.deepEqual(byName(rows, 'ขอบบนเค้ก').values, ['คิทแคท'])
})

t('หัวข้อบังคับที่ไม่ใช้กับรูปแบบที่เลือกถูกตัดออกจากใบสั่ง', () => {
  const notBorder = () => (g) => g.id !== 'g_border'
  const rows = sheetRows({ groups, tiers: [{ selections: {} }], wholeSels: {}, allowFor: notBorder, missing: [] })
  assert.equal(byName(rows, 'ขอบบนเค้ก'), undefined)
  assert.ok(byName(rows, 'เนื้อเค้ก'))
})

t('หัวข้อประเภทเสร็จเมื่อมีชื่อประเภทและไม่อยู่ในรายการขาด', () => {
  const g = [{ id: 'g_type', key: 'type', name: 'ประเภท', required: true, type: 'single', options: [] }]
  const done = sheetRows({ groups: g, tiers: [], wholeSels: {}, allowFor: allowAll, missing: [], typeNames: ['เค้กครีม'] })
  const lack = sheetRows({ groups: g, tiers: [], wholeSels: {}, allowFor: allowAll, missing: ['ประเภท'], typeNames: [] })
  assert.equal(done[0].done, true)
  assert.deepEqual(done[0].values, ['เค้กครีม'])
  assert.equal(lack[0].done, false)
})

t('หัวข้อที่ไม่บังคับไม่อยู่ในใบสั่ง', () => {
  const rows = sheetRows({ groups, tiers: [{ selections: {} }], wholeSels: {}, allowFor: allowAll, missing: [] })
  assert.equal(byName(rows, 'เสริม'), undefined)
})

for (const [name, fn] of cases) {
  try { fn(); console.log(`✓ ${name}`) } catch (e) { fails++; console.log(`✗ ${name}\n  ${e.message}`) }
}
if (fails) { console.log(`✗ ไม่ผ่าน ${fails} รายการ`); process.exit(1) }
console.log(`✓ ผ่านทั้งหมด ${cases.length} รายการ`)
