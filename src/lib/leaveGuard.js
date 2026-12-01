// เตือนก่อนออกจากหน้าที่มีการแก้ไขยังไม่บันทึก (เปลี่ยนเส้นทางในแอป + ปิด/รีเฟรชแท็บ)
import { onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { askConfirm } from './confirm'

// isDirty: () => boolean
export function useLeaveGuard(isDirty) {
  const router = useRouter()
  onBeforeRouteLeave(async (to, from) => {
    if (!isDirty()) return true
    const ok = await askConfirm({ title: 'ออกจากหน้านี้?', message: 'มีการแก้ไขที่ยังไม่บันทึก จะหายไปถ้าออกตอนนี้', okText: 'ออกโดยไม่บันทึก', danger: true })
    // กดยกเลิก: vue-router ไม่คืน URL เองเมื่อ guard คืน false จึงคืนไปที่หน้าเดิมให้ (force กันการข้ามกรณีปลายทางเหมือนเดิม)
    if (!ok) setTimeout(() => router.replace({ path: from.path, query: from.query, hash: from.hash, force: true }), 0)
    return ok
  })
  const unload = (e) => { if (isDirty()) { e.preventDefault(); e.returnValue = '' } }
  onMounted(() => window.addEventListener('beforeunload', unload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', unload))
}
