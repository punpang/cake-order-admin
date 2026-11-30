// ตรวจว่าหน้าตั้งค่าร้านมีตัวเลือกขอบเขตของบริการเกี่ยวกับเงิน (ตามประเภทและตัวเลือกย่อย) · รัน: node src/views/manage/manageCashScope.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const shop = read('./ManageShop.vue')
const editor = read('../../components/CashScopeEditor.vue')

assert.ok(/import CashScopeEditor from '\.\.\/\.\.\/components\/CashScopeEditor\.vue'/.test(shop), 'ManageShop ต้องนำเข้า CashScopeEditor')
assert.ok(/<CashScopeEditor\s+v-model="st\.cashService\.services\[k\]\.scope"/.test(shop), 'ต้องผูกขอบเขตต่อบริการกับ st.cashService.services[k].scope')
assert.ok(/key === 'type'/.test(editor), 'ประเภทเค้กต้องดึงจากกลุ่มที่ key เป็น type')
assert.ok(/ทุกเค้ก/.test(editor), 'ขอบเขตว่างต้องเขียนว่า "ทุกเค้ก" ไม่ใช่ "ไม่มี"')
console.log('✓ หน้าตั้งค่าร้านมีตัวเลือกขอบเขตของบริการเกี่ยวกับเงิน')

// หน้าตัวเลือกแสดงและแก้ขอบเขตบริการจากค่าเดียวกับหน้าตั้งค่าร้าน (ไม่สร้างที่เก็บใหม่)
const optPage = read('./ManageOptionGroup.vue')
assert.ok(/cashSettingsOf\(db\.shop\)/.test(optPage), 'หน้าตัวเลือกต้องอ่านค่าจาก cashSettingsOf(db.shop)')
assert.ok(/services\[k\]\.scope\.options/.test(optPage), 'หน้าตัวเลือกต้องแก้ scope.options ของบริการ')
assert.ok(/saveShopSettings\(\{\s*\.\.\.db\.shop,\s*cashService:/.test(optPage), 'ต้องบันทึกผ่าน saveShopSettings โดยคง db.shop ทั้งหมดไว้ (กัน slotMinutes ถูกรีเซ็ต)')
console.log('✓ หน้าตัวเลือกแสดงและแก้ขอบเขตบริการจากค่าเดียวกับหน้าตั้งค่าร้าน')
