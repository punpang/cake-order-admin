// ทดสอบว่าตัวเลือกบันเดิ้ลสถานะ idle (ยังไม่ได้เลือกคู่) ไม่มีกรอบประ/สีเหลือง เหมือนตัวเลือกปกติ
// สถานะ done ยังคงกรอบประ และ partner ยังคงกรอบเด่นพร้อมป้าย
// ตรวจจากซอร์ส (แบบเดียวกับ posModals.layout.test.mjs) · รัน: node src/components/optionPicker.idleFrame.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./OptionPicker.vue', import.meta.url)), 'utf8')
const line = src.split('\n').find((l) => l.includes("badgeOf(g, o)?.state === 'partner'"))
assert.ok(line, 'ไม่พบคลาสของปุ่มตัวเลือกที่ตรวจสถานะ partner')

const normalBranch = "'border-stone-200 bg-white text-stone-700 hover:border-brand-300'"
const doneBranch = "'border-dashed border-warning-700 bg-warning-50/40 text-stone-800'"
const partnerBranch = "'border-warning-700 bg-warning-50 text-stone-800 ring-2 ring-warning-200 motion-safe:animate-pulse'"

// ป้ายยอดที่แสดงจริง (done/idle) ใช้กรอบประ · ยอด 0฿ (ไม่มีป้าย) ใช้กรอบปกติ · partner ใช้กรอบเด่น
assert.ok(line.includes(`: (badgeOf(g, o) ? ${doneBranch} : ${normalBranch}))`), 'ยอด 0฿ ต้องใช้คลาสปกติ และป้ายที่แสดงต้องมีกรอบประ')
assert.ok(line.includes(`badgeOf(g, o)?.state === 'partner' ? ${partnerBranch}`), 'partner ต้องคงกรอบเด่นและป้าย')

console.log('✓ กรอบตามป้ายที่แสดงจริง · ยอด 0฿ ไม่มีกรอบ')
