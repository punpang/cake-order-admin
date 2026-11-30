// ตรวจว่าตัวเลือกทั่วไปตั้ง allow ได้จากหน้าตัวเลือก (กลุ่มอื่นทั้งหมด) และการบันทึกไม่ลบ allow · รัน: node src/views/manage/manageOptionAllow.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./ManageOptionGroup.vue', import.meta.url)), 'utf8')
assert.ok(/const otherGroups = computed\(/.test(src), 'ต้องมี otherGroups สำหรับตัวเลือกทั่วไป')
assert.ok(/isShape\.value \? sizeOnly\.value : isStyle\.value \? sizeLimit\.value : otherGroups\.value/.test(src), 'allowGroups ต้องคืน otherGroups สำหรับตัวเลือกทั่วไป')
assert.ok(/v-if="!isType && !isStyle && !isShape && otherGroups\.length"/.test(src), 'ต้องแสดงส่วนจำกัดสำหรับตัวเลือกทั่วไป')
assert.ok(!/if \(!isType\.value && !isStyle\.value && !isShape\.value\) delete data\.allow/.test(src), 'การบันทึกต้องไม่ลบ allow ของตัวเลือกทั่วไป')
assert.ok(/import \{ allowConflict, mirrorAllowUpdates, excludedBy, excludedIn, includeOwnIn \} from '\.\.\/\.\.\/lib\/optionAllow'/.test(src), 'ต้องนำเข้า allowConflict, mirrorAllowUpdates และ excludedBy')
assert.ok(/const blockedBy = \(lg, oid\) => \{/.test(src), 'ต้องมี blockedBy ที่รองรับการเปิดที่รอบันทึก')
assert.ok(/excludedBy\(db\.optionGroups, group\.value\?\.id, o\.id, lg\.id, oid\)/.test(src), 'blockedBy ต้องใช้ excludedBy เมื่อไม่มีการเปิดที่รอ')
assert.ok(/const allowOn = \(lg, oid\) => \(.*\) && !blockedBy\(lg, oid\)/.test(src), 'allowOn ต้องคืน false เมื่อถูกปิดจากอีกฝั่ง')
assert.ok(/function toggleAllow\(lg, oid\) \{\n  if \(blockedBy\(lg, oid\)\) \{/.test(src), 'toggleAllow ต้องเปิดฝั่งตรงข้ามเมื่อกดชิปที่ถูกปิด')
assert.equal((src.match(/:title="blockedTitle\(lg, x\.id\)"/g) || []).length, 4, 'ชิปทั้งสี่ต้องมี title อธิบายเหตุผล')
assert.ok(/blockedNames\.length/.test(src), 'ต้องแสดงรายชื่อชิปที่ถูกปิดจากอีกฝั่ง')
assert.ok(/for \(const sg of stagedOther\.values\(\)\) setOptionAllow/.test(src), 'saveO ต้องบันทึกการเปิดฝั่งตรงข้ามที่รอ')
assert.ok(/const mirror = general \? mirrorAllowUpdates\(db\.optionGroups, group\.value\.id, data\)/.test(src), 'saveO ต้องคำนวณการซิงก์ฝั่งตรงข้ามสำหรับตัวเลือกทั่วไป')
assert.ok(/for \(const u of mirror\.updates\) setOptionAllow\(u\.groupId, u\.optionId, u\.allow\)/.test(src), 'ต้องบันทึกฝั่งตรงข้ามผ่าน setOptionAllow หลังบันทึกตัวเลือกของตัวเอง')
assert.ok(/const conflict = allowConflict\(db\.optionGroups, group\.value\.id, data\)/.test(src), 'saveO ต้องตรวจความขัดแย้งก่อนบันทึก')
console.log('✓ ตัวเลือกทั่วไปตั้ง allow ได้จากกลุ่มอื่นทั้งหมด การบันทึกเก็บไว้ และตรวจความขัดแย้งก่อนบันทึก')
