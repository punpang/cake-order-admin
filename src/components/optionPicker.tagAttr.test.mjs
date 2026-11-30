// ตรวจว่า data-bundle-tag ใช้สถานะเดียวกับป้ายที่แสดง (badgeOf) ไม่ใช่สถานะดิบ (tagOf) ที่อาจถูกซ่อนเมื่อยอด 0 ฿
// รัน: node src/components/optionPicker.tagAttr.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./OptionPicker.vue', import.meta.url)), 'utf8')
assert.ok(src.includes(':data-bundle-tag="badgeOf(g, o)?.state || null"'), 'data-bundle-tag ต้องอิง badgeOf')
assert.ok(!src.includes('data-bundle-tag="tagOf'), 'ต้องไม่อิง tagOf โดยตรง')
console.log('✓ data-bundle-tag ตรงกับป้ายที่แสดง')
