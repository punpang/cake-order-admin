// ตรวจโครงหน้าตั้งค่าร้าน (#/admin/settings/shop): แท็บ 5 หมวด · ป้ายผูกช่องกรอก · ลบแบบยืนยันสองขั้น · ฟอร์มหลักกับสลิปบันทึกแยกและเตือนแยก · รัน: node src/views/manage/manageShopLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageShop.vue', import.meta.url)), 'utf8')
const tpl = src.slice(src.indexOf('<template>'))
const script = src.slice(0, src.indexOf('<template>'))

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

t('มีแท็บ 5 หมวดและแสดงทีละหมวดด้วย v-show', () => {
  for (const k of ['order', 'money', 'ship', 'notify', 'slip']) assert.match(script, new RegExp(`key: '${k}'`))
  assert.match(tpl, /aria-label="หมวดการตั้งค่าร้าน"/)
  assert.match(tpl, /v-for="g in SHOP_TABS"/)
  assert.match(tpl, /:aria-pressed="tab === g\.key"/)
  for (const k of ['order', 'money', 'ship', 'notify', 'slip']) assert.match(tpl, new RegExp(`v-show="tab === '${k}'"`))
})

t('ป้ายทุกช่องที่ผูกกับ v-model ต้องมี for และ id ที่ตรงกัน', () => {
  const labels = [...tpl.matchAll(/<label class="label" for="([^"]+)">[\s\S]*?<\/label>\s*<(input|MoneyInput) id="([^"]+)"/g)]
  assert.ok(labels.length >= 30, `พบเพียง ${labels.length} ช่อง`)
  for (const m of labels) assert.equal(m[1], m[3])
  assert.doesNotMatch(tpl, /<label class="label">(?!\s*<)[^<]*<\/label>\s*<(input|MoneyInput) v-model/)
})

t('การลบกล่อง ขั้นน้ำหนัก และบัญชีรับชำระต้องผ่าน confirmDel ไม่ลบทันที', () => {
  assert.match(tpl, /@click="confirmDel\(dk\('box', i, st\.parcel\.boxes\.length\), \(\) => removeBox\(i\)\)"/)
  assert.match(tpl, /@click="confirmDel\(dk\('step', j, st\.parcel\.steps\.length\), \(\) => removeStep\(j\)\)"/)
  assert.match(tpl, /@click="confirmDel\('acc' \+ a\.id, \(\) => removePayAccount\(i\)\)"/)
  assert.doesNotMatch(tpl, /@click="remove(Box|Step|PayAccount)\(/)
  assert.match(script, /function confirmDel\(key, fn\)/)
  assert.match(script, /setTimeout\(\(\) => \(pendingDel\.value = ''\), 4000\)/)
})

t('ช่วงปิดร้านแต่ละแถวมี id ไม่ซ้ำกัน', () => {
  assert.doesNotMatch(tpl, /id="f-h-(from|to)"/)
  assert.match(tpl, /:id="'f-h-from-' \+ i"/)
  assert.match(tpl, /:id="'f-h-to-' \+ i"/)
})

t('ข้อความผิดพลาดพาไปแท็บที่มีช่องนั้น และยกเลิกตัวจับเวลาตอนหน้าปิด', () => {
  assert.match(script, /tab\.value = 'order', error\.value = /)
  assert.match(script, /tab\.value = 'money', error\.value = /)
  assert.match(script, /tab\.value = 'ship', error\.value = /)
  assert.match(script, /onBeforeUnmount\(\(\) => clearTimeout\(delTimer\)\)/)
  assert.match(script, /const dk = \(kind, i, n\)/)
})

t('แถบบันทึกระบุขอบเขต และซ่อนในแท็บสลิป', () => {
  assert.match(tpl, /v-if="tab !== 'slip'" class="sticky/)
  assert.match(tpl, /'บันทึกการตั้งค่าร้าน'/)
})

t('ฟอร์มหลักกับสลิปติดตามการแก้ไขแยกกัน และไม่ใช้ guard ของ ManageShell', () => {
  assert.match(tpl, /<ManageShell narrow title="ตั้งค่าร้าน" :toolbar="false">/)
  assert.doesNotMatch(tpl, /<ManageShell[^>]*\bguard\b/)
  assert.doesNotMatch(tpl, /@input="mainDirty|@change="mainDirty|@input="slipDirty|@change="slipDirty/)
  assert.match(script, /const snapOf = \(o\) => JSON\.stringify\(o\)/)
  assert.match(script, /const mainDirty = computed\(\(\) => snapOf\(st\) !== savedMain\.value\)/)
  assert.match(script, /const slipDirty = computed\(\(\) => snapOf\(sq\) !== savedSlip\.value\)/)
  assert.match(script, /useLeaveGuard\(\(\) => mainDirty\.value \|\| slipDirty\.value\)/)
  assert.match(script, /savedMain\.value = snapOf\(st\)\n/)
  assert.match(script, /savedSlip\.value = snapOf\(sq\)\n/)
})

if (fail) { console.log(`\n${fail} ไม่ผ่าน`); process.exit(1) }
console.log('\nทั้งหมดผ่าน')
