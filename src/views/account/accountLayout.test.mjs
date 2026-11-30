// ตรวจโครงหน้าบัญชีลูกค้า (#/account) หลัง redesign: คอลัมน์ข้อมูลสูงเท่ากันบนเดสก์ท็อป โซนลบข้อมูลแยกชัด และลอจิกเดิมยังอยู่ · รัน: node src/views/account/accountLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./Account.vue', import.meta.url)), 'utf8')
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

t('แท็บข้อมูลใช้กริดสองคอลัมน์ที่สูงเท่ากันบนเดสก์ท็อป', () => {
  assert.match(tpl, /v-if="tab === 'profile'" class="space-y-4 md:grid md:grid-cols-2 md:items-stretch md:gap-4 md:space-y-0"/)
  assert.match(tpl, /<form class="card h-full space-y-5" aria-labelledby="acct-personal"/)
})

t('โซนขอลบข้อมูลแยกด้วยกรอบแดงหนาและพื้นสีอ่อน', () => {
  assert.match(tpl, /<section class="card space-y-3 border-2 border-danger-200 bg-danger-50\/40" aria-labelledby="acct-delete">/)
})

t('ปุ่มออกจากระบบยังอยู่ท้ายหน้าและเรียก logout เดิม', () => {
  assert.match(tpl, /@click="logout"/)
  assert.match(script, /function logout\(\) \{\s*customerLogout\(\)\s*router\.replace\('\/'\)/)
})

t('การบันทึกโปรไฟล์และปุ่มเปลี่ยนเบอร์/PIN/ลบข้อมูลยังผูกกับฟังก์ชันเดิม', () => {
  assert.match(tpl, /@submit\.prevent="saveProfile"/)
  assert.match(tpl, /@click="start\('phone'\)"/)
  assert.match(tpl, /@click="start\('pin'\)"/)
  assert.match(tpl, /@click="start\('delete'\)"/)
  assert.match(script, /async function saveProfile\(\)/)
})

t('หัวบัญชีไม่ซ้ำคะแนนกับการ์ดสมาชิก และแท็บคะแนนยังอยู่ในเมนู', () => {
  const header = tpl.slice(tpl.indexOf('<!-- หัวบัญชี -->'), tpl.indexOf('<!-- สมาชิก'))
  assert.doesNotMatch(header, /คะแนน/)
  assert.match(tpl, /v-for="t in tabs"/)
  assert.match(script, /\{ v: 'rewards', l: 'คะแนน' \}/)
})

t('การ์ดสมาชิกกระชับลง: ความสูงต่ำสุด 10.5rem และตัวเลขคะแนนขนาด text-3xl', () => {
  const card = readFileSync(fileURLToPath(new URL('../../components/MemberCard.vue', import.meta.url)), 'utf8')
  assert.match(card, /border-radius: 20px; min-height: 10\.5rem;/)
  assert.match(card, /<span class="text-3xl font-semibold tracking-tight" aria-label="คะแนนคงเหลือ">/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
