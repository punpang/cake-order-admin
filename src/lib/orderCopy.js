// สั่งซ้ำออเดอร์ประจำ: คัดลอกรายการสินค้าจากออเดอร์เดิมเป็นรายการตั้งต้นของออเดอร์ใหม่
// ไม่คัดลอกโปรโมชันของแถม และบริการเงินที่ระบบสร้างให้อัตโนมัติ (ระบบคิดใหม่ตอนบันทึก)
// ราคาไม่ได้มาจากออเดอร์เดิม: ออเดอร์ใหม่คิดราคาใหม่ตามราคาปัจจุบันเสมอ
export function isGeneratedLine(it) {
  return !it || it.promoGift === true || it.forItem !== undefined || String(it.id ?? '').startsWith('svc-')
}

export function reorderItemsFrom(order) {
  return (order?.items || [])
    .filter((it) => !isGeneratedLine(it))
    .map((it) => JSON.parse(JSON.stringify(it))) // คัดลอกลึก (ข้อมูลเป็น Vue proxy ใช้ structuredClone ไม่ได้): แก้รายการใหม่ไม่กระทบออเดอร์เดิม
}
