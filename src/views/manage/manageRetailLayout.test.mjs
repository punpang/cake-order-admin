// ตรวจโครงหน้าสินค้า (#/admin/settings/retail) หลัง redesign: รายการแถวเดียว ปุ่มสต็อก/เลื่อน 44px หัวข้อในโมดัล และข้อความ/id ที่ e2e ใช้ยังคงเดิม · รัน: node src/views/manage/manageRetailLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageRetail.vue', import.meta.url)), 'utf8')
const tpl = src.slice(src.indexOf('<template>'))
const list = tpl.slice(tpl.indexOf('<ul class="card divide-y'), tpl.indexOf('</ul>', tpl.indexOf('<ul class="card divide-y')))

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

t('รายการสินค้าเป็นแถวเดียว ไม่ใช้กริดการ์ด และชื่อไม่ถูกตัดด้วย truncate', () => {
  assert.match(tpl, /<ul class="card divide-y divide-stone-200 overflow-hidden p-0" aria-label="รายการสินค้า">/)
  assert.doesNotMatch(tpl, /grid grid-cols-1 gap-2\.5 sm:grid-cols-2 xl:grid-cols-3/)
  assert.match(list, /<span class="font-medium break-words text-stone-900">\{\{ x\.name \}\}<\/span>/)
})

t('ป้ายหน้าร้านเว็บย้ายเป็นข้อความรอง ป้ายปักหมุดและซ่อนใน POS ยังอยู่', () => {
  assert.match(list, /<template v-if="x\.showOnStore"> · หน้าร้านเว็บ<\/template>/)
  assert.match(list, /v-if="x\.pinned"/)
  assert.match(list, /v-if="x\.showInPos === false"/)
})

t('ปุ่มสต็อกสูง 44px และคง aria/ข้อความ "สต็อก" เดิม', () => {
  assert.match(list, /<button v-if="x\.stock != null" type="button" class="btn-soft h-11 shrink-0 px-3 text-sm" @click="stockOpen = x; stockAdd = ''">/)
})

t('ปุ่มเลื่อนตัวเลือกสินค้า 44px และยังเรียก moveItem เดิม', () => {
  assert.equal((tpl.match(/h-11 w-11 items-center justify-center rounded-md/g) || []).length, 2)
  assert.match(tpl, /aria-label="เลื่อนขึ้น" @click="moveItem\(db\.posModifiers, i, -1\)"/)
  assert.match(tpl, /aria-label="เลื่อนลง" @click="moveItem\(db\.posModifiers, i, 1\)"/)
})

t('โมดัลสินค้ามีหัวข้อ ข้อมูลหลัก / ตัวเลือกและสูตร / การแสดงผล', () => {
  assert.match(tpl, /<h3 class="break-after-avoid text-sm font-semibold text-stone-900">ข้อมูลหลัก<\/h3>/)
  assert.match(tpl, /<h3 class="break-after-avoid mb-2 text-sm font-semibold text-stone-900">ตัวเลือกและสูตร<\/h3>/)
  assert.match(tpl, /<h3 class="break-after-avoid text-sm font-semibold text-stone-900">การแสดงผล<\/h3>/)
})

t('id, label และปุ่มที่ e2e ใช้ในหน้าสินค้ายังคงเดิม', () => {
  for (const a of ['id="retail-cat-new"', 'id="rt-weight"', 'id="rt-dimw"', 'id="rt-diml"', 'id="rt-dimh"', 'id="cs-name"', 'id="cs-payout"', 'id="cs-pct"', 'id="cs-fixed"', 'id="cs-consignor"', 'id="cs-from"', 'id="cs-to"']) {
    assert.ok(tpl.includes(a), `ต้องมี ${a}`)
  }
  for (const a of ['add-label="เพิ่มสินค้า"', ' เพิ่มกลุ่ม</button>', '>สรุปรอบ<', '>ยืนยันจ่ายแล้ว<', 'aria-label="รอบที่สรุปแล้ว"', 'สำหรับส่งพัสดุ (ไม่บังคับ)', 'ตัวเลือกสินค้า']) {
    assert.ok(tpl.includes(a), `ต้องมี ${a}`)
  }
})

t('ช่องเติมสต็อกสูง 48px (h-12) และคงข้อความปุ่มเติม/ยกเลิก', () => {
  assert.match(tpl, /<input v-model="stockAdd" type="text" v-num class="input h-12 text-lg font-semibold" \/>/)
  assert.match(tpl, /@click="doAdd"/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
