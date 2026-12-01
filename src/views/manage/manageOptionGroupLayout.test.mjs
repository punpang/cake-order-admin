// ตรวจโครงหน้ากลุ่มตัวเลือก (#/admin/settings/options/:id) หลัง redesign: รายการลำดับ ปุ่มเลื่อน 44px และโมดัลแบ่งเป็นหัวข้อ · รัน: node src/views/manage/manageOptionGroupLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageOptionGroup.vue', import.meta.url)), 'utf8')
const script = src.slice(src.indexOf('<script setup>'), src.indexOf('</script>'))
const tpl = src.slice(src.indexOf('<template>'))
const list = tpl.slice(tpl.indexOf('<ol class="divide-y'), tpl.indexOf('</ol>', tpl.indexOf('<ol class="divide-y')))
const modal = tpl.slice(tpl.indexOf('<AppModal v-if="oOpen"'))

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

t('รายการตัวเลือกเป็นลิสต์มีลำดับ และแต่ละแถวมีเลขตำแหน่งจริงในกลุ่ม', () => {
  assert.match(list, /<li\s+v-for="opt in options"/)
  assert.match(list, /\{\{ group\.options\.indexOf\(opt\) \+ 1 \}\}/)
  assert.doesNotMatch(tpl, /grid grid-cols-1 gap-2\.5 sm:grid-cols-2/)
})

t('ปุ่มเลื่อนขึ้น/ลงขนาด 44px และยังมี aria-label เดิม', () => {
  assert.equal((list.match(/h-11 w-11/g) || []).length, 2)
  assert.match(list, /aria-label="เลื่อนขึ้น" @click="move\(opt, -1\)"/)
  assert.match(list, /aria-label="เลื่อนลง" @click="move\(opt, 1\)"/)
})

t('การเลื่อนผ่าน moveItem เดิม และไฮไลต์แถวที่เพิ่งเลื่อนหายหลัง 900 ms', () => {
  assert.match(script, /moveItem\(group\.value\.options, group\.value\.options\.indexOf\(opt\), dir\)/)
  assert.match(script, /const movedId = ref\(''\)/)
  assert.match(script, /setTimeout\(\(\) => \(movedId\.value = ''\), 900\)/)
  assert.match(list, /movedId === opt\.id \? 'bg-brand-50' : ''/)
})

t('การลากวางและ data-option-card ยังอยู่', () => {
  for (const a of ['data-option-card', '@dragstart="dragging = opt"', '@drop.prevent="dropped(opt)"', 'draggable="true"']) {
    assert.ok(list.includes(a), `ต้องมี ${a}`)
  }
})

t('ปุ่มเปิดแก้ไขยังใช้ class เดิมที่ e2e ใช้เป็น selector', () => {
  assert.match(list, /<button type="button" class="flex min-w-0 flex-1 items-center gap-3/)
})

t('โมดัลแบ่งเป็นหัวข้อ ราคา / ใช้กับ / สูตรและการแสดงผล ตามลำดับ', () => {
  const i = (x) => modal.indexOf(x)
  assert.ok(i('>ราคา</h3>') > 0)
  assert.ok(i('>ใช้กับ</h3>') > i('>ราคา</h3>'))
  assert.ok(i('>สูตรและการแสดงผล</h3>') > i('>ใช้กับ</h3>'))
})

t('ประเภทและบริการเงินย้ายเข้าหัวข้อ "ใช้กับ" และยังซ่อนในกลุ่มหลักเหมือนเดิม', () => {
  assert.match(modal, /<template v-if="!isMain">\s*<div>\s*<div class="label">ใช้กับประเภท<\/div>/)
  assert.match(modal, /<div v-if="cashKinds\.length && !isType">/)
})

t('คำอธิบายรูปแบบราคาอยู่ใกล้ปุ่มเลือก และตารางราคาคอลัมน์แรกติดซ้าย', () => {
  assert.match(modal, /<p v-if="o\.priceType !== 'perPound'" class="-mt-2 text-xs text-stone-500">\{\{ o\.priceType === 'fixed'/)
  assert.match(modal, /<th class="sticky left-0 bg-white/)
  assert.match(modal, /<td class="sticky left-0 bg-white py-1\.5 pr-3 font-semibold/)
  assert.match(modal, /<td class="sticky left-0 bg-white py-1\.5 pr-3 whitespace-nowrap text-stone-700">\{\{ t\.name \}\}/)
})

t('ข้อความ label ที่ e2e ใช้เป็น selector ยังคงเดิม', () => {
  assert.match(modal, /ชื่อตัวเลือก/)
  assert.match(modal, /ใช้กับประเภท/)
  assert.match(modal, /ราคาต่อปอนด์ \(บาท\)/)
})

t('ปุ่มบันทึกและยกเลิกของโมดัลตัวเลือกยังอยู่และเรียก saveO เดิม', () => {
  assert.match(modal, /<button class="btn-primary flex-1 sm:flex-none" @click="saveO">บันทึก<\/button>/)
  assert.match(modal, /<button class="btn-outline flex-1 sm:flex-none" @click="oOpen = false">ยกเลิก<\/button>/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
