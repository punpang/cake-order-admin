// ยืนยันว่าทุกที่ที่ตรวจกติกา allow ใช้ allowedBy ตัวเดียวจาก pricing.js (ไม่มีสำเนาที่อาจต่างกัน) · รัน: node src/lib/allowConsistency.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const users = ['../components/CakeConfigurator.vue', '../components/ItemEditor.vue', './cakeCode.js', '../views/manage/ManageRetail.vue']
for (const p of users) {
  const s = read(p)
  assert.ok(/allowedBy[,\s}]/.test(s) && /from '[./]*(lib\/)?pricing'/.test(s), `${p} ต้องนำเข้า allowedBy จาก pricing`)
  assert.ok(!/const allowedBy\s*=|function allowedBy\s*\(/.test(s), `${p} ต้องไม่มีสำเนาของ allowedBy เอง`)
}
assert.ok(/export function allowedBy\(/.test(read('./pricing.js')), 'allowedBy ต้องนิยามที่ pricing.js เพียงแห่งเดียว')
console.log('✓ ทุกที่ที่ตรวจกติกา allow ใช้ allowedBy ตัวเดียวกัน')
