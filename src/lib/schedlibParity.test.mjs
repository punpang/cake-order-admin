// ตรวจว่า showsTagBadge ในสำเนาเซิร์ฟเวอร์ (supabase/functions/_shared/schedlib) ตรงกับต้นฉบับใน src/lib/pricing.js
// Edge Function ก็อปไฟล์นี้ไปใช้เอง จึงต้องเทียบเนื้อฟังก์ชันทุกครั้งที่แก้
// รัน: node src/lib/schedlibParity.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const body = (src) => {
  const i = src.indexOf('export function showsTagBadge(')
  assert.ok(i >= 0, 'ไม่พบ showsTagBadge')
  const end = src.indexOf('\n}', i)
  return src.slice(i, end + 2).replace(/\s+/g, ' ').trim()
}
const origin = body(read('./pricing.js'))
const server = body(read('../../supabase/functions/_shared/schedlib/pricing.js'))
assert.equal(server, origin, 'สำเนา showsTagBadge เบี่ยงจากต้นฉบับ: รัน node scripts/sync-schedlib.mjs หรือแก้ให้ตรงกัน')
console.log('✓ showsTagBadge ในสำเนาเซิร์ฟเวอร์ตรงกับต้นฉบับ')
