// เปลี่ยนสถานะหลายออร์เดอร์พร้อมกัน (ฟังก์ชันล้วน) · เฉพาะขั้นผลิตและพร้อมส่ง
// ทุกออร์เดอร์ยังผ่าน setStatus ตัวเดียวกับการทำทีละรายการ (ประวัติ การแจ้งเตือน และกติกาทั้งหมดเหมือนเดิม)

// สถานะปลายทางที่ทำเป็นกลุ่มได้ · from = สถานะต้นทางที่อนุญาต · delivery = ใช้กับงานจัดส่งเท่านั้น
export const BULK_TARGETS = {
  preparing: { label: 'เริ่มเตรียม', text: 'เริ่มเตรียมสินค้า', perm: 'startPreparing', from: ['payment_confirmed', 'order_confirmed'] },
  prepared: { label: 'เตรียมเสร็จ', text: 'เตรียมสินค้าเสร็จแล้ว', perm: 'markPrepared', from: ['preparing'] },
  ready_to_ship: { label: 'พร้อมจัดส่ง', text: 'พร้อมจัดส่งแล้ว', perm: 'deliverShipping', from: ['prepared'], delivery: true },
}

// คืน { ok: true } หรือ { ok: false, reason } · ตรวจสิทธิ์ สถานะต้นทาง และประเภทการรับ
export function canBulkMove(order, target, can) {
  const rule = BULK_TARGETS[target]
  if (!rule) return { ok: false, reason: 'สถานะนี้เปลี่ยนเป็นกลุ่มไม่ได้' }
  if (!can(rule.perm)) return { ok: false, reason: 'ไม่มีสิทธิ์' }
  if (!rule.from.includes(order.status)) return { ok: false, reason: 'ไม่อยู่ในขั้นก่อนหน้า' }
  if (rule.delivery && order.fulfillment !== 'delivery') return { ok: false, reason: 'ไม่ใช่งานจัดส่ง' }
  return { ok: true }
}

// ทำทีละออร์เดอร์ผ่าน setStatus ที่ส่งเข้ามา · ถือว่าสำเร็จเมื่อสถานะเปลี่ยนจริงเท่านั้น (setStatus บางกรณีคืนค่าว่างเงียบ ๆ)
// opts.notify / opts.sms ค่าเริ่มต้นปิด (false) ตามที่ตกลง · คืน { done: [id], failed: [{ id, error }], skipped: [{ id, reason }] }
export function runBulk(orders, target, can, setStatusFn, opts = {}) {
  const rule = BULK_TARGETS[target]
  const eligible = []
  const skipped = []
  for (const o of orders) {
    const r = canBulkMove(o, target, can)
    if (r.ok) eligible.push(o)
    else skipped.push({ id: o.id, reason: r.reason })
  }
  const done = []
  const failed = []
  for (const o of eligible) {
    // จับ error ราย ออร์เดอร์ เพื่อไม่ให้ออร์เดอร์หนึ่งทำให้รายการที่เหลือถูกข้าม
    let res
    try {
      res = setStatusFn(o, target, rule.text, { notify: opts.notify === true, sms: opts.sms === true })
    } catch (e) {
      res = { error: e?.message || 'เกิดข้อผิดพลาด' }
    }
    if (o.status === target) done.push(o.id)
    else failed.push({ id: o.id, error: res?.error || 'เปลี่ยนสถานะไม่สำเร็จ' })
  }
  return { done, failed, skipped }
}
