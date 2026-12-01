// หน้าผู้ดูแลที่ยังไม่เคยตรวจ layout: ไม่มีแนวนอนล้นที่ 390px (ออร์เดอร์ · ชำระเงิน · แดชบอร์ด · วัตถุดิบ · ครัว · บัญชี)
// แดชบอร์ดจอ 1280: 3 การ์ดบนสุดแถวเดียว · งานค้างเต็มแถว · การเข้าชมเต็มแถวล่าง · บัญชีหัวข้อไม่ถูกตัดบนมือถือ
// โหมดเชื่อม Supabase · เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/manageLayoutMobile.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper, at } from './_supabaseApp.mjs'

const cust = (id, name) => ({ id, name, phone: '0850001111', note: '', data: { memberCode: 'M' + id, points: [] }, updated_at: at(5), created_at: at(30) })
const pick = () => new Date(Date.now() + 3 * 3600e3).toISOString()
const row = (id, code, c, total) => ({ id, code, customer_id: c, status: 'new', fulfillment: 'pickup', channel: 'store', updated_at: at(1), created_at: at(1), data: { pickupAt: pick(), total, items: [{ id: 'l' + id, name: 'เค้กทดสอบ', qty: 1, unitPrice: total, lineTotal: total }], createdAt: at(1), payments: [], balance: total } })

const app = await startApp({ tables: { punpang_customers: [cust('c1', 'มาลี ทดสอบ')], punpang_orders: [row('o1', 'ORD-0001', 'c1', 450)] } })
const { page, go } = app
const s = stepper(page)
const card = (title) => page.locator('section.card', { has: page.getByRole('heading', { name: title, exact: true }) })
try {
  await s.step('390px: ทุกหน้าหลังบ้านไม่มีแนวนอนล้น', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    for (const r of ['orders', 'payments', 'dashboard', 'materials', 'production', 'accounting']) {
      await go('/admin/' + r)
      await page.waitForTimeout(600)
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      assert.ok(over <= 1, `/admin/${r} ล้นแนวนอน ${over}px`)
    }
  })
  await s.step('390px: หัวข้อบัญชีแสดงคำอธิบายครบ (ไม่ถูกตัดด้วย …)', async () => {
    await go('/admin/accounting')
    const cut = await page.locator('h1.page-title').locator('xpath=following-sibling::p').evaluate((el) => el.scrollWidth > el.clientWidth + 1)
    assert.equal(cut, false, 'คำอธิบายหัวข้อบัญชีถูกตัดด้วย …')
  })
  await s.step('1280px: แดชบอร์ด 3 การ์ดบนสุดแถวเดียว และงานค้างอยู่แถวถัดไปเต็มความกว้าง', async () => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await go('/admin/dashboard')
    await page.waitForTimeout(600)
    const top = []
    for (const t of ['ออร์เดอร์ที่ยังไม่ปิด', 'แชทที่รอตอบ', 'ลูกค้าในเพจ (ทักแชท Facebook)']) {
      top.push(await card(t).boundingBox())
    }
    assert.ok(top.every(Boolean), 'ไม่พบการ์ดบนสุดครบ 3 ใบ')
    assert.ok(top.every((b) => Math.abs(b.y - top[0].y) < 4), `การ์ดบนสุดไม่อยู่แถวเดียว: ${JSON.stringify(top.map((b) => b.y))}`)
    const queue = await card('งานค้างที่ต้องตรวจ').boundingBox()
    const traffic = await card('การเข้าชมหน้าเว็บลูกค้า').boundingBox()
    assert.ok(queue && traffic, 'ไม่พบการ์ดงานค้างหรือการเข้าชม')
    assert.ok(queue.y > top[0].y + top[0].height - 1, 'งานค้างไม่ได้อยู่ต่ำกว่าแถวบนสุด')
    assert.ok(traffic.y > queue.y + queue.height - 1, 'การเข้าชมไม่ได้อยู่ต่ำกว่างานค้าง')
    assert.ok(Math.abs(traffic.width - queue.width) < 4, `การเข้าชมกับงานค้างกว้างไม่เท่ากัน: ${traffic.width} vs ${queue.width}`)
  })
  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
