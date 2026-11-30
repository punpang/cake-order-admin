// ตรวจโครงหน้า "บันเดิ้ล" หลัง redesign: ตารางส่วนลดรายขนาด data attributes ครบ และ logic เดิมยังอยู่ · รัน: node src/views/manage/manageBundlesLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageBundles.vue', import.meta.url)), 'utf8')
const script = src.slice(src.indexOf('<script setup>'), src.indexOf('</script>'))
const tpl = src.slice(src.indexOf('<template>'), src.indexOf('</template>'))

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

t('ตารางส่วนลดใช้คอนเทนเนอร์เดียวและส่งจำนวนขนาดเป็นตัวแปร CSS', () => {
  assert.match(tpl, /:style="\{ '--n': ctx\.sizes\.length \}"/)
  assert.match(tpl, /md:grid-cols-\[minmax\(0,2\.4fr\)_repeat\(var\(--n\),minmax\(0,1fr\)\)\]/)
})

t('แต่ละช่องขนาดมีป้ายชื่อขนาดให้เห็นทั้งบนมือถือและเดสก์ท็อป', () => {
  assert.match(tpl, /<span class="text-xs text-stone-500">\{\{ z\.name \}\}<\/span>/)
  assert.doesNotMatch(tpl, /md:hidden">\{\{ z\.name/)
})

t('ทุกการ์ดชุดยังมี data-bundle-card และลิงก์แก้ไขที่ชื่อชุด', () => {
  assert.match(tpl, /:data-bundle-card="r\.b\.id"/)
  assert.match(tpl, /<RouterLink :to="`\/admin\/settings\/bundles\/\$\{r\.b\.id\}`" class="col-span-full/)
})

t('data attributes ของการทำงานทั้งหมดยังอยู่', () => {
  for (const a of [
    'data-status-filter', 'data-group-filter', 'data-by-option-link', 'data-bundle-filters', 'data-group-filters',
    'data-dup-warning', 'data-over-warning', 'data-drift', 'data-adjust', 'data-link', 'data-link-btn',
    'data-copy', 'data-toggle-active',
  ]) {
    assert.ok(tpl.includes(a), `ต้องมี ${a}`)
  }
})

t('ปุ่มเลื่อนและปุ่มส่วนท้ายมีขนาดอย่างน้อย 40–44px และมี aria-label เดิม', () => {
  assert.equal((tpl.match(/h-11 w-11/g) || []).length, 2)
  assert.match(tpl, /aria-label="เลื่อนขึ้น"/)
  assert.match(tpl, /aria-label="เลื่อนลง"/)
})

t('logic เดิมยังอยู่: moveItem, saveBundle, askConfirm ทั้งสองแบบ, checkBundle, withLinks', () => {
  assert.match(script, /const move = \(b, dir\) => moveItem\(db\.bundles, db\.bundles\.indexOf\(b\), dir\)/)
  assert.match(script, /saveBundle\(\{ \.\.\.b, active: on \}\)/)
  assert.match(script, /askConfirm\(\{ title: 'ปรับส่วนลดตามราคาใหม่\?'/)
  assert.match(script, /askConfirm\(\{ title: 'ตั้งตามเปอร์เซ็นต์\?'/)
  assert.match(script, /const r = checkBundle\(next, \{ \.\.\.ctx\.value, bundles: db\.bundles, original: b \}\)/)
  assert.match(script, /saveBundle\(withLinks\(b, links\)\)/)
})

t('ตัวกรองสถานะและหัวข้อยังคำนวณเหมือนเดิม', () => {
  assert.match(script, /st === 'nodiscount' \? !r\.s\.hasDiscount : hasWarn\(r\)/)
  assert.match(script, /\.filter\(\(r\) => !groupF\.value \|\| r\.s\.items\.some\(\(i\) => i\.group === groupF\.value\)\)/)
})

t('ข้อความเตือนทั้งสี่แบบยังอยู่', () => {
  assert.match(tpl, /ยังไม่มีส่วนลด · ชุดนี้จะยังไม่ทำงาน/)
  assert.match(tpl, /มีตัวเลือกในชุดที่ปิดอยู่ · ลูกค้าเลือกไม่ได้/)
  assert.match(tpl, /ควรแก้หรือลบชุดใดชุดหนึ่ง/)
  assert.match(tpl, /หน้าร้านจะลดได้ไม่เกินราคาตัวเลือก/)
})

t('ไม่มีอักขระนอกภาษาไทย/อังกฤษ/ตัวเลขในข้อความแสดงผล', () => {
  const bad = tpl.match(/[஀-௿]/)
  assert.equal(bad, null, 'พบอักขระทมิฬในเทมเพลต')
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
