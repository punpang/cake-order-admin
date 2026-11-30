// ทดสอบหน้าถุงเงิน (เส้นทาง /admin/tungngern) ด้วยเซิร์ฟเวอร์จำลอง: แท็บ รายละเอียด ปิดบังเลข ชื่อแอป และ redirect ของเส้นทางเก่า
// รัน: node e2e/tungngernPage.supabase.e2e.mjs -- --trace off
import assert from 'node:assert/strict'
import { startApp } from './_supabaseApp.mjs'

const at = (m) => new Date(Date.now() - m * 60000).toISOString()
const inbox = [
  { id: 'i1', received_at: at(2), app: 'com.tungngern.app', app_name: 'ถุงเงิน', event: 'transfer', title: 'รับเงิน 1234567', text: 'โอนจากบัญชี 9876543210 จำนวน 500 บาท', stored: true, reason: '' },
  { id: 'i2', received_at: at(5), app: 'com.other.bank', app_name: 'ธนาคารอื่น', event: 'notify', title: 'แจ้งเตือน', text: 'ไม่ใช่ยอดรับ', stored: false, reason: 'ชื่อแอปไม่ตรง' },
]
const transfers = [{ id: 't1', ref: '123456789', amount: 500, received_at: at(2), app: 'com.tungngern.app', text: 'โอน 500 บาท', created_at: at(2) }]
const app = await startApp({
  tables: {
    tungngern_inbox: inbox,
    tungngern_transfers: transfers,
    tungngern_app_names: [],
  },
})
try {
  const { page, base, go, errors, pageErrors, close } = app
  await go('/admin/tungngern')
  await page.waitForSelector('[role="tab"]', { timeout: 20000 })
  assert.match(await page.locator('body').innerText(), /รับยอดแล้ว|ยังไม่มีรายการรับยอด/, 'ต้องแสดงสถานะการรับยอด')
  // ข้อความ: ตัวเลขยาวถูกปิดบัง
  const body = await page.locator('body').innerText()
  assert.ok(!body.includes('9876543210'), 'เลขบัญชียาวต้องถูกปิดบัง')
  assert.ok(body.includes('••••••'), 'ต้องมีเครื่องหมายปิดบัง')
  // ขยายรายการข้อความแรกเพื่อดูรายละเอียด
  const first = page.locator('section[aria-label="ข้อความที่ส่งเข้ามาล่าสุด"] li button').first()
  await first.click()
  assert.equal(await first.getAttribute('aria-expanded'), 'true', 'แถวที่กดต้องขยาย')
  assert.match(await page.locator('body').innerText(), /รหัสแอป/)
  // แท็บแอป
  await page.getByRole('tab', { name: 'แอปที่ส่งเข้ามา' }).click()
  assert.match(await page.locator('section[aria-label="แอปที่ส่งเข้ามา"]').innerText(), /ธนาคารอื่น|ถุงเงิน/)
  // แท็บชื่อแอป: เพิ่มและลบ
  await page.getByRole('tab', { name: 'ชื่อแอป' }).click()
  await page.getByLabel('ชื่อแอปใหม่').fill('ถุงเงินสาขา 2')
  await page.getByRole('button', { name: 'เพิ่ม' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('ถุงเงินสาขา 2'), null, { timeout: 15000 })
  await page.getByRole('button', { name: 'ลบ ถุงเงินสาขา 2' }).click()
  await page.waitForFunction(() => !document.body.innerText.includes('ถุงเงินสาขา 2'), null, { timeout: 15000 })
  // redirect ของเส้นทางเก่า
  await page.goto(`${base}/#/admin/manee-test`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => location.hash.startsWith('#/admin/tungngern'), null, { timeout: 15000 })
  // มือถือ: ไม่ล้นแนวนอน
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(300)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 0, `ห้ามมีการเลื่อนแนวนอนบนมือถือ (ล้น ${overflow}px)`)
  await page.screenshot({ path: `${process.env.SHOTS_DIR || '/tmp/claude-0/shots'}/tungngern-390.png` })
  assert.deepEqual(pageErrors(), [])
  console.log('✓ หน้าถุงเงิน: แท็บ ปิดบังเลข ชื่อแอป redirect และไม่ล้นบนมือถือ ผ่าน')
} finally {
  await app.close()
}
