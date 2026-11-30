// ตรวจโครงหน้า "ตัวเลือก + ราคา" หลัง redesign: รายการลำดับ ปุ่มเลื่อน 44px และ logic เดิมยังอยู่ · รัน: node src/views/manage/manageOptionsLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageOptions.vue', import.meta.url)), 'utf8')
const script = src.slice(src.indexOf('<script setup>'), src.indexOf('</script>'))
const tpl = src.slice(src.indexOf('<template>'))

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

t('รายการกลุ่มเป็นลิสต์มีลำดับ (ol/li) แทนกริดการ์ด', () => {
  assert.match(tpl, /<ol v-else class="[^"]*divide-y/)
  assert.match(tpl, /<li\s+v-for="g in list"/)
  assert.doesNotMatch(tpl, /grid-cols-1 gap-3 md:grid-cols-2/)
})

t('เลขลำดับใช้ตำแหน่งจริงในฐานข้อมูล ไม่ใช่ลำดับหลังค้นหา', () => {
  assert.match(script, /const pos = \(g\) => db\.optionGroups\.indexOf\(g\) \+ 1/)
  assert.match(tpl, /\{\{ pos\(g\) \}\}/)
})

t('ปุ่มเลื่อนขึ้น/ลงมีขนาดอย่างน้อย 44px และมี aria-label', () => {
  assert.equal((tpl.match(/h-11 w-11/g) || []).length, 2)
  assert.match(tpl, /aria-label="เลื่อนขึ้น"/)
  assert.match(tpl, /aria-label="เลื่อนลง"/)
})

t('logic เลื่อนเดิมยังใช้ moveItem กับตำแหน่งในฐานข้อมูล', () => {
  assert.match(script, /moveItem\(db\.optionGroups, db\.optionGroups\.indexOf\(g\), dir\)/)
  assert.match(tpl, /@click="moveGroup\(g, -1\)"/)
  assert.match(tpl, /@click="moveGroup\(g, 1\)"/)
})

t('ปุ่มเลื่อนปิดที่ปลายรายการตามตำแหน่งจริง', () => {
  assert.match(tpl, /:disabled="db\.optionGroups\.indexOf\(g\) === 0"/)
  assert.match(tpl, /:disabled="db\.optionGroups\.indexOf\(g\) === db\.optionGroups\.length - 1"/)
})

t('แถวที่เพิ่งเลื่อนถูกไฮไลต์และล้างสถานะหลังเวลาสั้นๆ', () => {
  assert.match(script, /const movedId = ref\(''\)/)
  assert.match(script, /movedId\.value = g\.id/)
  assert.match(script, /setTimeout\(\(\) => \(movedId\.value = ''\), 900\)/)
  assert.match(tpl, /movedId === g\.id \? 'bg-brand-50' : ''/)
})

t('ข้อความอธิบายลำดับ และลิงก์บันเดิ้ลยังอยู่', () => {
  assert.match(tpl, /ลำดับนี้ใช้ตอนสร้างออร์เดอร์/)
  assert.match(tpl, /data-bundle-link/)
  assert.match(tpl, /to="\/admin\/settings\/bundles"/)
})

t('การกรองค้นหา/ที่ปิดใช้งาน และการไปหน้าแก้ไขไม่เปลี่ยน', () => {
  assert.match(script, /filter\(\(g\) => inactive\.value \|\| g\.active !== false\)/)
  assert.match(script, /filter\(\(g\) => !s \|\| g\.name\.toLowerCase\(\)\.includes\(s\)\)/)
  assert.match(tpl, /:to="`\/admin\/settings\/options\/\$\{g\.id\}`"/)
})

t('modal เพิ่มกลุ่มและการบันทึกเดิมยังครบ', () => {
  assert.match(script, /if \(!form\.name\.trim\(\)\) return \(error\.value = 'กรอกชื่อกลุ่ม'\)/)
  assert.match(script, /if \(!form\.appliesTo\.length\) return \(error\.value = 'เลือกอย่างน้อย 1 ประเภทสินค้า'\)/)
  assert.match(tpl, /<AppModal v-if="open" title="เพิ่มกลุ่มตัวเลือก"/)
  assert.match(tpl, /@click="save"/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
