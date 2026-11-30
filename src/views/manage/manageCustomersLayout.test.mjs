// ตรวจโครงหน้าลูกค้าหลังปรับเป็นรายการอักษร: สรุปอยู่บนสุดของโมดัล ส่วนสำคัญยังอยู่ และ logic เดิมไม่เปลี่ยน · รัน: node src/views/manage/manageCustomersLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageCustomers.vue', import.meta.url)), 'utf8')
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

t('รายการจัดกลุ่มตามอักษรตัวแรกและไม่ใช้กริดการ์ดเดิม', () => {
  assert.match(script, /const groups = computed\(\(\) => \{/)
  assert.match(script, /\(c\.name \|\| ''\)\.trim\(\)\.charAt\(0\)\.toUpperCase\(\) \|\| '#'/)
  assert.match(tpl, /<section v-for="g in groups" :key="g\.key"/)
  assert.doesNotMatch(tpl, /grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3/)
})

t('แถวลูกค้าเป็นปุ่มที่เปิดโมดัลแก้ไขและแสดงจำนวนออร์เดอร์', () => {
  assert.match(tpl, /<button type="button" class="flex min-h-14 w-full[^"]*" :class="c\.active === false \? 'opacity-60' : ''" @click="edit\(c\)">/)
  assert.match(tpl, /\{\{ customerOrderCount\(c\.id\) \}\} ออร์เดอร์/)
})

t('ค้นหา สแกนสมาชิก และสวิตช์ที่ปิดใช้งานยังอยู่', () => {
  assert.match(script, /watch\(\[q, \(\) => db\.customers\.length\], \(\[v\]\) => \{ remoteCustomerSearch\(v\); const c = resolveMemberScan\(v, db\.customers\)/)
  assert.match(script, /const list = computed\(\(\) => \{/)
  assert.match(tpl, /v-model:inactive="inactive"/)
  assert.match(tpl, /search-placeholder="ค้นหา ชื่อ \/ เบอร์"/)
})

t('โหมดโหลดเฉพาะที่ใช้และป้ายเตือนยังอยู่', () => {
  assert.match(tpl, /v-if="customerScale\.lazy && !pageDone"/)
  assert.match(tpl, /โหลดลูกค้าเพิ่ม \(เรียงตามชื่อ\)/)
  assert.match(tpl, /ใกล้เกณฑ์ที่ควรเปิด/)
})

t('สรุปลูกค้า (ยอดซื้อรวม ออร์เดอร์ คะแนน) อยู่บนสุดของโมดัล ก่อนช่องชื่อ', () => {
  const sum = tpl.indexOf('aria-label="สรุปลูกค้า"')
  const name = tpl.indexOf('<label class="label">ชื่อ')
  assert.ok(sum > 0 && name > sum, 'สรุปต้องอยู่ก่อนช่องชื่อ')
  assert.match(tpl, /ยอดซื้อรวม/)
  assert.match(tpl, /aria-label="คะแนนคงเหลือ"/)
})

t('ส่วนสำคัญของโมดัลยังครบ', () => {
  for (const s of [
    'PhoneInput v-model="form.phone"',
    'ช่องทางแจ้งเตือนลูกค้านี้',
    'NotifyChannelPicker',
    'สถานที่จัดส่งที่จำไว้',
    'PIN สำหรับเข้าบัญชีลูกค้า',
    'resetCustomerPin',
    'convertPoints',
    'openAdj',
    'ข้อมูลออกใบกำกับภาษี (ไม่บังคับ)',
    'TaxAddressField',
    'ประวัติออร์เดอร์',
    'AppSwitch v-model="form.promoOptIn"',
    'AppSwitch v-model="form.active"',
    'วันเกิดที่เคยสั่ง',
    'AppModal v-if="leg.open"',
    'AppModal v-if="adj.open"',
    'AppModal v-if="pl.open"',
  ]) {
    assert.ok(tpl.includes(s), `ต้องมี ${s}`)
  }
})

t('ฟังก์ชันบันทึกและยืนยันเดิมไม่เปลี่ยน', () => {
  assert.match(script, /if \(!\(await confirmDeactivate\(db\.customers, form, form\.name\)\)\) return/)
  assert.match(script, /const r = saveCustomer\(\{ \.\.\.form \}\)/)
  assert.match(script, /if \(!phoneValid\(form\.phone\)\) return \(error\.value = 'กรอกเบอร์โทรให้ถูกต้อง \(บังคับ\)'\)/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
