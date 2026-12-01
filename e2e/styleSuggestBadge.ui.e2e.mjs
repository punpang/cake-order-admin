// ป้าย "แนะนำจาก 1 ชุด" และราคาแนะนำในหน้าตัวเลือกรูปแบบตกแต่ง (มาตราฐาน) ในเบราว์เซอร์จริง
// ใช้ข้อมูลจำลองในหน่วยความจำ (ไม่แตะฐานจริง) ตั้งให้ตรงกับชุด b1 (own, ส่วนลด s1–s3) และ b2 (central)
// รัน: node e2e/styleSuggestBadge.ui.e2e.mjs -- --trace off
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const STYLE = 'omw85jyy0iqz0d'
const server = await createServer({ root: ROOT, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] })
const results = []
const check = async (name, fn) => {
  try { await fn(); results.push(`PASS ${name}`) } catch (e) { results.push(`FAIL ${name}: ${e.message.split('\n')[0]}`) }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(e.message))
  await page.goto(`${base}/#/admin/settings/options/g_style`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => !document.body.innerText.includes('กำลังเตรียมข้อมูล'), null, { timeout: 60000 })
  await page.evaluate(async (style) => {
    const S = await import('/src/data/store.js')
    const sizes = { s1: 50, s2: 100, s3: 150, s4: 250 }
    const setPrices = (gid, oid, sp) => {
      const o = S.db.optionGroups.find((g) => g.id === gid).options.find((x) => x.id === oid)
      Object.assign(o, { price: 0, priceType: 'size', sizePrices: sp, typePrices: {}, typePrice: {} })
    }
    setPrices('g_filling', 'f2', sizes)
    setPrices('g_filling', 'f3', sizes)
    setPrices('g_topping', 'tp2', { ...sizes, s4: 600 })
    const st = S.db.optionGroups.find((g) => g.id === 'g_style')
    st.options = [
      { id: style, name: 'มาตราฐาน', active: true, price: 0, priceType: 'fixed', sizePrices: {}, typePrices: {}, typePrice: {}, allow: {}, forces: {}, images: [], recipe: [], groups: [], types: [] },
      { id: 'omw8bu0e8r58fz', name: 'รูปภาพ', active: true, price: 0, priceType: 'fixed', sizePrices: {}, typePrices: {}, typePrice: {}, allow: {}, forces: {}, images: [], recipe: [], groups: [], types: [] },
    ]
    S.db.bundles = [
      { id: 'b1', name: 'แยมสตรอว์เบอร์รี + แยมบลูเบอร์รี', active: true, pct: null, items: [{ groupId: 'g_filling', optionId: 'f2' }, { groupId: 'g_filling', optionId: 'f3' }], types: ['t1'], discount: { s4: 60 }, typePct: {}, styleMode: { [style]: 'own' }, styleDiscount: { [style]: { s1: 20, s2: 80, s3: 150 } } },
      { id: 'b2', name: 'แยมสตรอว์เบอรี + แยมสตรอว์เบอรี่', active: true, pct: null, items: [{ groupId: 'g_filling', optionId: 'f2' }, { groupId: 'g_topping', optionId: 'tp2' }], types: ['t1'], discount: { s4: 100 }, typePct: {}, styleMode: { [style]: 'central' }, styleDiscount: {} },
    ]
  }, STYLE)
  await page.evaluate(() => { location.hash = '#/admin/settings/options/g_style' })
  await page.getByText('มาตราฐาน', { exact: true }).first().waitFor({ timeout: 15000 })
  await page.getByText('มาตราฐาน', { exact: true }).first().click()
  await page.locator('[data-style-mode="b2:own"]').first().waitFor({ timeout: 10000 })
  await page.locator('[data-style-mode="b2:own"]').first().click()
  await check('ตั้ง b2 เป็น own แล้วขึ้นป้าย "แนะนำจาก 1 ชุด"', () => page.getByText('แนะนำจาก 1 ชุด').first().waitFor({ timeout: 3000 }))
  await page.locator('[data-style-suggest="b2"]').first().click()
  const valueOf = (sel) => page.locator(sel).first().evaluate((el) => (el.tagName === 'INPUT' ? el : el.querySelector('input')).value)
  await check('กดใช้ราคาแนะนำแล้วช่องขนาด s1/s2/s3 เป็น 80/120/150', async () => {
    assert.equal(Number(await valueOf('[data-style-sale="b2:s1"]')), 80)
    assert.equal(Number(await valueOf('[data-style-sale="b2:s2"]')), 120)
    assert.equal(Number(await valueOf('[data-style-sale="b2:s3"]')), 150)
  })
  await check('ไม่มี pageerror', async () => assert.deepEqual(pageErrors, []))
} catch (e) {
  results.push('FAIL ' + e.message.split('\n')[0])
} finally {
  await browser.close()
  await server.close()
}
console.log(results.join('\n'))
if (results.some((r) => r.startsWith('FAIL'))) process.exit(1)
