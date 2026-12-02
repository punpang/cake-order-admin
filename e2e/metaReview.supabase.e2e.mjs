// หน้า Meta review (ภาษาอังกฤษ): แสดง Page ที่เชื่อม → เลือกผู้รับ → ส่งข้อความผ่าน fb-send (เซิร์ฟเวอร์จำลอง · ไม่แตะ Facebook จริง)
// M1: แสดงชื่อและ Page ID · M2: ส่งข้อความถึง PSID ที่เลือกและแสดงผล · M3: ไม่มีข้อผิดพลาดในหน้า
// รัน: node e2e/metaReview.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

const sent = []
const app = await startApp({
  tables: {
    punpang_chats: [{ id: 'ch1', channel: 'facebook', external_id: 'p1', customer_id: null, updated_at: at(0), data: { profileName: 'Customer A', messages: [], unreadStaff: 0, updatedAt: at(0), lastInboundAt: at(0) } }],
  },
  fn: {
    'fb-connect': (b) => (b.action === 'status' ? { page: { name: 'Punpang Bakery', id: '1234567890' } } : {}),
    'fb-send': (b) => { sent.push(b); return { ok: true } },
  },
})
const { page, go } = app
const { step, finish } = stepper(page)

try {
  await go('/admin/meta-review')

  await step('M1: แสดงชื่อและ Page ID ของ Facebook Page ที่เชื่อมไว้', async () => {
    await page.getByText('Punpang Bakery').waitFor({ timeout: 10000 })
    await page.getByText('1234567890').waitFor({ timeout: 10000 })
  })

  await step('M2: ส่งข้อความถึงผู้รับที่เลือก แล้วแสดงผลเป็นภาษาอังกฤษ', async () => {
    await page.getByLabel('Recipient', { exact: true }).selectOption('p1')
    await page.getByLabel('Message', { exact: true }).fill('Hello from the review demo')
    await page.getByRole('button', { name: 'Send' }).click()
    await page.getByText('Accepted by the Messenger API').waitFor({ timeout: 10000 })
    assert.equal(sent.length, 1, 'ต้องเรียก fb-send 1 ครั้ง')
    assert.equal(sent[0].psid, 'p1')
    assert.equal(sent[0].text, 'Hello from the review demo')
  })

  await step('M3: ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(finish() ? 1 : 0)
