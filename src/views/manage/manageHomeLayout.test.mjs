// ตรวจโครงหน้าตั้งค่าหลังปรับเป็นรายการ: ลิงก์ ป้ายงานค้าง ค้นหา และการกรองสิทธิ์ยังอยู่ · รัน: node src/views/manage/manageHomeLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageHome.vue', import.meta.url)), 'utf8')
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

t('กลุ่มแสดงเป็นรายการในพื้นผิวเดียว ไม่ใช้กริดการ์ด และเป็น 2 คอลัมน์บนเดสก์ท็อป', () => {
  assert.match(tpl, /<ul class="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">/)
  assert.match(tpl, /<div v-else class="gap-6 lg:columns-2">/)
  assert.doesNotMatch(tpl, /sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4/)
})

t('ไม่มีสีไอคอนแยกกลุ่มแล้ว (ใช้โทนเดียว)', () => {
  assert.doesNotMatch(tpl, /:class="g\.tone"/)
})

t('ลิงก์ทุกแถวยังไปที่ it.to และแสดงคำอธิบาย', () => {
  assert.match(tpl, /<RouterLink :to="it\.to"/)
  assert.match(tpl, /\{\{ it\.desc \}\}/)
})

t('กล่องรอให้ตรวจยังแสดงเมื่อไม่ค้นหา และลิงก์ไปงานค้าง', () => {
  assert.match(tpl, /v-if="todo\.length && !q\.trim\(\)"/)
  assert.match(tpl, /<RouterLink :to="it\.to"[^>]*>\s*<span>\{\{ it\.title \}\}<\/span>/)
})

t('ป้ายงานค้างและ aria-label ยังอยู่', () => {
  assert.match(tpl, /:aria-label="`รอตรวจ \$\{it\.badge\} รายการ`"/)
})

t('ช่องค้นหาและข้อความไม่พบยังอยู่', () => {
  assert.match(tpl, /v-model="q" type="search"/)
  assert.match(tpl, /ไม่พบการตั้งค่าที่ตรงกับ "\{\{ q \}\}"/)
})

t('logic เดิมยังอยู่: DESC, BADGE, กรองสิทธิ์ และค้นหา', () => {
  assert.match(script, /const DESC = computed\(\(\) => \(\{/)
  assert.match(script, /const BADGE = computed\(\(\) => \(\{/)
  assert.match(script, /SETTINGS_PAGES\.filter\(\(x\) => can\(x\.perm \|\| 'manage'\)\)/)
  assert.match(script, /const groups = computed\(\(\) => groupSettings\(items\.value, q\.value\)\)/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
