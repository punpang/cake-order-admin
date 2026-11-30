// ตรวจว่าใบสั่งทำซ่อนเมื่อยุบส่วนการตั้งค่า ทุกขนาดหน้าจอ (รวมเดสก์ท็อปที่ย้ายออกไปคอลัมน์ซ้าย)
// รัน: node src/components/cakeConfigurator.sheetCollapse.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./CakeConfigurator.vue', import.meta.url)), 'utf8')
assert.ok(/<div v-show="open"[^>]*data-order-sheet>/.test(src), 'ใบสั่งทำต้องผูกกับ v-show="open"')
console.log('✓ ใบสั่งทำซ่อนตามการยุบ')
