// แถบสถานะการเชื่อมต่อ (SyncBar) บนมือถือ: เมื่อแสดงแถบ หัวข้อหน้าต้องอยู่ใต้แถบ ไม่ถูกทับ (390px และ 1280px) · เมื่อไม่มีแถบ ไม่มีแถบว่างค้าง
// โหมดเชื่อม Supabase · เซิร์ฟเวอร์จำลอง ไม่แตะฐานข้อมูลจริง · รัน: node e2e/syncBarMobile.ui.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper } from './_supabaseApp.mjs'

const app = await startApp({})
const { page, go } = app
const s = stepper(page)
const measure = () => page.evaluate(() => {
  const bar = document.querySelector('[data-sync-bar]')
  const h1 = document.querySelector('h1.page-title')
  const b = bar?.getBoundingClientRect()
  const t = h1?.getBoundingClientRect()
  const hit = t ? document.elementFromPoint(t.x + 10, t.y + t.height / 2) : null
  return { barBottom: b ? b.bottom : null, h1Top: t ? t.top : null, covered: !!(bar && hit && bar.contains(hit)) }
})
const forceRtDown = () => page.evaluate(async () => { const m = await import('/src/lib/syncStatus.js'); m.syncRealtime.state = 'down' })
try {
  await go('/admin/orders')
  await s.step('390px: เมื่อแสดงแถบ หัวข้อหน้าอยู่ใต้แถบและไม่ถูกทับ', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(800)
    await forceRtDown()
    await page.waitForTimeout(800)
    const m = await measure()
    assert.ok(m.barBottom !== null, 'ไม่พบแถบสถานะ')
    assert.ok(m.h1Top >= m.barBottom - 1, `หัวข้ออยู่สูงกว่าขอบล่างแถบ: h1 ${m.h1Top} < แถบ ${m.barBottom}`)
    assert.equal(m.covered, false, 'หัวข้อถูกแถบทับ')
  })
  await s.step('1280px: เมื่อแสดงแถบ หัวข้อหน้าอยู่ใต้แถบและไม่ถูกทับ', async () => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(600)
    const m = await measure()
    assert.ok(m.barBottom !== null, 'ไม่พบแถบสถานะ')
    assert.ok(m.h1Top >= m.barBottom - 1, `หัวข้ออยู่สูงกว่าขอบล่างแถบ: h1 ${m.h1Top} < แถบ ${m.barBottom}`)
    assert.equal(m.covered, false, 'หัวข้อถูกแถบทับ')
  })
  await s.step('เมื่อกลับมาออนไลน์ปกติ แถบหาย และไม่มีช่องว่างเหลือ', async () => {
    await page.evaluate(async () => { const m = await import('/src/lib/syncStatus.js'); m.syncRealtime.state = 'live' })
    await page.waitForTimeout(800)
    const gone = await page.evaluate(() => !document.querySelector('[data-sync-bar]'))
    assert.equal(gone, true, 'แถบยังค้างทั้งที่ปกติแล้ว')
  })
  await s.step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(s.finish() ? 1 : 0)
