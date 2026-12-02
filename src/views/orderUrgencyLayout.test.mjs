// ตรวจโครงของป้ายความเร่งด่วนในหน้ารายการออร์เดอร์ (src/views/OrderList.vue) · รัน: node src/views/orderUrgencyLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./OrderList.vue', import.meta.url)), 'utf8')
let fail = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fail++; console.log(`FAIL ${name}: ${e.message}`) } }

t('นำเข้า urgencyOf และมีแผนที่สีตามระดับ', () => {
  assert.match(src, /import \{ urgencyOf, inTodayView \} from '\.\.\/lib\/orderUrgency'/)
  assert.match(src, /const URG_CLS = \{ overdue: /)
})
t('แสดงป้ายในทั้งแถวตารางและแถวการ์ดมือถือ', () => {
  const n = (src.match(/v-if="urgencyOf\(o\)"/g) || []).length
  assert.equal(n, 2)
})

if (fail) { console.log(`ไม่ผ่าน ${fail} กรณี`); process.exit(1) }
console.log('ผ่านทั้งหมด')
