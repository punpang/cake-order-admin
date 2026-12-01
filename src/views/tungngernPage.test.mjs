// ตรวจหน้าถุงเงินหลังเปลี่ยนชื่อและปรับโครง: เส้นทางใหม่ redirect เก่า แท็บครบ และการปิดบังเลขยังอยู่ · รัน: node src/views/tungngernPage.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')
const page = read('./TungngernTest.vue')
const script = page.slice(page.indexOf('<script setup>'), page.indexOf('</script>'))
const tpl = page.slice(page.indexOf('<template>'))
const router = read('../router.js')
const systems = read('../lib/adminSystems.js')

let fail = 0
const t = (name, fn) => {
  try { fn(); console.log(`PASS ${name}`) } catch (e) { fail++; console.log(`FAIL ${name}: ${e.message}`) }
}

t('เส้นทางใหม่ /admin/tungngern และเส้นทางเก่า redirect ไปที่ใหม่', () => {
  assert.match(router, /\{ path: '\/admin\/tungngern', component: TungngernTest, meta: \{ perms: \['pos'\] \} \}/)
  assert.match(router, /\{ path: '\/admin\/manee-test', redirect: '\/admin\/tungngern' \}/)
  assert.match(router, /const TungngernTest = \(\) => import\('\.\/views\/TungngernTest\.vue'\)/)
})

t('เมนูระบบถุงเงินใช้เส้นทางและคีย์ใหม่', () => {
  assert.match(systems, /key: 'tungngern', label: 'ถุงเงิน'.*home: '\/admin\/tungngern'/)
  assert.match(systems, /if \(p === '\/admin\/tungngern' \|\| p\.startsWith\('\/admin\/tungngern\/'\)\) return 'tungngern'/)
  assert.doesNotMatch(systems, /manee/)
})

t('มีแท็บครบ 4 ส่วนและบอกสถานะการเลือกให้ผู้ช่วยอ่าน', () => {
  for (const v of ['messages', 'transfers', 'apps', 'names']) assert.ok(script.includes(`v: '${v}'`), `ต้องมีแท็บ ${v}`)
  assert.match(tpl, /role="tab"/)
  assert.match(tpl, /:aria-selected="tab === t\.v"/)
})

t('ตัวปิดบังเลขยาวและการโหลดตามเดิม', () => {
  assert.match(script, /const masked = \(t\) => String\(t \?\? ''\)\.replace\(\/\\d\{6,\}\/g, '••••••'\)/)
  assert.match(script, /setInterval\(\(\) => quietly\(load\), 5000\)/)
  assert.match(script, /c\.from\('tungngern_app_names'\)\.insert\(\{ name: n \}\)/)
  assert.match(script, /c\.from\('tungngern_app_names'\)\.delete\(\)\.eq\('name', n\)/)
})

t('ข้อความที่ขยายดูรายละเอียดได้และมี aria-expanded', () => {
  assert.match(tpl, /:aria-expanded="openId === r\.id"/)
  assert.match(tpl, /@click="toggle\(r\.id\)"/)
})

t('ปุ่มลบชื่อแอปมี aria-label และเพิ่มชื่อกลับข้อความผิดพลาดเดิม', () => {
  assert.match(tpl, /:aria-label="'ลบ ' \+ x\.name"/)
  assert.match(script, /nameErr\.value = 'มีชื่อนี้อยู่แล้ว'/)
})

if (fail) { console.log(`✗ ไม่ผ่าน ${fail} รายการ`); process.exit(1) }
console.log('✓ ผ่านทั้งหมด')
