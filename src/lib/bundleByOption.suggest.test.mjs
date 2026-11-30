// ทดสอบราคาแนะนำจากชุดที่ใกล้เคียง (หน้าบันเดิ้ลตามตัวเลือก) · รัน: node src/lib/bundleByOption.suggest.test.mjs
import assert from 'node:assert/strict'
import { similarSuggest, suggestedSales } from './bundleByOption.js'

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

// ราคาตัวเลือกละ 50 บาทในขนาดเดียว → ชุด 2 อย่าง = 100 · 3 อย่าง = 150
const G = 'g_top'
const opt = (id) => ({ id, name: id, active: true, priceType: 'size', sizePrices: { s1: 50 } })
const groups = [{ id: G, name: 'ขอบบน', key: 'topping', active: true, options: ['cherry', 'kit', 'oreo', 'beng'].map(opt) }]
const sizes = [{ id: 's1', name: '1 ปอนด์' }]
const A = { groupId: G, optionId: 'cherry' }
const B = { groupId: G, optionId: 'kit' }
const D = { groupId: G, optionId: 'oreo' }
const mk = (id, items, s1 = 0, extra = {}) => ({ id, name: id, items, discount: s1 ? { s1 } : {}, types: [], typeDiscount: {}, styleDiscount: {}, styleMode: {}, active: true, ...extra })
const ctx = (bundles) => ({ groups, sizes, bundles, types: [], allTypeIds: [] })

t('ใช้ค่ากลางของชุดที่มีจำนวนตัวเลือกเท่ากันและใกล้เคียง', () => {
  const target = mk('t', [B, A])
  const o1 = mk('o1', [B, D], 20) // 20%
  const o2 = mk('o2', [A, D], 30) // 30%
  const s = similarSuggest(target, ctx([target, o1, o2]))
  assert.equal(s.status, 'ok')
  assert.equal(s.pct, 25)
  assert.equal(s.count, 2)
  assert.equal(s.same, true)
})

t('ชุดจำนวนตัวเลือกต่างไป 1 ใช้ได้ แต่ชุดที่จำนวนเท่ากันได้ความสำคัญก่อน', () => {
  const target = mk('t', [B, A])
  const o1 = mk('o1', [B, D], 20) // 20% จำนวนเท่ากัน
  const o2 = mk('o2', [A, D], 30) // 30% จำนวนเท่ากัน
  const big = mk('big', [B, A, D], 60) // 40% จำนวนต่างไป 1 ไม่ควรถูกนับ
  const s = similarSuggest(target, ctx([target, o1, o2, big]))
  assert.equal(s.pct, 25)
  assert.equal(s.count, 2)
})

t('ไม่มีชุดที่จำนวนเท่ากัน ใช้ชุดที่จำนวนต่างไป 1 ได้', () => {
  const target = mk('t', [B, A, D])
  const o1 = mk('o1', [B, D], 20) // 20% (ชุดย่อยของชุดนี้)
  const o2 = mk('o2', [A, D], 10) // 10% (ชุดย่อยของชุดนี้)
  const s = similarSuggest(target, ctx([target, o1, o2]))
  assert.equal(s.same, false)
  // ค่ากลาง 15% ต่ำกว่าชุดย่อย 20% จึงถูกดันขึ้นเป็น 25% ให้ชุดใหญ่ลดมากกว่าชุดย่อย
  assert.equal(s.pct, 25)
  assert.equal(s.status, 'adjusted')
  assert.equal(s.count, 2)
})

t('ไม่มีชุดใกล้เคียงเลย ใช้เกณฑ์พื้นฐานและบอกว่า fallback', () => {
  const target = mk('t', [B, A])
  const far = mk('far', [D, { groupId: G, optionId: 'beng' }], 50) // ไม่มีตัวเลือกร่วม
  const s = similarSuggest(target, ctx([target, far]))
  assert.equal(s.status, 'fallback')
  assert.equal(s.count, 0)
  assert.equal(s.pct, 10) // 2 อย่าง = 10%
})

t('ไม่นับชุดตัวเอง และชุดที่ปิดใช้งาน', () => {
  const target = mk('t', [B, A], 40) // ชุดตัวเองมีส่วนลด 40% ต้องไม่ถูกนับ
  const o1 = mk('o1', [B, D], 20)
  const off = mk('off', [A, D], 90, { active: false })
  const s = similarSuggest(target, ctx([target, o1, off]))
  assert.equal(s.pct, 20)
  assert.equal(s.count, 1)
})

t('ค่ากลางที่สูงเกินเพดานถูกปรับลงเข้าช่วงที่ไม่ชนชุดอื่น', () => {
  const target = mk('t', [B, A])
  const o1 = mk('o1', [B, D], 90) // 90%
  const o2 = mk('o2', [A, D], 90)
  const s = similarSuggest(target, ctx([target, o1, o2]))
  assert.equal(s.status, 'adjusted')
  assert.equal(s.pct, s.ceiling)
  assert.ok(s.pct < 90)
})

t('ชุดย่อยลดสูงเกินจนชุดนี้ตั้งราคาไม่ได้ ไม่แนะนำ (conflict)', () => {
  const target = mk('t', [B, A, D])
  const o2 = mk('o2', [A, D], 30) // 30% ชุดย่อยสูงเกินจนไม่มีที่ให้ชุดนี้อยู่
  const s = similarSuggest(target, ctx([target, o2]))
  assert.equal(s.status, 'conflict')
  assert.equal(s.pct, 0)
})

t('ขอบเขตว่างเปล่า (ชุดย่อยสูงกว่าเพดานของชุดนี้) ไม่แนะนำราคา', () => {
  // ตัวเลือก a = 50 บาท, c และ e = 1 บาท · เป้าหมาย [a,c,e] = 52 บาท
  // ชุดย่อย [a,c] ลด 10 บาท (≈20%) ทำให้ชุดนี้ต้องลดมากกว่า 25% แต่เพดานของชุดย่อย [a] จำกัดไว้ที่ 20%
  const g2 = [{ id: 'g', name: 'x', key: 'topping', active: true, options: ['a', 'c', 'e'].map((id) => ({ id, name: id, active: true, priceType: 'size', sizePrices: { s1: id === 'a' ? 50 : 1 } })) }]
  const A2 = { groupId: 'g', optionId: 'a' }
  const C2 = { groupId: 'g', optionId: 'c' }
  const E2 = { groupId: 'g', optionId: 'e' }
  const target = mk('t', [A2, C2, E2])
  const pair = mk('pair', [A2, C2], 10)
  const single = mk('single', [A2], 10)
  const s = similarSuggest(target, { groups: g2, sizes, bundles: [target, pair, single], types: [], allTypes: [], allTypeIds: [] })
  assert.equal(s.status, 'conflict')
  assert.equal(s.pct, 0)
})

t('suggestedSales คิดราคาขายจากราคาปกติและเปอร์เซ็นต์ และข้ามช่องที่ไม่มีราคาปกติ', () => {
  assert.equal(suggestedSales({ regular: 100 }, 25), 75)
  assert.equal(suggestedSales({ regular: 0 }, 25), null)
  assert.equal(suggestedSales(undefined, 25), null)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
