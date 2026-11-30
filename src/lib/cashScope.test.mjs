// ทดสอบขอบเขตการใช้บริการเกี่ยวกับเงิน (ตามประเภทและตัวเลือกย่อย) · รัน: node src/lib/cashScope.test.mjs
import assert from 'node:assert/strict'
import { scopeOf, cakeOptionIds, scopeAllows, pruneScope } from './cashService.js'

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

t('ขอบเขตว่างทั้งคู่ = ใช้ได้ทุกเค้ก', () => {
  assert.equal(scopeAllows(scopeOf(undefined), { typeId: 't9', selections: {} }), true)
  assert.equal(scopeAllows(scopeOf({ types: [], options: [] }), { typeId: null, selections: {} }), true)
})

t('ขอบเขตตามประเภท: ตรงได้ ไม่ตรงไม่ได้ และเค้กไม่มีประเภทไม่ได้', () => {
  const s = scopeOf({ types: ['t1'], options: [] })
  assert.equal(scopeAllows(s, { typeId: 't1', selections: {} }), true)
  assert.equal(scopeAllows(s, { typeId: 't2', selections: {} }), false)
  assert.equal(scopeAllows(s, { typeId: null, selections: {} }), false)
})

t('ขอบเขตตามตัวเลือกย่อย: เค้กที่เลือกตัวเลือกนั้นผ่าน', () => {
  const s = scopeOf({ types: [], options: ['o9'] })
  assert.equal(scopeAllows(s, { typeId: 't1', selections: { g1: 'o9' } }), true)
  assert.equal(scopeAllows(s, { typeId: 't1', selections: { g1: 'o1' } }), false)
})

t('เค้กหลายชั้น: นับตัวเลือกจากทุกชั้น ไม่ใช่เฉพาะชั้นแรก', () => {
  const cake = { typeId: 't1', selections: {}, tiers: [{ selections: {} }, { selections: { g2: 'o9' } }] }
  assert.equal(scopeAllows(scopeOf({ types: [], options: ['o9'] }), cake), true)
})

t('ค่าข้อความที่ตรงกับ id ตัวเลือก ยังนับได้ตามโค้ด (บันทึกพฤติกรรมไว้)', () => {
  const cake = { typeId: 't1', selections: { g_text: 'o9' } }
  assert.deepEqual(cakeOptionIds(cake), ['o9'])
})

t('cakeOptionIds รองรับค่าอาร์เรย์และข้ามค่าที่ไม่ใช่ข้อความ', () => {
  const cake = { selections: { g1: ['a', 'b'], g2: null, g3: 42 }, tiers: [{ selections: { g4: 'c' } }] }
  assert.deepEqual(cakeOptionIds(cake).sort(), ['a', 'b', 'c'])
  assert.deepEqual(cakeOptionIds(undefined), [])
})

t('scopeOf ทำความสะอาดค่าที่เสียรูป', () => {
  assert.deepEqual(scopeOf({ types: 'x', options: null }), { types: [], options: [] })
  assert.deepEqual(scopeOf({ types: ['t1', 't1', ''], options: [42, 'o1'] }), { types: ['t1'], options: ['o1'] })
  assert.deepEqual(scopeOf(undefined), { types: [], options: [] })
})

t('pruneScope ตัด id ที่ประเภทหรือตัวเลือกถูกลบไปแล้วออก', () => {
  const s = { types: ['t1', 'gone'], options: ['o1', 'ghost'] }
  assert.deepEqual(pruneScope(s, ['t1', 't2'], ['o1']), { types: ['t1'], options: ['o1'] })
})
t('pruneScope: ถ้า id ที่เหลือหมด ขอบเขตกลายเป็นทุกเค้ก (ไม่ทำให้บริการหายเอง)', () => {
  assert.deepEqual(pruneScope({ types: ['gone'], options: [] }, ['t1'], ['o1']), { types: [], options: [] })
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
