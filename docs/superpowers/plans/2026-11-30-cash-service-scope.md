# บริการเกี่ยวกับเงิน: กำหนดขอบเขตตามประเภทและตัวเลือกย่อย Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทำให้ซ่อนเงิน ดึงเงิน และซ่อนของ ใช้ได้เฉพาะเค้กที่อยู่ในขอบเขตที่ร้านตั้งไว้ (ตามประเภทเค้กหรือตัวเลือกย่อย) และตั้งค่าได้จากหน้าตั้งค่าร้าน

**Architecture:** เก็บ `scope = { types: [], options: [] }` ต่อบริการใน `config.shop.cashService.services[kind]` ฟังก์ชันกลาง `scopeAllows` ตัดสินว่าเค้กหนึ่งชิ้นอยู่ในขอบเขตหรือไม่ โดยไม่มีขอบเขต (ค่าว่างทั้งคู่) = ใช้ได้ทุกเค้ก `cashServiceOf` และ `CashServicePicker` ใช้ฟังก์ชันเดียวกันนี้ จึงไม่ขัดกัน โมดูลนี้ถูกคัดลอกไปไว้ใน schedlib ของ Edge Function ต้องซิงก์ด้วย

**Tech Stack:** Vue 3 (`<script setup>`), Tailwind, Node test ด้วย `node:assert/strict` (รันผ่าน `scripts/run-tests.mjs`), Playwright e2e, `scripts/sync-schedlib.mjs`

**Spec:** `docs/superpowers/specs/2026-11-30-cash-service-scope-design.md`

## Global Constraints

- ค่าขอบเขตว่างทั้ง `types` และ `options` = ใช้ได้ทุกเค้ก (พฤติกรรมเดิมของร้านที่ยังไม่ตั้งค่า)
- ไม่เปลี่ยนราคาค่าบริการ และไม่เปลี่ยนกติกาเงินพัก
- ไม่แก้ออร์เดอร์ที่บันทึกแล้ว
- ทุกครั้งที่แก้ `src/lib/cashService.js` ต้องรัน `node scripts/sync-schedlib.mjs` และให้ `src/lib/schedlibSync.test.mjs` ผ่าน
- งบ bundle อยู่ที่ 948 KB ถ้าเกินต้องขออนุมัติก่อนขยาย

## Review Focus

1. **เค้กที่ไม่มีประเภท (`typeId` = null) และตั้งขอบเขตเฉพาะประเภท:** ต้องไม่ใช้ได้ และไม่ทำให้หน้าพัง
2. **ค่าข้อความของกลุ่มตัวเลือกที่ตรงกับ id ของตัวเลือกย่อยโดยบังเอิญ:** ต้องไม่นับว่าอยู่ในขอบเขต
3. **ขอบเขตอ้างประเภทหรือตัวเลือกที่ถูกลบหรือปิดไปแล้ว:** ต้องข้าม id นั้นโดยไม่ error และไม่ทำให้บริการทั้งตัวหายไปเอง
4. **เค้กหลายชั้น:** ต้องนับตัวเลือกจากทุกชั้นรวมกัน ไม่ใช่เฉพาะชั้นแรก
5. **ข้อมูลขอบเขตที่เสียรูป (เช่น ไม่ใช่อาร์เรย์):** ต้องถูกทำความสะอาดเป็นค่าว่าง ไม่ใช่ค่าที่ทำให้เกิด error

## Task 1: ฟังก์ชันตัดสินขอบเขต

**Files:**
- Modify: `src/lib/cashService.js` (เพิ่มฟังก์ชันใหม่ ไม่แตะฟังก์ชันเดิม)
- Test: `src/lib/cashScope.test.mjs` (ไฟล์ใหม่)

**Interfaces:**
- Consumes: ไม่มี
- Produces:
  - `scopeOf(raw) -> { types: string[], options: string[] }` ทำความสะอาดค่า (ไม่ใช่อาร์เรย์ = ว่าง, กรองเฉพาะ string ที่ไม่ว่าง, ตัดซ้ำ)
  - `cakeOptionIds(cake) -> string[]` รวม id ของ `cake.selections` และ `cake.tiers[].selections` (ค่าที่เป็น string หรืออาร์เรย์ของ string; ค่าอื่นข้าม)
  - `scopeAllows(scope, cake) -> boolean` ขอบเขตว่าง = true; ไม่ว่าง = `scope.types` มี `cake.typeId` หรือ `scope.options` ตัดกับ `cakeOptionIds(cake)` อย่างน้อยหนึ่งตัว

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ใน `src/lib/cashScope.test.mjs` ให้มีเคสอย่างน้อย:
  - `scopeAllows(scopeOf(undefined), cake)` เป็น `true`
  - ขอบเขต `{ types: ['t1'], options: [] }` กับเค้ก `typeId: 't1'` เป็น `true` และกับ `typeId: 't2'` เป็น `false` และกับ `typeId: null` เป็น `false`
  - ขอบเขต `{ types: [], options: ['o9'] }` กับเค้กที่ `selections: { g1: 'o9' }` เป็น `true`
  - เค้กที่ `tiers: [{ selections: {} }, { selections: { g2: 'o9' } }]` ตรงกับขอบเขต `options: ['o9']` เป็น `true` (เคสหลายชั้น)
  - ค่าข้อความ `selections: { g_text: 'o9' }` กับกลุ่มข้อความ ยังนับเป็น `o9` ได้ตามโค้ด จึงให้เทสต์บันทึกพฤติกรรมนี้ไว้และหมายเหตุว่าเป็นข้อจำกัดที่รับได้ (ดู Review Focus ข้อ 2)
  - `scopeOf({ types: 'x', options: null })` ได้ `{ types: [], options: [] }`
  - `scopeOf({ types: ['t1', 't1', ''], options: [42, 'o1'] })` ได้ `{ types: ['t1'], options: ['o1'] }`
- [ ] **Step 2: รันให้ล้มเหลว** `node src/lib/cashScope.test.mjs` คาดว่า FAIL เพราะยังไม่มีฟังก์ชัน
- [ ] **Step 3: เขียนฟังก์ชันสามตัวตาม Interfaces** ใน `src/lib/cashService.js` (export ทั้งหมด)
- [ ] **Step 4: รันให้ผ่าน** `node src/lib/cashScope.test.mjs` คาดว่า `✓ ผ่านทั้งหมด`

## Task 2: ตรวจขอบเขตในตรรกะบริการ

**Files:**
- Modify: `src/lib/cashService.js` (`cashSettingsOf`, `cashServiceOf`, `cashServicesOf`)
- Test: `src/lib/cashService.test.mjs` (เพิ่มเคส ไม่ลบเคสเดิม)

**Interfaces:**
- Consumes: Task 1 (`scopeOf`, `scopeAllows`)
- Produces:
  - `cashSettingsOf(shop)` ผลลัพธ์ของแต่ละ `services[kind]` มี `scope: { types, options }` เพิ่ม (ค่าเดิมคงที่)
  - `cashServiceOf(input, shop, { customerFacing, cake })` ถ้ามี `cake` และ `scopeAllows` เป็น false คืน `{ ok: false, error: '<ชื่อบริการ>ใช้กับเค้กประเภทนี้ไม่ได้' }` โดยเช็กหลังเช็กเปิด/ปิดและ `customer`
  - `cashServicesOf(items, shop, { customerFacing })` ส่ง `cake: it` ให้ `cashServiceOf` เสมอ

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** เพิ่มเคส:
  - ร้านที่ไม่มี `scope` เลย: `cashServiceOf({ kind: 'hide', notes: {...} }, shop, { cake: { typeId: 't9' } })` ยังได้ `ok: true`
  - ตั้ง `scope.types = ['t1']` ของ `hide`: เค้ก `typeId: 't2'` ได้ `ok: false` และข้อความมีคำว่า "ใช้กับเค้กประเภทนี้ไม่ได้"
  - `cashServicesOf` ที่มีรายการเค้กสองชิ้น ชิ้นหนึ่งอยู่ในขอบเขต อีกชิ้นไม่อยู่: คืน `ok: false` และข้อความขึ้นต้นด้วยชื่อสินค้าชิ้นที่ไม่อยู่ในขอบเขต
  - `stash` (ซ่อนของ) ที่ขอบเขตตัดกับตัวเลือกย่อย `o5`: เค้กที่มี `o5` ผ่าน ไม่มี `o5` ไม่ผ่าน
- [ ] **Step 2: รันให้ล้มเหลว** `node src/lib/cashService.test.mjs`
- [ ] **Step 3: แก้สามฟังก์ชันตาม Interfaces** โดยเคสที่ไม่มีขอบเขตต้องได้ผลเดิมทุกประการ
- [ ] **Step 4: รันให้ผ่าน** `node src/lib/cashService.test.mjs` และ `node src/lib/cashDraft.test.mjs`
- [ ] **Step 5: ซิงก์และตรวจ schedlib** รัน `node scripts/sync-schedlib.mjs` แล้ว `node src/lib/schedlibSync.test.mjs` คาดว่าผ่าน

## Task 3: หน้าตั้งค่าร้านเลือกขอบเขต

**Files:**
- Modify: `src/views/manage/ManageShop.vue` (ส่วนบริการเกี่ยวกับเงิน ประมาณบรรทัด 320–345 ใช้ `st.cashService.services[k]`)
- Test: `src/views/manage/manageCashScope.test.mjs` (ไฟล์ใหม่, source-level เหมือนเทสต์อื่นในโฟลเดอร์)

**Interfaces:**
- Consumes: Task 2 (`scope` ในการตั้งค่า)
- Produces: ตอนบันทึก `st.cashService.services[k].scope` ถูกส่งไปกับการตั้งค่าร้านเดิม (ใช้ทางบันทึกเดิม ไม่สร้างทางใหม่)

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ตรวจจาก source ว่า `ManageShop.vue` มีตัวควบคุมขอบเขตต่อบริการ (มีคำว่า `scope` ผูกกับ `services[k]`) และกลุ่มประเภทดึงจาก `db.optionGroups` ที่มี `key === 'type'`
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เพิ่มตัวควบคุมใต้สวิตช์ของแต่ละบริการ** เป็นสองส่วน: ปุ่มเลือกประเภทเค้ก (ค่าจาก option ของกลุ่ม `type`) และตัวเลือกย่อย (จากกลุ่มอื่นทั้งหมด จัดตามชื่อกลุ่ม) ข้อความว่างเขียนว่า "ทุกเค้ก" ไม่ใช่ "ไม่มี" เพื่อไม่ให้เข้าใจผิด
- [ ] **Step 4: รันเทสต์และ build** `node src/views/manage/manageCashScope.test.mjs` แล้ว `npx vite build`
- [ ] **Step 5: ตรวจ bundle** `node scripts/bundle-budget.mjs` ถ้าเกิน 948 KB หยุดและขออนุมัติก่อน

## Task 4: ตัวเลือกบริการใน ItemEditor กรองตามเค้ก

**Files:**
- Modify: `src/components/CashServicePicker.vue` (รับ prop ใหม่ `cake`)
- Modify: `src/components/ItemEditor.vue` (บรรทัด ~411 ส่ง `:cake="form"` เพิ่ม)
- Test: `src/components/cashServicePicker.scope.test.mjs` (ไฟล์ใหม่, source-level)

**Interfaces:**
- Consumes: Task 1 (`scopeAllows`), Task 2 (`cashSettingsOf`, `cashServiceOf` พร้อม `cake`)
- Produces: `CashServicePicker` แสดงเฉพาะบริการที่ `scopeAllows(scope, props.cake)` เป็น true; บริการที่เปิดแต่ไม่อยู่ในขอบเขตไม่ขึ้นปุ่ม และถ้าค่าที่เลือกไว้ไม่อยู่ในขอบเขตแล้ว ให้เคลียร์และแสดง `err` เดิม

- [ ] **Step 1: เขียนเทสต์ที่ล้มเหลว** ตรวจจาก source ว่า `CashServicePicker.vue` รับ prop `cake` และมีการกรอง `kinds` ด้วย `scopeAllows`
- [ ] **Step 2: รันให้ล้มเหลว**
- [ ] **Step 3: เพิ่ม prop `cake` และกรอง `kinds`** ใน computed `kinds` และส่ง `:cake="form"` จาก `ItemEditor.vue`
- [ ] **Step 4: รันเทสต์ให้ผ่าน** และ `node scripts/run-tests.mjs`

## Task 5: แสดงและแก้ขอบเขตจากหน้าตัวเลือก

**Files:**
- ยืนยันก่อนทำ: หาไฟล์หน้าแก้ตัวเลือก/ประเภทในโฟลเดอร์ `src/views/manage/` ด้วย `grep -rln "optionGroups" src/views/manage`
- Modify: ไฟล์ที่พบ (เพิ่มส่วนแสดงบริการที่รองรับ ผูกค่าเดียวกับ `db.shop.cashService`)
- Test: เทสต์ source-level คู่กับไฟล์ที่แก้

**Interfaces:**
- Consumes: Task 2 (`scope`)
- Produces: หน้าตัวเลือกอ่านและบันทึก `scope` ผ่านทางบันทึกการตั้งค่าร้านเดิมเท่านั้น (ไม่สร้างที่เก็บใหม่บนตัวเลือก)

- [ ] **Step 1: ยืนยันไฟล์เป้าหมาย** รันคำสั่งค้นหาข้างบนและบันทึกชื่อไฟล์ใน PR ถ้าไม่พบหน้าที่เหมาะสม หยุดและรายงานก่อนเดา
- [ ] **Step 2: เขียนเทสต์ที่ล้มเหลว** ว่าไฟล์นั้นมีการอ้างถึง `cashService` และไม่มีที่เก็บขอบเขตแยก
- [ ] **Step 3: รันให้ล้มเหลว**
- [ ] **Step 4: เพิ่มส่วนแสดงและแก้ไข** โดยใช้ตัวควบคุมเดียวกับ Task 3
- [ ] **Step 5: รันเทสต์และ build** `node scripts/run-tests.mjs` และ `npx vite build`

## Task 6: ทดสอบ e2e และตรวจรวม

**Files:**
- Create: `e2e/cashScope.ui.e2e.mjs` (ไฟล์ใหม่ รูปแบบเดียวกับ `e2e/orderItemPicker.ui.e2e.mjs`)

**Interfaces:**
- Consumes: Task 3, Task 4, Task 5
- Produces: ไม่มี (ขั้นสุดท้าย)

- [ ] **Step 1: เขียน e2e ที่ล้มเหลว** เคส: เค้กที่ประเภทอยู่นอกขอบเขต ไม่มีปุ่มซ่อนเงิน; เค้กในขอบเขตมีปุ่ม; ร้านที่ไม่ตั้งขอบเขตมีปุ่มทุกเค้ก; และไม่มี error ของหน้า (`pageerror`)
- [ ] **Step 2: รันให้ล้มเหลว** `node e2e/cashScope.ui.e2e.mjs -- --trace off` (ใช้ `--trace off` ตาม Playwright ของโปรเจกต์)
- [ ] **Step 3: รันหลังงาน Task 1–5 ให้ผ่าน** ทุกเคส
- [ ] **Step 4: ตรวจภาพที่ 1280px และ 390px** ด้วย Playwright (deviceScaleFactor 2 เฉพาะภาพที่ต้องดูจริง) และรายงานผล
- [ ] **Step 5: ตรวจรวม** `node scripts/run-tests.mjs`, `npx vite build`, `node scripts/bundle-budget.mjs`, `node src/lib/schedlibSync.test.mjs`

---

## Self-Review

- **Spec coverage:** ขอบเขตตามประเภท (Task 1–2), ตามตัวเลือกย่อย (Task 1–2), ตั้งค่าจากหน้าร้าน (Task 3), เห็นและแก้จากหน้าตัวเลือก (Task 5), ใบเสนอในแชทผ่าน `customerFacing` (Task 2 คงพฤติกรรมเดิม) ครบ
- **Review Focus:** ข้อ 1 ครอบคลุมใน Task 1 เคส `typeId: null`; ข้อ 2 บันทึกพฤติกรรมใน Task 1; ข้อ 3 และ 5 ยังไม่มีเทสต์โดยตรง ต้องเพิ่มใน Task 1 และ 3 ระหว่างลงมือ; ข้อ 4 ครอบคลุมใน Task 1
- **ความสอดคล้องของชื่อ:** `scopeOf`, `cakeOptionIds`, `scopeAllows` ใช้ชื่อเดียวกันทุก Task
- **ข้อจำกัด:** Task 5 ต้องยืนยันไฟล์เป้าหมายก่อนเสมอ ถ้าไม่พบจะหยุดและรายงาน
