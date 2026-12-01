// ตัวเตือนออกจากหน้า: กดยกเลิกต้องคืน URL กลับไปหน้าเดิม (vue-router ไม่คืนเองเมื่อ guard คืน false)
// หมายเหตุ: ไฟล์นี้ตรวจ "รูปร่างซอร์ส" ด้วย regex เท่านั้น (กันการแก้โค้ดแล้วหลุดโครงสำคัญ)
// พฤติกรรมจริง (กดยกเลิกแล้ว URL กลับ · กดปุ่ม Back แล้วยกเลิกไม่ซ้ำ) ตรวจโดย e2e/shopLeaveGuard.ui.e2e.mjs ในเบราว์เซอร์
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./leaveGuard.js', import.meta.url)), 'utf8')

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

t('ใช้ useRouter และรับ from ใน guard', () => {
  assert.match(src, /useRouter\(\)/)
  assert.match(src, /onBeforeRouteLeave\(async \(to, from\) =>/)
})

t('กดยกเลิกแล้วคืน URL กลับไปที่ from ด้วย force', () => {
  assert.match(src, /if \(!ok\) setTimeout\(\(\) => router\.replace\(\{ path: from\.path, query: from\.query, hash: from\.hash, force: true \}\), 0\)/)
})

t('ยังคืนค่าตามผลการยืนยัน (ยืนยัน = ออก, ยกเลิก = อยู่)', () => {
  assert.match(src, /return ok$/m)
})

if (fail) {
  console.log(`ไม่ผ่าน ${fail} กรณี`)
  process.exit(1)
}
