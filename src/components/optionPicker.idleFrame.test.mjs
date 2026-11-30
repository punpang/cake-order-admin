// ทดสอบว่าตัวเลือกบันเดิ้ลสถานะ idle (ยังไม่ได้เลือกคู่) ไม่มีกรอบประ/สีเหลือง เหมือนตัวเลือกปกติ
// สถานะ done ยังคงกรอบประ และ partner ยังคงกรอบเด่นพร้อมป้าย
// ตรวจจากซอร์ส (แบบเดียวกับ posModals.layout.test.mjs) · รัน: node src/components/optionPicker.idleFrame.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./OptionPicker.vue', import.meta.url)), 'utf8')
const line = src.split('\n').find((l) => l.includes("tagOf(g, o)?.state === 'partner'"))
assert.ok(line, 'ไม่พบคลาสของปุ่มตัวเลือกที่ตรวจสถานะ partner')

const normalBranch = "'border-stone-200 bg-white text-stone-700 hover:border-brand-300'"
const doneBranch = "'border-dashed border-warning-700 bg-warning-50/40 text-stone-800'"
const partnerBranch = "'border-warning-700 bg-warning-50 text-stone-800 ring-2 ring-warning-200 motion-safe:animate-pulse'"

// idle (และสถานะอื่นที่ไม่ใช่ done/partner) ต้องใช้คลาสปกติ ไม่มีกรอบประ
assert.ok(line.includes(`: (tagOf(g, o)?.state === 'done' ? ${doneBranch} : ${normalBranch}))`), 'idle ต้องใช้คลาสปกติ ไม่ใช่กรอบประ')
assert.ok(line.includes(`tagOf(g, o)?.state === 'partner' ? ${partnerBranch}`), 'partner ต้องคงกรอบเด่นและป้าย')

console.log('✓ ตัวเลือก idle ใช้กรอบปกติ · partner และ done คงสไตล์เดิม')
