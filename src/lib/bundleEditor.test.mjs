// ทดสอบตัวช่วยหน้าบันเดิ้ล · รัน: node src/lib/bundleEditor.test.mjs
import assert from 'node:assert/strict'
import { autoBundleName, bahtText, bundleSummary, checkBundle, effectiveDiscount, makeDraft, percentOf, regularTotal, copyStyleTo, discountFrom, styleUsableFor, styleMissingGroups, filterBundles, similarBundles } from './bundleEditor.js'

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
  {
    id: 'g_fill', name: 'ไส้', key: 'filling', active: true,
    options: [
      { id: 'f1', name: 'ครีมชีส', active: true, priceType: 'size', sizePrices: { s1: 20, s2: 30 }, typePrices: { tA: { s1: 25 }, tZ: { s1: 0 } } },
      { id: 'f2', name: 'สตรอว์เบอร์รี', active: true, priceType: 'fixed', price: 15, typePrice: { tA: 18 } },
      { id: 'f3', name: 'ปิดอยู่', active: false, priceType: 'fixed', price: 5 },
    ],
  },
  {
    id: 'g_top', name: 'ท็อปปิ้ง', key: 'topping', active: true,
    options: [{ id: 'p1', name: 'บลูเบอร์รี', active: true, priceType: 'size', sizePrices: { s1: 10, s2: 12 }, typePrices: { tZ: { s1: 0 } } }],
  },
]
const sizes = [{ id: 's1', name: '1 ปอนด์' }, { id: 's2', name: '2 ปอนด์' }]
const types = [
  { id: 'tA', name: 'เค้กวันเกิด', active: true },
  { id: 'tB', name: 'เค้กแต่งงาน', active: true },
]
const ctx = { groups, sizes, types, styles: [], bundles: [] }
const ITEMS = [{ groupId: 'g_fill', optionId: 'f1' }, { groupId: 'g_top', optionId: 'p1' }]
const draft = (o = {}) => ({ id: null, name: '', items: ITEMS, discount: {}, types: [], typeDiscount: {}, styleDiscount: {}, styleMode: {}, active: true, ...o })

t('ราคาปกติรวม: ทุกประเภทใช้ราคากลาง · ประเภทที่ตั้งราคาแยกใช้ราคาของประเภทนั้น', () => {
  assert.equal(regularTotal(ITEMS, groups, null, 's1'), 30) // 20 + 10
  assert.equal(regularTotal(ITEMS, groups, null, 's2'), 42) // 30 + 12
  assert.equal(regularTotal(ITEMS, groups, 'tA', 's1'), 35) // 25 (แยกประเภท) + 10 (ราคากลาง)
  assert.equal(regularTotal([{ groupId: 'g_fill', optionId: 'f2' }], groups, 'tA', 's1'), 18) // ราคาคงที่แยกประเภท
  assert.equal(regularTotal([{ groupId: 'g_fill', optionId: 'f2' }], groups, null, 's1'), 15)
  assert.equal(regularTotal([], groups, null, 's1'), 0)
})

t('ส่วนลดที่ลูกค้าได้จริง: ช่องประเภทว่างใช้ส่วนลดกลาง · กรอก 0 = ไม่ลดในประเภทนั้น', () => {
  const base = draft({ discount: { s1: 20 }, typeDiscount: { tA: { s1: '' } } })
  assert.equal(effectiveDiscount(base, 'tA', 's1'), 20)
  assert.equal(effectiveDiscount(draft({ discount: { s1: 20 }, typeDiscount: { tA: { s1: 0 } } }), 'tA', 's1'), 0)
  assert.equal(effectiveDiscount(draft({ discount: { s1: 20 }, typeDiscount: { tA: { s1: 35 } } }), 'tA', 's1'), 35)
  assert.equal(effectiveDiscount(base, null, 's1'), 20)
})

t('ไม่เลือกตัวเลือกเลย = ต้องแก้ก่อนบันทึก', () => {
  const r = checkBundle(draft({ items: [] }), ctx)
  assert.ok(r.errors.some((e) => e.includes('อย่างน้อย 1')))
})

t('ลดมากกว่าราคาปกติของประเภทใดประเภทหนึ่ง = ต้องแก้ (ใช้กับทุกประเภทต้องผ่านทุกประเภท)', () => {
  // เค้กแต่งงาน 1 ปอนด์ราคาปกติ 30 · ตั้งลด 32 ทั้งชุด → ไม่ผ่าน
  const r = checkBundle(draft({ discount: { s1: 32 } }), ctx)
  assert.equal(r.errors.length, 1)
  assert.ok(r.errors[0].includes('เค้กแต่งงาน'))
})

t('ชุดที่จำกัดประเภท: ตรวจเฉพาะประเภทที่เลือก', () => {
  const r = checkBundle(draft({ types: ['tA'], discount: { s1: 32 } }), ctx) // เค้กวันเกิด = 35 ≥ 32
  assert.deepEqual(r.errors, [])
})

t('ตั้งส่วนลดแยกประเภทเกินราคาปกติของประเภทนั้น = ต้องแก้', () => {
  const r = checkBundle(draft({ discount: { s1: 10 }, typeDiscount: { tA: { s1: 40 } } }), ctx) // เค้กวันเกิด = 35
  assert.ok(r.errors.some((e) => e.includes('เค้กวันเกิด')))
})

t('ประเภทที่ปิดอยู่ไม่ถูกนำมาตรวจ (ไม่บล็อกการบันทึกโดยไม่จำเป็น)', () => {
  // เค้กปิด: ราคาปกติ 0 (tZ) · ลด 20 → ถ้านับจะผิด แต่ประเภทปิดลูกค้าสั่งไม่ได้
  const r = checkBundle(draft({ discount: { s1: 20 } }), { ...ctx, types: [...types, { id: 'tZ', name: 'เค้กปิด', active: false }] })
  assert.deepEqual(r.errors, [])
})

t('ยังไม่มีส่วนลดเลย = เตือน (บันทึกได้)', () => {
  const r = checkBundle(draft({ discount: {} }), ctx)
  assert.deepEqual(r.errors, [])
  assert.ok(r.warnings.some((w) => w.includes('ยังไม่มีส่วนลด')))
})

t('ตัวเลือกที่ปิดอยู่ในชุด = เตือน', () => {
  const r = checkBundle(draft({ items: [{ groupId: 'g_fill', optionId: 'f3' }, { groupId: 'g_top', optionId: 'p1' }], discount: { s1: 5 } }), ctx)
  assert.ok(r.warnings.some((w) => w.includes('ปิดอยู่')))
})

t('ชุดตัวเลือกเดียว และชุดที่ใช้ตัวเลือกร่วมกับชุดอื่น = ข้อมูลประกอบ', () => {
  const single = checkBundle(draft({ items: [ITEMS[0]], discount: { s1: 5 } }), ctx)
  assert.ok(single.info.some((i) => i.includes('ตัวเลือกเดียว')))
  const other = { id: 'x', name: 'ชุดอื่น', active: true, items: [ITEMS[0]] }
  const shared = checkBundle(draft({ discount: { s1: 5 } }), { ...ctx, bundles: [other] })
  assert.ok(shared.info.some((i) => i.includes('ชุดอื่น')))
  const alone = checkBundle(draft({ discount: { s1: 5 } }), { ...ctx, bundles: [{ ...other, active: false }] })
  assert.ok(!alone.info.some((i) => i.includes('ชุดอื่น')))
})

t('ร่างฟอร์ม: เติมช่องทุกประเภทและรูปแบบ · ไม่ทำให้ค่าของประเภทที่ปิดอยู่หาย', () => {
  const src = {
    id: 'b9', name: 'ทดสอบ', items: ITEMS, discount: { s1: 10 }, types: [],
    typeDiscount: { tZ: { s1: 7 } }, styleDiscount: {}, styleMode: { st1: 'own' }, active: true,
  }
  const d = makeDraft(src, [{ id: 'st1' }, { id: 'st2' }], types)
  assert.equal(d.id, 'b9')
  assert.deepEqual(d.typeDiscount.tZ, { s1: 7 })
  assert.deepEqual(d.typeDiscount.tA, {})
  assert.equal(d.styleMode.st1, 'own')
  assert.equal(d.styleMode.st2, 'central')
  assert.equal(makeDraft(null, [], types).active, true)
  assert.deepEqual(makeDraft(null, [], types).items, [])
})

t('สรุปการ์ดรายการ: ส่วนลดต่อขนาด · ขอบเขตประเภท · ชุดที่ยังไม่มีส่วนลด', () => {
  const s = bundleSummary(draft({ types: ['tA'], discount: { s1: 20 } }), ctx)
  assert.equal(s.scope, 'ใช้กับ เค้กวันเกิด')
  assert.deepEqual(s.sizes.map((z) => z.amount), [20, 0])
  assert.equal(s.hasDiscount, true)
  const none = bundleSummary(draft({ discount: {} }), ctx)
  assert.equal(none.scope, 'ใช้ได้ทุกประเภท')
  assert.equal(none.hasDiscount, false)
})

t('เปอร์เซ็นต์ของราคาปกติ: ปัดเป็นบาทเต็ม ไม่เกิน 100%', () => {
  assert.equal(percentOf(350, 10), 35)
  assert.equal(percentOf(99, 33), 33) // 32.67 → 33
  assert.equal(percentOf(0, 10), 0)
  assert.equal(percentOf(100, 150), 100)
  assert.equal(percentOf(100, ''), 0)
})

t('ชื่ออัตโนมัติและข้อความเงิน', () => {
  assert.equal(autoBundleName(ITEMS, groups), 'ครีมชีส + บลูเบอร์รี')
  assert.equal(bahtText(50), '50 ฿')
  assert.equal(bahtText(1234.5), '1,234.5 ฿')
})

t('คัดลอกราคารูปแบบตกแต่งภายในชุดเดียวกัน', () => {
  const d = { styleMode: { st1: 'own', st2: 'central' }, styleDiscount: { st1: { s1: 20, s2: 50 }, st2: {} } }
  const r = copyStyleTo(d, 'st1')
  assert.equal(r.mode, 'own')
  assert.deepEqual(r.discount, { s1: 20, s2: 50 })
  // คัดลอกแบบลึก: แก้ผลลัพธ์แล้วรูปแบบต้นทางต้องไม่เปลี่ยน
  r.discount.s1 = 999
  assert.equal(d.styleDiscount.st1.s1, 20)
  // รูปแบบต้นทางโหมดใช้ส่วนลดด้านบน = central และค่าว่าง
  assert.deepEqual(copyStyleTo(d, 'st2'), { mode: 'central', discount: {} })
  // รูปแบบที่ไม่มีข้อมูล = central และว่าง
  assert.deepEqual(copyStyleTo(d, 'missing'), { mode: 'central', discount: {} })
})

t('คัดลอกส่วนลดรายขนาดของแท็บจากชุดอื่น', () => {
  const sizes = [{ id: 's1' }, { id: 's2' }, { id: 's3' }]
  const src = { discount: { s1: 50, s2: 0 }, typeDiscount: { t1: { s1: 100, s3: '' }, t2: { s2: 200 } } }
  // แท็บทุกประเภท ใช้ส่วนลดกลาง · ค่า 0 ยังคัดลอก (0 = ไม่ลดในขนาดนั้น) · ช่องว่างไม่คัดลอก
  assert.deepEqual(discountFrom(src, 'all', sizes), { s1: 50, s2: 0 })
  // แท็บประเภท ใช้ส่วนลดของประเภทนั้น
  assert.deepEqual(discountFrom(src, 't1', sizes), { s1: 100 })
  assert.deepEqual(discountFrom(src, 't2', sizes), { s2: 200 })
  // ประเภทที่ชุดต้นทางไม่มีค่า = ว่าง
  assert.deepEqual(discountFrom(src, 't3', sizes), {})
  // ไม่มีชุดต้นทาง = ว่าง
  assert.deepEqual(discountFrom(null, 'all', sizes), {})
})

t('รูปแบบตกแต่งใช้กับชุดตามหัวข้อที่เปิดไว้', () => {
  const b = { items: [{ groupId: 'gA', optionId: 'o1' }, { groupId: 'gB', optionId: 'o2' }] }
  // ไม่จำกัดหัวข้อ = ใช้ได้ทุกชุด
  assert.equal(styleUsableFor({ groups: [] }, b), true)
  assert.equal(styleUsableFor({}, b), true)
  // ทุกหัวข้อของชุดเปิดไว้ = ใช้ได้
  assert.equal(styleUsableFor({ groups: ['gA', 'gB', 'gC'] }, b), true)
  // มีหัวข้อหนึ่งของชุดที่ปิดอยู่ = ใช้ไม่ได้ และบอกหัวข้อที่ขาด
  assert.equal(styleUsableFor({ groups: ['gA'] }, b), false)
  assert.deepEqual(styleMissingGroups({ groups: ['gA'] }, b), ['gB'])
  assert.deepEqual(styleMissingGroups({ groups: [] }, b), [])
  // ชุดที่ยังไม่มีตัวเลือก = ใช้ได้
  assert.equal(styleUsableFor({ groups: ['gA'] }, { items: [] }), true)
})

t('ค้นหาชุดต้นทาง: ตรงกับชื่อชุดหรือชื่อตัวเลือก ไม่สนตัวพิมพ์ · คำค้นว่างคืนทุกชุด', () => {
  const groups = [
    { id: 'g1', options: [{ id: 'o1', name: 'แยม' }] },
    { id: 'g2', options: [{ id: 'o2', name: 'Chocolate' }] },
  ]
  const bs = [
    { id: 'a', name: 'ชุดหนึ่ง', items: [{ groupId: 'g1', optionId: 'o1' }] },
    { id: 'b', name: 'ชุดสอง', items: [{ groupId: 'g2', optionId: 'o2' }] },
  ]
  assert.deepEqual(filterBundles(bs, '  ').map((b) => b.id), ['a', 'b'])
  assert.deepEqual(filterBundles(bs, 'ชุดหนึ่ง', groups).map((b) => b.id), ['a'])
  assert.deepEqual(filterBundles(bs, 'CHOCO', groups).map((b) => b.id), ['b'])
  assert.deepEqual(filterBundles(bs, 'ไม่มี', groups), [])
})

t('ชุดคล้ายกัน: เรียงตามความคล้าย ไม่รวมชุดตัวเอง และตัดชุดที่ไม่มีตัวเลือกตรงกัน', () => {
  const it = (...ids) => ids.map((o) => ({ groupId: 'g', optionId: o }))
  const bs = [
    { id: 'self', name: 'เรา', items: it('x', 'y') },
    { id: 'half', name: 'ครึ่ง', items: it('x', 'z') },
    { id: 'same', name: 'เหมือน', items: it('y', 'x') },
    { id: 'none', name: 'ไม่เกี่ยว', items: it('q') },
  ]
  const out = similarBundles(it('x', 'y'), bs, 'self')
  assert.deepEqual(out.map((s) => s.bundle.id), ['same', 'half'])
  assert.equal(out[0].shared, 2)
  assert.equal(similarBundles([], bs).length, 0)
  assert.equal(similarBundles(it('x', 'y'), bs, 'self', 1).length, 1)
})

console.log(fail ? `${fail} FAILED` : 'ALL PASS')
process.exit(fail ? 1 : 0)
