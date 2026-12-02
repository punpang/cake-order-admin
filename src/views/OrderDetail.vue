<script setup>
import MoneyInput from '../components/MoneyInput.vue'
import { orderNo } from '../lib/format'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { loadOneOrder } from '../lib/staffAuth'
import { useRouter } from 'vue-router'
import {
  can, findOrder, findCustomer, setStatus, reportPayment, confirmPayment, receivePaymentNow, revertStatus, setAdjustment, cancelOrder, countPickups,
  updatePaymentRequest, cancelPaymentRequest, cancelConfirmedPayment,
  requestConfirmUnpaid, confirmUnpaid, rejectConfirmUnpaid, grantPayExtension, denyPayExtension,
  saveOrderItem, removeOrderItem, orderDate,
  db, customerPoints, usableDiscountCoupons, removePointsRemote, claimAndApplyCoupon, removeCoupon,
  setBirthday, depositOf, setDelivery, setOrderNotifyChannel,
  refreshOrderGate, reviewOrderGate,
} from '../data/store'
import { orderTotals, shipNetOf } from '../lib/pricing'
import { holdCancelRefundOf } from '../lib/holdMoney'
import { couponQuoteOf, couponTermsText } from '../lib/coupons'
import { QUICK_DUE, quickDue, dueState, remainingText, dueBeforePickup, dueDaysBefore, isHHmm, customerPending } from '../lib/payDue'
import { channelLabel, NOTIFY_EVENTS } from '../lib/constants'
import { askConfirm, askConfirmEx } from '../lib/confirm'
import { showToast } from '../lib/toast'
import { toastSaved } from '../lib/syncStatus'
import { prevStatus } from '../lib/orderFlow'
import { STATUS } from '../lib/constants'
import { orderCost } from '../lib/materials'
import { money, dateTime, toDateStr, pad, num, formatPhone, phoneDigits } from '../lib/format'
import { PAYMENT_METHODS, ROLES } from '../lib/constants'
import StatusBadge from '../components/StatusBadge.vue'
import OrderHistory from '../components/OrderHistory.vue'
import PayDueBadge from '../components/PayDueBadge.vue'
import DiscountDetail from '../components/DiscountDetail.vue'
import ItemCard from '../components/ItemCard.vue'
import ItemEditor from '../components/ItemEditor.vue'
import AppModal from '../components/AppModal.vue'
import AppIcon from '../components/AppIcon.vue'
import SmsTick from '../components/SmsTick.vue'
import NotifyChannelPicker from '../components/NotifyChannelPicker.vue'
import { smsChoice } from '../lib/smsChoice'
import { notifyBoxOf, notifyOf } from '../lib/notifyBox'
import SecureImg from '../components/SecureImg.vue'
import PickupModal from '../components/PickupModal.vue'
import RefundEditor from '../components/RefundEditor.vue'
import RefundPartialDialog from '../components/RefundPartialDialog.vue'
import RefundCancelDialog from '../components/RefundCancelDialog.vue'
import HoldMoneyDialog from '../components/HoldMoneyDialog.vue'
import OrderPayModal from '../components/OrderPayModal.vue'
import PayExtendModal from '../components/PayExtendModal.vue'
import ChangeBuyerModal from '../components/ChangeBuyerModal.vue'
import OrderLinkModal from '../components/OrderLinkModal.vue'
import QrPaymentPanel from '../components/QrPaymentPanel.vue'
import TaxInvoiceModal from '../components/TaxInvoiceModal.vue'
import Receipt from '../components/Receipt.vue'
import { isNative, canAutoPrint } from '../lib/nativeDevices'
import { printOrderReceipt } from '../lib/receiptRaster'
import WorkPhotos from '../components/WorkPhotos.vue'
import { invoiceOfOrder, ensureOrderInvoices } from '../data/acct'
import { defaultRefundMethod, refundList } from '../lib/refund'
import BirthdayFields from '../components/BirthdayFields.vue'
import DeliveryFields from '../components/DeliveryFields.vue'
import { checkMapUrl } from '../lib/delivery'
import { parseBirthday, toForm, mdLabel } from '../lib/birthday'
import { GATE_MESSAGE, gateBlocks } from '../lib/orderGate'

const props = defineProps({ id: { type: String, required: true } })
const order = computed(() => findOrder(props.id))
const router = useRouter()
// สั่งซ้ำ: เปิดฟอร์มออเดอร์ใหม่ของลูกค้าคนเดิม พร้อมรายการจากออเดอร์นี้ (วันรับต้องเลือกใหม่)
function doReorder() {
  if (!order.value?.customerId) return
  router.push({ path: '/admin/orders/new', query: { customer: order.value.customerId, copy: order.value.id } })
}
onMounted(() => { if (!findOrder(props.id)) loadOneOrder(props.id) })
// ใบกำกับภาษีของออร์เดอร์เก่า (นอกช่วงที่โหลด) → ดึงมาก่อน ใช้แสดงสถานะใบ และกันย้อนสถานะออร์เดอร์ที่ออกใบแล้ว
watch(() => props.id, (id) => ensureOrderInvoices(id), { immediate: true })
// ---------- ด่านตรวจออร์เดอร์เสี่ยง: รายการที่ระบบพบว่าผิดต้องให้ผู้จัดการตรวจก่อนยืนยันชำระหรือส่งมอบ ----------
const gate = ref(null) // สถานะด่านล่าสุดจากฐานข้อมูล (โหลดใหม่ก่อนทำรายการที่เกี่ยวข้อง)
const gateBlocked = computed(() => order.value?.channel !== 'pos' && !!gate.value?.blocked)
// มีการกำหนดช่องทางเฉพาะออร์เดอร์นี้ (true/false) จึงเปิดการ์ดค้างไว้ · null = ตามเดิม
const notifyOverridden = computed(() => Object.values(order.value?.notifyChannels || {}).some((v) => v === true || v === false))
const gateHeld = computed(() => order.value?.status !== 'cancelled' && !!gate.value?.hold)
const gateIsPos = computed(() => order.value?.channel === 'pos') // บิลหน้าร้าน: แจ้งให้ตรวจ ไม่กันการขาย
// ยังไม่ชำระ → ด่านกั้นทั้งการยืนยันชำระและการส่งมอบ · ชำระแล้ว → ด่านกั้นเฉพาะการส่งมอบ
const gateNeedsPayReview = computed(() => ['awaiting_payment', 'payment_reported'].includes(order.value?.status))
// การยืนยันชำระจากสถานะรอชำระ/แจ้งยอดแล้วจะเปลี่ยนเป็นยืนยันชำระ จึงต้องถูกด่านกั้น
const gateLocksPay = computed(() => gateBlocked.value && ['awaiting_payment', 'payment_reported'].includes(order.value?.status))
async function loadGate() {
  const id = order.value?.id
  if (!id) return { ok: false, error: 'ไม่พบออร์เดอร์' }
  const r = await refreshOrderGate(id)
  if (r.error) return { ok: false, error: r.error }
  if (order.value?.id === id) gate.value = r.gate // กันผลตอบกลับช้าของออร์เดอร์ก่อนหน้า
  return { ok: true, gate: r.gate }
}
watch(() => order.value?.id, (id) => { gate.value = null; if (id) loadGate() }, { immediate: true })
async function doReviewGate() {
  if (!(await askConfirm({ title: 'ผู้จัดการตรวจรายการเสี่ยงแล้ว', message: `${gateIsPos.value ? 'บิล' : 'ออร์เดอร์'} ${order.value.code} · ยืนยันว่าตรวจรายการที่ระบบพบแล้ว`, okText: 'ตรวจแล้ว' }))) return
  const r = await reviewOrderGate(order.value.id, '')
  if (r.error) return showToast(r.error, 6000)
  gate.value = r.gate
  showToast(gateIsPos.value ? 'บันทึกการตรวจแล้ว' : 'บันทึกการตรวจแล้ว · ยืนยันชำระหรือส่งมอบได้', 4000)
}
const customer = computed(() => order.value && findCustomer(order.value.customerId))
const t = computed(() => orderTotals(order.value))
// ข้อความแจ้งเตือนของออร์เดอร์นี้ (จำลอง)
const messages = computed(() => db.outbox.filter((m) => m.orderId === order.value.id))
const msgOpen = ref(false) // ซ่อนไว้ก่อน กดแสดงเมื่ออยากดู
// ต้นทุนวัตถุดิบ / กำไร (แอดมิน)
const matCost = computed(() => orderCost(order.value, db.optionGroups, db.retailItems, db.ingredients))
const shipCost = computed(() => shipNetOf(t.value))
const cost = computed(() => matCost.value + shipCost.value)
const load = computed(() => countPickups(order.value.pickupAt, order.value.id))
const closed = computed(() => ['delivered', 'cancelled'].includes(order.value.status))

const canDeliver = computed(() =>
  order.value.fulfillment === 'delivery' ? can('deliverShipping') : can('deliverPickup'),
)

const isShip = computed(() => order.value.fulfillment === 'delivery')
// ขั้นจัดส่ง: เตรียมแล้ว → พร้อมจัดส่ง → กำลังจัดส่ง → ส่งมอบ · ออร์เดอร์รับที่ร้าน: เตรียมแล้ว → ส่งมอบ
const canShipStep = computed(() => can('markPrepared') || can('deliverShipping'))
const shipAction = computed(() => {
  const s = order.value.status
  if (!isShip.value) return (s === 'prepared' && canDeliver.value) ? 'deliver' : ''
  if (s === 'prepared' && canShipStep.value) return 'ready'
  if (s === 'ready_to_ship' && can('deliverShipping')) return 'ship'
  if (s === 'shipping' && can('deliverShipping')) return 'deliver'
  return ''
})
const startable = (s) => ['payment_confirmed', 'order_confirmed'].includes(s)
const unpaidStage = (s) => ['awaiting_payment', 'payment_reported'].includes(s)
const primaryAction = computed(() => {
  const s = order.value.status
  return (s === 'draft' && can('sendToPayment'))
    || (startable(s) && can('startPreparing'))
    || (s === 'preparing' && can('markPrepared'))
    || !!shipAction.value
})

const hasActions = computed(() => {
  const s = order.value.status
  return canRevertUi.value
    || (can('cancel') && !closed.value)
    || (s === 'draft' && can('sendToPayment'))
    || (startable(s) && can('startPreparing'))
    || (s === 'preparing' && can('markPrepared'))
    || !!shipAction.value
    || (unpaidStage(s) && (can('confirmUnpaid') || can('requestConfirmUnpaid')))
})

const paidPct = computed(() => (t.value.total > 0 ? Math.min(100, Math.round((t.value.paid / t.value.total) * 100)) : 0))
const initial = (n) => (n || '').replace(/^คุณ/, '').trim().charAt(0)

const nowLocal = () => {
  const d = new Date()
  return `${toDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ---------- แจ้งยอดชำระ / แก้ยอดที่แจ้ง / ยืนยันยอดจริง / รับชำระทันที (โมดัลอยู่ที่ OrderPayModal) ----------
const payOpen = ref(false)
const payMode = ref('new') // new | edit | confirm | direct
const payTarget = ref(null)
async function openPay(mode = 'new', p = null) {
  // ยืนยันชำระ/รับชำระทันทีจากสถานะรอชำระจะเปลี่ยนเป็นยืนยันชำระ → ตรวจด่านใหม่ก่อนเปิดฟอร์ม
  if ((mode === 'confirm' || mode === 'direct') && ['awaiting_payment', 'payment_reported'].includes(order.value?.status)) {
    const g = await loadGate()
    if (!g.ok) return showToast(g.error, 6000)
    if (gateBlocks(order.value, 'payment_confirmed', g.gate)) return showToast(GATE_MESSAGE, 6000)
  }
  payMode.value = mode
  payTarget.value = p
  payOpen.value = true
}
// ใบเสร็จหลังรับชำระ: เปิดทุกครั้งที่รับชำระ · แอป Android ที่ตั้งเครื่องพิมพ์ไว้จะพิมพ์อัตโนมัติ (เหมือนหน้าขาย POS)
const receiptOpen = ref(false)
function onPaid() {
  receiptOpen.value = true
  if (isNative() && canAutoPrint('orderReceipt')) printReceipt()
}
// เว็บ: เปิดหน้าพิมพ์ของเบราว์เซอร์ (ใบเสร็จอยู่ในโมดัล) · แอป Android: ส่งไปเครื่องพิมพ์ Bluetooth ที่ตั้งไว้
function printReceipt() {
  if (!isNative()) return window.print()
  printOrderReceipt(order.value, { section: 'orderReceipt' }).catch((e) => showToast(`พิมพ์ใบเสร็จไม่สำเร็จ: ${e.message || e}`))
}
const PAY_BADGE = {
  reported: { t: 'รอลูกค้าชำระ', cls: 'bg-info-100 text-info-800' },
  confirmed: { t: 'ยืนยันแล้ว', cls: 'bg-success-100 text-success-800' },
  cancelled: { t: 'ยกเลิกแล้ว', cls: 'bg-stone-100 text-stone-500' },
}

// ---------- แก้วันเวลานัด / วันเกิด ----------
const pickupOpen = ref(false)
const canEditPickup = computed(() => can('editPickup') && !closed.value)
const canEditBirthday = computed(() => can('editPickup') && order.value.status !== 'cancelled')
const bdOpen = ref(false)
const bd = ref({ name: '', day: '', month: '' })
const bdError = ref('')
function openBirthday() {
  bd.value = toForm(order.value.birthday)
  bdError.value = ''
  bdOpen.value = true
}
function saveBirthday() {
  const r = parseBirthday(bd.value)
  if (r.error) return (bdError.value = r.error)
  setBirthday(order.value, r.value)
  bdOpen.value = false
}

// ---------- แก้ข้อมูลจัดส่ง ----------
const dvOpen = ref(false)
const dvNotify = ref(true)
const dvSms = ref(true)
const dv = reactive({ placeName: '', address: '', mapUrl: '', detail: '', distanceKm: '', shippingFee: 0, feeManual: false })
const dvError = ref('')
const canEditDelivery = computed(() => can('editPickup') && !closed.value && order.value.fulfillment === 'delivery')
function openDelivery() {
  const o = order.value
  Object.assign(dv, { placeName: o.placeName || '', address: o.address || '', mapUrl: o.mapUrl || '', detail: o.detail || '', distanceKm: o.distanceKm ?? '', shippingFee: o.shippingFee || 0, feeManual: !!o.feeManual })
  dvError.value = ''
  dvNotify.value = true
  dvSms.value = true
  dvOpen.value = true
}
function saveDelivery() {
  const r = setDelivery(order.value, { ...dv }, { notify: dvNotify.value, sms: dvSms.value })
  if (r.error) return (dvError.value = r.error)
  dvOpen.value = false
}
const mapHref = computed(() => checkMapUrl(order.value.mapUrl).url || '')

// ---------- ปรับราคา ----------
const adjOpen = ref(false)
// sign: -1 = ส่วนลด, 1 = เพิ่มราคา · amount = จำนวนเงิน (บวก) กรอกด้วยแป้นตัวเลข
const adj = reactive({ amount: 0, sign: -1, reason: '', notify: true, sms: true })
const adjError = ref('')
function openAdj() {
  const a = Number(order.value.adjustment.amount) || 0
  Object.assign(adj, { amount: Math.abs(a) || '', sign: a > 0 ? 1 : -1, reason: order.value.adjustment.reason, notify: true, sms: true })
  adjError.value = ''
  adjOpen.value = true
}
function saveAdj() {
  if (!adj.reason.trim()) return (adjError.value = 'ใส่เหตุผล')
  setAdjustment(order.value, adj.sign * (Number(adj.amount) || 0), adj.reason.trim(), { notify: adj.notify, sms: adj.sms })
  adjOpen.value = false
}

// ---------- popup ยืนยัน ----------
async function doStatus(status, text, title) {
  if (status === 'delivered' && t.value.balance > 0) return
  // ส่งมอบต้องผ่านด่านตรวจ: โหลดสถานะใหม่ก่อนถามยืนยัน (ฐานข้อมูลตรวจซ้ำตอนบันทึก)
  if (status === 'delivered') {
    const g = await loadGate()
    if (!g.ok) return showToast(g.error, 6000)
    if (gateBlocks(order.value, status, g.gate)) return showToast(GATE_MESSAGE, 6000)
  }
  // สถานะที่มีข้อความถึงลูกค้า: มีช่องติ๊ก "แจ้งลูกค้า" (ค่าเริ่มต้นติ๊ก)
  const tells = ['awaiting_payment', 'preparing', 'prepared', 'ready_to_ship', 'shipping', 'delivered'].includes(status) && order.value.channel !== 'pos' && !!customer.value
  const r = await askConfirmEx({ title, message: `ออร์เดอร์ ${order.value.code}`, okText: title, ...(tells ? { checkbox: { label: 'แจ้งลูกค้า', hint: 'ไม่ติ๊ก = ไม่ส่งข้อความถึงลูกค้า (ทีมยังได้รับตามปกติ)', value: true } } : {}), ...(tells && smsChoice(customer.value) ? { checkbox2: { label: 'ส่ง SMS ด้วย', hint: formatPhone(customer.value.phone), value: true } } : {}) })
  if (r.ok) {
    const sr = setStatus(order.value, status, text, { notify: tells ? r.checked : true, sms: r.checked2 !== false })
    if (sr?.error) return showToast(sr.error, 6000)
    toastSaved(`${title} แล้ว · ${order.value.code}`)
  }
}
async function doConfirmUnpaid() {
  const r = await askConfirmEx({ title: 'ยืนยันการสั่งซื้อ (ยังไม่ชำระ)', message: `ออร์เดอร์ ${order.value.code} · คงค้าง ${money(t.value.balance)} ชำระได้ภายหลัง`, okText: 'ยืนยัน', checkbox: { label: 'แจ้งลูกค้า', value: true }, ...(customer.value && smsChoice(customer.value) ? { checkbox2: { label: 'ส่ง SMS ด้วย', hint: formatPhone(customer.value.phone), value: true } } : {}) })
  if (r.ok) { confirmUnpaid(order.value, { notify: r.checked, sms: r.checked2 !== false }); toastSaved(`ยืนยันสั่งซื้อ ${order.value.code} แล้ว (ยังไม่ชำระ)`) }
}
async function doRequestUnpaid() {
  if (await askConfirm({ title: 'ขออนุมัติยืนยันการสั่งซื้อ', message: 'ส่งคำขอให้แอดมินอนุมัติ (ยังไม่ชำระ)', okText: 'ส่งคำขอ' })) requestConfirmUnpaid(order.value)
}
async function doRejectUnpaid() {
  if (await askConfirm({ title: 'ไม่อนุมัติ', message: `ปฏิเสธคำขอยืนยันของ ${order.value.code}`, okText: 'ไม่อนุมัติ', danger: true })) rejectConfirmUnpaid(order.value)
}
// ---------- ขยายเวลาชำระ (โมดัลอยู่ที่ PayExtendModal) ----------
const extFor = ref(null) // งวดที่กำลังขยาย
const openExt = (p) => { extFor.value = p }
async function doDenyExt(p) {
  const r = await askConfirmEx({ title: 'ไม่อนุมัติขยายเวลา', message: 'ลูกค้าจะยังชำระเองไม่ได้', okText: 'ไม่อนุมัติ', danger: true, ...notifyBoxOf(customer.value) })
  if (r.ok) denyPayExtension(order.value, p.id, notifyOf(r))
}
async function doCancelConfirmed(p) {
  const r = await askConfirmEx({ title: 'ยกเลิกยอดที่ยืนยันแล้ว', message: `${money(p.amount)} (${p.method})`, okText: 'ยกเลิกยอด', danger: true, ...notifyBoxOf(customer.value) })
  if (r.ok) {
    const e = cancelConfirmedPayment(order.value, p.id, notifyOf(r))
    const msg = { stale: 'ยอดนี้เปลี่ยนสถานะแล้ว รีเฟรชหน้าแล้วลองใหม่', closed: 'ออร์เดอร์ปิดแล้ว ยกเลิกยอดไม่ได้' }[e?.code] || e?.error
    if (msg) showToast(msg, 6000, 'error')
  }
}
async function doRemoveItem(it) {
  const r = await askConfirmEx({ title: 'ลบสินค้า', message: `${it.name} × ${it.qty}`, okText: 'ลบ', danger: true, ...notifyBoxOf(customer.value) })
  if (r.ok) {
    const e = removeOrderItem(order.value, it.id, notifyOf(r))
    if (e?.error) showToast(e.error, 6000, 'error')
  }
}
async function doCancelRequest(p) {
  const r = await askConfirmEx({ title: 'ยกเลิกยอดที่แจ้ง', message: money(p.requested ?? p.amount), okText: 'ยกเลิกยอด', danger: true, reason: { label: 'เหตุผลที่ยกเลิก', required: true }, ...notifyBoxOf(customer.value) })
  if (r.ok) cancelPaymentRequest(order.value, p.id, { ...notifyOf(r), reason: r.reason })
}
async function doRemovePoints() {
  const r0 = await askConfirmEx({ title: 'ยกเลิกการใช้คะแนน', message: `คืน ${order.value.pointsUsed.points} คะแนนให้ลูกค้า`, okText: 'ยกเลิกการใช้', danger: true, ...notifyBoxOf(customer.value) })
  if (!r0.ok) return
  const r = await removePointsRemote(order.value, notifyOf(r0))
  if (r.error) showToast(r.error, 6000, 'error')
}
async function doApplyCoupon(c) {
  const q = couponQuoteOf(c, order.value)
  if (!q.ok) return showToast(`ใช้คูปองนี้ไม่ได้: ${q.reason}`, 6000, 'error')
  const r0 = await askConfirmEx({ title: 'ใช้คูปอง', message: `${c.name} (−${money(q.amount)})`, okText: 'ใช้คูปอง', ...(customer.value ? { checkbox: { label: 'แจ้งลูกค้า', hint: 'ไม่ติ๊ก = ไม่ส่งข้อความถึงลูกค้า', value: true } } : {}), ...(customer.value && smsChoice(customer.value) ? { checkbox2: { label: 'ส่ง SMS ด้วย', hint: formatPhone(customer.value.phone), value: true } } : {}) })
  if (!r0.ok) return
  const r = await claimAndApplyCoupon(order.value, c.id, { notify: r0.checked, sms: r0.checked2 !== false })
  if (r.error) showToast(r.error, 6000, 'error')
}
async function doRemoveCoupon(u) {
  if (await askConfirm({ title: 'ยกเลิกการใช้คูปอง', message: u.name, okText: 'ยกเลิกการใช้', danger: true })) removeCoupon(order.value, u.couponId)
}

// ---------- แก้รายการสินค้า (แอดมิน) ----------
const editing = ref(null) // null = ปิด, {} = เพิ่มใหม่, { item } = แก้ไข
function onSaveItem(item, opts) {
  const r = saveOrderItem(order.value, item, opts || {})
  if (r?.error) return showToast(r.error, 6000, 'error')
  editing.value = null
}

// ---------- คะแนน / คูปอง (พนักงาน) ----------
// การใช้คะแนนลดราคาถูกถอดแล้ว (ใช้คูปองแทน) · ออร์เดอร์ค้างที่ใช้คะแนนไว้ก่อนยังยกเลิกการใช้ได้ด้านล่าง
const canLoyalty = computed(() => can('useLoyalty') && !closed.value && !!customer.value)
const points = computed(() => customerPoints(customer.value))
const coupons = computed(() => usableDiscountCoupons(customer.value))

// ---------- ยกเลิก ----------
const cancelOpen = ref(false)
// คืนเงินบางส่วนโดยไม่ยกเลิก (ออร์เดอร์: refundPartial · บิล POS: posVoid)
const refundOpen = ref(false)
const rcFor = ref(null) // รายการคืนที่กำลังจะยกเลิก
const canCancelRefund = computed(() => !!order.value && can(order.value.channel === 'pos' ? 'posVoid' : 'refundPartial') && order.value.status !== 'cancelled')
const canRefund = computed(() => !!order.value && can(order.value.channel === 'pos' ? 'posVoid' : 'refundPartial') && !['draft', 'cancelled'].includes(order.value.status) && t.value.goodsPaidNet > 0)
// เงินพัก: แก้ได้จนกว่าจะส่งมอบ/ยกเลิก (ตรงกับ store.setHoldMoney) · เงินพักที่คืนตอนยกเลิก (ตรงกับ store.cancelOrder)
const holdOpen = ref(false)
const canEditHold = computed(() => !!order.value && t.value.hold > 0 && can('editItems') && !['draft', 'cancelled', 'delivered'].includes(order.value.status))
const holdR = computed(() => {
  if (!order.value) return 0
  const x = orderTotals(order.value)
  return holdCancelRefundOf({ liability: Math.min(x.paid, x.hold), paidNet: x.paidNet, total: x.total })
})
const returnedNet = computed(() => (t.value.total > 0 ? Math.round(t.value.returned * (1 - t.value.vat / t.value.total) * 100) / 100 : t.value.returned))
const cxl = reactive({ reason: '', refunds: [], holdRefunds: [], refundNote: '', notify: true, sms: true })
const cxlError = ref('')
const buyerOpen = ref(false)
const linkOpen = ref(false)
const qrOpen = ref(false)
const taxOpen = ref(false)
// ปุ่มในการ์ดลูกค้า (แสดงตามสิทธิ์และสถานะออร์เดอร์) · เงื่อนไขเดิมของแต่ละลิงก์คงไว้ทุกข้อ
const custActions = computed(() => {
  const o = order.value
  if (!o) return []
  return [
    !o.birthday && canEditBirthday.value && { key: 'birthday', icon: 'cake', label: 'เพิ่มวันเกิด', run: openBirthday },
    can('changeBuyer') && o.status !== 'cancelled' && { key: 'buyer', icon: 'users', label: 'เปลี่ยนผู้ซื้อ', run: () => { buyerOpen.value = true } },
    can('createOrder') && o.status !== 'draft' && o.channel !== 'pos' && { key: 'link', icon: 'link', label: 'ส่งลิงก์ให้ลูกค้า', run: () => { linkOpen.value = true } },
    can('taxInvoice') && t.value.vatMode && o.status !== 'draft' && o.status !== 'cancelled' && { key: 'tax', icon: 'printer', label: 'ใบกำกับภาษีเต็มรูป', run: () => { taxOpen.value = true } },
  ].filter(Boolean)
})
// ย้อนสถานะทีละขั้น
const rv = reactive({ open: false, reason: '', error: '' })
const revTo = computed(() => prevStatus(order.value))
const canRevertUi = computed(() => can('revertStatus') && order.value.channel !== 'pos' && !!revTo.value)
function openRevert() { Object.assign(rv, { open: true, reason: '', error: '' }) }
function saveRevert() {
  const r = revertStatus(order.value, rv.reason)
  if (r.error) return (rv.error = r.error)
  rv.open = false
}
function openCancel() {
  // คืนเต็มจำนวนตามช่องทางที่ลูกค้าจ่ายล่าสุดเป็นค่าตั้งต้น (เปลี่ยน/แบ่งช่องทางได้: เงินสด / ธนาคาร / คะแนนสะสม)
  const last = order.value.payments.filter((p) => p.status === 'confirmed').at(-1)
  // สินค้า/ค่าบริการคืนได้เท่าที่ชำระ (goodsPaidNet) · เงินพักคืนแยกเป็นเงินสด/โอนตามที่ระบบคำนวณ (holdR)
  Object.assign(cxl, { reason: '', refunds: t.value.goodsPaidNet > 0 ? [{ method: defaultRefundMethod(last?.method), amount: t.value.goodsPaidNet }] : [], holdRefunds: holdR.value > 0 ? [{ method: 'cash', amount: holdR.value }] : [], refundNote: '', notify: true, sms: true })
  cxlError.value = ''
  cancelOpen.value = true
}
async function saveCancel() {
  if (!cxl.reason.trim()) return (cxlError.value = 'ใส่เหตุผลการยกเลิก')
  if (!(await askConfirm({ title: 'ยกเลิกออร์เดอร์', message: `ออร์เดอร์ ${order.value.code}\nเหตุผล: ${cxl.reason}`, okText: 'ยกเลิกออร์เดอร์', danger: true }))) return
  const r = cancelOrder(order.value, { reason: cxl.reason, refunds: cxl.refunds.map((x) => ({ method: x.method, amount: Number(x.amount) })), holdRefunds: cxl.holdRefunds.map((x) => ({ method: x.method, amount: Number(x.amount) })), refundNote: cxl.refundNote, notify: cxl.notify, sms: cxl.sms })
  if (r.error) return (cxlError.value = r.error)
  cancelOpen.value = false
}
</script>

<template>
  <div v-if="!order" class="card flex flex-col items-center gap-3 py-12 text-center">
    <div class="font-semibold text-stone-800">ไม่พบออร์เดอร์</div>
    <RouterLink to="/admin/orders" class="btn-soft">กลับไปหน้าออร์เดอร์</RouterLink>
  </div>

  <div v-else :class="hasActions ? 'pb-[calc(env(safe-area-inset-bottom)+6rem)]' : ''">
    <!-- หัว -->
    <!-- จอเล็ก (< sm): ป้ายสถานะลงแถวของตัวเองใต้เลขออร์เดอร์ เลขออร์เดอร์จึงแสดงครบไม่ถูกตัด · sm ขึ้นไปอยู่แถวเดียวกัน -->
    <div class="head-safe mb-4 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <RouterLink to="/admin/orders" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-stone-700 shadow-sm ring-1 ring-stone-200/70" aria-label="กลับ">
        <AppIcon name="back" :size="20" />
      </RouterLink>
      <h1 class="page-title min-w-0 flex-1 truncate">{{ orderNo(order.code) }}</h1>
      <div class="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:pl-12">
        <span v-if="customerPending(order).length" class="inline-flex shrink-0 items-center gap-1 rounded-full bg-info-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-info-700">ลูกค้าแจ้งโอน รอตรวจสลิป</span>
        <PayDueBadge :order="order" />
        <StatusBadge :status="order.status" />
      </div>
    </div>

    <!-- รายการเสี่ยงจากการตรวจอัตโนมัติ: ออร์เดอร์ตรงต้องให้ผู้จัดการตรวจก่อนยืนยันชำระหรือส่งมอบ · บิลหน้าร้านแค่แจ้งให้ตรวจ -->
    <!-- แบนเนอร์สถานะออร์เดอร์: บนจอกว้างวางเคียงกัน · บนมือถือเรียงลงมา · ไม่มีแบนเนอร์ = ไม่กินพื้นที่ -->
    <div class="mb-3 grid gap-2 empty:hidden lg:grid-cols-2">
    <div v-if="gateHeld" class="rounded-2xl p-3 text-sm" :class="gate.reviewed ? 'bg-success-50 text-success-800' : 'bg-warning-50 text-warning-800'">
      <div class="flex flex-wrap items-center gap-2">
        <AppIcon name="alert" :size="16" />
        <span class="min-w-0 basis-full font-semibold sm:flex-1 sm:basis-auto">{{ gate.reviewed ? 'ผู้จัดการตรวจรายการเสี่ยงแล้ว' : (gateIsPos ? 'มีรายการเสี่ยงในบิลหน้าร้าน · ขายไปแล้ว ระบบไม่ได้กันการขาย' : (gateNeedsPayReview ? 'มีรายการเสี่ยง · ต้องให้ผู้จัดการตรวจก่อนยืนยันชำระหรือส่งมอบ' : 'มีรายการเสี่ยง · ต้องให้ผู้จัดการตรวจก่อนส่งมอบ')) }}</span>
        <button v-if="!gate.reviewed && can('manage')" class="btn-primary h-9 px-3" @click="doReviewGate">ผู้จัดการตรวจแล้ว</button>
        <!-- รายการย่อยพับได้: ปิดอยู่ = อยู่แถวเดียวกับหัวข้อ · เปิด = ขยายเต็มแถว -->
        <details v-if="gate.flags?.length" class="group text-xs open:basis-full">
          <summary class="inline-flex h-9 cursor-pointer list-none items-center gap-1 rounded-lg px-2 font-medium underline decoration-dotted underline-offset-4 select-none [&::-webkit-details-marker]:hidden">รายการ {{ gate.flags.length }} ข้อ</summary>
          <ul class="mt-1 list-disc space-y-0.5 pl-6">
            <li v-for="(f, i) in gate.flags.slice(0, 8)" :key="i">{{ f.detail }}</li>
          </ul>
        </details>
      </div>
    </div>

    <!-- ขออนุมัติยืนยันการสั่งซื้อ (ยังไม่ชำระ) -->
    <div v-if="order.approval?.status === 'pending' && unpaidStage(order.status)" class="flex flex-wrap items-center gap-2 rounded-2xl bg-indigo-50 p-3 text-sm text-indigo-800">
      <AppIcon name="alert" :size="16" />
      <span class="min-w-0 basis-full sm:flex-1 sm:basis-auto">มีคำขออนุมัติยืนยันการสั่งซื้อ (ยังไม่ชำระ) · คงค้าง {{ money(t.balance) }}<span v-if="order.approval.note"> · {{ order.approval.note }}</span></span>
      <template v-if="can('confirmUnpaid')">
        <button class="btn-primary h-9 px-3" @click="doConfirmUnpaid">อนุมัติ</button>
        <button class="btn-outline h-9 px-3" @click="doRejectUnpaid">ไม่อนุมัติ</button>
      </template>
      <span v-else class="text-xs">รอแอดมินอนุมัติ</span>
    </div>
    <div v-else-if="order.approval?.status === 'rejected' && unpaidStage(order.status)" class="rounded-2xl bg-danger-50 p-3 text-sm text-danger-700">ไม่อนุมัติยืนยันแบบยังไม่ชำระ<span v-if="order.approval.decisionNote"> · {{ order.approval.decisionNote }}</span></div>
    </div>

    <div class="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-4 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <!-- ซ้าย -->
      <div class="min-w-0 space-y-3 lg:space-y-4">
        <!-- ลูกค้า + นัดรับ -->
        <section class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="card flex min-w-0 flex-col">
            <div class="flex min-w-0 gap-3">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-600 text-lg font-semibold text-white">{{ initial(customer?.name) }}</span>
              <div class="min-w-0 flex-1">
                <div class="text-xs text-stone-500">ลูกค้า</div>
                <div class="truncate font-semibold text-stone-900">{{ customer?.name }}</div>
                <div v-if="customer?.note" class="mt-1 text-sm break-words text-stone-500">{{ customer.note }}</div>
                <div v-if="order.birthday" class="mt-1 text-sm break-words text-stone-600">
                  วันเกิด {{ order.birthday.name }} · {{ mdLabel(order.birthday.md) }}
                  <button v-if="canEditBirthday" class="ml-1 text-brand-700 underline" @click="openBirthday">แก้</button>
                </div>
              </div>
              <a
                v-if="customer?.phone"
                :href="`tel:${phoneDigits(customer.phone)}`"
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"
                :aria-label="`โทร ${formatPhone(customer.phone)}`"
              ><AppIcon name="phone" /></a>
            </div>
            <!-- การกระทำของลูกค้า/เอกสาร: ปุ่มชิปแถวเดียว (เดิมเป็นลิงก์ข้อความเรียงลง 4 บรรทัด แตะยากและกินความสูง) -->
            <div v-if="custActions.length" class="mt-auto flex flex-wrap gap-1.5 pt-3" role="group" aria-label="จัดการลูกค้าและเอกสาร">
              <button v-for="a in custActions" :key="a.key" type="button" class="inline-flex h-9 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 text-sm font-medium whitespace-nowrap text-brand-700 hover:border-brand-200 hover:bg-brand-50" @click="a.run">
                <AppIcon :name="a.icon" :size="15" /> {{ a.label }}
              </button>
            </div>
          </div>

          <div class="card flex min-w-0 gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <AppIcon :name="order.fulfillment === 'delivery' ? 'truck' : 'store'" :size="22" />
            </span>
            <div class="min-w-0 flex-1">
              <div class="text-xs text-stone-500">นัดรับ · {{ order.fulfillment === 'delivery' ? 'จัดส่ง' : 'รับที่ร้าน' }}</div>
              <div class="font-semibold text-stone-900">{{ dateTime(order.pickupAt) }}</div>
              <div v-if="order.address" class="mt-1 flex gap-1 text-sm text-stone-600">
                <AppIcon name="pin" :size="15" class="mt-0.5 text-stone-400" />
                <span class="min-w-0 break-words"><b v-if="order.placeName" class="font-semibold text-stone-800">{{ order.placeName }} · </b>{{ order.address }}</span>
              </div>
              <div v-if="order.fulfillment === 'delivery' && (order.distanceKm != null || mapHref || order.detail)" class="mt-1 space-y-0.5 text-sm text-stone-600">
                <div v-if="order.distanceKm != null">ระยะทาง {{ order.distanceKm }} กม. · ค่าส่ง {{ money(order.shippingFee) }}</div>
                <div v-if="order.detail" class="break-words">รายละเอียด: {{ order.detail }}</div>
                <a v-if="mapHref" :href="mapHref" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-brand-700 underline"><AppIcon name="pin" :size="14" /> เปิดแผนที่</a>
              </div>
              <button v-if="canEditDelivery" type="button" class="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 text-sm font-medium whitespace-nowrap text-brand-700 hover:border-brand-200 hover:bg-brand-50" @click="openDelivery"><AppIcon name="edit" :size="15" /> แก้ข้อมูลจัดส่ง</button>
              <div class="mt-1.5 text-xs text-stone-400">วันเดียวกันมีอีก {{ load.day }} · ชั่วโมงเดียวกัน {{ load.hour }}</div>
            </div>
            <button v-if="canEditPickup" class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700" aria-label="แก้วันเวลานัด" @click="pickupOpen = true"><AppIcon name="edit" /></button>
          </div>
        </section>

        <!-- ช่องทางแจ้งเตือนของออร์เดอร์นี้ (เหนือกว่าค่าของลูกค้า/ระบบ) -->
        <details v-if="customer && order.channel !== 'pos'" class="card group" :open="notifyOverridden">
          <summary class="flex cursor-pointer list-none items-center justify-between gap-2 select-none [&::-webkit-details-marker]:hidden">
            <span class="card-title mb-0"><AppIcon name="bell" class="text-brand-600" /> ช่องทางแจ้งเตือนออร์เดอร์นี้</span>
            <span class="shrink-0 text-xs font-medium" :class="notifyOverridden ? 'text-brand-700' : 'text-stone-500'">{{ notifyOverridden ? 'กำหนดเองบางช่องทาง' : 'ตามเดิม' }}</span>
          </summary>
          <div class="mt-3">
          <p class="mb-2 text-xs text-stone-500">ตามเดิม = ใช้ค่าของลูกค้า/ระบบ · เปิด/ปิด = บังคับเฉพาะออร์เดอร์นี้ ทุกข้อความ</p>
          <NotifyChannelPicker :model="order.notifyChannels" :customer="customer" :readonly="!can('editPickup')" @set="(ch, v) => setOrderNotifyChannel(order, ch, v)" />
          </div>
        </details>

        <!-- สินค้า -->
        <section class="card">
          <div class="card-title"><AppIcon name="cake" class="text-brand-600" /> สินค้า <span class="font-normal text-stone-400">{{ order.items.length }}</span></div>
          <div class="space-y-4">
            <div v-for="(it, n) in order.items" :key="it.id" role="group" :aria-label="`รายการที่ ${n + 1} ${it.name}`" data-item-box class="overflow-hidden rounded-2xl border border-l-[6px] border-stone-300 bg-white shadow-sm" :class="it.promoGift ? 'border-l-emerald-600' : it.kind === 'custom' ? 'border-l-brand-500' : 'border-l-amber-500'">
              <ItemCard :item="it" :index="n + 1" bare>
                <template v-if="can('editItems') && !it.promoGift">
                  <button class="btn-outline h-9 px-3" @click="editing = { item: it }"><AppIcon name="edit" :size="16" /> แก้ไข</button>
                  <button v-if="order.items.filter((x) => !x.promoGift).length > 1" class="btn-danger h-9 px-3" @click="doRemoveItem(it)"><AppIcon name="trash" :size="16" /> ลบ</button>
                </template>
              </ItemCard>
              <div v-if="!it.promoGift" class="empty:hidden border-t border-stone-200 bg-stone-50 px-3 pb-3"><WorkPhotos :order="order" :item="it" /></div>
            </div>
          </div>
          <button v-if="can('editItems')" class="btn-soft mt-3 w-full" @click="editing = {}"><AppIcon name="plus" :size="16" /> เพิ่มสินค้า</button>
        </section>

        <!-- ยกเลิก -->
        <section v-if="order.cancel" class="card border-danger-200 bg-danger-50/70">
          <div class="card-title text-danger-700"><AppIcon name="x" /> ยกเลิกแล้ว</div>
          <dl class="space-y-1.5 text-sm">
            <div class="flex gap-3"><dt class="w-20 shrink-0 text-danger-700">เหตุผล</dt><dd class="min-w-0 break-words">{{ order.cancel.reason }}</dd></div>
            <div class="flex gap-3"><dt class="w-20 shrink-0 text-danger-700">คืนเงิน</dt>
              <dd class="min-w-0">
                <template v-if="refundList(order.cancel).length"><div v-for="(x, i) in refundList(order.cancel)" :key="i">{{ x.label }} {{ money(x.amount) }}<template v-if="x.points != null"> ({{ x.points }} คะแนน)</template></div></template>
                <template v-else>ไม่คืนเงิน</template>
              </dd>
            </div>
            <div v-if="order.cancel.refundNote" class="flex gap-3"><dt class="w-20 shrink-0 text-danger-700">หมายเหตุ</dt><dd class="min-w-0 break-words">{{ order.cancel.refundNote }}</dd></div>
          </dl>
        </section>

        <!-- ประวัติ (คอม) -->
        <OrderHistory class="hidden lg:block" :history="order.history" />
      </div>

      <!-- ขวา -->
      <div class="min-w-0 space-y-3 lg:space-y-4">
        <!-- ยอดเงิน -->
        <section class="card">
          <div class="text-xs text-stone-500">ยอดรวม</div>
          <div class="text-3xl font-semibold tracking-tight text-stone-900">{{ money(t.total) }}</div>

          <template v-if="order.status !== 'cancelled'">
            <div class="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
              <div class="h-full rounded-full bg-emerald-500 transition-all" :style="{ width: paidPct + '%' }" />
            </div>
            <div class="mt-2 grid grid-cols-2 gap-2 text-sm">
              <div v-if="t.hold > 0" class="col-span-2 flex items-center justify-between gap-2 rounded-xl bg-warning-50/60 p-2.5">
                <div class="min-w-0">
                  <div class="text-xs text-warning-800">เงินพักของลูกค้า (ไม่ใช่รายได้)</div>
                  <div class="font-semibold text-warning-800">{{ money(t.hold) }}</div>
                </div>
                <button v-if="canEditHold" type="button" class="btn-outline h-9 shrink-0 px-3" @click="holdOpen = true"><AppIcon name="edit" :size="16" /> แก้เงินพัก</button>
              </div>
              <div class="rounded-xl bg-success-50 p-2.5">
                <div class="text-xs text-success-700">ยืนยันแล้ว</div>
                <div class="font-semibold text-success-800">{{ money(t.paid) }}</div>
              </div>
              <div v-if="t.balance < 0" class="rounded-xl bg-danger-50 p-2.5">
                <div class="text-xs text-danger-700">ชำระเกิน</div>
                <div class="font-semibold text-danger-700">{{ money(-t.balance) }}</div>
              </div>
              <div v-else class="rounded-xl p-2.5" :class="t.balance > 0 ? 'bg-warning-50' : 'bg-stone-50'">
                <div class="text-xs" :class="t.balance > 0 ? 'text-warning-700' : 'text-stone-500'">คงค้าง</div>
                <div class="font-semibold" :class="t.balance > 0 ? 'text-warning-800' : 'text-stone-700'">{{ money(t.balance) }}</div>
              </div>
            </div>
            <div v-if="t.returned" class="mt-2 rounded-xl bg-danger-50 p-2.5 text-sm text-danger-700">คืนเงินแล้ว −{{ money(t.returned) }} · ชำระสุทธิ {{ money(t.paidNet) }}</div>
            <div v-if="t.reported" class="mt-2 rounded-xl bg-info-50 p-2.5 text-sm text-info-800">แจ้งยอดแล้ว รอลูกค้าชำระ {{ money(t.reported) }}</div>
            <button v-if="can('reportPayment') && t.balance > 0 && order.status !== 'draft'" type="button" class="btn-soft mt-2 w-full" @click="qrOpen = true"><AppIcon name="wallet" :size="16" /> สร้าง QR ชำระ</button>
          </template>

          <dl class="mt-3 space-y-1.5 border-t border-stone-100 pt-3 text-sm">
            <div v-if="t.discountTotal" class="flex items-start justify-between gap-2 rounded-xl bg-success-50/60 p-2.5">
              <dt class="text-stone-600">ราคาเต็ม → ยอดสุทธิ</dt>
              <dd><DiscountDetail :full="t.fullAll" :final="t.total" :lines="t.discountLines" /></dd>
            </div>
            <div class="flex justify-between gap-2"><dt class="text-stone-500">ค่าสินค้า</dt><dd>{{ money(t.subtotal) }}</dd></div>
            <div v-if="order.fulfillment === 'delivery'" class="flex justify-between gap-2"><dt class="text-stone-500">ค่าส่ง</dt><dd>{{ money(t.shipping) }}</dd></div>
            <div v-if="t.adjustment" class="flex justify-between gap-2">
              <dt class="min-w-0 text-stone-500">ปรับราคา <span class="break-words text-stone-400">({{ order.adjustment.reason }})</span></dt>
              <dd class="shrink-0">{{ money(t.adjustment) }}</dd>
            </div>
            <div v-if="t.pointsDiscount" class="flex justify-between gap-2"><dt class="text-stone-500">ใช้ {{ order.pointsUsed.points }} คะแนน</dt><dd class="text-danger-700">−{{ money(t.pointsDiscount) }}</dd></div>
            <div v-for="u in order.couponsUsed" :key="u.couponId" class="flex justify-between gap-2"><dt class="min-w-0 break-words text-stone-500">คูปอง {{ u.name }}</dt><dd class="shrink-0 text-danger-700">−{{ money(u.amount) }}</dd></div>
            <div v-if="t.vatMode === 'exclusive'" class="flex justify-between gap-2"><dt class="text-stone-500">VAT {{ t.vatRate }}% (บวกเพิ่ม)</dt><dd>+{{ money(t.vat) }}</dd></div>
            <div v-else-if="t.vatMode === 'inclusive'" class="flex justify-between gap-2 text-xs text-stone-400"><dt>รวม VAT {{ t.vatRate }}% แล้ว (ก่อน VAT {{ money(t.beforeVat) }})</dt><dd>{{ money(t.vat) }}</dd></div>
          </dl>
          <dl v-if="can('viewProfit')" class="mt-3 space-y-1.5 border-t border-stone-100 pt-3 text-sm">
            <div class="flex justify-between gap-2"><dt class="text-stone-500">ต้นทุนวัตถุดิบ</dt><dd>{{ money(matCost) }}</dd></div>
            <div v-if="shipCost > 0" class="flex justify-between gap-2"><dt class="text-stone-500">ค่าส่งที่จ่ายคนส่ง (เท่ากับค่าส่งที่เก็บ)</dt><dd>{{ money(shipCost) }}</dd></div>
            <div v-if="t.returned" class="flex justify-between gap-2"><dt class="text-stone-500">คืนเงินบางส่วน (ก่อน VAT)</dt><dd class="text-danger-700">−{{ money(returnedNet) }}</dd></div>
            <div class="flex justify-between gap-2 font-semibold"><dt>กำไร <span v-if="t.vatMode" class="text-xs font-normal text-stone-400">(ก่อน VAT)</span></dt><dd :class="t.beforeVat - cost - returnedNet >= 0 ? 'text-success-700' : 'text-danger-700'">{{ money(t.beforeVat - cost - returnedNet) }}</dd></div>
          </dl>
          <button v-if="can('adjustPrice') && !closed" class="btn-soft mt-3 w-full" @click="openAdj"><AppIcon name="tag" :size="16" /> ปรับราคา / ส่วนลด</button>
        </section>

        <!-- คะแนน / คูปอง -->
        <section v-if="customer" class="card">
          <div class="card-title"><AppIcon name="tag" class="text-brand-600" /> คะแนน / คูปอง</div>
          <div class="text-sm text-stone-600">คะแนนของลูกค้า <b class="text-stone-900">{{ num(points) }}</b> คะแนน</div>
          <div v-if="order.loyalty" class="mt-1 text-sm text-success-700">ได้จากออร์เดอร์นี้ {{ order.loyalty.points }} คะแนน<span v-if="order.loyalty.spins"> + หมุน {{ order.loyalty.spins }} ครั้ง</span></div>

          <div v-if="order.pointsUsed" class="mt-3 flex items-center justify-between gap-2 rounded-xl bg-brand-50 p-2.5 text-sm">
            <span>ใช้ {{ order.pointsUsed.points }} คะแนน (−{{ money(order.pointsUsed.amount) }})</span>
            <button v-if="canLoyalty" class="text-danger-700 underline" @click="doRemovePoints">ยกเลิก</button>
          </div>

          <div v-for="u in order.couponsUsed" :key="u.couponId" class="mt-2 flex items-center justify-between gap-2 rounded-xl bg-brand-50 p-2.5 text-sm">
            <span class="min-w-0 break-words">คูปอง {{ u.name }} (−{{ money(u.amount) }})</span>
            <button v-if="canLoyalty" class="shrink-0 text-danger-700 underline" @click="doRemoveCoupon(u)">ยกเลิก</button>
          </div>
          <div v-if="canLoyalty && coupons.length" class="mt-3">
            <div class="label">คูปองส่วนลดที่ใช้ได้</div>
            <div class="flex flex-wrap gap-2">
              <button v-for="c in coupons" :key="c.id" type="button" class="chip chip-off h-auto max-w-full py-1.5 text-left whitespace-normal" :class="couponQuoteOf(c, order).ok ? '' : 'opacity-50'" :disabled="!couponQuoteOf(c, order).ok" @click="doApplyCoupon(c)">
                <AppIcon name="plus" :size="14" /> {{ c.name }} · {{ couponTermsText(c) }}
              </button>
              <p v-for="c in coupons.filter((x) => !couponQuoteOf(x, order).ok)" :key="'n' + c.id" class="w-full text-xs text-warning-700">{{ c.name }}: {{ couponQuoteOf(c, order).reason }}</p>
            </div>
          </div>
        </section>

        <!-- การชำระเงิน -->
        <section class="card">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex shrink-0 items-center gap-2 text-[15px] font-semibold whitespace-nowrap text-stone-900"><AppIcon name="wallet" class="text-brand-600" /> การชำระเงิน</div>
            <div class="flex flex-wrap justify-end gap-2">
            <button
              v-if="can('reportPayment') && order.status !== 'draft' && order.status !== 'cancelled' && t.balance > 0"
              class="btn-soft h-9 px-3" title="ส่งยอดให้ลูกค้าโอน (ยังไม่ได้รับเงิน)"
              @click="openPay('new')"
            ><AppIcon name="plus" :size="16" /> แจ้งยอดชำระ</button>
            <button
              v-if="can('confirmPayment') && order.status !== 'draft' && order.status !== 'cancelled' && t.balance > 0"
              class="btn-primary h-9 px-3" :disabled="gateLocksPay" title="ลูกค้าจ่ายแล้วที่ร้าน/โอนแล้ว บันทึกยอดที่ได้รับจริง"
              @click="openPay('direct')"
            ><AppIcon name="check" :size="16" /> รับชำระทันที</button>
            <button v-if="canRefund" class="btn-outline h-9 px-3" @click="refundOpen = true"><AppIcon name="wallet" :size="16" /> คืนเงิน</button>
            </div>
          </div>
          <p v-if="!order.payments.length" class="rounded-xl bg-stone-50 p-3 text-center text-sm text-stone-500">ยังไม่มีการชำระ</p>
          <ul class="space-y-2">
            <li v-for="(p, i) in order.payments" :key="p.id" class="rounded-xl border border-stone-200/70 p-3" :class="p.status === 'cancelled' ? 'opacity-60' : ''">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-stone-900">งวด {{ i + 1 }} · {{ money(p.status === 'confirmed' ? p.amount : (p.requested ?? p.amount)) }}</span>
                <span class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold" :class="PAY_BADGE[p.status]?.cls">
                  <AppIcon v-if="p.status === 'confirmed'" name="check" :size="12" />
                  {{ PAY_BADGE[p.status]?.t }}
                </span>
              </div>
              <div v-if="p.code" class="text-xs text-stone-500">เลขที่ {{ p.code }}</div>
              <div v-if="p.status === 'confirmed' && p.requested != null && p.requested !== p.amount" class="text-xs text-stone-500">แจ้งไป {{ money(p.requested) }} · ได้รับจริง {{ money(p.amount) }}</div>
              <div v-if="p.customerSubmitted && p.status === 'reported'" class="mt-1 inline-flex items-center rounded-full bg-info-50 px-2 py-0.5 text-xs font-semibold text-info-700">ลูกค้าแจ้งโอนเอง · รอตรวจสลิป{{ p.source === 'customer' ? '' : ' (ตามที่ร้านแจ้ง)' }}</div>
              <div v-if="dueState(p) !== 'none'" class="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold" :class="dueState(p) === 'overdue' ? 'bg-danger-50 text-danger-700' : 'bg-warning-50 text-warning-700'">
                <AppIcon name="alert" :size="12" /> ชำระก่อน {{ dateTime(p.dueAt) }} · {{ remainingText(p) }}
              </div>
              <div v-if="p.extension?.status === 'pending' && p.status === 'reported'" class="mt-2 rounded-lg bg-warning-50 p-2.5 text-sm text-warning-800">
                ลูกค้าขอขยายเวลา<span v-if="p.extension.note"> · {{ p.extension.note }}</span>
                <div v-if="can('reportPayment')" class="mt-2 flex gap-2">
                  <button class="btn-primary h-9 flex-1 px-3" @click="openExt(p)">ขยายเวลา</button>
                  <button class="btn-outline h-9 px-3" @click="doDenyExt(p)">ไม่อนุมัติ</button>
                </div>
              </div>
              <div v-else-if="p.status === 'reported' && p.dueAt && can('reportPayment') && order.status !== 'cancelled'" class="mt-1"><button class="text-xs text-brand-700 underline" @click="openExt(p)">เปลี่ยนกำหนดชำระ</button></div>
              <div class="mt-0.5 text-sm text-stone-500">{{ p.method }} · {{ dateTime(p.paidAt) }}</div>
              <div v-if="p.note" class="text-sm break-words text-stone-500">{{ p.note }}</div>
              <SecureImg v-if="p.slip" :src="p.slip" alt="สลิป" link class="mt-2 block" img-class="h-24 w-auto rounded-lg object-cover" />
              <div v-if="p.status === 'confirmed'" class="mt-2.5 flex flex-wrap justify-end gap-2">
                <button class="btn-soft h-9 px-3" @click="receiptOpen = true"><AppIcon name="printer" :size="16" /> พิมพ์ใบเสร็จ</button>
                <button v-if="!closed && !t.returned && can('cancelConfirmedPayment')" class="btn-danger h-9 px-3" @click="doCancelConfirmed(p)"><AppIcon name="x" :size="16" /> ยกเลิกยอด</button>
              </div>
              <div v-if="p.status === 'reported' && order.status !== 'cancelled'" class="mt-2.5 flex flex-wrap gap-2">
                <button v-if="can('reportPayment')" class="btn-outline h-9 px-3" @click="openPay('edit', p)"><AppIcon name="edit" :size="16" /> แก้ยอด</button>
                <button v-if="can('reportPayment')" class="btn-danger h-9 px-3" @click="doCancelRequest(p)"><AppIcon name="x" :size="16" /> ยกเลิก</button>
                <button v-if="can('confirmPayment')" class="btn-primary h-9 flex-1 px-3" :disabled="gateLocksPay" @click="openPay('confirm', p)"><AppIcon name="check" :size="16" /> ยืนยันยอดชำระ</button>
              </div>
            </li>
          </ul>
          <div v-if="order.returns?.length" class="mt-3 space-y-2" aria-label="รายการคืนเงิน">
            <div class="text-xs font-semibold text-stone-500">คืนเงินแล้ว</div>
            <div v-for="r in order.returns" :key="r.id" class="rounded-xl border p-3 text-sm" :class="r.cancelled ? 'border-stone-200 bg-stone-50' : 'border-danger-200 bg-danger-50/60'" data-return>
              <div class="flex items-center justify-between gap-2"><span class="font-semibold" :class="r.cancelled ? 'text-stone-400 line-through' : 'text-danger-700'">−{{ money(r.amount) }}</span><span class="text-xs text-stone-500">{{ dateTime(r.at) }} · {{ ROLES[r.by] }}</span></div>
              <div v-for="(x, i) in refundList({ refunds: r.refunds })" :key="i" class="text-stone-700">{{ x.label }} {{ money(x.amount) }}<template v-if="x.points != null"> ({{ x.points }} คะแนน)</template></div>
              <div class="break-words text-stone-600">เหตุผล: {{ r.reason }}<template v-if="r.note"> · {{ r.note }}</template></div>
              <div v-if="r.cancelled" class="mt-1 break-words text-xs text-stone-500"><span class="rounded-full bg-stone-200 px-2 py-0.5 font-semibold text-stone-600">ยกเลิกแล้ว</span> {{ dateTime(r.cancelled.at) }} · {{ ROLES[r.cancelled.by] }} · {{ r.cancelled.reason }}</div>
              <button v-else-if="canCancelRefund" type="button" class="btn-outline mt-2 h-9 px-3" @click="rcFor = r"><AppIcon name="x" :size="16" /> ยกเลิกการคืน</button>
            </div>
          </div>
        </section>

        <!-- ข้อความที่ส่ง -->
        <section v-if="messages.length && can('manage')" class="card">
          <button type="button" class="card-title mb-0 min-h-10 w-full text-left" :aria-expanded="msgOpen" aria-controls="order-messages" @click="msgOpen = !msgOpen">
            <AppIcon name="phone" class="text-brand-600" /> ข้อความแจ้งเตือน <span class="font-normal text-stone-400">{{ messages.length }}</span> 
            <span class="ml-auto inline-flex items-center gap-1 text-sm font-medium text-brand-700">{{ msgOpen ? 'ซ่อน' : 'แสดง' }} <AppIcon name="next" :size="14" class="transition" :class="msgOpen ? 'rotate-90' : ''" /></span>
          </button>
          <ul v-show="msgOpen" id="order-messages" class="mt-3 space-y-2">
            <li v-for="m in messages" :key="m.id" class="rounded-xl bg-stone-50 p-2.5">
              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                <span class="rounded-full px-2 py-0.5 font-semibold" :class="m.channel ? 'bg-brand-50 text-brand-800' : 'bg-danger-50 text-danger-700'">{{ m.channel ? channelLabel(m.channel) : 'ไม่มีช่องทาง' }}</span>
                <span class="text-stone-600">{{ NOTIFY_EVENTS[m.event]?.label }}</span>
                <span class="ml-auto text-stone-400">{{ dateTime(m.at) }}</span>
              </div>
              <div class="mt-1 text-sm break-words text-stone-800">{{ m.text }}</div>
            </li>
          </ul>
        </section>

        <!-- ประวัติ (มือถือ) -->
        <OrderHistory class="lg:hidden" :history="order.history" />
      </div>
    </div>

    <!-- ปุ่มเปลี่ยนสถานะ: มือถือติดล่าง / คอมอยู่ท้ายหน้า -->
    <div v-if="hasActions" class="action-bar">
      <p v-if="shipAction === 'deliver' && t.balance > 0" class="mx-auto mb-2 flex max-w-page items-center gap-1.5 text-sm font-medium text-warning-700">
        <AppIcon name="alert" :size="16" /> ยังค้างชำระ {{ money(t.balance) }} ส่งมอบไม่ได้
      </p>
      <div class="mx-auto flex max-w-page flex-wrap gap-2 lg:px-4">
        <button v-if="can('createOrder') && order.customerId" class="btn-outline px-3 sm:px-4" aria-label="สั่งซ้ำ" title="เปิดออเดอร์ใหม่จากรายการนี้" @click="doReorder"><AppIcon name="plus" :size="16" /> <span class="hidden sm:inline">สั่งซ้ำ</span></button>
        <button v-if="canRevertUi" class="btn-outline px-3 sm:px-4" aria-label="ย้อนสถานะ" title="กลับไปสถานะก่อนหน้า" @click="openRevert"><AppIcon name="back" :size="16" /> <span class="hidden sm:inline">ย้อนสถานะ</span></button>
        <button v-if="can('cancel') && !closed" class="btn-danger px-3 sm:px-4" aria-label="ยกเลิกออร์เดอร์" @click="openCancel">
          <AppIcon name="x" :size="16" /> <span :class="primaryAction ? 'hidden sm:inline' : ''">ยกเลิกออร์เดอร์</span>
        </button>
        <button
          v-if="order.status === 'draft' && can('sendToPayment')"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          @click="doStatus('awaiting_payment', 'ส่งไปรอชำระ', 'ส่งไปรอชำระ')"
        >ส่งไปรอชำระ</button>
        <button
          v-if="unpaidStage(order.status) && can('confirmUnpaid')"
          class="btn-outline grow sm:ml-auto sm:grow-0 sm:px-6"
          @click="doConfirmUnpaid"
        >ยืนยันสั่งซื้อ (ยังไม่ชำระ)</button>
        <button
          v-else-if="unpaidStage(order.status) && can('requestConfirmUnpaid') && order.approval?.status !== 'pending'"
          class="btn-outline grow sm:ml-auto sm:grow-0 sm:px-6"
          @click="doRequestUnpaid"
        >ขออนุมัติยืนยัน (ยังไม่ชำระ)</button>
        <button
          v-if="startable(order.status) && can('startPreparing')"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          @click="doStatus('preparing', 'เริ่มเตรียมสินค้า', 'เริ่มเตรียมสินค้า')"
        >เริ่มเตรียมสินค้า</button>
        <button
          v-if="order.status === 'preparing' && can('markPrepared')"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          @click="doStatus('prepared', 'เตรียมสินค้าเสร็จแล้ว', 'เตรียมสินค้าเสร็จแล้ว')"
        ><AppIcon name="check" :size="18" /> เตรียมสินค้าเสร็จ</button>
        <button
          v-if="shipAction === 'ready'"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          @click="doStatus('ready_to_ship', 'พร้อมจัดส่ง', 'พร้อมจัดส่ง')"
        ><AppIcon name="truck" :size="18" /> พร้อมจัดส่ง</button>
        <button
          v-if="shipAction === 'ship'"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          @click="doStatus('shipping', 'เริ่มจัดส่ง (กำลังจัดส่ง)', 'กำลังจัดส่ง')"
        ><AppIcon name="truck" :size="18" /> เริ่มจัดส่ง</button>
        <button
          v-if="shipAction === 'deliver'"
          class="btn-primary grow sm:ml-auto sm:grow-0 sm:px-8"
          :disabled="t.balance > 0 || gateBlocked"
          @click="doStatus('delivered', 'ส่งมอบแล้ว', 'ส่งมอบแล้ว')"
        ><AppIcon name="check" :size="18" /> ส่งมอบแล้ว</button>
      </div>
    </div>

    <AppModal v-if="rv.open" title="ย้อนสถานะ" @close="rv.open = false">
      <div class="space-y-3 text-sm">
        <p class="rounded-xl bg-warning-50 p-3 text-warning-800">จะย้อนจาก <b>{{ STATUS[order.status]?.label }}</b> → <b>{{ STATUS[revTo]?.label }}</b></p>
        <ul class="list-disc space-y-1 pl-5 text-xs text-stone-600">
          <li v-if="order.status === 'delivered'">ถอนคะแนน/สิทธิ์หมุนที่ให้ตอนส่งมอบ และกลับรายการรับรู้รายได้ในบัญชี</li>
          <li v-if="order.status === 'payment_confirmed'">ยกเลิกยอดที่ยืนยันล่าสุด</li>
          <li v-if="order.status === 'payment_reported'">ยกเลิกยอดที่แจ้งลูกค้าไว้</li>
          <li v-if="order.status === 'cancelled'">ยกเลิกการยกเลิก (เฉพาะที่ไม่มีเงินคืน/ไม่ใช้คะแนน-คูปอง)</li>
          <li>ไม่ส่งข้อความถึงลูกค้า · บันทึกประวัติพร้อมเหตุผล</li>
        </ul>
        <div><label class="label">เหตุผล <span class="text-danger-700">*</span></label><input v-model="rv.reason" class="input" maxlength="200" aria-label="เหตุผลย้อนสถานะ" /></div>
        <p v-if="rv.error" class="text-danger-700" role="alert">{{ rv.error }}</p>
      </div>
      <template #footer>
        <button class="btn-outline flex-1 sm:flex-none" @click="rv.open = false">ไม่ย้อน</button>
        <button class="btn-primary flex-1 sm:flex-none" @click="saveRevert">ย้อนสถานะ</button>
      </template>
    </AppModal>

    <!-- modal แจ้งยอด / แก้ยอด / ยืนยันยอดจริง -->
    <AppModal v-if="dvOpen" title="ข้อมูลจัดส่ง" @close="dvOpen = false">
      <DeliveryFields :form="dv" :customer-id="order.customerId" />
      <label v-if="customer" class="mt-3 flex items-center gap-2 text-sm text-stone-700"><input v-model="dvNotify" type="checkbox" class="h-4 w-4" aria-label="แจ้งลูกค้าว่าแก้ข้อมูลจัดส่ง" /> แจ้งลูกค้าว่าแก้ข้อมูลจัดส่ง</label>
      <SmsTick v-if="customer" v-model="dvSms" :customer="customer" :order="order" :show="dvNotify" />
      <p v-if="dvError" class="mt-3 text-sm text-danger-700">{{ dvError }}</p>
      <template #footer>
        <button class="btn-outline flex-1 sm:flex-none" @click="dvOpen = false">ยกเลิก</button>
        <button class="btn-primary flex-1 sm:flex-none" @click="saveDelivery">บันทึก</button>
      </template>
    </AppModal>

    <OrderPayModal v-if="payOpen" :order="order" :mode="payMode" :target="payTarget" @paid="onPaid" @close="payOpen = false" />
    <PayExtendModal v-if="extFor" :order="order" :payment="extFor" @close="extFor = null" />

    <!-- modal ปรับราคา -->
    <AppModal v-if="adjOpen" title="ปรับราคา / ส่วนลด" @close="adjOpen = false">
      <div class="space-y-4">
        <div>
          <div class="mb-3 grid grid-cols-2 gap-1 seg-grid">
            <button
              v-for="k in [{ v: -1, l: 'ส่วนลด' }, { v: 1, l: 'เพิ่มราคา' }]"
              :key="k.v"
              type="button"
              class="h-9 rounded-lg text-sm font-medium transition"
              :class="adj.sign === k.v ? 'bg-white text-brand-800 shadow-sm' : 'text-stone-600'"
              @click="adj.sign = k.v"
            >{{ k.l }}</button>
          </div>
          <label class="label">จำนวนเงิน (บาท)</label>
          <MoneyInput v-model.number="adj.amount" class="input text-lg font-semibold" />
        </div>
        <div><label class="label">เหตุผล <span class="text-danger-700">*</span></label><input v-model="adj.reason" class="input" /></div>
        <div v-if="customer" class="space-y-2 rounded-xl border border-stone-200 bg-white p-3">
          <label class="flex items-center gap-2 text-sm text-stone-700"><input v-model="adj.notify" type="checkbox" class="h-4 w-4" aria-label="แจ้งลูกค้า" /> แจ้งลูกค้าว่ามีการปรับราคา</label>
          <SmsTick v-model="adj.sms" :customer="customer" :order="order" :show="adj.notify" />
        </div>
        <p v-if="adjError" class="text-sm text-danger-700">{{ adjError }}</p>
      </div>
      <template #footer>
        <button class="btn-outline flex-1 sm:flex-none" @click="adjOpen = false">ยกเลิก</button>
        <button class="btn-primary flex-1 sm:flex-none" @click="saveAdj">บันทึก</button>
      </template>
    </AppModal>

    <!-- modal ยกเลิก -->
    <AppModal v-if="cancelOpen" title="ยกเลิกออร์เดอร์" @close="cancelOpen = false">
      <div class="space-y-4">
        <p v-if="invoiceOfOrder(order.id)" class="rounded-xl bg-warning-50 p-3 text-sm text-warning-800">ออร์เดอร์นี้ออกใบกำกับภาษีไว้แล้ว ({{ invoiceOfOrder(order.id).no }}) · เมื่อยกเลิกระบบจะออกใบลดหนี้ให้อัตโนมัติ</p>
        <div><label class="label">เหตุผล <span class="text-danger-700">*</span></label><textarea v-model="cxl.reason" rows="2" class="input" /></div>
        <div>
          <div class="label">คืนเงินให้ลูกค้า</div>
          <RefundEditor v-model="cxl.refunds" :paid="t.goodsPaidNet" :can-credit="!!customer && !customer.deleted" :default-method="defaultRefundMethod(order.payments.filter((p) => p.status === 'confirmed').at(-1)?.method)" />
        </div>
        <div v-if="holdR > 0">
          <div class="label">คืนเงินพักของลูกค้า {{ money(holdR) }} (เงินสด/โอนเท่านั้น)</div>
          <RefundEditor v-model="cxl.holdRefunds" :paid="holdR" :can-credit="false" />
        </div>
        <div><label class="label">หมายเหตุการคืนเงิน</label><input v-model="cxl.refundNote" class="input" /></div>
        <label v-if="customer" class="flex items-center gap-2 text-sm text-stone-700"><input v-model="cxl.notify" type="checkbox" class="h-4 w-4" aria-label="แจ้งลูกค้าว่ายกเลิก" /> แจ้งลูกค้าว่ายกเลิกออร์เดอร์</label>
        <SmsTick v-if="customer" v-model="cxl.sms" :customer="customer" :order="order" :show="cxl.notify" />
        <p v-if="cxlError" class="text-sm text-danger-700">{{ cxlError }}</p>
      </div>
      <template #footer>
        <button class="btn-outline flex-1 sm:flex-none" @click="cancelOpen = false">ปิด</button>
        <button class="btn flex-1 bg-brand-600 text-white hover:bg-danger-700 sm:flex-none" @click="saveCancel">ยืนยันยกเลิก</button>
      </template>
    </AppModal>
  </div>

  <RefundPartialDialog v-if="refundOpen && order" :order="order" @close="refundOpen = false" />
  <HoldMoneyDialog v-if="holdOpen && order" :order="order" @close="holdOpen = false" />
  <RefundCancelDialog v-if="rcFor && order" :order="order" :entry="rcFor" @close="rcFor = null" />
  <ChangeBuyerModal v-if="buyerOpen && order" :order="order" @close="buyerOpen = false" />
  <OrderLinkModal v-if="linkOpen && order" :order="order" @close="linkOpen = false" />
  <TaxInvoiceModal v-if="taxOpen && order" :order="order" @close="taxOpen = false" />
  <AppModal v-if="receiptOpen && order" title="ใบเสร็จรับเงิน" @close="receiptOpen = false">
    <Receipt :order="order" section="orderReceipt" />
    <template #footer>
      <div class="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
        <button class="btn-soft h-11 sm:px-4" @click="printReceipt"><AppIcon name="printer" :size="18" /> พิมพ์</button>
        <button class="btn-primary h-12 w-full sm:min-w-[8rem] sm:flex-1" @click="receiptOpen = false">ปิด</button>
      </div>
    </template>
  </AppModal>
  <AppModal v-if="qrOpen && order" title="สร้าง QR ชำระ" @close="qrOpen = false"><QrPaymentPanel :order="order" :default-amount="String(t.balance)" /></AppModal>
  <ItemEditor v-if="editing" :item="editing.item || null" :price-date="orderDate(order)" :customer="customer" :order="order" @save="onSaveItem" @close="editing = null" />
  <PickupModal v-if="pickupOpen && order" :order="order" @close="pickupOpen = false" />
  <AppModal v-if="bdOpen" title="วันเกิด" @close="bdOpen = false">
    <BirthdayFields v-model="bd" />
    <p v-if="bdError" class="mt-3 text-sm text-danger-700">{{ bdError }}</p>
    <template #footer>
      <button v-if="order.birthday" class="btn-danger flex-1 sm:mr-auto sm:flex-none" @click="setBirthday(order, null); bdOpen = false">ลบ</button>
      <button class="btn-outline flex-1 sm:flex-none" @click="bdOpen = false">ยกเลิก</button>
      <button class="btn-primary flex-1 sm:flex-none" @click="saveBirthday">บันทึก</button>
    </template>
  </AppModal>
</template>
