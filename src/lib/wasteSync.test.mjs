// ทดสอบการแปลงแถวของเสียกับตาราง punpang_waste (src/lib/wasteSync.js) ไม่แตะฐานข้อมูลจริง
// รัน: node src/lib/wasteSync.test.mjs
import assert from 'node:assert/strict'
import { wasteToRow, rowToWaste, mergeLoadedWaste, syncPendingWaste } from './wasteSync.js'

let fails = 0
const t = (name, fn) => { try { fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }
const ta = async (name, fn) => { try { await fn(); console.log(`PASS ${name}`) } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`) } }
const entry = { ingredientId: 'm1', name: 'เนย', unit: 'g', qty: 120, reason: 'หมดอายุ', cost: 60, by: 'ครัว', wasteDate: '2026-12-03' }
// client ปลอม: errs[id] = error ที่จะคืนตอน insert แถวนั้น · calls นับจำนวนครั้ง insert
const fakeClient = (errs = {}) => {
  const calls = []
  return { calls, from: () => ({ insert: async (row) => { calls.push(row.id); return { error: errs[row.id] || null } } }) }
}

t('แปลงเป็นแถวโดยย้าย wasteDate ไปคอลัมน์ waste_date', () => {
  const row = wasteToRow('w1', entry)
  assert.equal(row.id, 'w1')
  assert.equal(row.waste_date, '2026-12-03')
  assert.equal('wasteDate' in row.data, false)
  assert.equal(row.data.cost, 60)
})

t('แปลงกลับได้ข้อมูลเดิม (ไปกลับไม่เสียข้อมูล)', () => {
  const back = rowToWaste({ id: 'w1', ...wasteToRow('w1', entry), created_at: '2026-12-03T01:00:00Z' })
  assert.equal(back.wasteDate, '2026-12-03')
  assert.equal(back.qty, 120)
  assert.equal(back.reason, 'หมดอายุ')
  assert.equal(back.createdAt, '2026-12-03T01:00:00Z')
})

await ta('ส่งซ้ำเฉพาะแถวที่ค้าง (synced=false) และ mark เป็น synced เมื่อสำเร็จ', async () => {
  const rows = [{ id: 'a', ...entry, synced: false }, { id: 'b', ...entry, synced: true }]
  const c = fakeClient()
  const r = await syncPendingWaste(c, rows)
  assert.deepEqual(c.calls, ['a'])
  assert.deepEqual(r, { synced: 1, failed: 0 })
  assert.equal(rows[0].synced, true)
  assert.equal(rows[1].synced, true)
})

await ta('แถวที่ส่งไม่สำเร็จคงสถานะ synced=false ไว้ให้รอบถัดไป', async () => {
  const rows = [{ id: 'a', ...entry, synced: false }]
  const r = await syncPendingWaste(fakeClient({ a: { message: 'network', code: '' } }), rows)
  assert.deepEqual(r, { synced: 0, failed: 1 })
  assert.equal(rows[0].synced, false)
})

await ta('id ซ้ำ (23505) นับว่าส่งสำเร็จแล้ว', async () => {
  const rows = [{ id: 'a', ...entry, synced: false }]
  const r = await syncPendingWaste(fakeClient({ a: { message: 'duplicate key', code: '23505' } }), rows)
  assert.deepEqual(r, { synced: 1, failed: 0 })
  assert.equal(rows[0].synced, true)
})

t('โหลดใหม่ไม่ทิ้งรายการที่ค้างอยู่ในเครื่อง', () => {
  const current = [{ id: 'p', ...entry, synced: false }, { id: 'old', ...entry, synced: true }]
  const merged = mergeLoadedWaste(current, [{ id: 'srv', ...entry }])
  assert.deepEqual(merged.map((r) => [r.id, r.synced]), [['srv', true], ['p', false]])
})

console.log(fails ? `ไม่ผ่าน ${fails} กรณี` : 'ผ่านทั้งหมด')
process.exit(fails ? 1 : 0)
