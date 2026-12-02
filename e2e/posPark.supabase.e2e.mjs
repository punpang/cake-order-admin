// พักบิลหน้าร้านบนแอปจริงที่เชื่อม Supabase (เซิร์ฟเวอร์จำลองในเครื่อง · ไม่แตะฐานข้อมูลจริง)
// P1: พักตะกร้า → บิลพักถูกบันทึกเป็น pos_parked บนเซิร์ฟเวอร์ และยังไม่ตัดสต็อก
// P2: เรียกบิลพักกลับจากแท็บบิล → ตะกร้ากลับมา และบิลพักปิดเป็นยกเลิกแบบ resumed
// ข้อจำกัด: ไม่ทดสอบ RLS/Realtime/เครือข่ายจริง (RLS อยู่ใน supabase/tests/pos_parked_guard.test.sql)
// รัน: node e2e/posPark.supabase.e2e.mjs
import assert from 'node:assert/strict'
import { startApp, stepper } from './_supabaseApp.mjs'

const app = await startApp({
  tables: {
    punpang_items: [{ id: 'rt1', kind: 'retail', name: 'คัพเค้กวานิลลา', price: 45, active: true, data: { stock: 50, category: 'คัพเค้ก' } }],
  },
})
const { page, mock, go } = app
const { step, finish } = stepper(page)
const parkedOnServer = () => (mock.db.punpang_orders || []).filter((o) => o.channel === 'pos' && o.status === 'pos_parked')
const stockOf = () => (mock.db.punpang_items || []).find((i) => i.id === 'rt1')?.data?.stock

try {
  await step('P1: พักตะกร้า → บิลพักขึ้นเซิร์ฟเวอร์ และไม่ตัดสต็อก', async () => {
    await go('/admin/pos')
    const open = page.getByRole('button', { name: 'เปิดกะ', exact: true })
    if (await open.isVisible().catch(() => false)) { await open.click(); await page.waitForTimeout(800) }
    await page.getByRole('button', { name: 'ลูกค้าทั่วไป', exact: true }).first().click()
    await page.getByRole('button', { name: /คัพเค้กวานิลลา/ }).first().click()
    await page.getByRole('button', { name: 'พักบิล', exact: true }).first().click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'พักบิล', exact: true }).click()
    let parked = []
    for (let i = 0; i < 40 && !parked.length; i++) { await page.waitForTimeout(250); parked = parkedOnServer() }
    assert.equal(parked.length, 1, 'ต้องมีบิลพักหนึ่งบิลบนเซิร์ฟเวอร์')
    assert.equal(stockOf(), 50, 'ตอนพักต้องไม่ตัดสต็อก')
  })

  await step('P2: เรียกบิลพักกลับจากแท็บบิล → ตะกร้ากลับมา และบิลพักปิดเป็นยกเลิกแบบ resumed', async () => {
    await page.getByRole('button', { name: /^บิล \d+$/ }).first().click()
    await page.getByRole('button', { name: /^เรียกบิล .+ กลับมาขาย$/ }).first().click()
    let cancelled = null
    for (let i = 0; i < 40 && !cancelled; i++) {
      await page.waitForTimeout(250)
      cancelled = (mock.db.punpang_orders || []).find((o) => o.channel === 'pos' && o.status === 'cancelled' && o.data?.cancel?.kind === 'resumed')
    }
    assert.ok(cancelled, 'บิลพักต้องถูกปิดเป็นยกเลิกแบบ resumed')
    assert.equal(parkedOnServer().length, 0, 'ไม่ควรเหลือบิลพักที่ยังเปิดอยู่')
    await page.getByRole('button', { name: /^ขาย$/ }).first().click()
    await page.getByRole('button', { name: 'เพิ่ม', exact: true }).first().waitFor({ timeout: 5000 }) // มีแถวในตะกร้าแล้ว
    assert.equal(stockOf(), 50, 'การเรียกกลับต้องไม่คืนสต็อกซ้ำ')
  })

  await step('ไม่มีข้อผิดพลาดในหน้า', async () => assert.deepEqual(app.pageErrors().slice(0, 3), []))
} finally {
  await app.close()
}
process.exit(finish() ? 1 : 0)
