// กราฟยอดขายรายวันบนแดชบอร์ด: แอดมิน (มี viewProfit) เห็นและสลับ 7/30 วันได้ · พนักงานขาย (ไม่มี viewProfit) ไม่เห็นการ์ดนี้
// โหมด Supabase เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/dashboardSalesTrend.ui.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go } = app
const s = stepper(page)
const trendCard = () => page.getByRole('group', { name: 'ช่วงวัน' })
const heading = () => page.getByRole('heading', { name: /ยอดขายรายวัน/ })

try {
  await s.step('แอดมิน: เห็นการ์ดยอดขายรายวัน และสลับเป็น 30 วันได้', async () => {
    await go('/admin/dashboard')
    await page.waitForTimeout(800)
    assert.equal(await heading().count(), 1, 'ไม่พบการ์ดยอดขายรายวันของแอดมิน')
    await page.getByRole('button', { name: '30 วัน' }).click()
    assert.equal(await page.getByRole('button', { name: '30 วัน' }).getAttribute('aria-pressed'), 'true')
    assert.equal(await page.getByRole('button', { name: '7 วัน' }).getAttribute('aria-pressed'), 'false')
    assert.equal(await page.locator('[aria-label="กราฟยอดขายรายวัน"] > div').count(), 30)
  })

  await s.step('พนักงานขาย (ไม่มี viewProfit): ไม่เห็นการ์ดยอดขาย แต่ยังเห็นภาพรวมออร์เดอร์', async () => {
    // โหมด Supabase สิทธิ์มาจากพนักงานที่ล็อกอิน (staffState.staff.perms) จึงลดสิทธิ์ของผู้ใช้ปัจจุบันให้เหลือแบบพนักงานขาย
    await page.evaluate(async () => {
      const A = await import('/src/lib/staffAuth.js')
      A.staffState.staff = { ...A.staffState.staff, perms: ['viewAllOrders'] }
    })
    await go('/admin/dashboard')
    await page.waitForTimeout(800)
    assert.equal(await heading().count(), 0, 'พนักงานขายไม่ควรเห็นการ์ดยอดขาย')
    assert.equal(await trendCard().count(), 0)
    assert.equal(await page.getByRole('heading', { name: 'ออร์เดอร์ที่ยังไม่ปิด' }).count(), 1, 'ภาพรวมออร์เดอร์ต้องยังแสดง')
  })

  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
