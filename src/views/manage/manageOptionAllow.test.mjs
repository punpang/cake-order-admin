// ตรวจว่าตัวเลือกทั่วไปตั้ง allow ได้จากหน้าตัวเลือก (กลุ่มอื่นทั้งหมด) และการบันทึกไม่ลบ allow · รัน: node src/views/manage/manageOptionAllow.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageOptionGroup.vue', import.meta.url)), 'utf8')
assert.ok(/const otherGroups = computed\(/.test(src), 'ต้องมี otherGroups สำหรับตัวเลือกทั่วไป')
assert.ok(/isShape\.value \? sizeOnly\.value : isStyle\.value \? sizeLimit\.value : otherGroups\.value/.test(src), 'allowGroups ต้องคืน otherGroups สำหรับตัวเลือกทั่วไป')
assert.ok(/v-if="!isType && !isStyle && !isShape && otherGroups\.length"/.test(src), 'ต้องแสดงส่วนจำกัดสำหรับตัวเลือกทั่วไป')
assert.ok(!/if \(!isType\.value && !isStyle\.value && !isShape\.value\) delete data\.allow/.test(src), 'การบันทึกต้องไม่ลบ allow ของตัวเลือกทั่วไป')
assert.ok(/import \{ allowConflict, mirrorAllowUpdates \} from '\.\.\/\.\.\/lib\/optionAllow'/.test(src), 'ต้องนำเข้า allowConflict และ mirrorAllowUpdates')
assert.ok(/const mirror = general \? mirrorAllowUpdates\(db\.optionGroups, group\.value\.id, data\)/.test(src), 'saveO ต้องคำนวณการซิงก์ฝั่งตรงข้ามสำหรับตัวเลือกทั่วไป')
assert.ok(/for \(const u of mirror\.updates\) setOptionAllow\(u\.groupId, u\.optionId, u\.allow\)/.test(src), 'ต้องบันทึกฝั่งตรงข้ามผ่าน setOptionAllow หลังบันทึกตัวเลือกของตัวเอง')
assert.ok(/const conflict = allowConflict\(db\.optionGroups, group\.value\.id, data\)/.test(src), 'saveO ต้องตรวจความขัดแย้งก่อนบันทึก')
console.log('✓ ตัวเลือกทั่วไปตั้ง allow ได้จากกลุ่มอื่นทั้งหมด การบันทึกเก็บไว้ และตรวจความขัดแย้งก่อนบันทึก')
