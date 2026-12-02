// ทดสอบตรรกะของหน้า Meta review (src/lib/metaReview.js) · รัน: node src/lib/metaReview.test.mjs
import assert from 'node:assert/strict'
import { validText, sendStatus, facebookRecipients, MAX_TEXT } from './metaReview.js'

let fails = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }

t('ข้อความว่างหรือเกินกำหนดใช้ไม่ได้', () => {
  assert.equal(validText(''), false)
  assert.equal(validText('   '), false)
  assert.equal(validText('Hello'), true)
  assert.equal(validText('a'.repeat(MAX_TEXT)), true)
  assert.equal(validText('a'.repeat(MAX_TEXT + 1)), false)
})

t('ผลการส่งแสดงเป็นภาษาอังกฤษ', () => {
  assert.equal(sendStatus({ ok: true }), 'Accepted by the Messenger API')
  assert.equal(sendStatus({ error: 'เกิน 24 ชั่วโมง' }), 'Send failed: เกิน 24 ชั่วโมง')
  assert.equal(sendStatus({}), 'Send failed: unknown error')
  assert.equal(sendStatus(null), '')
})

t('เลือกเฉพาะแชท Facebook ที่มี PSID และไม่แสดงชื่อลูกค้าจริง', () => {
  const chats = [
    { channel: 'facebook', externalId: 'p1', profileName: 'ลูกค้า A' },
    { channel: 'instagram', externalId: 'i1', profileName: 'IG' },
    { channel: 'facebook', externalId: '', profileName: 'ไม่มี PSID' },
    { channel: 'facebook', externalId: 'p2' },
  ]
  assert.deepEqual(facebookRecipients(chats), [
    { psid: 'p1', label: 'Conversation (ID …p1)' },
    { psid: 'p2', label: 'Conversation (ID …p2)' },
  ])
  assert.deepEqual(facebookRecipients(null), [])
})

console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
process.exit(fails ? 1 : 0)
