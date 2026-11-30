// ตรวจว่าตัวเลือกบริการเกี่ยวกับเงินในรายการเค้กกรองตามขอบเขต (ประเภท/ตัวเลือกย่อย) · รัน: node src/components/cashServicePicker.scope.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const picker = read('./CashServicePicker.vue')
const item = read('./ItemEditor.vue')

assert.ok(/cake:\s*\{\s*type:\s*Object/.test(picker), 'CashServicePicker ต้องรับ prop cake')
assert.ok(/scopeAllows\(/.test(picker), 'CashServicePicker ต้องกรองด้วย scopeAllows')
assert.ok(/:cake="form"/.test(item), 'ItemEditor ต้องส่ง cake ให้ CashServicePicker')
console.log('✓ ตัวเลือกบริการกรองตามขอบเขตของเค้ก')
