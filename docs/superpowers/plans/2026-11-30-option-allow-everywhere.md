# ตัวเลือกกำหนดได้ว่าใช้ร่วมกับตัวเลือกย่อยไหนได้บ้าง Implementation Plan

**สถานะ:** ทำแล้วบน main (#269, #270) · เทสต์ Node ของ Task 1–3 ผ่านบน main · Task 4 (ข้อความกติกาสองทาง) และ Task 6 (e2e) ยังไม่ได้ยืนยันบนหน้าจอ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทำให้ตัวเลือกทุกตัวตั้ง `allow` ได้ (เลือกตัวเลือกย่อยของกลุ่มอื่นที่ใช้ร่วมได้) จากหน้า "ตัวเลือก + ราคา" โดยใช้กติกาที่ตรวจอยู่แล้วใน `allowedBy`

**Architecture:** ตรรกะการตรวจใน `src/lib/pricing.js` (`allowedBy`) รองรับ `allow` ของทุกตัวเลือกอยู่แล้วและใช้ผลลัพธ์ร่วม (ต้องผ่านทุกข้อจำกัด) ช่องว่างอยู่ที่ UI และการบันทึกใน `ManageOptionGroup.vue` ที่จำกัดให้เฉพาะกลุ่มประเภท/รูปทรง/ขนาด งานนี้จึงเป็นการเปิด UI และบันทึกให้ทุกตัวเลือก พร้อมเทสต์ยืนยันพฤติกรรมเดิมและพฤติกรรมใหม่

**Tech Stack:** Vue 3 (`<script setup>`), Tailwind, Node test ด้วย `node:assert/strict` (รันผ่าน `scripts/run-tests.mjs`), Playwright e2e

**Spec:** `docs/superpowers/specs/2026-11-30-option-allow-everywhere-design.md`

## Global Constraints

- `allow` ค่าว่างหรือไม่มี = ใช้ได้กับทุกตัวเลือกของกลุ่มนั้น (พฤติกรรมเดิม)
- ไม่เปลี่ยนรูปแบบข้อมูล `option.allow[groupId] = [optionId, ...]`
- ไม่เปลี่ยนราคา ส่วนลด บันเดิ้ล และ `forces`
- ไม่แก้ออร์เดอร์ที่บันทึกแล้ว
- งบ bundle ต่อไฟล์ 168 KB และรวม 953 KB (ตาม `scripts/bundle-budget.mjs`) ถ้าเกินต้องขออนุมัติก่อน

## Review Focus

1. **กติกาสองทาง:** ตั้ง `allow` ฝั่งเดียวมีผลทั้งสองทางตาม `allowedBy` ต้องให้ผู้ใช้เห็นผลนี้ในหน้า ไม่ใช่ซ่อนไว้
2. **ข้อจำกัดหลายตัวที่ไม่เหลือตัวเลือกย่อยเลย:** ต้องแจ้งข้อผิดพลาดและไม่บันทึก
3. **`allow` อ้างตัวเลือกที่ถูกลบหรือปิดใช้งาน:** ต้องข้ามโดยไม่ error
4. **ตัวเลือกใหม่ที่ยังไม่มี id:** ต้องไม่บันทึก `allow` ผิดที่
5. **ตัวเลือกประเภทและรูปทรงเดิม:** พฤติกรรมเดิมต้องไม่เปลี่ยน

## Task 1: ตรรกะการตรวจผลลัพธ์ร่วมของหลายข้อจำกัด

**Files:**
- Test: `src/lib/allowEverywhere.test.mjs` (ไฟล์ใหม่)
- Modify: ไม่แก้ `src/lib/pricing.js` (ตรรกะเดิมใช้ได้แล้ว ต้องยืนยันด้วยเทสต์)

**Interfaces:**
- Consumes: `allowedBy(groups, selections) -> (g, o) => boolean` (มีอยู่แล้ว)
- Produces: ไม่มี (เป็นเทสต์ยืนยันพฤติกรรม)

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลวหรือผ่านเพื่อยืนยันพฤติกรรม** ใน `src/lib/allowEverywhere.test.mjs` ให้มีเคสอย่างน้อย:
  - ตัวเลือก `x` ในกลุ่ม `A` ไม่มี `allow` และเลือก `x` แล้ว ตัวเลือก `o` ในกลุ่ม `B` ใช้ได้ (`true`)
  - `x.allow = { B: ['o1'] }` เลือก `x` แล้ว `o1` ใช้ได้และ `o2` ใช้ไม่ได้ (`false`)
  - `o1.allow = { A: ['y'] }` และเลือก `x` ใน `A` แล้วเลือก `o1` ไม่ได้ (กติกาสองทาง)
  - เลือก `x` (จำกัด B = `o1`) และ `y` (จำกัด B = `o2`) พร้อมกัน แล้ว `o1` และ `o2` ใช้ไม่ได้ทั้งคู่ (ผลลัพธ์ร่วม)
- [ ] **Step 2: รันเทสต์** `node src/lib/allowEverywhere.test.mjs` คาดว่าผ่านทั้งหมดเพราะ `allowedBy` มีอยู่แล้ว ถ้าไม่ผ่านให้หยุดและรายงาน

## Task 2: เปิดการตั้ง `allow` ให้ทุกตัวเลือกใน `ManageOptionGroup.vue`

**Files:**
- Modify: `src/views/manage/ManageOptionGroup.vue` (`allowGroups` ราว 193, `allowOn`/`toggleAllow` ราว 194–202, การบันทึกราว 212–214)
- Test: `src/views/manage/manageOptionAllow.test.mjs` (ไฟล์ใหม่, source-level)

**Interfaces:**
- Consumes: Task 1 (พฤติกรรมของ `allowedBy`)
- Produces: `allowGroups` ของตัวเลือกทุกตัวคือกลุ่มอื่นที่ไม่ใช่กลุ่มของตัวเลือกนั้น (ยกเว้นกลุ่มประเภทที่ยังคงพฤติกรรมเดิม) และ `saveO` บันทึก `data.allow` ของทุกตัวเลือก

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ตรวจจาก source ว่า `allowGroups` ไม่ได้จำกัดเฉพาะประเภท/รูปทรง/ขนาดอีกต่อไป และ `saveO` ไม่ลบ `data.allow` สำหรับตัวเลือกทั่วไป
- [ ] **Step 2: รันให้ล้มเหลว** `node src/views/manage/manageOptionAllow.test.mjs`
- [ ] **Step 3: แก้ `allowGroups`** ให้คืนกลุ่มอื่นทั้งหมดที่มีตัวเลือก (`lg.id !== group.id`) สำหรับตัวเลือกทั่วไป และคงกติกาเดิมของกลุ่มประเภทและขนาด
- [ ] **Step 4: แก้ `saveO`** ให้เก็บ `data.allow` ของตัวเลือกทั่วไปด้วย และคงข้อความ `เลือก${lg.name}อย่างน้อย 1 อย่าง` เมื่อ allow ของกลุ่มใดว่าง
- [ ] **Step 5: รันเทสต์ให้ผ่าน** และ `node scripts/run-tests.mjs`

## Task 3: ตรวจไม่ให้ค่าขัดแย้งและค่าอ้างอิงที่ไม่มีแล้ว

**Files:**
- Modify: `src/views/manage/ManageOptionGroup.vue` (ฟังก์ชันตรวจก่อนบันทึก)
- Test: `src/views/manage/manageOptionAllow.test.mjs` (เพิ่มเคส)

**Interfaces:**
- Consumes: Task 2
- Produces: `allowConflict(group, option, allow) -> string | ''` คืนข้อความว่าง/ข้อผิดพลาด ใช้ก่อน `saveOption`

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ตรวจว่าไฟล์มีฟังก์ชัน `allowConflict` และข้อความ "ไม่เหลือตัวเลือกให้เลือก" ปรากฏในไฟล์
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เพิ่ม `allowConflict`** คำนวณว่ามีตัวเลือกย่อยที่ยังเลือกได้หรือไม่ โดยรวมข้อจำกัดของตัวเลือกที่ตั้งไว้ และข้ามตัวเลือกที่ id ไม่มีแล้ว
- [ ] **Step 4: เรียกใช้ใน `saveO`** ก่อนบันทึก ถ้ามีข้อความให้หยุดและแสดง `oError`
- [ ] **Step 5: รันเทสต์และ `node scripts/run-tests.mjs`**

## Task 4: แสดงสถานะให้ผู้ใช้เห็นกติกาสองทาง

**Files:**
- Modify: `src/views/manage/ManageOptionGroup.vue` (ข้อความใต้ตัวควบคุม `allow`)

**Interfaces:**
- Consumes: Task 2
- Produces: ข้อความบอกว่าการเลือกนี้จำกัดทั้งสองทาง

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ตรวจจาก source ว่ามีคำว่า "มีผลทั้งสองทาง" ในไฟล์
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เพิ่มข้อความ** ใต้ตัวควบคุมให้ชัดว่าการจำกัดมีผลทั้งสองทาง และไม่เลือกค่าว่างเป็นทุกตัวเลือก
- [ ] **Step 4: รันเทสต์ให้ผ่าน**

## Task 5: ยืนยันความสอดคล้องของทุกที่ที่ใช้ `allowedBy`

**Files:**
- Test: `src/lib/allowEverywhere.test.mjs` (เพิ่มเคส source-level)

**Interfaces:**
- Consumes: `allowedBy` ใน `src/components/CakeConfigurator.vue`, `src/components/ItemEditor.vue`, `src/lib/cakeCode.js`, `src/views/manage/ManageRetail.vue`
- Produces: ไม่มี

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลวหรือผ่าน** ตรวจว่าทั้งสี่ที่เรียก `allowedBy` จากแหล่งเดียวกัน (`src/lib/pricing.js`)
- [ ] **Step 2: รันเทสต์** ถ้าไม่ผ่านให้หยุดและรายงาน

## Task 6: e2e ตรวจตัวเลือกที่ถูกจำกัดในหน้าสร้างออร์เดอร์

**Files:**
- Create: `e2e/optionAllowEverywhere.ui.e2e.mjs` (รูปแบบเดียวกับ `e2e/cashScope.ui.e2e.mjs`)

**Interfaces:**
- Consumes: Task 2, Task 3
- Produces: ไม่มี

- [ ] **Step 1: เขียน e2e** ตั้ง `allow` ของตัวเลือกหนึ่งจากหน้าตัวเลือก บันทึก แล้วตรวจว่าตัวเลือกย่อยที่ไม่อนุญาตกดไม่ได้ในหน้าสร้างออร์เดอร์ และไม่มี error ของหน้า
- [ ] **Step 2: รัน** `node e2e/optionAllowEverywhere.ui.e2e.mjs -- --trace off`
- [ ] **Step 3: ตรวจรวม** `node scripts/run-tests.mjs`, `npx vite build`, `node scripts/bundle-budget.mjs`

---

## Self-Review

- **Spec coverage:** ทุกตัวเลือกตั้ง `allow` ได้ (Task 2) ตัวเลือกย่อยรายตัว (Task 2 ใช้ UI เดิม) กติกาสองทาง (Task 1, 4) ผลลัพธ์ร่วม (Task 1) การตรวจความขัดแย้ง (Task 3) ความสอดคล้อง (Task 5)
- **ข้อแตกต่างจากเอกสารออกแบบ:** `allowedBy` ทำงานกับ `allow` ของทุกตัวเลือกอยู่แล้ว และเป็นกติกาสองทาง งานจึงเป็นการเปิด UI กับการบันทึกเป็นหลัก ไม่ต้องแก้ตรรกะการตรวจ ผลสองทางนี้เป็นพฤติกรรมเดิมของร้านประเภทและต้องแสดงให้ผู้ใช้เห็น (Task 4)
- **Review Focus:** ข้อ 1 ที่ Task 4, ข้อ 2 และ 4 ที่ Task 3, ข้อ 3 ที่ Task 3, ข้อ 5 ที่ Task 1 และ Task 5
