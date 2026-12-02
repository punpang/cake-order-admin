// ตรรกะของหน้า /admin/meta-review (ภาษาอังกฤษสำหรับทีมรีวิวของ Meta) · ไม่มีผลข้างเคียง
export const MAX_TEXT = 1000

export function validText(text) {
  const s = String(text || '').trim()
  return s.length > 0 && s.length <= MAX_TEXT
}

// ผลการส่งจาก fb-send → ข้อความแสดงผลภาษาอังกฤษ
export function sendStatus(r) {
  if (!r) return ''
  if (r.ok) return 'Accepted by the Messenger API'
  return `Send failed: ${r.error || 'unknown error'}`
}

// แชท Facebook ที่มี PSID → รายการผู้รับ (ไม่แสดงชื่อลูกค้าจริงในหน้ารีวิว)
export function facebookRecipients(chats) {
  return (chats || [])
    .filter((c) => c.channel === 'facebook' && c.externalId)
    .map((c) => ({ psid: c.externalId, label: `Conversation (ID …${String(c.externalId).slice(-4)})` }))
}
