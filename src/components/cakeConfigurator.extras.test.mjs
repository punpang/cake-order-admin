// ตรวจว่าส่วนเพิ่มเติมเปิดเมื่อมีหัวข้อบังคับที่ใช้ได้กับรูปแบบที่เลือกเท่านั้น (ไม่เปิดหัวข้อที่ถูกซ่อนตามรูปแบบ)
// รัน: node src/components/cakeConfigurator.extras.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./CakeConfigurator.vue', import.meta.url)), 'utf8')
const line = src.split('\n').find((l) => l.includes('const extrasNeedOpen'))
assert.ok(line, 'ต้องมี extrasNeedOpen')
assert.ok(/allowFor\(form\.tiers\[0\]\)/.test(line) && /aW\(g, null\)/.test(line), 'ต้องกรองด้วย allowFor เหมือน missing')
console.log('✓ ส่วนเพิ่มเติมเปิดเฉพาะหัวข้อบังคับที่ใช้ได้')
