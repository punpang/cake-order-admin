// แถบรูปแบบรายงานในหน้าบัญชี: มือถือ 390px มีขอบจางด้านขวาเมื่อยังเลื่อนได้ และหายเมื่อเลื่อนถึงปลาย · จอ 1280px ไม่มีขอบจาง · ไม่มีแนวนอนล้นของหน้า
// โหมดเชื่อม Supabase · เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/accountingReportsScrollHint.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go } = app
const s = stepper(page)
const strip = () => page.locator('div.overflow-x-auto').filter({ hasText: 'แยกประเภท' }).first()
const fade = () => page.locator('div[aria-hidden="true"].bg-linear-to-r')
try {
  await go('/admin/accounting')
  await page.getByRole('tab', { name: 'รายงาน', exact: true }).click()
  await page.getByRole('button', { name: 'แยกประเภท', exact: true }).waitFor({ timeout: 10000 })
  await s.step('390px: มีขอบจางด้านขวาเมื่อยังมีชิปให้เลื่อน', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(400)
    const scrollable = await strip().evaluate((el) => el.scrollWidth > el.clientWidth + 2)
    assert.equal(scrollable, true, 'แถบไม่ได้เลื่อนได้ทั้งที่ควรมีชิปล้น')
    assert.equal(await fade().count(), 1, 'ไม่มีขอบจางด้านขวา')
    const box = await fade().boundingBox()
    assert.ok(box && box.x + box.width <= 390 + 1 && box.width >= 40, 'ขอบจางไม่ได้อยู่ที่ขอบขวาจอ')
  })
  await s.step('390px: เลื่อนถึงปลายแล้วขอบจางหาย และชิปสุดท้ายแตะได้', async () => {
    await strip().evaluate((el) => { el.scrollLeft = el.scrollWidth })
    await page.waitForTimeout(400)
    assert.equal(await fade().count(), 0, 'ขอบจางยังค้างทั้งที่เลื่อนถึงปลายแล้ว')
    await page.getByRole('button', { name: 'แยกประเภท', exact: true }).click()
    await page.waitForTimeout(300)
    assert.equal(await page.getByRole('button', { name: 'แยกประเภท', exact: true }).getAttribute('class').then((c) => c.includes('chip-on')), true, 'ชิปสุดท้ายแตะแล้วไม่เลือก')
  })
  await s.step('390px: ไม่มีแนวนอนล้นของหน้า', async () => {
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 1, `ล้นแนวนอน ${over}px`)
  })
  await s.step('1280px: ไม่มีขอบจาง', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(400)
    assert.equal(await fade().isVisible().catch(() => false), false, 'จอกว้างยังแสดงขอบจาง')
  })
  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
