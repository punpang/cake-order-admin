// ข้อมูลตัวอย่าง (เก็บในหน่วยความจำ รีเฟรชแล้วหาย)
// ขั้นต่อไปจะเปลี่ยนฟังก์ชันในไฟล์นี้ให้เรียก Supabase แทน
import { openPriceOk } from '../lib/openPrice.js'
import { settlementOf, overlapsRound, bkkDay, consignTermsError } from '../lib/consignment.js'
import { RETENTION_CATS, validateRetention } from '../lib/retention'
import { normalizeDisplayAds } from '../lib/displayAds'
import { reactive } from 'vue'
import { BELL_MAX, BELL_STAFF, BELL_CUSTOMER, bellText, visibleToStaff, visibleToCustomer, unreadStaff, unreadCustomer, isReadStaff } from '../lib/bell'
import { IS_STAFF_APP } from '../lib/adminSystems'
import { isDueSoonEligible } from '../lib/dueSoon'
import { ensureStyleGroup, STATUS, PERMISSIONS, ALL_PERMS, rolePreset, CHANNELS, CUSTOMER_CHANNEL_ORDER, channelLabel, NOTIFY_EVENTS, POS_METHODS } from '../lib/constants'
import { activeLists, priceDetail, orderTotals, itemNets, describeSelections, styleModeToSave } from '../lib/pricing'
import { holdErrors, holdCancelRefundOf, canHandOver } from '../lib/holdMoney'
import { cashServicesOf, cashSettingsOf, pruneScope, CASH_KINDS } from '../lib/cashService'
import { orderCardMsg, quoteCardMsg, linkCardMsg, payCard, viewCard } from '../lib/chatCards'
import { applyPosPromos, pointMultiplier, round2, blankSchedule } from '../lib/posPromo'
import { prevStatus } from '../lib/orderFlow'
import { REFUND_METHODS, normalizeRefunds, refundErrors, defaultRefundMethod, refundList, returnedByMethod, returnedQtyOf, restockedQtyOf, itemReturnAmount, restockUnits } from '../lib/refund'
import { addDays, pointBalance, takePoints, returnPoints, couponUsable, couponPhase, pickPrize, expiringSoon, conversionPlan, pointsEarnedVars, pointsLineOf } from '../lib/loyalty'
import { DEFAULT_MEMBER_CFG, memberCfgErrors } from '../lib/memberLevels'
import { pad, toDateStr, money, phoneDigits, phoneValid, formatPhone, dateOnly, timeOnly } from '../lib/format'
import { showToast } from '../lib/toast'
import { nextBirthday, daysBetween } from '../lib/birthday'
import { parseAnswer } from '../lib/chatParse'
import { LEGAL_KINDS, ACCOUNT_CONSENT_KINDS, DEFAULT_LEGAL_CONTACT } from '../lib/legalDefaults'
import { BOT_DEFAULTS, botReply, scrubPII, similarity, isSensitive, LEARN_MAX, AUTO_SOURCES, LOCKED_SOURCES, AI_MODELS, AI_WAI_MODELS } from '../lib/chatBot'
import { checkTelegram } from '../lib/integrationCheck'
import { luckyDefaults, luckyDrawsByProject, luckyProjectsOf, luckyUrl, genLuckyToken, hashLuckyToken, validateLuckyConfig, LUCKY_SITE_URL } from '../lib/luckyDraw'
import { couponQuoteOf, couponFieldsOf, quoteCouponList, validateCouponReward, isCredit, creditBalanceOf } from '../lib/coupons'
import { genToken, isTokenShape, hashToken, genCode, isCodeShape, cleanPolicy, cleanAllowlist, checkTarget, linkAlive, linkExpiresAt, failBlocked, DEFAULT_LINK_POLICY, LINK_ERROR } from '../lib/orderLink'
import { DEFAULT_ACCOUNTS } from '../lib/acct/chart'
import { cleanClosures, emptyClosures, slotClosed, pickupClosed, isClosedNow, nextOpen } from '../lib/shopHours'
import { decodeCake, findCodes, CODE_RE } from '../lib/cakeCode'
import { deliveryFee, cleanDelivery, cleanDeliveryConfig, rememberPlace, DEFAULT_DELIVERY } from '../lib/delivery'
import { dueState, overduePayments, orderDue, quickDue, isHHmm, remainingText } from '../lib/payDue'
import { supabaseEnabled, getSupabase } from '../lib/supabase'
import { sendClick } from '../lib/clicksSync'
import { priceItemOn, giftRowOn, withPromosOn, dealCatalogOf, deliveryFieldsOf, vatOf, buildQuotePayload } from '../lib/quotePrice.js'
import { createNumbering } from '../lib/docNo'
import { staffState } from '../lib/staffAuth'
import { remoteOrderAction, remoteReadSlip } from '../lib/customerOrderRemote'
import { checkCustomerTxn, refTaken, bankByCode, PAY_MSG, thaiMinute } from '../lib/payFields'
import { SLIP_RECEIVE_NOTE, slipRoom, slipChoices, slipBindError } from '../lib/slipBind'
import { payAccountsOf } from '../lib/payAccounts'
import { customerTargets, withNewRules, CHANNEL_RULE_VERSION } from '../lib/notifyPlan'
import { ordersOnDay, capState, capFullMsg, capDayKey } from '../lib/orderCap'
import { dailySummaryVars } from '../lib/dailySummary'
import { marketingAllowed, promoConsentPatch } from '../lib/promoConsent'
import { uploadChatImage } from '../lib/chatImage'
import { telHash } from '../lib/legacyPoints'
import { billerIdOf, newQrSuffix, promptPayBillerPayload, qrRefOk, shopRefOfCode } from '../lib/promptpay'
import { gateOf, gateBlocks, GATE_MESSAGE } from '../lib/orderGate'
import { orderNo } from '../lib/format'
import { newMemberScanCode } from '../lib/scan'
import { callAuth, callLoyalty, readSessionToken, saveSessionToken, clearSessionToken, injectBundle, clearBundle } from '../lib/customerRemote'
import { OTP, PIN, OTP_PURPOSE, isPin, isOtpCode, weakPin, randomHex, hashPin, safeEqual, genOtp } from '../lib/customerAuth'

let seq = 1000
// โหมด Supabase: ไอดีต้องไม่ซ้ำข้ามเซสชัน (ตัวนับเริ่มใหม่ทุกครั้งที่โหลดหน้า จะชนกับแถวที่เก็บไว้แล้วและเขียนทับ)
const uid = (p) => (supabaseEnabled ? `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}` : `${p}${++seq}`)
const now = () => new Date().toISOString()

const at = (dayOffset, hh, mm = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + dayOffset)
  return `${toDateStr(d)}T${pad(hh)}:${pad(mm)}`
}

// ---------- ผู้ใช้ (จำลอง) ----------
// session.userId = ผู้ใช้ที่ทดลองใช้งานอยู่ · session.role = บทบาทของผู้ใช้ (ไว้บันทึกประวัติ/ป้าย)
export const session = reactive({ role: 'admin', userId: 'u1' })
// สิทธิ์จริง = รายการที่ติ๊กของผู้ใช้ (user.perms) · ถ้า session.role ถูกสลับตรง ๆ (ไม่ผ่าน switchUser เช่นในเทสต์) ใช้ค่าตั้งต้นของบทบาทนั้นแทน
const permsOf = () => {
  if (supabaseEnabled) return staffState.staff?.perms || [] // โหมด Supabase: สิทธิ์จริงจาก punpang_staff
  const u = db.users.find((x) => x.id === session.userId)
  if (u && u.active !== false && u.role === session.role && Array.isArray(u.perms)) return u.perms
  return u && u.active === false ? [] : rolePreset(session.role)
}
export const can = (action) => permsOf().includes(action)
export const canAny = (actions) => (Array.isArray(actions) ? actions : [actions]).some(can)
export function switchUser(userId) {
  const u = db.users.find((x) => x.id === userId && x.active !== false)
  if (!u) return false
  session.userId = u.id
  session.role = u.role
  return true
}
// ออร์เดอร์ที่ผู้ใช้เห็นในรายการ (ตามสิทธิ์ viewAllOrders / viewPrepOrders / viewDeliveryOrders)
const PREP_VISIBLE = ['payment_confirmed', 'order_confirmed', 'preparing', 'prepared']
export function orderVisible(o) {
  if (can('viewAllOrders')) return true
  if (can('viewPrepOrders') && PREP_VISIBLE.includes(o.status)) return true
  if (can('viewDeliveryOrders') && o.fulfillment === 'delivery' && ['preparing', 'prepared', 'ready_to_ship', 'shipping', 'delivered'].includes(o.status)) return true
  return false
}

// ---------- ข้อมูลหลัก ----------
// ตัวเลือกรอง: ตามขนาด (sizePrices = { [sizeId]: บาท }) หรือ คงที่ (price)
// types = ใช้ได้กับประเภทไหน (ว่าง = ทุกประเภท), typePrices / typePrice = ราคาแยกประเภท (ว่าง = ราคากลาง)
const opt = (id, name, sizePrices = {}, extra = {}) => ({ id, name, priceType: 'size', sizePrices, price: 0, types: [], typePrices: {}, typePrice: {}, active: true, recipe: [], ...extra })
const fix = (id, name, price = 0, extra = {}) => ({ id, name, priceType: 'fixed', sizePrices: {}, price, types: [], typePrices: {}, typePrice: {}, active: true, recipe: [], ...extra })
// บรรทัดสูตร: วัตถุดิบ, ปริมาณ, ต่อปอนด์ (pound) หรือ ต่อชิ้น (piece)
const r = (ingredientId, qty, per = 'pound') => ({ ingredientId, qty, per })
// ราคาตามขนาด 1 / 2 / 3 / 5 ปอนด์ (s1–s4)
const sp = (a, b, c, d) => ({ s1: a, s2: b, s3: c, s4: d })
// กฎแจ้งเตือน (จำลอง)
// ข้อความ "ได้รับชำระ": ยอดที่ชำระครั้งนี้ · ยอดรวม · ชำระแล้ว · คงค้าง · นัดส่งมอบ · ลิงก์ดูออร์เดอร์ (กฎเดิมที่ยังเป็นข้อความเริ่มต้นเก่าจะถูกใช้ข้อความนี้แทนอัตโนมัติ — กฎที่ร้านแก้เองไม่แตะ)
const PAY_CONFIRMED_OLD = 'ได้รับชำระออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณค่ะ คงค้าง {คงค้าง}'
const PAY_CONFIRMED_V2 = 'ได้รับชำระ {ยอดที่ชำระ} ออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณค่ะ\nยอดรวม {ยอดรวม} · ชำระแล้ว {ชำระแล้ว} · คงค้าง {คงค้าง}\nนัด{ส่งมอบ} {วันนัด} {เวลานัด}\nดูออร์เดอร์: {ลิงก์ออร์เดอร์}'
const PAY_CONFIRMED_TPL = 'ได้รับชำระ {ยอดที่ชำระ} ออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณค่ะ\nยอดรวม {ยอดรวม} · ชำระแล้ว {ชำระแล้ว} · คงค้าง {คงค้าง}\nนัด{ส่งมอบ} {วันนัด} {เวลานัด}\nหลังชำระเงินแล้ว ร้านสงวนสิทธิ์ตรวจสอบรายละเอียดรายการสั่งซื้อ และลูกค้าได้ศึกษาข้อตกลง PDPA และอื่น ๆ แล้ว\nดูออร์เดอร์: {ลิงก์ออร์เดอร์}'
// เตรียมสินค้าเสร็จ: รับที่ร้านได้ทันที แต่ต้องไม่เกินเวลาปิดร้าน (บรรทัดท้ายใส่เฉพาะรับที่ร้าน ส่วนจัดส่งว่าง)
const PREPARED_OLD = 'ออร์เดอร์ {เลขออร์เดอร์} เตรียมสินค้าเสร็จแล้วค่ะ นัด{ส่งมอบ} {วันนัด} {เวลานัด}'
const PREPARED_TPL = 'ออร์เดอร์ {เลขออร์เดอร์} เตรียมสินค้าเสร็จแล้วค่ะ นัด{ส่งมอบ} {วันนัด} {เวลานัด}\n{ข้อความรับสินค้า}'
// ส่งมอบแล้ว: ขอบคุณ + (ถ้ามีรูปงาน) ขออนุญาตใช้ภาพสินค้า หากไม่ยินยอมแจ้งได้ + ลิงก์ดูออร์เดอร์ (ปุ่มบนการ์ด)
const DELIVERED_OLD = 'ส่งมอบออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณที่อุดหนุนค่ะ'
const DELIVERED_TPL = 'ส่งมอบออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณที่อุดหนุนค่ะ\n{ข้อความขอใช้ภาพ}\nดูออร์เดอร์: {ลิงก์ออร์เดอร์}'
// ฉบับมีบรรทัดคะแนน (ออร์เดอร์ปกติที่ได้แต้ม) · บรรทัดว่าง (ไม่ได้แต้ม) ถูกตัดทิ้งตอนส่ง
const DELIVERED_PTS_TPL = 'ส่งมอบออร์เดอร์ {เลขออร์เดอร์} แล้ว ขอบคุณที่อุดหนุนค่ะ\n{ข้อความคะแนน}\n{ข้อความขอใช้ภาพ}\nดูออร์เดอร์: {ลิงก์ออร์เดอร์}'
// เตือนชำระ: ครั้งเดียวตอน 9 โมงเช้า ของออร์เดอร์พรุ่งนี้ที่แจ้งชำระแล้วแต่ยังไม่ชำระเลย (ยกเว้นยืนยันโดยไม่ชำระ) · ข้อความตามที่ร้านกำหนด + ลิงก์ดูออร์เดอร์
const PAY_REMINDER_OLD = 'พรุ่งนี้มีนัดออร์เดอร์ {เลขออร์เดอร์} ({วันนัด} {เวลานัด}) ยังไม่ได้ชำระ คงค้าง {คงค้าง} ชำระก่อน {ชำระก่อน} ชำระที่ {ลิงก์ออร์เดอร์}'
const PAY_REMINDER_TPL = 'โปรดชำระเงินก่อน {ชำระก่อน} เพื่อยืนยันการสั่งซื้อ {เลขออร์เดอร์} {วันนัด} {เวลานัด} เพื่อยืนยันการสั่งซื้อ หากชำระแล้ว ต้องขออภัย และสามารถแจ้งเพื่อตรวจสอบอีกครั้ง ขอบคุณค่ะ\nดูออร์เดอร์: {ลิงก์ออร์เดอร์}'
// สรุปออร์เดอร์ให้ลูกค้า (เทมเพลต order_created): ข้อความสั้น จัดเรียง อ่านง่าย · บรรทัดว่าง (เช่น ไม่มีที่อยู่/ค่าส่ง) ถูกตัดทิ้งอัตโนมัติ
const ORDER_CREATED_OLD = 'สวัสดีค่ะ {ชื่อลูกค้า} รับออร์เดอร์ {เลขออร์เดอร์} แล้ว ยอดรวม {ยอดรวม} นัด{ส่งมอบ} {วันนัด} {เวลานัด}'
const ORDER_CREATED_TPL = [
  'สวัสดีค่ะ {ชื่อลูกค้า} 🎂',
  'ร้านรับออร์เดอร์ของคุณแล้วค่ะ',
  '',
  '🧾 ออร์เดอร์ {เลขออร์เดอร์}',
  '{รายการสินค้า}',
  '━━━━━━━━━━━━━━',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  '💰 ยอดรวม {ยอดรวม}',
  '💳 คงค้าง {คงค้าง}',
  '',
  'ขอบคุณที่อุดหนุนค่ะ 💕',
  'ดูออร์เดอร์: {ลิงก์ออร์เดอร์}',
].join('\n')
// ข้อความทีม (Telegram): ครบทุกรายละเอียด (รายการ+จำนวน, ลูกค้า+เบอร์, วันเวลา+รับ/ส่ง+ที่อยู่, ยอดเงิน, หมายเหตุ)
const TEAM_NEW_ORDER_OLD = '[ออร์เดอร์ใหม่] {เลขออร์เดอร์} {ชื่อลูกค้า} {ยอดรวม} นัด {วันนัด} {เวลานัด}'
const TEAM_NEW_ORDER_V2 = [
  '🎂 ออร์เดอร์ใหม่ {เลขออร์เดอร์}',
  '━━━━━━━━━━━━━━',
  '👤 {ชื่อลูกค้า} · {เบอร์ลูกค้า}',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  '🧾 รายการ',
  '{รายการสินค้า}',
  '━━━━━━━━━━━━━━',
  '💰 ยอดรวม {ยอดรวม}',
  '✅ ชำระแล้ว {ชำระแล้ว} · ⏳ คงค้าง {คงค้าง}',
  '{บรรทัดหมายเหตุ}',
].join('\n')
const TEAM_PAID_OLD = '[ชำระแล้ว] {เลขออร์เดอร์} คงค้าง {คงค้าง}'
const TEAM_PAID_V2 = [
  '💵 ชำระแล้ว {เลขออร์เดอร์}',
  '👤 {ชื่อลูกค้า} · {เบอร์ลูกค้า}',
  'ได้รับ {ยอดที่ชำระ}',
  '💰 ยอดรวม {ยอดรวม} · ✅ ชำระแล้ว {ชำระแล้ว} · ⏳ คงค้าง {คงค้าง}',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '🧾 รายการ',
  '{รายการสินค้า}',
].join('\n')
const TEAM_CANCEL_OLD = '[ยกเลิก] {เลขออร์เดอร์} {ชื่อลูกค้า}'
const TEAM_CANCEL_V2 = [
  '❌ ยกเลิกออร์เดอร์ {เลขออร์เดอร์}',
  '👤 {ชื่อลูกค้า} · {เบอร์ลูกค้า}',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '🧾 รายการ',
  '{รายการสินค้า}',
  '💰 ยอดรวม {ยอดรวม} · ✅ ชำระแล้ว {ชำระแล้ว}',
].join('\n')
// แจ้งชำระ = สรุปออร์เดอร์ให้ลูกค้า + กำหนดวัน-เวลาชำระ + คำเตือนว่าไม่ชำระตามกำหนดสินค้าจะยังไม่ถูกจัดเตรียมล่วงหน้า
const PAY_REQ_OLD = 'ออร์เดอร์ {เลขออร์เดอร์} ยอดที่ต้องชำระ {ยอดที่แจ้ง} (คงค้างทั้งหมด {คงค้าง}) ชำระก่อน {ชำระก่อน} ดู/ชำระที่ {ลิงก์ออร์เดอร์}'
const PAY_REQ_TPL = [
  '🧾 สรุปออร์เดอร์ {เลขออร์เดอร์}',
  '━━━━━━━━━━━━━━',
  '{รายการสินค้า}',
  '━━━━━━━━━━━━━━',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  '💰 ยอดรวม {ยอดรวม}',
  '✅ ชำระแล้ว {ชำระแล้ว}',
  '⏳ คงค้าง {คงค้าง}',
  '',
  '💳 กรุณาชำระ {ยอดที่แจ้ง} ภายใน {ชำระก่อน}',
  '⚠️ หากไม่ชำระภายในเวลาที่กำหนด ร้านจะยังไม่จัดเตรียมสินค้าของออร์เดอร์นี้ไว้ล่วงหน้า',
  '',
  'ดูรายละเอียดและชำระที่: {ลิงก์ออร์เดอร์}',
].join('\n')
const PAY_REQ_SMS_TPL = 'ออร์เดอร์ {เลขออร์เดอร์} นัด{ส่งมอบ} {วันนัด} {เวลานัด} ยอดรวม {ยอดรวม} คงค้าง {คงค้าง} กรุณาชำระ {ยอดที่แจ้ง} ภายใน {ชำระก่อน} หากไม่ชำระตามกำหนด ร้านจะยังไม่จัดเตรียมสินค้าไว้ล่วงหน้า ชำระที่ {ลิงก์ออร์เดอร์}'
const PAY_REQ_FB_TPL = [
  'สรุปออร์เดอร์ {เลขออร์เดอร์}',
  '{รายการสินค้า}',
  '',
  'นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  'ยอดรวม {ยอดรวม}',
  'ชำระแล้ว {ชำระแล้ว}',
  'คงค้าง {คงค้าง}',
  '',
  'กรุณาชำระ {ยอดที่แจ้ง} ภายใน {ชำระก่อน}',
  'หากไม่ชำระภายในเวลาที่กำหนด ร้านจะยังไม่จัดเตรียมสินค้าของออร์เดอร์นี้ไว้ล่วงหน้า',
  '',
  'ดู/ชำระที่: {ลิงก์ออร์เดอร์}',
].join('\n')
// ข้อความทีม Telegram ใช้ HTML (ตัวหนา/โค้ด) · ข้อความ SMS/Facebook ที่ไม่มีเทมเพลตของตัวเอง ใช้เทมเพลตหลักแล้วตัดอีโมจิอัตโนมัติ
const TEAM_NEW_ORDER_TPL = [
  '🎂 <b>ออร์เดอร์ใหม่ {เลขออร์เดอร์}</b>',
  '━━━━━━━━━━━━━━',
  '👤 <b>{ชื่อลูกค้า}</b> · <code>{เบอร์ลูกค้า}</code>',
  '📅 นัด{ส่งมอบ} <b>{วันนัด} {เวลานัด}</b>',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  '🧾 <b>รายการ</b>',
  '{รายการสินค้า}',
  '━━━━━━━━━━━━━━',
  '💰 ยอดรวม <b>{ยอดรวม}</b>',
  '✅ ชำระแล้ว {ชำระแล้ว} · ⏳ คงค้าง <b>{คงค้าง}</b>',
  '{บรรทัดหมายเหตุ}',
].join('\n')
const TEAM_PAID_TPL = [
  '💵 <b>ชำระแล้ว {เลขออร์เดอร์}</b>',
  '👤 <b>{ชื่อลูกค้า}</b> · <code>{เบอร์ลูกค้า}</code>',
  'ได้รับ <b>{ยอดที่ชำระ}</b>',
  '💰 ยอดรวม {ยอดรวม} · ✅ ชำระแล้ว {ชำระแล้ว} · ⏳ คงค้าง <b>{คงค้าง}</b>',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '🧾 <b>รายการ</b>',
  '{รายการสินค้า}',
].join('\n')
const TEAM_CANCEL_TPL = [
  '❌ <b>ยกเลิกออร์เดอร์ {เลขออร์เดอร์}</b>',
  '👤 <b>{ชื่อลูกค้า}</b> · <code>{เบอร์ลูกค้า}</code>',
  '📅 นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '🧾 <b>รายการ</b>',
  '{รายการสินค้า}',
  '💰 ยอดรวม {ยอดรวม} · ✅ ชำระแล้ว {ชำระแล้ว}',
].join('\n')
// เทมเพลต Facebook: ข้อความธรรมดา ไม่มีอีโมจิ
const ORDER_CREATED_FB_TPL = [
  'สวัสดีค่ะ {ชื่อลูกค้า}',
  'ร้านรับออร์เดอร์ของคุณแล้วค่ะ',
  '',
  'ออร์เดอร์ {เลขออร์เดอร์}',
  '{รายการสินค้า}',
  '',
  'นัด{ส่งมอบ} {วันนัด} เวลา {เวลานัด}',
  '{บรรทัดที่อยู่}',
  '{บรรทัดค่าส่ง}',
  'ยอดรวม {ยอดรวม}',
  'คงค้าง {คงค้าง}',
  '',
  'ขอบคุณที่อุดหนุนค่ะ',
  'ดูออร์เดอร์: {ลิงก์ออร์เดอร์}',
].join('\n')
// เทมเพลต SMS: สั้น ไม่มีอีโมจิ
const ORDER_CREATED_SMS_TPL = 'สวัสดีค่ะ {ชื่อลูกค้า} รับออร์เดอร์ {เลขออร์เดอร์} แล้วค่ะ นัด{ส่งมอบ} {วันนัด} {เวลานัด} ยอดรวม {ยอดรวม} คงค้าง {คงค้าง} ดู: {ลิงก์ออร์เดอร์}'
// เทมเพลตทีม "ใกล้เวลาต้องเสร็จ": จำนวนชั่วโมงเปลี่ยนตามที่ร้านตั้งได้ (ค่าเดิมฝังเลข 2 ไว้ในข้อความ)
const DUE_SOON_OLD = '[ใกล้เวลา] {เลขออร์เดอร์} ต้องเสร็จภายใน 2 ชม. (นัด {เวลานัด})'
const DUE_SOON_TPL = '[ใกล้เวลา] {เลขออร์เดอร์} ต้องเสร็จภายใน {ชั่วโมง} ชม. (นัด {เวลานัด})'
const PAY_REQ_CANCEL_OLD = 'ออร์เดอร์ {เลขออร์เดอร์} ยกเลิกยอดที่แจ้งชำระ {ยอดที่แจ้ง} แล้วค่ะ'
const PAY_REQ_CANCEL_TPL = 'ออร์เดอร์ {เลขออร์เดอร์} ยกเลิกยอดที่แจ้งชำระ {ยอดที่แจ้ง} แล้วค่ะ\nเหตุผล: {เหตุผล}\nกรุณาแจ้งชำระยอดใหม่ค่ะ'
const DEFAULT_UPGRADES = {
  payment_confirmed: [[PAY_CONFIRMED_OLD, PAY_CONFIRMED_V2], PAY_CONFIRMED_TPL], prepared: [PREPARED_OLD, PREPARED_TPL], delivered: [[DELIVERED_OLD, DELIVERED_TPL], DELIVERED_PTS_TPL], payment_reminder: [PAY_REMINDER_OLD, PAY_REMINDER_TPL],
  order_created: [ORDER_CREATED_OLD, ORDER_CREATED_TPL],
  team_due_soon: [DUE_SOON_OLD, DUE_SOON_TPL],
  payment_requested: [PAY_REQ_OLD, PAY_REQ_TPL],
  payment_request_cancelled: [PAY_REQ_CANCEL_OLD, PAY_REQ_CANCEL_TPL],
  team_new_order: [[TEAM_NEW_ORDER_OLD, TEAM_NEW_ORDER_V2], TEAM_NEW_ORDER_TPL], team_payment_confirmed: [[TEAM_PAID_OLD, TEAM_PAID_V2], TEAM_PAID_TPL], team_cancelled: [[TEAM_CANCEL_OLD, TEAM_CANCEL_V2], TEAM_CANCEL_TPL],
}
// u[0] = ข้อความเดิม (ข้อความเดียว หรือรายการ) → ถ้าตรงกับที่เก็บไว้ ให้ใช้ u[1] แทน
const tplOf = (r) => { const u = DEFAULT_UPGRADES[r.event]; return u && [].concat(u[0]).includes(String(r.template || '').trim()) ? u[1] : r.template }

// channelTemplates (ไม่บังคับ): เทมเพลตแยกตามแพลตฟอร์ม { facebook?, sms? } · ไม่มี = ใช้ template หลัก
const rule = (event, channels, template, channelTemplates = null) => ({ event, channels, template, enabled: true, chv: CHANNEL_RULE_VERSION, ...(channelTemplates ? { channelTemplates } : {}) })
// เทมเพลตตามแพลตฟอร์มเริ่มต้นในโค้ด: กฎที่บันทึกไว้ (Supabase) อาจไม่มี channelTemplates → ใช้ค่านี้แทน
// เทมเพลต Facebook ของทุกเหตุการณ์ที่ส่งถึงลูกค้า: ข้อความธรรมดา ไม่มีอีโมจิ · ลิงก์อยู่บรรทัดท้าย (การ์ดปุ่มตัดบรรทัดลิงก์ออกได้)
const FB_TPL = {
  payment_requested: PAY_REQ_FB_TPL,
  order_confirmed: 'ยืนยันการสั่งซื้อออร์เดอร์ {เลขออร์เดอร์} แล้วค่ะ\n\nคงค้าง: {คงค้าง}\nชำระได้ตอนรับสินค้า',
  payment_confirmed: PAY_CONFIRMED_TPL,
  prepared: PREPARED_TPL,
  payment_reminder: PAY_REMINDER_TPL,
  shipping: 'ออร์เดอร์ {เลขออร์เดอร์} ออกจัดส่งแล้วค่ะ\nกำหนดถึง {วันนัด} {เวลานัด}',
  delivered: DELIVERED_PTS_TPL,
  cancelled: 'ออร์เดอร์ {เลขออร์เดอร์} ถูกยกเลิกแล้ว\nหากมีข้อสงสัยติดต่อร้านได้เลยค่ะ',
  order_refund_cancelled: 'ร้านยกเลิกการคืนเงินออร์เดอร์ {เลขออร์เดอร์} จำนวน {ยอดที่แจ้ง} (ปรับรายการแล้ว)\nหากสงสัยติดต่อร้านได้เลยค่ะ',
  order_refunded: 'ร้านคืนเงินออร์เดอร์ {เลขออร์เดอร์} จำนวน {ยอดที่แจ้ง} แล้วค่ะ',
  birthday: 'สุขสันต์วันเกิดล่วงหน้า {ชื่อวันเกิด}\nสั่งเค้กกับเราได้เลยค่ะ',
  points_expiring: '{ชื่อลูกค้า} มี {คะแนน} คะแนนใกล้หมดอายุ\nใช้ก่อนหมดนะคะ',
  photo_ready: 'ออร์เดอร์ {เลขออร์เดอร์} มีรูปงานเสร็จให้ดูแล้วค่ะ\nดูได้ที่: {ลิงก์ออร์เดอร์}',
  photo_optout_done: 'ร้านลบรูปงานของออร์เดอร์ {เลขออร์เดอร์} ออกจากทุกที่ตามที่แจ้งแล้วค่ะ',
  photo_optout_rejected: 'ร้านขอคุยเรื่องการใช้รูปงานของออร์เดอร์ {เลขออร์เดอร์} เพิ่มเติม\nรายละเอียดดูได้ที่: {ลิงก์ออร์เดอร์}',
  coupon_refunded: '{ชื่อลูกค้า} ร้านคืน {คะแนน} คะแนนจาก {รายการ} ให้แล้วค่ะ',
}
const DEFAULT_CHANNEL_TPL = Object.fromEntries([
  ['order_created', { facebook: ORDER_CREATED_FB_TPL, sms: ORDER_CREATED_SMS_TPL }],
  ...Object.entries(FB_TPL).map(([ev, t]) => [ev, { facebook: t }]),
])
// เทมเพลตของช่อง: กฎที่บันทึกไว้ → ค่าเริ่มต้นของเหตุการณ์ → เทมเพลตหลัก
const channelTplOf = (r, chKey) => r.channelTemplates?.[chKey] || DEFAULT_CHANNEL_TPL[r.event]?.[chKey] || tplOf(r)
// ประเภท: ราคาคงที่ (price) + ราคาขนาดของประเภท (sizePrices) · เนื้อเค้ก: บวกคงที่ (price) · ขนาด: ชื่อ + ปอนด์
const typeOpt = (id, name, price, sizePrices, extra = {}) => ({ id, name, price, sizePrices, active: true, recipe: [], ...extra })
const sizeOpt = (id, name, pounds) => ({ id, name, pounds, active: true, recipe: [r('m8', 1, 'piece')] })
const flavorOpt = (id, name, price = 0, extra = {}) => ({ id, name, price, active: true, recipe: [], ...extra })

export const db = reactive({
  customers: [
    { id: 'c1', name: 'คุณมะลิ ใจดี', phone: '0812345678', note: '' },
    { id: 'c2', name: 'คุณสมชาย รักเค้ก', phone: '0899998888', note: 'ชอบหวานน้อย' },
    { id: 'c3', name: 'บริษัท ขนมหวาน จำกัด', phone: '021234567', note: 'ขอใบกำกับภาษี' },
  ],

  // การพิมพ์ (ซิงก์ทั้งร้าน): จำนวนชุดใบเสร็จ · ค่าเฉพาะเครื่อง (เครื่องพิมพ์ ความกว้าง) อยู่ในเครื่อง ดู printConfig.js
  printing: { copies: { posReceipt: 1, orderReceipt: 1 } },

  // ตั้งค่าร้าน: เวลานัดรับ ทุก slotMinutes นาที ระหว่าง open–close, nearbyHours = ค่าเริ่มต้นช่วงดูออร์เดอร์ก่อน/หลัง (0 = ทั้งวัน)
  // leadPickup / leadDelivery = ต้องเสร็จก่อนนัดกี่นาที (ตารางผลิต), depositPercent = มัดจำขั้นต่ำ % (0 = ไม่ใช้), birthdayDays = เตือนวันเกิดล่วงหน้ากี่วัน
  shop: { name: 'ร้านเค้กตัวอย่าง', slotMinutes: 30, dailyOrderCap: 0, open: '09:00', close: '20:00', nearbyHours: 2, leadPickup: 60, leadDelivery: 120, depositPercent: 50, birthdayDays: 14,
    // กำหนดชำระเริ่มต้นตอนแจ้งยอด (นาที) · 0 = ไม่กำหนด
    payDueMin: 30,
    posQrExpireMin: 10, // QR โอนหน้าร้าน (POS) หมดอายุ (นาที)
    // ออร์เดอร์: ชำระก่อนวันนัด − X วัน → ยืนยันออเดอร์อัตโนมัติ · หลังจากนั้นพนักงานยืนยันเอง (0–30)
    orderAutoPayDaysBefore: 3,
    // POS: พบรายการโอนแล้วยืนยันทันที (เปิด) · ปิด = รอ 3 นาทีแล้วระบบรับเอง
    posAutoAcceptNow: false,
    // ตัวเลือกกำหนดชำระตามนัด: ก่อนนัด hoursBefore ชม. · ล่วงหน้า daysBefore วัน ก่อน atTime · เตือนลูกค้าที่ยังไม่ชำระของพรุ่งนี้ตอน payReminderTime
    payDueRule: { hoursBefore: 24, daysBefore: 1, atTime: '12:00' },
    payReminderTime: '09:00',
    // เวลาแจ้งเตือนอัตโนมัติ (ค่าเริ่มต้นเท่าการทำงานเดิม): งานใกล้เวลา = ชม.ก่อนเวลาผลิต · คะแนนหมดอายุ = วันล่วงหน้า · งวดผ่อนชำระ = วันก่อนครบกำหนด
    dueSoonHours: 2, pointsExpireDays: 30, installmentAlertDays: 1,
    prepCategories: [], // หมวดสินค้าที่ต้องเตรียม (เช่น เครื่องดื่ม) → ขึ้นคิวไปทำหลังขาย · ค่าเริ่มต้นว่าง
    lineRetentionDays: 180, // เก็บข้อความ LINE กี่วัน (7–365) · เกินกำหนดระบบลบอัตโนมัติ
    // รหัสร้านค้า (ผู้รับชำระ) ใช้ตรวจรหัสร้านค้าในสลิปโอนเงิน และเป็น Ref 1 ของ QR · ว่าง = ไม่ตรวจ
    merchantCode: '',
    // Biller ID (ผู้เรียกเก็บเงิน 15 หลัก) ใช้สร้าง QR พร้อมเพย์แบบ Biller · ว่าง = ไม่มี QR
    billerId: '',
    // ค่าส่งจากระยะทาง (กม.): ปิดอยู่จนกว่าร้านจะตั้งเรต
    delivery: { ...DEFAULT_DELIVERY },
    // วัน-เวลาปิดร้าน: ประจำสัปดาห์ / ช่วงวัน / ช่วงเวลาในวัน · วัน-เวลานัดที่ตรงช่วงปิดเลือกไม่ได้
    closures: emptyClosures(),
    // ช่องทางชำระเงินที่แสดงให้ลูกค้า (พร้อมเพย์ = เบอร์มือถือ/เลขบัตร/e-Wallet)
    payment: { accounts: [], note: '' }, // accounts = บัญชีรับชำระ (พร้อมเพย์/ธนาคาร) ไม่จำกัดจำนวน · show = แสดงให้ลูกค้าหรือไม่
    // VAT: ฐาน = สินค้า+ค่าส่ง หลังส่วนลด · mode inclusive (ราคารวม VAT แล้ว) | exclusive (บวกเพิ่มท้ายยอด) · เก็บ snapshot {rate, mode} ในแต่ละออร์เดอร์ (order.vat)
    vat: { enabled: false, rate: 7, mode: 'inclusive', taxId: '', legalName: '', address: '', branch: '00000' },
    // ลิงก์ออร์เดอร์: หมดอายุ = เปิดล่าสุด + idleDays (เลื่อนทุกครั้งที่เปิด) · ไม่เคยเปิด = สร้าง + neverOpenedDays · linkAllowlist = โฮสต์ภายนอกที่ลิงก์ย่อชี้ไปได้ (https)
    linkPolicy: { ...DEFAULT_LINK_POLICY }, luckyDraw: luckyDefaults(), linkAllowlist: ['facebook.com', 'fb.me', 'maps.app.goo.gl', 'maps.google.com'] },
  // เตือนวันเกิด: key ที่กด "ทักแล้ว" (ลูกค้า|ชื่อ|MM-DD|ปี)
  birthdayGreeted: [],
  // เซิร์ฟเวอร์ส่งเตือนลูกค้า/ทีมตามเวลาแทนแอปเมื่อ server = true (punpang_kv: config/scheduled) · ค่าเริ่มต้นแอปยังทำเอง
  scheduled: { server: false },

  // ---------- คะแนนสะสม / แลกของ / กาชา ----------
  // earnPer = ทุกกี่บาทได้ 1 คะแนน, pointValue = 1 คะแนนลดได้กี่บาท, spinCost = คะแนนต่อการหมุน 1 ครั้ง, spinPer = ทุกกี่บาทได้สิทธิ์หมุน 1 ครั้ง
  loyalty: { earnPer: 100, pointValue: 1, pointExpireDays: 365, couponExpireDays: 30, spinCost: 50, spinPer: 500, activationMin: 15 },
  memberLevels: { ...DEFAULT_MEMBER_CFG, levels: DEFAULT_MEMBER_CFG.levels.map((l) => ({ ...l })) }, // ระดับสมาชิก (ซิงก์ผ่าน CONFIG_KEYS)
  memberCard: null, // บัตรระดับของลูกค้าที่ล็อกอิน (ฝั่งลูกค้า · ไม่ซิงก์)
  rewards: [
    { id: 'rw1', name: 'เทียนวันเกิดเซ็ต', points: 30, active: true },
    { id: 'rw2', name: 'คัพเค้ก 1 ชิ้น', points: 80, active: true },
    { id: 'rw3', name: 'เค้ก 1 ปอนด์', points: 500, active: true },
    { id: 'rw4', name: 'คูปองส่วนลด 50 บาท (ตัวอย่าง)', kind: 'coupon', points: 100, amount: 50, minSpend: 200, validDays: 30, active: true },
  ],
  // rewards: kind = item (ของรางวัลรับที่ร้าน) | coupon (คูปองส่วนลด amount ฿ ขั้นต่ำ minSpend อายุ validDays วัน ใช้ที่ POS/ออร์เดอร์)
  // type = points | reward | discount | none
  gachaPrizes: [
    { id: 'gp1', name: '10 คะแนน', type: 'points', value: 10, chance: 30, active: true },
    { id: 'gp2', name: '50 คะแนน', type: 'points', value: 50, chance: 10, active: true },
    { id: 'gp3', name: 'คัพเค้ก 1 ชิ้น', type: 'reward', rewardId: 'rw2', chance: 10, active: true },
    { id: 'gp4', name: 'ส่วนลด 50 บาท', type: 'discount', value: 50, chance: 15, active: true },
    { id: 'gp5', name: 'เสียใจด้วย', type: 'none', chance: 35, active: true },
  ],
  // คูปอง: type = reward (รอรับที่ร้าน) | discount (ใช้ลดในออร์เดอร์), status = pending | used | delivered
  coupons: [],
  // คลังรูปเค้กสั่งทำ (หน้าเว็บ): รูปติดแท็กตัวเลือก (optionId) ใช้เลือกรูปตามที่ลูกค้าเลือก · { id, image, tags[], caption, active }
  cakeGallery: [],
  // การคลิกดูแบบเค้กสั่งทำ (นิรนาม ใช้แนะนำแบบ): { v: รหัสผู้เยี่ยมชม, photoId, at }
  cakeClicks: [],
  // ยอดรวมการคลิก (จากเซิร์ฟเวอร์ ไม่มีรหัสผู้เยี่ยมชม): { photos: { รหัสรูป: จำนวน }, pairs: { รหัสรูป: { รหัสรูปอื่น: จำนวน } } }
  clickStats: { photos: {}, pairs: {} },
  spinLog: [],

  // ราคาพิเศษ (ตัวอย่าง): scheduled = กำหนดช่วงวัน (เทียบวันที่สร้างออร์เดอร์)
  // ตารางราคาพิเศษ: types = { [typeId] }, typeSizes = { [typeId]: { [sizeId] } }, flavors = { [flavorId] } ช่องว่าง = ใช้ราคาปกติ
  priceLists: [
    { id: 'pl1', name: 'โปรเปิดร้าน', active: true, scheduled: true, from: at(-1, 0).slice(0, 10), to: at(7, 0).slice(0, 10), types: {}, typeSizes: { t1: { s1: 400 } }, flavors: {} },
    { id: 'pl2', name: 'ราคาสมาชิก', active: false, scheduled: false, from: '', to: '', types: {}, typeSizes: {}, flavors: {} },
  ],

  // วัตถุดิบ (ตัวอย่าง)
  waste: [], // ของเสียวัตถุดิบ (append-only · ซิงก์กับ punpang_waste)
  ingredients: [
    // ต้นทุน: packSize = ขนาดแพ็ก (หน่วยเดียวกับ unit), packPrice = ราคาต่อแพ็ก
    { id: 'm1', name: 'แป้งเค้ก', unit: 'g', packSize: 1000, packPrice: 45, active: true },
    { id: 'm2', name: 'น้ำตาลทราย', unit: 'g', packSize: 1000, packPrice: 28, active: true },
    { id: 'm3', name: 'ไข่ไก่', unit: 'ฟอง', packSize: 30, packPrice: 120, active: true },
    { id: 'm4', name: 'เนยจืด', unit: 'g', packSize: 454, packPrice: 135, active: true },
    { id: 'm5', name: 'วิปปิ้งครีม', unit: 'ml', packSize: 1000, packPrice: 190, active: true },
    { id: 'm6', name: 'ผงโกโก้', unit: 'g', packSize: 500, packPrice: 160, active: true },
    { id: 'm7', name: 'สตรอว์เบอร์รีสด', unit: 'g', packSize: 1000, packPrice: 250, active: true },
    { id: 'm8', name: 'กล่องเค้ก', unit: 'ใบ', packSize: 50, packPrice: 500, active: true },
  ],

  // ผู้ใช้ระบบ (email ใช้ล็อกอินเมื่อต่อ Supabase)
  users: [
    { id: 'u1', name: 'แอดมิน', email: 'admin@example.com', role: 'admin', active: true },
    { id: 'u2', name: 'พนักงานขาย', email: 'sales@example.com', role: 'sales', active: true },
    { id: 'u3', name: 'คนทำเค้ก', email: 'baker@example.com', role: 'baker', active: true },
    { id: 'u4', name: 'คนส่งของ', email: 'driver@example.com', role: 'driver', active: true },
  ],

  // ระบบบัญชี: บันทึกเอง (entries) · รายการดึงอัตโนมัติที่ปิดงวดแล้วแช่แข็ง (frozen) · closedThrough = ปิดงวดถึงวันที่ (YYYY-MM-DD)
  acct: { settings: { entityType: 'juristic', fiscalYearStartMonth: 1, assetMinCost: 500, paidInCapital: 0, taxDeprRates: { building: 5, equipment: 20, furniture: 20, vehicle: 20, computer: 33.33, other: 20 } }, accounts: DEFAULT_ACCOUNTS.map((a) => ({ ...a })), entries: [], frozen: [], closedThrough: '', seq: {}, taxInvoices: [], vatFilings: {}, recurring: [], recurringSkips: [], deferrals: [], assets: [], installments: [], taxYears: {}, taxTables: {}, taxFilings: {} },
  // ประวัติแก้สิทธิ์ผู้ใช้ [{ at, by (userId), userId, added, removed }]
  permLog: [],

  // กลุ่มตัวเลือก: type = single | multi | text, appliesTo = custom/ready, perTier = เลือกแยกแต่ละชั้น (สั่งทำ)
  optionGroups: [
    // ---- กลุ่มหลัก: ประเภท > เนื้อเค้ก > ขนาด ----
    // ราคาเค้กหลัก = ประเภท (คงที่) + เนื้อเค้ก (คงที่) + ราคาขนาดของประเภทนั้น ตั้งที่หน้าการกำหนดราคา
    // allow = เนื้อเค้ก/ขนาดที่ประเภทนี้มี (ไม่มี key = ได้ทุกตัว)
    { id: 'g_type', key: 'type', name: 'ประเภท', prepList: true, perTier: true, type: 'single', required: true, appliesTo: ['custom'], options: [
      typeOpt('t1', 'เค้กครีม', 0, sp(450, 850, 1250, 2000), { recipe: [r('m5', 200), r('m2', 20)] }),
      typeOpt('t2', 'เค้กหน้านิ่ม', 50, sp(450, 850, 1250, 2000), { allow: { g_sponge: ['sp2', 'sp3', 'sp4', 'sp5'] } }),
      typeOpt('t3', 'เค้กแยมมะพร้าวอ่อน', 100, sp(500, 950, 1400, 2200), { allow: { g_size: ['s1', 's2', 's3'] } }),
      typeOpt('t4', 'เค้กฟองดองท์', 200, sp(650, 1250, 1850, 3000)),
    ] },
    { id: 'g_sponge', key: 'flavor', name: 'เนื้อเค้ก', perTier: true, type: 'single', required: true, appliesTo: ['custom'], options: [
      flavorOpt('sp1', 'วานิลลา', 0, { recipe: [r('m1', 150), r('m2', 120), r('m3', 3), r('m4', 70)] }),
      flavorOpt('sp2', 'ช็อกโกแลต', 30, { recipe: [r('m1', 140), r('m2', 120), r('m3', 3), r('m4', 70), r('m6', 30)] }), flavorOpt('sp3', 'ใบเตย'),
      flavorOpt('sp4', 'เรดเวลเวท', 50), flavorOpt('sp5', 'ชาไทย', 30),
    ] },
    { id: 'g_size', key: 'size', name: 'ขนาด', perTier: true, type: 'single', required: true, appliesTo: ['custom'], options: [
      sizeOpt('s1', '1 ปอนด์', 1), sizeOpt('s2', '2 ปอนด์', 2), sizeOpt('s3', '3 ปอนด์', 3), sizeOpt('s4', '5 ปอนด์', 5),
    ] },
    // ---- ตัวเลือกรอง: ราคาตามขนาด ----
    { id: 'g_shape', key: 'shape', name: 'รูปทรง', perTier: true, type: 'single', required: true, appliesTo: ['custom'], options: [
      fix('sh1', 'กลม'), fix('sh2', 'สี่เหลี่ยม'), fix('sh3', 'หัวใจ', 100), fix('sh4', 'ตัวเลข/ตัวอักษร', 200),
    ] },
    { id: 'g_filling', name: 'สอดไส้', prepList: true, perTier: true, type: 'multi', required: false, appliesTo: ['custom'], options: [
      fix('f1', 'ครีมสด', 0, { recipe: [r('m5', 100)] }),
      opt('f2', 'สตรอว์เบอร์รี', sp(60, 110, 160, 250), { recipe: [r('m7', 80)], typePrices: { t4: sp(80, 140, 200, 320) } }),
      opt('f3', 'บลูเบอร์รี', sp(60, 110, 160, 250)),
      opt('f4', 'คัสตาร์ด', sp(40, 70, 100, 160)),
      opt('f5', 'ช็อกโกแลตกานาช', sp(50, 90, 130, 200)),
    ] },
    { id: 'g_color', name: 'สีธีม', perTier: true, type: 'text', required: false, appliesTo: ['custom'], placeholder: 'เช่น ชมพูพาสเทล + ขาว' },
    { id: 'g_topping', name: 'On top / ท็อปปิ้ง', prepList: true, perTier: true, type: 'multi', required: false, appliesTo: ['custom'], options: [
      opt('tp1', 'ผลไม้รวม', sp(150, 250, 350, 500)),
      opt('tp2', 'สตรอว์เบอร์รีสด', sp(180, 300, 420, 600), { recipe: [r('m7', 150, 'piece')] }),
      opt('tp3', 'มาการอง', sp(200, 300, 400, 550), { types: ['t1', 't4'] }),
      opt('tp4', 'ช็อกโกแลตแท่ง/ตกแต่ง', sp(120, 180, 240, 350)),
      opt('tp5', 'เม็ดมุกน้ำตาล', sp(50, 80, 110, 160)),
    ] },
    { id: 'g_deco', name: 'ตกแต่ง', prepList: true, perTier: true, type: 'multi', required: false, appliesTo: ['custom'], options: [
      opt('d1', 'ดอกไม้ครีม', sp(150, 200, 250, 350)), opt('d2', 'ดอกไม้สด', sp(350, 450, 550, 750)), fix('d3', 'ฟิกเกอร์', 500, { typePrice: { t4: 400 } }),
      fix('d4', 'ภาพพิมพ์ทานได้', 250), fix('d5', 'โบว์/ริบบิ้น', 80),
    ] },
    { id: 'g_message', name: 'ข้อความบนเค้ก', type: 'text', required: false, appliesTo: ['custom', 'ready'], placeholder: 'เช่น HBD แม่ 60 ปี' },
    { id: 'g_extra', name: 'ของเสริม', type: 'multi', required: false, appliesTo: ['custom', 'ready'], options: [
      fix('x1', 'เทียนวันเกิด'), fix('x2', 'เทียนตัวเลข', 20), fix('x3', 'ป้ายข้อความ', 60),
      fix('x4', 'การ์ดอวยพร', 30), opt('x5', 'กล่องพิเศษ', sp(80, 100, 120, 160)), fix('x6', 'มีด + จาน'),
    ] },
    { id: 'g_diet', name: 'ข้อจำกัดอาหาร', type: 'multi', required: false, appliesTo: ['custom', 'ready'], options: [
      fix('dt1', 'หวานน้อย'), fix('dt2', 'ไม่ใส่ถั่ว'), fix('dt3', 'ไม่มีแอลกอฮอล์'), fix('dt4', 'ไม่ใส่นม'),
    ] },
    { id: 'g_allergy', name: 'แพ้อาหาร (ระบุ)', type: 'text', sensitive: true, required: false, appliesTo: ['custom', 'ready'], placeholder: 'ถ้ามี' },
  ],

  // บันเดิ้ล (ตัวเลือกรอง ในกลุ่มเดียวกันหรือข้ามกลุ่ม): items = [{ groupId, optionId }] ≥ 2, discount = { [sizeId]: บาท }
  // types = ใช้ได้กับประเภทไหน (ว่าง = ทุกประเภท), typeDiscount = { [typeId]: { [sizeId] } } ส่วนลดแยกประเภท (ว่าง = ส่วนลดกลาง)
  bundles: [
    { id: 'b1', name: 'สตรอว์เบอร์รี + บลูเบอร์รี', items: [{ groupId: 'g_filling', optionId: 'f2' }, { groupId: 'g_filling', optionId: 'f3' }], discount: sp(20, 30, 40, 60), types: [], typeDiscount: {}, active: true },
    { id: 'b2', name: 'ไส้สตรอว์เบอร์รี + สตรอว์เบอร์รีสด', items: [{ groupId: 'g_filling', optionId: 'f2' }, { groupId: 'g_topping', optionId: 'tp2' }], discount: sp(30, 50, 70, 100), types: [], typeDiscount: { t4: sp(40, 60, 90, 130) }, active: true },
  ],

  // ---------- การเชื่อมต่อ & แจ้งเตือน (จำลอง: ยังไม่ส่งจริง บันทึกลงคิวข้อความ) ----------
  // token จริงจะเก็บที่เซิร์ฟเวอร์ (Supabase secrets) ตอนต่อจริง ดู docs/integrations.md
  // status: not_connected | connected · accountName/accountId = เพจ/บอทที่เชื่อม · tokenHint = 4 ตัวท้าย (ไม่เก็บ token จริงในหน้าเว็บ)
  integrations: Object.fromEntries(Object.keys(CHANNELS).map((k) => [k, { enabled: true, status: 'not_connected', accountName: '', accountId: '', connectedAt: null, tokenHint: '' }])),
  // ข้อความสำเร็จรูปในแชท (ตัวอย่าง)
  cannedReplies: [
    { id: 'cr1', title: 'เลขบัญชีโอน', text: 'โอนเข้าบัญชี กสิกรไทย 123-4-56789-0 ชื่อบัญชี ร้านเค้กตัวอย่าง แล้วส่งสลิปในแชทได้เลยค่ะ' },
    { id: 'cr2', title: 'เวลาเปิดร้าน', text: 'ร้านเปิดทุกวัน 09:00–20:00 น. ค่ะ' },
    { id: 'cr3', title: 'ราคาเริ่มต้น', text: 'เค้กครีม 1 ปอนด์ เริ่มต้น 450 บาท สั่งล่วงหน้าอย่างน้อย 1 วันค่ะ' },
  ],
  // กฎแจ้งเตือน: event → ช่องทาง + ข้อความ (ตัวอย่าง)
  notifyRules: [
    ...withNewRules([]),
    rule('order_created', ['web', 'sms'],ORDER_CREATED_TPL, { facebook: ORDER_CREATED_FB_TPL, sms: ORDER_CREATED_SMS_TPL }),
    rule('payment_requested', ['web', 'sms'],PAY_REQ_TPL, { sms: PAY_REQ_SMS_TPL }),
    rule('order_confirmed', ['web', 'sms'],'ยืนยันการสั่งซื้อออร์เดอร์ {เลขออร์เดอร์} แล้วค่ะ คงค้าง {คงค้าง} ชำระได้ตอนรับสินค้า'),
    rule('payment_reminder', ['web', 'sms'],PAY_REMINDER_TPL),
    rule('prepared', ['web', 'facebook', 'sms'], PREPARED_TPL),
    rule('payment_confirmed', ['web', 'sms'],PAY_CONFIRMED_TPL),
    rule('shipping', ['web', 'sms'],'ออร์เดอร์ {เลขออร์เดอร์} ออกจัดส่งแล้วค่ะ กำหนดถึง {วันนัด} {เวลานัด}'),
    rule('delivered', ['web', 'sms'], DELIVERED_PTS_TPL),
    rule('cancelled', ['web', 'sms'],'ออร์เดอร์ {เลขออร์เดอร์} ถูกยกเลิกแล้ว หากมีข้อสงสัยติดต่อร้านได้เลยค่ะ'),
    rule('order_refund_cancelled', ['web', 'sms'],'ร้านยกเลิกการคืนเงินออร์เดอร์ {เลขออร์เดอร์} จำนวน {ยอดที่แจ้ง} (ปรับรายการแล้ว) หากสงสัยติดต่อร้านได้เลยค่ะ'),
    rule('order_refunded', ['web', 'sms'],'ร้านคืนเงินออร์เดอร์ {เลขออร์เดอร์} จำนวน {ยอดที่แจ้ง} แล้วค่ะ'),
    rule('birthday', ['web'], 'สุขสันต์วันเกิดล่วงหน้า {ชื่อวันเกิด} สั่งเค้กกับเราได้เลยค่ะ'),
    rule('points_expiring', ['web'], '{ชื่อลูกค้า} มี {คะแนน} คะแนนใกล้หมดอายุ ใช้ก่อนหมดนะคะ'),
    rule('team_new_order', ['telegram'], TEAM_NEW_ORDER_TPL),
    rule('team_payment_confirmed', ['telegram'], TEAM_PAID_TPL),
    rule('team_due_soon', ['telegram'], DUE_SOON_TPL),
    rule('team_cancelled', ['telegram'], TEAM_CANCEL_TPL),
    rule('team_approval_request', ['telegram'], '[ขออนุมัติ] {เลขออร์เดอร์} {ชื่อลูกค้า} ยืนยันสั่งซื้อแบบยังไม่ชำระ คงค้าง {คงค้าง}'),
    rule('team_pay_overdue', ['telegram'], '[เกินกำหนดชำระ] {เลขออร์เดอร์} {ชื่อลูกค้า} ต้องชำระก่อน {ชำระก่อน} คงค้าง {คงค้าง}'),
    rule('team_customer_paid', ['telegram'], '[ลูกค้าแจ้งโอน] {เลขออร์เดอร์} {ชื่อลูกค้า} {ยอดที่แจ้ง} รอตรวจสลิป'),
    rule('team_expense_missing', ['telegram'], '[ค่าใช้จ่ายประจำ] {รายการ} เดือน {เดือนภาษี} ยังไม่ได้บันทึก (ครบกำหนด {วันที่})'),
    rule('team_installment_due', ['telegram'], '[ผ่อนชำระ] {รายการ} งวดที่ {งวด} ครบกำหนด {วันที่} ยอด {ยอดรวม}'),
    rule('team_vat_due', ['telegram'], '[ภ.พ.30] เดือนภาษี {เดือนภาษี} ครบกำหนดยื่น {ชำระก่อน} ยังไม่ได้บันทึกว่ายื่นแล้ว'),
    rule('photo_ready', ['web', 'sms'],'ออร์เดอร์ {เลขออร์เดอร์} มีรูปงานเสร็จให้ดูแล้วค่ะ ดูได้ที่ {ลิงก์ออร์เดอร์}'),
    rule('photo_optout_done', ['web', 'sms'],'ร้านลบรูปงานของออร์เดอร์ {เลขออร์เดอร์} ออกจากทุกที่ตามที่แจ้งแล้วค่ะ'),
    rule('photo_optout_rejected', ['web', 'sms'],'ร้านขอคุยเรื่องการใช้รูปงานของออร์เดอร์ {เลขออร์เดอร์} เพิ่มเติม รายละเอียดดูที่ {ลิงก์ออร์เดอร์}'),
    rule('team_coupon_shown', ['telegram'], '[ลูกค้าแสดงคูปอง] {ชื่อลูกค้า} {รายการ} (ภายใน {นาที} นาที)'),
    rule('coupon_refunded', ['web', 'sms'],'{ชื่อลูกค้า} ร้านคืน {คะแนน} คะแนนจาก {รายการ} ให้แล้วค่ะ'),
    rule('team_photo_optout', ['telegram'], '[ขอไม่เผยแพร่รูป] {เลขออร์เดอร์} {ชื่อลูกค้า} รอร้านตรวจสอบ'),
    rule('team_pay_extend_request', ['telegram'], '[ขอขยายเวลาชำระ] {เลขออร์เดอร์} {ชื่อลูกค้า} เดิมกำหนด {ชำระก่อน}'),
  ],
  // คิวข้อความ (จำลอง) ล่าสุดอยู่หน้า · notifySent = key ที่ส่งแล้ว (กันส่งซ้ำของเหตุการณ์ตามเวลา)
  outbox: [],
  // กระดิ่งแจ้งเตือนในแอป (แยกจาก outbox) ล่าสุดอยู่หน้า ≤ BELL_MAX · staff: readBy = userId ที่อ่านแล้ว · customer: read
  bell: [],
  // orderLinks: [{ id, orderId, tokenHash, createdAt, lastOpenedAt, openCount, revokedAt }] เก็บเฉพาะ hash ของ token (token เต็มเห็นได้ครั้งเดียวตอนสร้าง)
  orderLinks: [],
  // luckyTokens: [{ id, tokenHash, orderId, orderCode, createdAt, expiresAt, draws, spinCount, spins: [{ at, customerId, prize, couponId, couponExpiresAt }] }] ลุ้นโชคท้ายบิล · เก็บเฉพาะ hash ของ token
  luckyTokens: [],
  // consignRounds: [{ id, consignor, from, to, sales, payout, shop, orderIds, terms, createdAt, createdBy, paidAt, paidBy }] สรุปรอบสินค้าฝากขาย
  consignRounds: [],
  // preorderCampaigns: [{ id, name, status, orderFrom, orderTo, pickupFrom, pickupTo, depositPercent, payDueMin, dayCap, items }] แคมเปญสั่งล่วงหน้า (ดู src/data/preorder.js)
  preorderCampaigns: [],
  // บอทตอบแชท (ค่าเริ่มต้นปิด): rules = กฎคีย์เวิร์ด · learned = คู่ ถาม→ตอบ ที่เรียนจากพนักงาน (ตัดข้อมูลส่วนบุคคลแล้ว) · stats
  bot: JSON.parse(JSON.stringify(BOT_DEFAULTS)),
  // สลิปในแชท (config slipQr): enabled = ตรวจรูปสลิปในแชท · mode = auto (ผูกอัตโนมัติเมื่อรหัสอ้างอิงตรงกับออร์เดอร์และครบ 4 ข้อ รวมรหัสสุ่ม Ref 2 ที่ตรงกับรายการแจ้งชำระ) | manual (ร้านเลือกออร์เดอร์ผูกเองในแชท)
  slipQr: { enabled: true, mode: 'auto', ocr: { wai: false, claude: false }, autoConfirm: { enabled: false, days: 3 } }, // ocr = อ่านยอด/วัน-เวลาจากภาพสลิป: wai (Workers AI) → claude (ระบบเดิม) · ปิดเป็นค่าเริ่มต้น · autoConfirm = ยืนยันชำระอัตโนมัติเมื่อครบ 4 ข้อและนัดรับห่างอย่างน้อย days วัน (ปิดเป็นค่าเริ่มต้น)
  // จัดการข้อมูลที่อาจเป็นขยะ (config retention): แต่ละหมวดเปิด/ปิดได้ และกำหนดจำนวนวันที่เก็บ · ค่าเริ่มต้นตรงกับฟังก์ชัน punpang_run_retention
  retention: { slipRead: { enabled: true, days: 180 }, chatMedia: { enabled: true, days: 30 }, aiLog: { enabled: false, days: 90 }, bell: { enabled: false, days: 90 }, orderLinks: { enabled: false, days: 180 } },
  // shortLinks: [{ id, code, target, kind: internal | external, clicks, createdAt, expiresAt, active, note }]
  shortLinks: [],
  notifySent: [],

  // ---------- ศูนย์รวมแชท Facebook (จำลอง) ----------
  // messages: { from: 'customer' | 'staff', kind: 'text' | 'order', text, orderId, at, by }
  chats: [],
  // สถิติสาธารณะของสินค้าพร้อมขาย (ไม่มีข้อมูลลูกค้า): retailSales = ยอดขาย 30 วัน · retailPairs = สินค้าที่มักสั่งร่วมกัน
  publicStats: { retailSales: {}, retailPairs: {}, occasionStats: {}, cakeStats: { ranks: {}, pairs: {} } },
  chatDrafts: {}, // ร่างออร์เดอร์ต่อแชท { [chatId]: form } สลับไปมาข้อมูลไม่หาย
  quotes: [], // ใบเสนอในแชท status: pending | accepted | revise | superseded

  // ---------- POS หน้าร้าน ----------
  // สินค้าหน้าร้าน/สินค้าสำเร็จ (ตัวอย่าง) stock = คงเหลือ (null = ไม่นับสต็อก)
  // ฟิลด์: images, recipe, pinned (ขายดีปักหมุด), showInPos (แสดงใน POS/สร้างออร์เดอร์), showOnStore (แสดงหน้าร้านเว็บ), description, typeId/flavorId/sizeId (ไม่บังคับ)
  retailItems: [
    { id: 'rt1', name: 'เค้กช็อกโกแลต (ชิ้น)', category: 'เค้กชิ้น', price: 75, stock: 12, active: true },
    { id: 'rt2', name: 'เค้กส้ม (ชิ้น)', category: 'เค้กชิ้น', price: 70, stock: 8, active: true },
    { id: 'rt3', name: 'คัพเค้กวานิลลา', category: 'คัพเค้ก', price: 45, stock: 20, active: true },
    { id: 'rt4', name: 'คัพเค้กเรดเวลเวท', category: 'คัพเค้ก', price: 55, stock: 0, active: true },
    { id: 'rt5', name: 'อเมริกาโน่เย็น', category: 'เครื่องดื่ม', price: 60, stock: null, active: true, modifierIds: ['md1', 'md2', 'md3'] },
    { id: 'rt6', name: 'ชาไทยเย็น', category: 'เครื่องดื่ม', price: 55, stock: null, active: true, modifierIds: ['md1', 'md2'] },
    { id: 'rt7', name: 'เทียนวันเกิด (แพ็ก)', category: 'ของเสริม', price: 20, stock: 50, active: true },
    // สินค้าสำเร็จ (ย้ายมาจากสินค้า "เค้กสำเร็จ" เดิม) ราคาคงที่ · typeId/flavorId/sizeId = ข้อมูลประกอบ (ขนาดใช้คิดราคาตัวเลือกตามขนาดของออร์เดอร์) · recipe = สูตรวัตถุดิบ (ตัวเลขตัวอย่าง)
    { id: 'rt8', name: 'เค้กช็อกโกแลตฟัดจ์', category: 'เค้กสำเร็จ', price: 480, stock: 3, active: true, showOnStore: true, typeId: 't1', flavorId: 'sp2', sizeId: 's1', recipe: [r('m1', 150), r('m2', 120), r('m3', 3), r('m4', 80), r('m6', 40), r('m8', 1, 'piece')] },
    { id: 'rt9', name: 'เค้กส้ม', category: 'เค้กสำเร็จ', price: 450, stock: null, active: true, showOnStore: true, typeId: 't1', flavorId: 'sp1', sizeId: 's1', recipe: [r('m1', 160), r('m2', 130), r('m3', 3), r('m4', 70), r('m8', 1, 'piece')] },
    { id: 'rt10', name: 'เค้กใบเตยมะพร้าวอ่อน', category: 'เค้กสำเร็จ', price: 1050, stock: null, active: true, showOnStore: true, typeId: 't3', flavorId: 'sp3', sizeId: 's2', recipe: [r('m1', 150), r('m2', 110), r('m3', 3), r('m5', 150), r('m8', 1, 'piece')] },
    { id: 'rt11', name: 'เรดเวลเวท', category: 'เค้กสำเร็จ', price: 550, stock: null, active: true, showOnStore: true, typeId: 't2', flavorId: 'sp4', sizeId: 's1', recipe: [r('m1', 150), r('m2', 130), r('m3', 3), r('m4', 80), r('m6', 10), r('m8', 1, 'piece')] },
  ],
  // ตัวเลือกสินค้าหน้าร้าน (กลุ่มกลาง ผูกกับสินค้าด้วย retailItems[].modifierIds) price = บาทที่บวกเพิ่ม
  posModifiers: [
    { id: 'md1', name: 'ความหวาน', type: 'single', required: true, active: true, options: [{ id: 'o1', name: 'ปกติ', price: 0 }, { id: 'o2', name: 'หวานน้อย', price: 0 }, { id: 'o3', name: 'ไม่หวาน', price: 0 }] },
    { id: 'md2', name: 'น้ำแข็ง', type: 'single', required: true, active: true, options: [{ id: 'o4', name: 'ปกติ', price: 0 }, { id: 'o5', name: 'แยกน้ำแข็ง', price: 0 }, { id: 'o6', name: 'ไม่ใส่น้ำแข็ง', price: 0 }] },
    { id: 'md3', name: 'เพิ่ม', type: 'multi', required: false, active: true, options: [{ id: 'o7', name: 'เพิ่มช็อต', price: 15 }, { id: 'o8', name: 'วิปครีม', price: 10 }] },
  ],
  // กะขาย: float = เงินทอนตั้งต้น, counted = เงินสดที่นับได้ตอนปิด
  shifts: [],
  // โปรโมชัน POS (ตัวอย่าง ปิดไว้ก่อน) schedule = { from, to, days[0-6], timeFrom, timeTo } ว่าง = ตลอดเวลา · ต่อสินค้า 1 ชิ้นใช้อันที่ลดมากสุด ไม่ซ้อนกัน (ท้ายบิลซ้อนได้)
  posDiscounts: [
    { id: 'pd1', name: 'เครื่องดื่มลด 10% (ตัวอย่าง)', type: 'percent', value: 10, scope: 'category', categories: ['เครื่องดื่ม'], itemIds: [], minSpend: 0, active: false, schedule: blankSchedule() },
  ],
  posBundles: [
    { id: 'pb1', name: 'อเมริกาโน่เย็น + คัพเค้กวานิลลา (ตัวอย่าง)', items: [{ itemId: 'rt5', qty: 1 }, { itemId: 'rt3', qty: 1 }], price: 89, active: false, schedule: blankSchedule() },
  ],
  // ดีล (kind): bogo ซื้อ X แถม Y · nth ชิ้นที่ N ลด % · spend_off ครบ X ลด (ขั้นบันได) · spend_free ครบ X ฟรีสินค้า · spend_addon ครบ X ซื้อสินค้าราคาพิเศษ · free_ship ส่งฟรีเมื่อครบ X
  // ใช้ได้ทั้ง POS และออร์เดอร์ (สินค้าสำเร็จ + ยอดทั้งบิล) · lib/posPromo.js applyPosPromos
  posDeals: [
    { id: 'dl1', kind: 'bogo', name: 'ซื้อคัพเค้ก 3 แถม 1 (ตัวอย่าง)', active: false, schedule: blankSchedule(), scope: 'category', categories: ['คัพเค้ก'], itemIds: [], buyQty: 3, giftItemId: '', giftQty: 1, repeat: true, maxGifts: 0 },
    { id: 'dl2', kind: 'spend_off', name: 'ครบ 500 ลด 50 · ครบ 1,000 ลด 150 (ตัวอย่าง)', active: false, schedule: blankSchedule(), tiers: [{ min: 500, type: 'amount', value: 50 }, { min: 1000, type: 'amount', value: 150 }] },
    { id: 'dl3', kind: 'spend_free', name: 'ครบ 800 ฟรีเทียนวันเกิด (ตัวอย่าง)', active: false, schedule: blankSchedule(), min: 800, giftItemId: 'rt7', giftQty: 1 },
  ],
  // โปรคะแนนพิเศษ: multiplier = ตัวคูณคะแนนของยอดสินค้านั้น (หลายโปรซ้อน = ใช้ตัวสูงสุด)
  pointPromos: [
    { id: 'pt1', name: 'คะแนน x2 เค้กสำเร็จ (ตัวอย่าง)', multiplier: 2, scope: 'category', categories: ['เค้กสำเร็จ'], itemIds: [], active: false, schedule: blankSchedule() },
  ],

  // ---------- หน้าร้าน (สาธารณะ) · เนื้อหาตัวอย่าง แก้ได้ที่ /admin/settings/storefront ----------
  storefront: {
    heroTitle: 'เค้กทำสดใหม่ ทุกโอกาสพิเศษ',
    heroText: 'เค้กวันเกิดและเค้กสั่งทำ ออกแบบได้ตามใจ ทำสดใหม่ทุกออร์เดอร์',
    heroImage: '',
    about: 'ร้านเค้กทำสดใหม่ทุกวัน รับทำเค้กวันเกิด เค้กสั่งทำตามแบบ และเค้กสำเร็จรูป',
    address: 'ที่อยู่ร้าน (ตัวอย่าง)',
    mapUrl: '',
    phone: '',
    facebookUrl: '',
    hours: [{ days: 'ทุกวัน', time: '09:00–20:00' }],
    howToOrder: [
      { title: 'เลือกเค้ก', text: 'ดูเมนูในเว็บ เลือกเค้กสำเร็จหรือแบบที่อยากสั่งทำ' },
      { title: 'ทักแชท', text: 'กดปุ่มสั่งทาง Facebook แจ้งวันเวลารับ' },
      { title: 'ยืนยัน + ชำระ', text: 'ร้านส่งใบเสนอราคาให้ยืนยัน แล้วชำระตามยอดที่แจ้ง' },
      { title: 'รับเค้ก', text: 'รับที่ร้านหรือจัดส่งตามวันเวลาที่นัด' },
    ],
    faq: [
      { q: 'สั่งล่วงหน้ากี่วัน?', a: 'แนะนำล่วงหน้าอย่างน้อย 2–3 วัน เค้กสั่งทำตามแบบควรแจ้งล่วงหน้ามากกว่านั้น' },
      { q: 'ชำระเงินอย่างไร?', a: 'โอนเงิน เงินสด หรือบัตร ร้านจะแจ้งยอดและงวดชำระทางแชท' },
    ],
    policies: [
      { title: 'การยกเลิก', text: 'แจ้งยกเลิกทางแชท เงื่อนไขการคืนเงินขึ้นกับสถานะการทำเค้ก' },
      { title: 'ความเป็นส่วนตัว', text: 'ร้านเก็บชื่อ เบอร์โทร และข้อมูลออร์เดอร์เพื่อรับและจัดส่งเค้กเท่านั้น ขอลบข้อมูลได้ที่หน้าบัญชีของฉัน' },
    ],
    gallery: [],
    // สื่อโฆษณาบนจอลูกค้า (จอที่สองของ POS) ตอนไม่มีการซื้อ · ดู src/lib/displayAds.js
    displayAds: { enabled: false, seconds: 8, items: [] },
  },
  // รีวิว: source = admin (แอดมินกรอก อนุมัติทันที) | customer (ลูกค้าเขียนหลังรับสินค้า รออนุมัติ) status = pending | approved | rejected
  reviews: [],

  // ---------- ข้อความกฎหมาย (ร่าง แก้ได้ที่ /admin/settings/legal) + บันทึกการยินยอม ----------
  // docs[kind] = { version, title, text, updatedAt } · consents = [{ id, customerId|null, kind, version, detail, at, via }] (หลักฐาน เก็บแบบนิรนามเมื่อลบลูกค้า)
  legal: {
    contact: { ...DEFAULT_LEGAL_CONTACT },
    docs: {
      privacy: { version: 2, title: LEGAL_KINDS.privacy.label, text: '', updatedAt: new Date().toISOString() },
      terms: { version: 2, title: LEGAL_KINDS.terms.label, text: '', updatedAt: new Date().toISOString() },
      cookie: { version: 2, title: LEGAL_KINDS.cookie.label, text: '', updatedAt: new Date().toISOString() },
    },
  },
  consents: [],

  // ---------- ระบบลูกค้า (จำลอง) ----------
  // customerAccounts: เบอร์ + PIN (เก็บเป็น hash + salt) · otps: รหัสยืนยัน (จำลองเก็บในหน่วยความจำ) · deletionRequests: คำขอลบข้อมูล
  customerAccounts: [],
  otps: [],
  deletionRequests: [],
  // คำขอ "ไม่ให้ใช้รูปงานเผยแพร่" ของลูกค้า (ร้านอนุมัติก่อนลบ) { id, orderId, customerId, status: pending|approved|rejected|cancelled, note, createdAt, decidedAt, decidedBy, decisionNote }
  photoRequests: [],

  orders: [],
})

// ทุกรายการเริ่มต้นเป็น "ใช้งาน" + สมุดคะแนน / สิทธิ์หมุน
for (const o of db.optionGroups.find((g) => g.key === 'type')?.options || []) o.images = o.images || []
for (const r of db.retailItems) Object.assign(r, { modifierIds: r.modifierIds || [], images: r.images || [], recipe: r.recipe || [], pinned: !!r.pinned, showInPos: r.showInPos ?? true, showOnStore: (r.showOnStore ?? false) && !r.openPrice, noPoints: !!r.noPoints, openPrice: !!r.openPrice, consignment: !!r.consignment, consignorName: String(r.consignorName ?? ''), consignPayout: r.consignPayout === 'fixed' ? 'fixed' : 'percent', consignPercent: Number(r.consignPercent) || 0, consignFixed: Number(r.consignFixed) || 0, description: r.description || '', typeId: r.typeId || null, flavorId: r.flavorId || null, sizeId: r.sizeId || null })
for (const u of db.users) u.perms = rolePreset(u.role) // ผู้ใช้ตัวอย่างเริ่มด้วยสิทธิ์ตามบทบาท
for (const c of db.customers) Object.assign(c, { active: true, ledger: [], spins: 0, fbPsid: '', promoOptIn: true, places: [] })
// ตัวอย่าง: ลูกค้าคนแรกผูก Facebook แล้ว (จำลอง)
db.customers[0].fbPsid = 'PSID-mali'
ensureStyleGroup(db.optionGroups)
for (const g of db.optionGroups) g.active = true

// ---------- ฟังก์ชัน ----------
// เลขที่เอกสาร: OR-ddmmyy-xxxxxx / POS-ddmmyy-xxxxx / QT-ddmmyy-xxxxx / PAY-ddmmyy-xxxxx (รันใหม่ทุกวัน) — ดู lib/docNo.js
export const numbering = createNumbering()
const nextCode = () => numbering.next('OR')

export const findOrder = (id) => db.orders.find((o) => o.id === id)
// โหมดโหลดเฉพาะลูกค้าที่ใช้ (ตั้งโดยชั้นเชื่อม Supabase เมื่อเปิดโหมดนี้): ไม่พบในเครื่อง → ดึงจากเซิร์ฟเวอร์เบื้องหลัง แล้วหน้าจออัปเดตเอง
// byIds(ids) → Promise<boolean> · searchIds(q) → Promise<void> (รวมผลเข้ารายการลูกค้า) · ไม่ตั้ง = มีลูกค้าครบในเครื่องแล้ว
export const customerFetch = { byIds: null, search: null, page: null }
const askedCustomers = new Set()
let missQueue = new Set()
let missTimer = null
function queueCustomers(ids) {
  for (const id of ids) if (id && !askedCustomers.has(id) && !db.customers.some((c) => c.id === id)) { askedCustomers.add(id); missQueue.add(id) }
  if (!missQueue.size || missTimer) return
  missTimer = setTimeout(async () => {
    const batch = [...missQueue]
    missQueue = new Set()
    missTimer = null
    for (let i = 0; i < batch.length; i += 100) {
      const part = batch.slice(i, i + 100)
      const ok = await customerFetch.byIds?.(part).catch(() => false)
      if (!ok) for (const id of part) askedCustomers.delete(id) // ไม่สำเร็จ → ครั้งหน้าลองใหม่
    }
  }, 30)
}
export const findCustomer = (id) => {
  const c = db.customers.find((x) => x.id === id)
  if (!c && id && customerFetch.byIds) queueCustomers([id])
  return c
}
// ให้แน่ใจว่าลูกค้าของออร์เดอร์/แชทที่โหลดอยู่มีในเครื่อง (คะแนน/คูปองตอนส่งมอบต้องเห็นลูกค้า)
export function ensureCustomers(ids) {
  if (customerFetch.byIds) queueCustomers(ids)
}
// ค้นลูกค้าที่เซิร์ฟเวอร์ตามคำที่พิมพ์ (หน่วง 300 ms) แล้วรวมผลเข้ารายการ · หน้าจอกรองจากรายการในเครื่องเหมือนเดิม
let searchTimer = null
let lastSearch = ''
// หน้ารายชื่อลูกค้า: ดึงหน้าถัดไปจากเซิร์ฟเวอร์ (เรียงตามชื่อ) · คืนจำนวนที่ได้ (น้อยกว่าขนาดหน้า = หมดแล้ว) · ไม่ตั้ง = มีครบในเครื่อง
export const loadMoreCustomers = (offset) => (customerFetch.page ? customerFetch.page(offset) : Promise.resolve(0))
// ค้นที่เซิร์ฟเวอร์ทันทีแล้วรอผล (เช่น สแกนบาร์โค้ดสมาชิกแล้วกด Enter ต้องได้ผลในครั้งเดียว)
export async function searchCustomersNow(q) {
  const t = String(q ?? '').trim()
  if (customerFetch.search && t.length >= 2) await customerFetch.search(t).catch(() => {})
}
export function remoteCustomerSearch(q) {
  const t = String(q ?? '').trim()
  if (!customerFetch.search || t.length < 2 || t === lastSearch) return
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => { lastSearch = t; customerFetch.search(t).catch(() => {}) }, 300)
}

// เบอร์ห้ามซ้ำในลูกค้าที่ยังใช้งาน (เทียบเฉพาะตัวเลข) · คืนลูกค้าที่ใช้เบอร์นี้อยู่ ถ้ามี
export const phoneOwner = (phone, exceptId = null) => {
  const p = phoneDigits(phone)
  return p ? db.customers.find((c) => !c.deleted && c.id !== exceptId && phoneDigits(c.phone) === p) || null : null
}
const dupPhoneError = (cu) => ({ error: `เบอร์นี้เป็นของลูกค้า "${cu.name}" แล้ว` })

export function addCustomer(data) {
  const dup = phoneOwner(data.phone)
  if (dup) return dupPhoneError(dup)
  const c = { id: uid('c'), name: data.name.trim(), phone: phoneDigits(data.phone), note: data.note?.trim() || '', active: true, ledger: [], spins: 0, fbPsid: '', promoOptIn: false, places: [] }
  db.customers.push(c)
  return c
}

// ---------- หน้าจัดการ (บันทึก = เพิ่มใหม่ถ้าไม่มี id, แก้ไขถ้ามี id) ----------
const trim = (v) => (typeof v === 'string' ? v.trim() : v)
const cleanObj = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, trim(v)]))

function upsert(list, prefix, data) {
  const d = cleanObj(data)
  if (d.id) {
    const cur = list.find((x) => x.id === d.id)
    if (cur) Object.assign(cur, d)
    return cur
  }
  const item = { ...d, id: uid(prefix), active: d.active ?? true }
  list.push(item)
  return item
}

// ตัดบรรทัดสูตรที่ไม่ครบ และคัดลอกใหม่ไม่ให้ผูกกับฟอร์ม
const cleanRecipe = (list) =>
  (list || [])
    .filter((x) => x.ingredientId && Number(x.qty) > 0)
    .map((x) => ({ ingredientId: x.ingredientId, qty: Number(x.qty), per: x.per === 'piece' ? 'piece' : 'pound' }))

// ราคาพิเศษ: ตัดช่องว่างออก เก็บเป็นตัวเลข
const cleanSpecial = (obj) =>
  Object.fromEntries(Object.entries(obj || {}).filter(([, v]) => v !== '' && v != null && Number(v) >= 0).map(([k, v]) => [k, Number(v)]))

// ข้อมูลออกใบกำกับภาษีของลูกค้า (ไม่บังคับ · เก็บเท่าที่กรอก ตรวจเลขภาษีตอนออกใบ)
const cleanTax = (t) => ({
  name: String(t?.name ?? '').trim().slice(0, 120), taxId: String(t?.taxId ?? '').replace(/\D/g, '').slice(0, 13),
  branch: String(t?.branch ?? '00000').replace(/\D/g, '').slice(0, 5) || '00000', address: String(t?.address ?? '').trim().slice(0, 300),
})
export function saveCustomer(d) {
  // ตรวจเบอร์ซ้ำเฉพาะตอนสร้างใหม่ หรือเปลี่ยนเบอร์ (ข้อมูลเดิมที่ซ้ำอยู่แล้วไม่ทำให้การแก้ส่วนอื่นพัง)
  const cur = d.id ? db.customers.find((x) => x.id === d.id) : null
  if (!cur || phoneDigits(cur.phone) !== phoneDigits(d.phone)) {
    const dup = phoneOwner(d.phone, d.id || null)
    if (dup) return dupPhoneError(dup)
  }
  const { places, ...rest } = d // สถานที่จัดการผ่าน savePlace/removePlace เท่านั้น (กันฟอร์มเก่าเขียนทับ)
  const tax = d.tax === undefined ? {} : { tax: cleanTax(d.tax) }
  const c = upsert(db.customers, 'c', { ...rest, ...tax, phone: phoneDigits(d.phone) })
  if (!c.ledger) Object.assign(c, { ledger: [], spins: 0 })
  if (!c.places) c.places = []
  // ร้านปิดรับข่าวสารให้ลูกค้า → ล้างเวลายินยอม (ลูกค้าต้องกดเปิดรับเองใหม่ถึงจะนับ)
  if (c.promoOptIn === false) delete c.promoConsentAt
  return c
}
// ตารางราคา { [k]: { [sizeId]: ราคา } } ตัดช่องว่าง
const cleanTable = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [k, cleanSpecial(v)]))
export const savePriceList = (d) => upsert(db.priceLists, 'pl', { ...d, types: cleanSpecial(d.types), typeSizes: cleanTable(d.typeSizes), flavors: cleanSpecial(d.flavors), styles: cleanSpecial(d.styles), shapes: cleanSpecial(d.shapes), flavorSizes: cleanTable(d.flavorSizes), styleSizes: cleanTable(d.styleSizes), shapeSizes: cleanTable(d.shapeSizes) })
// ตารางราคาเค้กหลัก (หน้าการกำหนดราคา): types = { [typeId] }, typeSizes = { [typeId]: { [sizeId] } }, flavors = { [flavorId] }
export function saveMainPrices({ types = {}, typeSizes = {}, flavors = {}, styles = {}, shapes = {}, flavorSizes = {}, styleSizes = {}, shapeSizes = {} }) {
  const byKey = (k) => db.optionGroups.find((x) => x.key === k)?.options || []
  for (const o of byKey('type')) {
    if (types[o.id] !== undefined) o.price = Number(types[o.id]) || 0
    if (typeSizes[o.id]) o.sizePrices = { ...(o.sizePrices || {}), ...cleanSpecial(typeSizes[o.id]) }
  }
  // เนื้อเค้ก/รูปแบบตกแต่ง/รูปทรง: ตัวเลือกโหมดคงที่ → price · โหมดตามขนาด → sizePrices
  for (const [k, fixed, bySize] of [['flavor', flavors, flavorSizes], ['style', styles, styleSizes], ['shape', shapes, shapeSizes]]) {
    for (const o of byKey(k)) {
      if (o.priceType === 'size') { if (bySize[o.id]) o.sizePrices = { ...(o.sizePrices || {}), ...cleanSpecial(bySize[o.id]) } }
      else if (fixed[o.id] !== undefined) o.price = Number(fixed[o.id]) || 0
    }
  }
}
// ---------- คลังรูปเค้กสั่งทำ (แอดมิน) ----------
const optionIdSet = () => new Set(db.optionGroups.flatMap((g) => (g.options || []).map((o) => o.id)))
export function saveGalleryImage(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const image = String(d.image || '')
  if (!image) return { error: 'ไม่มีรูป' }
  const ok = optionIdSet()
  const tags = [...new Set((d.tags || []).filter((t) => ok.has(t)))].slice(0, 12)
  if (!tags.length) return { error: 'ติ๊กตัวเลือกที่รูปนี้เป็นตัวแทนอย่างน้อย 1 อย่าง' }
  const row = { image, tags, caption: String(d.caption ?? '').trim().slice(0, 120), active: d.active !== false, ...(d.source ? { source: d.source } : {}) }
  const cur = d.id ? db.cakeGallery.find((x) => x.id === d.id) : null
  if (d.id && !cur) return { error: 'ไม่พบรูป' }
  if (cur) { Object.assign(cur, row); return { ok: true, item: cur } }
  const it = { id: uid('cg'), createdAt: now(), ...row }
  db.cakeGallery.push(it)
  return { ok: true, item: it }
}
export function recordCakeClick(photoId, visitor) {
  if (!photoId || !visitor) return
  if (db.cakeClicks.some((c) => c.v === visitor && c.photoId === photoId)) return
  db.cakeClicks.push({ v: String(visitor), photoId, at: now() })
  if (db.cakeClicks.length > 5000) db.cakeClicks.splice(0, db.cakeClicks.length - 5000)
  if (supabaseEnabled) getSupabase().then((c) => sendClick(c, photoId, visitor)).catch(() => {}) // เก็บที่เซิร์ฟเวอร์ด้วย (ล้มเหลวไม่กระทบหน้า)
}
export function removeGalleryImage(id) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const i = db.cakeGallery.findIndex((x) => x.id === id)
  if (i < 0) return { error: 'ไม่พบรูป' }
  const [gone] = db.cakeGallery.splice(i, 1)
  for (const h of trashHooks) h(gone.image) // สำเนาสาธารณะที่ระบบคัดลอกไว้ (published/) → ลบไฟล์ · รูปอื่นไม่แตะ
  return { ok: true }
}
// ---------- รูปงานเสร็จ (ส่งให้ลูกค้าดู · เผยแพร่บนเว็บเมนูเมื่อลูกค้าไม่ปฏิเสธ) ----------
// order.items[].workPhotos = [{ id, image, at, by, publish, galleryId }] · order.photoConsent = { status: ok | requested | revoked, ... }
export const photoStatusOf = (o) => o?.photoConsent?.status || 'ok'
const hasWorkPhotos = (o) => (o?.items || []).some((i) => (i.workPhotos || []).length)
export const photoAllowed = (o) => !!o && photoStatusOf(o) === 'ok'
const MAX_WORK_PHOTOS = 10
const photoBlock = (order) => {
  if (!order) return 'ไม่พบออร์เดอร์'
  if (order.channel === 'pos') return 'บิลหน้าร้าน (POS) ไม่มีรูปงานเสร็จ'
  if (['draft', 'cancelled'].includes(order.status)) return 'ออร์เดอร์นี้อัปโหลดรูปงานไม่ได้'
  if (photoStatusOf(order) !== 'ok') return photoStatusOf(order) === 'requested' ? 'ลูกค้าขอไม่ให้ใช้รูป (รอร้านตรวจสอบ) อัปโหลดรูปใหม่ไม่ได้' : 'ลูกค้าไม่อนุญาตให้ใช้รูปในออร์เดอร์นี้ อัปโหลดรูปใหม่ไม่ได้'
  return ''
}
// แท็กตัวเลือกอัตโนมัติของรายการ (ประเภท/เนื้อ/ขนาด/ตกแต่ง — ไม่รวมกลุ่มข้อความ) ใช้เป็นค่าเริ่มต้นตอนเผยแพร่เข้าคลังรูป
export function autoTagsOf(item) {
  const ok = optionIdSet()
  const textGroups = new Set(db.optionGroups.filter((g) => g.type === 'text').map((g) => g.id))
  const ids = new Set()
  const add = (sels) => { for (const [gid, v] of Object.entries(sels || {})) { if (textGroups.has(gid) || v == null || v === '') continue; for (const id of Array.isArray(v) ? v : [v]) if (ok.has(id)) ids.add(id) } }
  add(item.selections)
  for (const t of item.tiers || []) add(t.selections)
  for (const k of ['typeId', 'flavorId', 'sizeId']) if (item[k] && ok.has(item[k])) ids.add(item[k])
  return [...ids]
}
// ถอนรูปออกจากที่เผยแพร่ (คลังรูป/รูปสินค้า) — ไม่ลบรูปในออร์เดอร์
export const trashHooks = [] // ฟังก์ชันที่ถูกเรียกเมื่อมีสำเนาสาธารณะที่ต้องลบไฟล์ (ตั้งโดยชั้นเชื่อม Supabase)
function unpublishPhoto(order, item, photo) {
  if (photo.publicImage) { for (const h of trashHooks) h(photo.publicImage); photo.publicImage = null }
  if (photo.galleryId) {
    const gi = db.cakeGallery.findIndex((g) => g.id === photo.galleryId)
    if (gi >= 0) db.cakeGallery.splice(gi, 1)
  }
  const p = item.retailId ? db.retailItems.find((r) => r.id === item.retailId) : null
  if (p?.workImages) p.workImages = p.workImages.filter((w) => w.photoId !== photo.id)
  photo.publish = false
  photo.galleryId = null
}
const findItem = (order, itemId) => order?.items.find((i) => i.id === itemId)
export function addWorkPhotos(order, itemId, images, opts = {}) {
  if (!can('workPhoto')) return { error: 'ไม่มีสิทธิ์อัปโหลดรูปงาน' }
  const b = photoBlock(order)
  if (b) return { error: b }
  const it = findItem(order, itemId)
  if (!it) return { error: 'ไม่พบรายการสินค้า' }
  const list = (images || []).filter((x) => typeof x === 'string' && x)
  if (!list.length) return { error: 'ไม่มีรูป' }
  it.workPhotos ||= []
  if (it.workPhotos.length + list.length > MAX_WORK_PHOTOS) return { error: `รูปงานต่อรายการได้ไม่เกิน ${MAX_WORK_PHOTOS} รูป` }
  const added = list.map((image) => ({ id: uid('wp'), image, at: now(), by: session.role, publish: false, galleryId: null }))
  it.workPhotos.push(...added)
  log(order, `อัปโหลดรูปงานเสร็จ ${added.length} รูป (${it.name})`)
  notifyOrder('photo_ready', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true, photos: added }
}
export function removeWorkPhoto(order, itemId, photoId) {
  if (!can('workPhoto')) return { error: 'ไม่มีสิทธิ์' }
  const it = findItem(order, itemId)
  const p = it?.workPhotos?.find((x) => x.id === photoId)
  if (!p) return { error: 'ไม่พบรูป' }
  unpublishPhoto(order, it, p)
  it.workPhotos = it.workPhotos.filter((x) => x.id !== photoId)
  log(order, `ลบรูปงานเสร็จ (${it.name})`)
  return { ok: true }
}
// เผยแพร่รูปขึ้นเว็บเมนู (ต้องสิทธิ์ manage · ลูกค้าไม่ได้ปฏิเสธ): เค้กสั่งทำ → คลังรูปตามแท็ก · สินค้าสำเร็จ → รูปของสินค้านั้น
export function publishWorkPhoto(order, itemId, photoId, { tags = [], caption = '', image = null } = {}) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const b = photoBlock(order)
  if (b) return { error: b }
  const it = findItem(order, itemId)
  const p = it?.workPhotos?.find((x) => x.id === photoId)
  if (!p) return { error: 'ไม่พบรูป' }
  if (p.publish) return { error: 'เผยแพร่อยู่แล้ว' }
  if (it.kind === 'retail' && it.retailId) {
    const prod = db.retailItems.find((r) => r.id === it.retailId)
    if (!prod) return { error: 'สินค้านี้ถูกลบแล้ว' }
    ;(prod.workImages ||= []).push({ id: uid('wi'), photoId: p.id, image: image || p.image, orderId: order.id, itemId: it.id })
    p.publish = true
    if (image) p.publicImage = image
    log(order, `เผยแพร่รูปงานเป็นรูปสินค้า ${prod.name}`)
    return { ok: true }
  }
  const r = saveGalleryImage({ image: image || p.image, tags, caption, source: { orderId: order.id, itemId: it.id, photoId: p.id } })
  if (r.error) return r
  p.publish = true
  if (image) p.publicImage = image
  p.galleryId = r.item.id
  log(order, 'เผยแพร่รูปงานเข้าคลังรูปเว็บเมนู')
  return { ok: true, gallery: r.item }
}
export function unpublishWorkPhoto(order, itemId, photoId) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const it = findItem(order, itemId)
  const p = it?.workPhotos?.find((x) => x.id === photoId)
  if (!p) return { error: 'ไม่พบรูป' }
  unpublishPhoto(order, it, p)
  log(order, 'ถอนรูปงานออกจากเว็บเมนู')
  return { ok: true }
}
// รูปสินค้าสำเร็จที่แสดงหน้าเว็บ = รูปเดิม + รูปงานที่เผยแพร่ (ตัดรูปของออร์เดอร์ที่ลูกค้าขอไม่เผยแพร่)
export function productImages(p, d = db) {
  const extra = (p.workImages || []).filter((w) => photoAllowed(d.orders.find((o) => o.id === w.orderId))).map((w) => w.image)
  return [...(p.images || []), ...extra]
}
// ---- ลูกค้าขอไม่ให้ใช้รูปเผยแพร่ (ทั้งลิงก์และล็อกอิน ผ่าน ctxOrder) → ร้านอนุมัติก่อนลบ ----
const hasPhotos = (o) => o.items.some((i) => (i.workPhotos || []).length)
export function customerRequestPhotoOptOut(ctx, note = '') {
  const o = ctxOrder(ctx)
  if (!o) return { error: 'ไม่พบออร์เดอร์' }
  if (!hasPhotos(o)) return { error: 'ยังไม่มีรูปงานในออร์เดอร์นี้' }
  if (photoStatusOf(o) === 'requested') return { error: 'ส่งคำขอไว้แล้ว รอร้านตรวจสอบ' }
  if (photoStatusOf(o) === 'revoked') return { error: 'ร้านลบรูปตามคำขอไว้แล้ว' }
  if (o._remote) return remoteOrderAction(db, ctx, 'photo_optout', { note }) // Promise · เซิร์ฟเวอร์บันทึก
  const req = { id: uid('pr'), orderId: o.id, customerId: o.customerId, status: 'pending', note: String(note ?? '').trim().slice(0, 300), createdAt: now(), decidedAt: null, decidedBy: null, decisionNote: '' }
  db.photoRequests.unshift(req)
  o.photoConsent = { status: 'requested', requestedAt: req.createdAt, note: req.note, history: [...(o.photoConsent?.history || []), { at: req.createdAt, text: 'ลูกค้าขอไม่ให้ใช้รูปเผยแพร่' }] }
  log(o, 'ลูกค้าขอไม่ให้ใช้รูปงานเผยแพร่ (รอร้านตรวจสอบ · ระงับการแสดงบนเว็บชั่วคราว)', { team: false })
  notify('team_photo_optout', { vars: orderVars(o), orderId: o.id })
  return { ok: true, request: req }
}
export function customerCancelPhotoOptOut(ctx) {
  const o = ctxOrder(ctx)
  if (!o) return { error: 'ไม่พบออร์เดอร์' }
  if (o._remote) return remoteOrderAction(db, ctx, 'photo_optout_cancel') // Promise
  const req = db.photoRequests.find((r) => r.orderId === o.id && r.status === 'pending')
  if (!req || photoStatusOf(o) !== 'requested') return { error: 'ไม่มีคำขอที่รอตรวจสอบ' }
  Object.assign(req, { status: 'cancelled', decidedAt: now(), decidedBy: 'customer' })
  o.photoConsent = { ...o.photoConsent, status: 'ok', history: [...(o.photoConsent.history || []), { at: now(), text: 'ลูกค้ายกเลิกคำขอ' }] }
  log(o, 'ลูกค้ายกเลิกคำขอไม่ให้ใช้รูป')
  return { ok: true }
}
export const pendingPhotoRequests = () => db.photoRequests.filter((r) => r.status === 'pending').length
export function approvePhotoOptOut(id, opts = {}) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const r = db.photoRequests.find((x) => x.id === id)
  if (!r || r.status !== 'pending') return { error: 'คำขอนี้ดำเนินการแล้ว' }
  const o = findOrder(r.orderId)
  if (o) {
    for (const it of o.items) { for (const p of it.workPhotos || []) unpublishPhoto(o, it, p); it.workPhotos = [] }
    // กันตกค้าง: รายการคลัง/รูปสินค้าที่อ้างออร์เดอร์นี้
    db.cakeGallery = db.cakeGallery.filter((g) => g.source?.orderId !== o.id)
    for (const p of db.retailItems) if (p.workImages) p.workImages = p.workImages.filter((w) => w.orderId !== o.id)
    o.photoConsent = { ...o.photoConsent, status: 'revoked', decidedAt: now(), history: [...(o.photoConsent?.history || []), { at: now(), text: 'ร้านอนุมัติ ลบรูปทุกที่' }] }
    log(o, 'อนุมัติคำขอไม่เผยแพร่: ลบรูปงานออกจากทุกที่')
  }
  Object.assign(r, { status: 'approved', decidedAt: now(), decidedBy: session.role })
  if (o) notifyOrder('photo_optout_done', o, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}
export function rejectPhotoOptOut(id, reason, opts = {}) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const r = db.photoRequests.find((x) => x.id === id)
  if (!r || r.status !== 'pending') return { error: 'คำขอนี้ดำเนินการแล้ว' }
  if (!String(reason ?? '').trim()) return { error: 'ใส่เหตุผลที่ไม่อนุมัติ' }
  const o = findOrder(r.orderId)
  Object.assign(r, { status: 'rejected', decisionNote: String(reason).trim().slice(0, 300), decidedAt: now(), decidedBy: session.role })
  if (o) {
    o.photoConsent = { ...o.photoConsent, status: 'ok', history: [...(o.photoConsent?.history || []), { at: now(), text: `ร้านไม่อนุมัติ: ${r.decisionNote}` }] }
    log(o, `ไม่อนุมัติคำขอไม่เผยแพร่รูป: ${r.decisionNote}`)
    notifyOrder('photo_optout_rejected', o, { skip: opts.notify === false, noSms: opts.sms === false })
  }
  return { ok: true }
}
// ลูกค้าเปลี่ยนใจและแจ้งร้าน → เปิดให้อัปโหลด/ใช้รูปได้อีก
export function allowPhotosAgain(orderId) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const o = findOrder(orderId)
  if (!o || photoStatusOf(o) !== 'revoked') return { error: 'ไม่อยู่ในสถานะห้ามใช้รูป' }
  o.photoConsent = { ...o.photoConsent, status: 'ok', history: [...(o.photoConsent.history || []), { at: now(), text: 'ร้านเปิดให้ใช้รูปได้อีก (ลูกค้าแจ้งเปลี่ยนใจ)' }] }
  log(o, 'เปิดให้อัปโหลด/ใช้รูปงานได้อีก')
  return { ok: true }
}

// stock = คงเหลือที่นับไว้ (ว่าง = ยังไม่นับ) · ไม่ติดลบ
export const saveIngredient = (d) => upsert(db.ingredients, 'm', { ...d, packSize: Number(d.packSize) || 0, packPrice: Number(d.packPrice) || 0, stock: d.stock === '' || d.stock == null ? null : Math.max(0, Number(d.stock) || 0) })
// ผู้ใช้ + สิทธิ์ที่ติ๊ก · คืน { ok, user } | { error } · ต้องมีอย่างน้อย 1 คนที่ใช้งานอยู่และมี manageUsers
export function saveUser(d) {
  if (!can('manageUsers')) return { error: 'ไม่มีสิทธิ์จัดการผู้ใช้' }
  if (!ROLES_OK.includes(d.role)) return { error: 'บทบาทไม่ถูกต้อง' }
  const cur = d.id ? db.users.find((x) => x.id === d.id) : null
  const perms = [...new Set((Array.isArray(d.perms) ? d.perms : rolePreset(d.role)).filter((k) => ALL_PERMS.includes(k)))]
  const next = { name: String(d.name ?? '').trim(), email: String(d.email ?? '').trim(), role: d.role, active: d.active !== false, perms }
  if (!next.name || !/^\S+@\S+\.\S+$/.test(next.email)) return { error: 'กรอกชื่อและอีเมลให้ถูกต้อง' }
  // กันล็อกตัวเอง: หลังบันทึกต้องเหลือผู้ใช้ที่ใช้งานอยู่ + มี manageUsers
  const after = db.users.map((x) => (cur && x.id === cur.id ? { ...x, ...next } : x)).concat(cur ? [] : [next])
  if (!after.some((x) => x.active !== false && x.perms?.includes('manageUsers'))) return { error: 'ต้องเหลือผู้ใช้ที่ใช้งานอยู่และมีสิทธิ์ "จัดการผู้ใช้และสิทธิ์" อย่างน้อย 1 คน' }
  const before = cur?.perms || []
  const added = perms.filter((k) => !before.includes(k))
  const removed = before.filter((k) => !perms.includes(k))
  const u = cur ? Object.assign(cur, next) : (db.users.push({ id: uid('u'), ...next }), db.users[db.users.length - 1])
  if (!cur || added.length || removed.length || cur.role !== d.role) db.permLog.unshift({ id: uid('pl'), at: now(), by: session.userId, userId: u.id, added, removed, isNew: !cur })
  if (db.permLog.length > 200) db.permLog.length = 200
  // ถ้าแก้สิทธิ์ของผู้ใช้ที่กำลังใช้งานอยู่ ให้บทบาทใน session ตาม
  if (u.id === session.userId) session.role = u.role
  return { ok: true, user: u }
}
const ROLES_OK = ['admin', 'sales', 'baker', 'driver']
export const findGroup = (id) => db.optionGroups.find((g) => g.id === id)

export function saveGroup(d) {
  const g = upsert(db.optionGroups, 'g', d)
  if (!g.options) g.options = []
  return g
}

export function saveOption(groupId, d) {
  const g = findGroup(groupId)
  if (!g) return null
  const data = { ...d, recipe: cleanRecipe(d.recipe) }
  // ประเภท/เนื้อเค้ก: ราคาตั้งในหน้าการกำหนดราคา (ไม่แตะราคาที่นี่) · ขนาด: ปอนด์ · ตัวเลือกรอง: ราคาตามขนาด
  for (const k of ['price', 'priceType', 'special', 'sizePrices', 'pounds', 'types', 'typePrices', 'typePrice']) delete data[k]
  // รูปทรง: บังคับเลือกตัวเลือกในหัวข้ออื่น { [groupId]: [optionId] } (เก็บเฉพาะที่ยังมีอยู่จริง)
  delete data.forces
  if (g.key === 'shape') {
    const forces = {}
    for (const [gid, ids] of Object.entries(d.forces || {})) {
      const tg = db.optionGroups.find((x) => x.id === gid)
      const ok = (ids || []).filter((id) => tg?.options?.some((o) => o.id === id))
      if (tg && tg.id !== g.id && ok.length) forces[gid] = ok
    }
    if (Object.keys(forces).length) data.forces = forces
  }
  if (g.key === 'size') data.pounds = Number(d.pounds) || 1
  else if (g.key === 'type') {
    if (!d.id) Object.assign(data, { price: 0, sizePrices: {} })
  } else if (g.key === 'flavor' || g.key === 'style' || g.key === 'shape') {
    // โหมดราคา (คงที่/ตามขนาด) ตั้งที่หน้าแก้ตัวเลือก · ตัวเลขราคาตั้งที่หน้าการกำหนดราคา
    data.priceType = d.priceType === 'size' ? 'size' : 'fixed'
    if (!d.id) Object.assign(data, { price: 0, sizePrices: {} })
    if (data.priceType === 'size') data.sizePrices = cleanSpecial(d.sizePrices) // โหมดตามขนาด: กรอกราคาต่อขนาดที่หน้าแก้ตัวเลือก
  } else {
    const fixed = d.priceType === 'fixed'
    Object.assign(data, {
      priceType: fixed ? 'fixed' : 'size',
      price: fixed ? Number(d.price) || 0 : 0,
      sizePrices: fixed ? {} : cleanSpecial(d.sizePrices),
      typePrice: fixed ? cleanSpecial(d.typePrice) : {},
      typePrices: fixed ? {} : cleanTable(d.typePrices),
      types: [...(d.types || [])],
    })
  }
  return upsert(g.options, 'o', data)
}

// ตั้ง allow ของตัวเลือกเดียว (ใช้ซิงก์ฝั่งตรงข้ามของกติกา allow โดยไม่เขียนทับราคาของตัวเลือกนั้น)
export function setOptionAllow(groupId, optionId, allow) {
  const opt = findGroup(groupId)?.options?.find((x) => x.id === optionId)
  if (!opt) return
  if (allow && Object.keys(allow).length) opt.allow = allow
  else delete opt.allow
}

// บันเดิ้ล (ตัวเลือกรอง ในกลุ่มเดียวกันหรือข้ามกลุ่ม ลดราคาตามขนาด)
export const saveBundle = (d) =>
  upsert(db.bundles, 'b', { ...d, items: d.items.map((x) => ({ groupId: x.groupId, optionId: x.optionId })), discount: cleanSpecial(d.discount), types: [...(d.types || [])], typeDiscount: cleanTable(d.typeDiscount), styleDiscount: cleanTable(d.styleDiscount), styleMode: styleModeToSave(d.styleMode) })

// จัดลำดับ: สลับกับตัวข้างเคียง (dir = -1 ขึ้น / 1 ลง)
export function moveItem(list, index, dir) {
  const j = index + dir
  if (j < 0 || j >= list.length) return
  const [x] = list.splice(index, 1)
  list.splice(j, 0, x)
}

// ลากวางเรียงลำดับ: ย้ายรายการ from → ตำแหน่งของ to
export function moveItemTo(list, from, to) {
  if (from < 0 || to < 0 || from === to || from >= list.length || to >= list.length) return
  const [x] = list.splice(from, 1)
  list.splice(to, 0, x)
}

// จำนวนออร์เดอร์ของลูกค้า
// ดึงออร์เดอร์เฉพาะที่หน้านั้นต้องใช้ (ตั้งโดยชั้นเชื่อม Supabase) แทนการโหลดประวัติทั้งหมด · ไม่ตั้ง = โหมดตัวอย่าง มีครบในเครื่องแล้ว
// pull(spec) → Promise (ดึงแล้วรวมเข้า db.orders และปักหมุดไว้) · counts(ids) → Promise<Map id→จำนวน>
export const orderFetch = { pull: null, counts: null }
const pulled = new Map() // spec (JSON) → Promise · ดึงซ้ำเงื่อนไขเดิมไม่ได้ภายใน 60 วินาที
const waitingPulls = new Map() // เปิดหน้าก่อนข้อมูลพื้นฐานพร้อม → เก็บไว้ดึงตอนตัวดึงพร้อม (replayOrderPulls)
export function replayOrderPulls() {
  const specs = [...waitingPulls.values()]; waitingPulls.clear(); for (const sp of specs) ensureOrders(sp)
  const ids = [...waitingCounts]; waitingCounts.clear(); if (ids.length) ensureOrderCounts(ids)
}
export function ensureOrders(spec) {
  if (!orderFetch.pull) { waitingPulls.set(JSON.stringify(spec), spec); return Promise.resolve() }
  const k = JSON.stringify(spec)
  const hit = pulled.get(k)
  if (hit && Date.now() - hit.at < 60000) return hit.p
  const p = orderFetch.pull(spec).catch(() => { pulled.delete(k) })
  pulled.set(k, { p, at: Date.now() })
  return p
}
// จำนวนออร์เดอร์ต่อลูกค้าจากเซิร์ฟเวอร์ (ทุกสถานะ) · ยังไม่ได้ = นับจากในเครื่อง
export const orderCounts = reactive(new Map())
const waitingCounts = new Set()
export function ensureOrderCounts(ids) {
  if (!orderFetch.counts) { for (const id of ids) if (id) waitingCounts.add(id); return }
  const need = [...new Set(ids)].filter((id) => id && !orderCounts.has(id))
  if (!need.length) return
  for (const id of need) orderCounts.set(id, null) // กำลังดึง (กันดึงซ้ำ)
  orderFetch.counts(need).then((m) => { for (const [id, n] of m) orderCounts.set(id, n) }, () => { for (const id of need) orderCounts.delete(id) })
}
export const customerOrderCount = (id) => orderCounts.get(id) ?? db.orders.filter((o) => o.customerId === id).length

// คิดราคาตามราคาพิเศษที่ใช้งาน ณ วันที่สร้างออร์เดอร์ (ค่าเริ่มต้น = วันนี้)
export const activeListsAt = (dateStr) => activeLists(db.priceLists, dateStr || toDateStr(new Date()))
export const orderDate = (order) => toDateStr(new Date(order.createdAt))

// แคตาล็อกที่ใช้คิดราคา (ค่าจาก db ณ ตอนนี้) · ตรรกะการคิดอยู่ที่ src/lib/quotePrice.js ชุดเดียวกับเซิร์ฟเวอร์
const catalogOf = () => ({ shop: db.shop, priceLists: db.priceLists, optionGroups: db.optionGroups, retailItems: db.retailItems, bundles: db.bundles, posDiscounts: db.posDiscounts, posBundles: db.posBundles, posDeals: db.posDeals })
export function priceItem(item, dateStr) {
  return priceItemOn(item, catalogOf(), dateStr || toDateStr(new Date()))
}

// บันทึกการเปลี่ยนแปลงออร์เดอร์ + แจ้งทีมทาง Telegram (team:false = เหตุการณ์นั้นมีข้อความทีมเฉพาะอยู่แล้ว ไม่ส่งซ้ำ)
function log(order, text, { team = true } = {}) {
  order.history.push({ at: now(), text, by: session.role })
  if (team) notifyOrderChange(order, text)
}

// ฟิลด์จัดส่งของออร์เดอร์ (รับหน้าร้าน = ว่างหมด) · url ที่ไม่ผ่านตรวจถูกตัดทิ้ง
function deliveryFields(p) {
  return deliveryFieldsOf(p)
}

// จำสถานที่จัดส่งไว้กับลูกค้า (อัตโนมัติ)
function rememberPlaceOf(customerId, d) {
  const c = findCustomer(customerId)
  if (!c || c.deleted || !d?.address) return
  c.places = rememberPlace(c.places, d, now(), () => uid('pl'))
}

export function createOrder(payload, asDraft = false) {
  const closed = pickupClosed(db.shop, payload.pickupAt)
  if (closed) return { error: closedMsg(closed) }
  const cap = capState(db.shop.dailyOrderCap, ordersOnDay(db.orders, capDayKey(payload.pickupAt)))
  if (cap.full) return { error: capFullMsg(db.shop.dailyOrderCap) }
  const promo = payload.quoteItems
    ? { items: payload.items, shipPromo: payload.shipPromo || null, on: !!payload.promoOn }
    : (() => { const w = withPromos(payload.items.filter((i) => !i.promoGift).map((i) => priceItem(i))); return { items: w.items, shipPromo: w.shipPromo, on: true } })()
  // บริการเกี่ยวกับเงินต่อรายการเค้ก: จากใบเสนอ (quoteItems) รายการและเงินพักอยู่ในใบเสนอแล้ว จึงไม่คิดซ้ำ
  let holdMoney = payload.quoteItems ? payload.holdMoney || null : null
  if (!payload.quoteItems) {
    const cs = cashServicesOf(promo.items, db.shop)
    if (!cs.ok) return { error: cs.error }
    promo.items = [...promo.items, ...cs.items]
    holdMoney = cs.holdMoney
  }
  const o = {
    id: uid('o'),
    code: nextCode(),
    customerId: payload.customerId,
    pickupAt: payload.pickupAt,
    fulfillment: payload.fulfillment,
    chatId: payload.chatId || null, // สร้างจากแชท
    ...(payload.quoteId ? { quoteId: payload.quoteId } : {}), // ใบเสนอที่ออร์เดอร์นี้มาจาก (ราคาล็อกตามใบเสนอ)
    birthday: payload.birthday?.md ? { name: payload.birthday.name || '', md: payload.birthday.md } : null, // { name, md: 'MM-DD' }
    // โอกาสที่ลูกค้าบอกเอง · เก็บเฉพาะเมื่อลูกค้ายินยอม (ใช้เป็นสถิติรวมไม่ระบุตัวตนเท่านั้น)
    occasion: payload.occasionConsent && payload.occasionKind ? { kind: String(payload.occasionKind), consent: true } : null,
    ...deliveryFields(payload),
    items: promo.items, // จากใบเสนอ = ราคาตามใบเสนอ · ปกติ = ราคา + โปร/ดีล (withPromos)
    shipPromo: promo.shipPromo,
    promoOn: promo.on,
    ...(holdMoney ? { holdMoney } : {}), // เงินพัก (ซ่อนเงิน/ดึงเงิน) · ไม่ใช่รายได้
    vat: payload.vat !== undefined ? payload.vat : vatNow(), // จากใบเสนอ = VAT ตามใบเสนอ
    adjustment: { amount: 0, reason: '' },
    pointsUsed: null, // { points, amount, entryId }
    couponsUsed: [], // [{ couponId, name, amount }]
    loyalty: null, // คะแนน/สิทธิ์หมุนที่ได้ตอนส่งมอบ { points, spins, lotId }
    status: asDraft ? 'draft' : 'awaiting_payment',
    payments: [],
    cancel: null,
    history: [],
    createdAt: now(),
  }
  log(o, asDraft ? 'สร้างออร์เดอร์ (ร่าง)' : 'สร้างออร์เดอร์ → รอชำระ', { team: false })
  db.orders.unshift(o)
  if (o.fulfillment === 'delivery') rememberPlaceOf(o.customerId, o)
  if (!asDraft) {
    const opts = { skip: payload.notify === false, noSms: payload.sms === false }
    // ในโหมดเซิร์ฟเวอร์: แจ้งหลังเซิร์ฟเวอร์บันทึกออร์เดอร์แล้วเท่านั้น (ราคาจริงอาจต่างจากที่แสดงในเครื่อง)
    if (supabaseEnabled) Object.defineProperty(o, '_notifyCreated', { value: opts, writable: true, configurable: true })
    else notifyOrder('order_created', o, opts)
  }
  return o
}

// แจ้งลูกค้า/ทีมว่ามีออร์เดอร์ใหม่ เมื่อเซิร์ฟเวอร์บันทึกแล้ว (เรียกจาก ordersSync.pushOrders)
export function flushOrderCreated(o) {
  const opts = o?._notifyCreated
  if (!opts) return
  delete o._notifyCreated
  notifyOrder('order_created', o, opts)
}

// ลำดับจัดส่ง (เฉพาะ fulfillment = delivery): เตรียมแล้ว → พร้อมจัดส่ง → กำลังจัดส่ง → ส่งมอบแล้ว · ข้ามขั้นไม่ได้ · รับที่ร้านไม่มีสองขั้นกลาง
const SHIP_FROM = { ready_to_ship: 'prepared', shipping: 'ready_to_ship', delivered: 'shipping' }
// ---------- ด่านตรวจออร์เดอร์เสี่ยง (แอปตรวจก่อนเปลี่ยนสถานะ · ฐานข้อมูลตรวจซ้ำเป็นด่านสุดท้าย) ----------
// staffAuth ต่อให้: fetch(orderId) → { state } | { error } · review(orderId, note) → {} | { error }
const gateCache = new Map()
let gateServer = null
export function setOrderGateServer(s) { gateServer = s }
// โหลดสถานะด่านใหม่ก่อนทำรายการยืนยันชำระ/ส่งมอบ · ไม่ได้เชื่อมฐานข้อมูล (สาธิต) = ไม่มีด่าน · อ่านไม่ได้ = { error } ให้หยุดรายการนั้น
export async function refreshOrderGate(orderId) {
  if (!gateServer || !orderId) return { ok: true, gate: gateOf(null) }
  const r = await gateServer.fetch(orderId)
  if (r.error) return { error: r.error }
  const gate = gateOf(r.state)
  gateCache.set(orderId, gate)
  return { ok: true, gate }
}
// ผู้จัดการตรวจแล้ว → โหลดสถานะด่านใหม่
export async function reviewOrderGate(orderId, note = '') {
  if (!gateServer) return { error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล' }
  const r = await gateServer.review(orderId, note)
  if (r.error) return { error: r.error }
  return refreshOrderGate(orderId)
}
const gateStops = (order, next) => gateBlocks(order, next, gateCache.get(order.id))

const canHandOverOf = (order) => {
  const t = orderTotals(order)
  return canHandOver({ fulfillment: order.fulfillment, balance: t.balance, paidNet: t.paidNet, hold: t.hold, total: t.total })
}
export function setStatus(order, status, text, opts = {}) {
  if (gateStops(order, status)) return { error: GATE_MESSAGE }
  // ส่งมอบไม่ได้ถ้ายังชำระไม่ครบ
  // จัดส่ง/ส่งมอบ: จัดส่งทุกใบต้องชำระครบ · รับที่ร้านชำระครบ หรือเงินพักครบและมากกว่ายอดสินค้า
  if (['ready_to_ship', 'shipping', 'delivered'].includes(status) && !canHandOverOf(order)) return
  const isShip = order.fulfillment === 'delivery'
  if (['ready_to_ship', 'shipping'].includes(status) && !isShip) return
  if (isShip && SHIP_FROM[status] && order.status !== SHIP_FROM[status]) return
  const prev = order.status
  order.status = status
  // ชำระแล้ว/ยกเลิก/ร่างไปรอชำระ มีข้อความทีมเฉพาะอยู่แล้ว (team_payment_confirmed, team_cancelled, team_new_order)
  log(order, text, { team: !(['payment_confirmed', 'cancelled'].includes(status) || prev === 'draft') })
  if (status === 'delivered') order.deliveredAt = now()
  const skip = opts.notify === false
  const noSms = opts.sms === false
  if (status === 'delivered') notifyDelivered(order, { skip, noSms })
  if (status === 'prepared') notifyOrder('prepared', order, { skip, noSms })
  if (status === 'shipping') notifyOrder('shipping', order, { skip, noSms })
  if (status === 'preparing') notifyOrder('preparing', order, { skip, noSms })
  if (status === 'ready_to_ship') notifyOrder('ready_to_ship', order, { skip, noSms })
  if (status === 'cancelled') notifyOrder('cancelled', order, { skip, noSms })
  // ร่าง → ส่งไปรอชำระ = เริ่มเป็นออร์เดอร์จริง
  if (prev === 'draft' && status === 'awaiting_payment') notifyOrder('order_created', order, { skip, noSms })
}

// แจ้งยอดชำระ = ส่งยอดไปให้ลูกค้า (ยังไม่ใช่ยอดที่จ่ายจริง) ยอดจริงใส่ตอนแอดมินยืนยัน
// payment.status = reported (รอลูกค้าชำระ) | confirmed | cancelled, requested = ยอดที่แจ้ง, amount = ยอดจริง (ตอนยืนยัน)
const goodAmount = (v) => Number.isFinite(Number(v)) && Number(v) > 0
// รหัสสุ่มของรายการแจ้งชำระ (ต่อท้าย POS/ORD ใน Ref 2): สุ่มใหม่ถ้าซ้ำกับรายการที่มีอยู่ในเครื่อง
function uniqueQrRef(order) {
  const base = shopRefOfCode(order.code)
  const used = (r) => db.orders.some((o) => (o.payments || []).some((x) => x.qrRef === r))
  let r = base + newQrSuffix()
  for (let k = 0; k < 5 && used(r); k++) r = base + newQrSuffix()
  return r
}
export function reportPayment(order, p) {
  if (!goodAmount(p.amount)) return { error: 'ยอดเงินไม่ถูกต้อง' }
  if (['draft', 'cancelled'].includes(order.status)) return { error: 'ออร์เดอร์นี้แจ้งยอดไม่ได้' }
  const qrRef = uniqueQrRef(order)
  const pay = {
    id: uid('pay'), code: numbering.next('PAY'),
    requested: Number(p.amount),
    amount: Number(p.amount),
    method: p.method,
    paidAt: p.paidAt,
    slip: p.slip || '',
    note: p.note || '',
    dueAt: p.dueAt || quickDue(db.shop.payDueMin || 30), // ทุกงวดต้องมีกำหนดชำระ
    extension: null,
    createdAt: now(),
    status: 'reported',
    reportedBy: session.role,
    confirmedBy: null,
    qrRef, // Ref 2 ของ QR งวดนี้ (POS/ORD + รหัสสุ่ม)
    ...(p.orderQr === true ? { orderQr: true } : {}), // QR จากหน้าออร์เดอร์ → ยืนยันอัตโนมัติจากถุงเงินโดยไม่รอวันนัด
  }
  order.payments.push(pay)
  const due = pay.dueAt
  log(order, `แจ้งยอดชำระ ${money(Number(p.amount))} (${p.method}) ชำระก่อน ${dueText(due)}`)
  // Facebook: การ์ดมีปุ่ม "ถูกต้อง/ชำระเงิน" · QR พร้อมเพย์ส่งหลังลูกค้ากดปุ่ม (เซิร์ฟเวอร์)
  notifyOrder('payment_requested', order, { requested: Number(p.amount), dueAt: due, skip: p.notify === false, noSms: p.sms === false, paymentId: pay.id })
  if (order.status === 'awaiting_payment') order.status = 'payment_reported'
  return { ok: true, paymentId: pay.id, qrRef }
}

const dueText = (iso) => (iso ? `${dateOnly(iso)} ${timeOnly(iso)} น.` : '')

const payFields = (p) => ({ method: p.method, paidAt: p.paidAt, slip: p.slip || '', note: p.note || '' })

// opts = { notify, sms } จากกล่องติ๊ก "แจ้งลูกค้า" (ไม่ส่ง = false) · ทุกการเปลี่ยนแปลงแจ้งลูกค้าตามช่องทางที่มี
export function updatePaymentRequest(order, paymentId, p) {
  const pay = order.payments.find((x) => x.id === paymentId)
  if (!pay || pay.status !== 'reported') return
  if (!goodAmount(p.amount)) return { error: 'ยอดเงินไม่ถูกต้อง' }
  Object.assign(pay, { requested: Number(p.amount), amount: Number(p.amount), ...payFields(p) })
  if (p.dueAt) pay.dueAt = p.dueAt
  log(order, `แก้ยอดที่แจ้งเป็น ${money(Number(p.amount))}`)
  notifyOrder('payment_request_changed', order, { skip: p.notify === false, noSms: p.sms === false, requested: pay.requested, dueAt: pay.dueAt })
}

export function cancelPaymentRequest(order, paymentId, opts = {}) {
  const pay = order.payments.find((x) => x.id === paymentId)
  if (!pay || pay.status !== 'reported') return
  const reason = String(opts.reason ?? '').trim()
  if (!reason) return { error: 'ใส่เหตุผลการยกเลิก' }
  pay.status = 'cancelled'
  pay.cancelReason = reason
  log(order, `ยกเลิกยอดที่แจ้ง ${money(pay.requested)} · เหตุผล: ${reason}`)
  if (order.status === 'payment_reported' && !order.payments.some((x) => x.status === 'reported')) order.status = 'awaiting_payment'
  notifyOrder('payment_request_cancelled', order, { skip: opts.notify === false, noSms: opts.sms === false, requested: pay.requested, reason })
}

// ยกเลิกยอดที่ยืนยันแล้ว (แอดมิน) · ไม่เหลือยอดที่ยืนยัน → ถอยสถานะเป็น แจ้งยอดแล้ว (ถ้ามีงวดที่แจ้งค้าง) หรือ รอชำระ
export function cancelConfirmedPayment(order, paymentId, opts = {}) {
  const p = order.payments.find((x) => x.id === paymentId)
  if (!p || p.status !== 'confirmed') return { code: 'stale' }
  if (['delivered', 'cancelled'].includes(order.status)) return { code: 'closed' }
  if (orderTotals(order).paidNet - p.amount < -0.004) return { error: 'ยกเลิกยอดนี้ไม่ได้ เพราะคืนเงินบางส่วนไปแล้ว' }
  Object.assign(p, { status: 'cancelled', cancelledAt: now(), cancelledBy: session.role })
  log(order, `ยกเลิกยอดที่ยืนยันแล้ว ${money(p.amount)}`)
  if (!order.payments.some((x) => x.status === 'confirmed') && ['payment_confirmed', 'preparing', 'prepared', 'ready_to_ship', 'shipping'].includes(order.status)) {
    order.status = order.payments.some((x) => x.status === 'reported') ? 'payment_reported' : 'awaiting_payment'
  }
  notifyOrder('payment_cancelled', order, { skip: opts.notify === false, noSms: opts.sms === false, paid: p.amount })
}

// data = ยอดที่ได้รับจริง + รายละเอียด (ไม่ส่ง = ใช้ตามที่แจ้ง)
export function confirmPayment(order, paymentId, data = null) {
  const p = order.payments.find((x) => x.id === paymentId)
  if (!p || p.status !== 'reported') return
  if (['draft', 'cancelled'].includes(order.status)) return { error: 'ออร์เดอร์นี้ยืนยันชำระไม่ได้' }
  if (['awaiting_payment', 'payment_reported'].includes(order.status) && gateStops(order, 'payment_confirmed')) return { error: GATE_MESSAGE }
  // เงินพักต้องชำระครบในการชำระครั้งแรก
  const holdAmt = Number(order.holdMoney?.amount) || 0
  if (holdAmt > 0 && !order.payments.some((x) => x.status === 'confirmed') && round2(data ? Number(data.amount) : p.amount) + 0.004 < round2(holdAmt)) return { error: 'การชำระครั้งแรกต้องครอบคลุมเงินพักทั้งหมด' }
  if (data) {
    // ยอดที่ได้รับจริง: ต้องเป็นจำนวนบวก และไม่เกินยอดคงค้าง (ยอดที่ยืนยันแล้วของออร์เดอร์ไม่นับยอดนี้)
    if (!goodAmount(data.amount)) return { error: 'ยอดเงินไม่ถูกต้อง' }
    if (round2(Number(data.amount)) > round2(orderTotals(order).balance) + 0.004) return { error: 'ยอดเกินยอดคงค้าง' }
    Object.assign(p, { amount: round2(Number(data.amount)), ...payFields(data) })
  }
  p.status = 'confirmed'
  p.confirmedBy = session.role
  p.confirmedAt = now()
  log(order, `ยืนยันชำระ ${money(p.amount)}${p.amount !== p.requested ? ` (แจ้ง ${money(p.requested)})` : ''}`, { team: false })
  if (['awaiting_payment', 'payment_reported'].includes(order.status)) order.status = 'payment_confirmed'
  notifyOrder('payment_confirmed', order, { skip: data?.notify === false, noSms: data?.sms === false, paid: p.amount })
  return { ok: true }
}

// รับชำระทันที: ลูกค้าจ่ายแล้วที่หน้างาน ไม่ต้องแจ้งยอด/กำหนดชำระ → สร้างงวดที่ยืนยันแล้วเลย (สิทธิ์ confirmPayment) · คืน { ok } | { error }
export function receivePaymentNow(order, p) {
  if (!can('confirmPayment')) return { error: 'ไม่มีสิทธิ์ยืนยันรับชำระ' }
  if (!order || ['draft', 'cancelled'].includes(order.status)) return { error: 'ออร์เดอร์นี้รับชำระไม่ได้' }
  if (['awaiting_payment', 'payment_reported'].includes(order.status) && gateStops(order, 'payment_confirmed')) return { error: GATE_MESSAGE }
  const amount = round2(Number(p.amount))
  if (!(amount > 0)) return { error: 'กรอกยอดเงิน' }
  if (amount > round2(orderTotals(order).balance) + 0.004) return { error: 'ยอดเกินยอดคงค้าง' }
  order.payments.push({
    id: uid('pay'), code: numbering.next('PAY'), requested: amount, amount, method: p.method, paidAt: p.paidAt || now(), slip: p.slip || '', note: p.note || '',
    dueAt: '', extension: null, createdAt: now(), status: 'confirmed', source: 'direct', reportedBy: session.role, confirmedBy: session.role, confirmedAt: now(),
  })
  log(order, `รับชำระทันที ${money(amount)} (${p.method})`, { team: false })
  if (['awaiting_payment', 'payment_reported'].includes(order.status)) order.status = 'payment_confirmed'
  notifyOrder('payment_confirmed', order, { skip: p.notify === false, noSms: p.sms === false, paid: amount })
  return { ok: true }
}

// ---------- ยืนยันการสั่งซื้อแบบยังไม่ชำระ (ต้องอนุมัติ) ----------
// พนักงานขายขออนุมัติ → แอดมินอนุมัติ/ปฏิเสธ · แอดมินกดยืนยันตรงได้ · ใช้ได้เฉพาะ รอชำระ/แจ้งยอดแล้ว
const canConfirmUnpaid = (o) => ['awaiting_payment', 'payment_reported'].includes(o.status)
export function requestConfirmUnpaid(order, note = '') {
  if (!can('requestConfirmUnpaid') || !canConfirmUnpaid(order) || order.approval?.status === 'pending') return false
  order.approval = { status: 'pending', by: session.role, at: now(), note: String(note).trim().slice(0, 200) }
  log(order, `ขออนุมัติยืนยันการสั่งซื้อ (ยังไม่ชำระ)${order.approval.note ? ` · ${order.approval.note}` : ''}`, { team: false })
  notify('team_approval_request', { vars: orderVars(order), orderId: order.id })
  return true
}
export function confirmUnpaid(order, opts = {}) {
  if (!can('confirmUnpaid') || !canConfirmUnpaid(order)) return false
  const pending = order.approval?.status === 'pending'
  order.approval = { ...(order.approval || {}), status: 'approved', decidedBy: session.role, decidedAt: now() }
  setStatus(order, 'order_confirmed', pending ? 'อนุมัติ · ยืนยันการสั่งซื้อ (ยังไม่ชำระ)' : 'ยืนยันการสั่งซื้อ (ยังไม่ชำระ)')
  notifyOrder('order_confirmed', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return true
}
export function rejectConfirmUnpaid(order, note = '') {
  if (!can('confirmUnpaid') || order.approval?.status !== 'pending') return false
  order.approval = { ...order.approval, status: 'rejected', decidedBy: session.role, decidedAt: now(), decisionNote: String(note).trim().slice(0, 200) }
  log(order, `ไม่อนุมัติยืนยันการสั่งซื้อ${order.approval.decisionNote ? ` · ${order.approval.decisionNote}` : ''}`)
  return true
}

// ---------- ขยายเวลาชำระ ----------
// ลูกค้าขอ (หน้าออร์เดอร์ลูกค้า) → พนักงานขยาย/ปฏิเสธ · ขอได้เมื่อเลยกำหนดและยังไม่มีคำขอรออยู่
export function requestPayExtension(order, paymentId, note = '') {
  const p = order.payments.find((x) => x.id === paymentId)
  if (!p || p.status !== 'reported' || dueState(p) !== 'overdue' || p.extension?.status === 'pending') return false
  p.extension = { status: 'pending', at: now(), note: String(note).trim().slice(0, 200) }
  log(order, 'ลูกค้าขอขยายเวลาชำระ', { team: false })
  notify('team_pay_extend_request', { vars: { ...orderVars(order), ชำระก่อน: dueText(p.dueAt) }, orderId: order.id })
  return true
}
export function grantPayExtension(order, paymentId, dueAt, opts = {}) {
  const p = order.payments.find((x) => x.id === paymentId)
  if (!can('reportPayment') || !p || p.status !== 'reported' || !dueAt || Number.isNaN(new Date(dueAt).getTime())) return false
  const old = p.dueAt
  p.dueAt = dueAt
  p.extension = { ...(p.extension || {}), status: 'granted', decidedBy: session.role, decidedAt: now() }
  log(order, `ขยายเวลาชำระเป็น ${dueText(dueAt)}${old ? ` (เดิม ${dueText(old)})` : ''}`)
  notifyOrder('pay_extension_granted', order, { skip: opts.notify === false, noSms: opts.sms === false, dueAt })
  return true
}
export function denyPayExtension(order, paymentId, opts = {}) {
  const p = order.payments.find((x) => x.id === paymentId)
  if (!can('reportPayment') || !p || p.extension?.status !== 'pending') return false
  p.extension = { ...p.extension, status: 'denied', decidedBy: session.role, decidedAt: now() }
  log(order, 'ไม่อนุมัติขยายเวลาชำระ')
  notifyOrder('pay_extension_denied', order, { skip: opts.notify === false, noSms: opts.sms === false, dueAt: p.dueAt })
  return true
}

// ---------- ข้อมูลจัดส่งของออร์เดอร์ (แก้ได้ก่อนส่งมอบ/ยกเลิก) ----------
export function setDelivery(order, d, opts = {}) {
  if (!can('editPickup') || order.fulfillment !== 'delivery' || ['delivered', 'cancelled'].includes(order.status)) return { error: 'แก้ข้อมูลจัดส่งไม่ได้' }
  if (!String(d.address ?? '').trim()) return { error: 'กรอกที่อยู่จัดส่ง' }
  const r = cleanDelivery(d)
  if (r.error) return r
  const v = r.value
  const oldFee = Number(order.shippingFee) || 0
  const delivKey = () => JSON.stringify([order.address, order.placeName, order.mapUrl, order.detail, order.distanceKm, order.shippingFee, order.feeManual])
  const before = delivKey()
  Object.assign(order, { address: v.address, placeName: v.placeName, mapUrl: v.mapUrl, detail: v.detail, distanceKm: v.distanceKm, shippingFee: v.shippingFee, feeManual: v.feeManual })
  log(order, `แก้ข้อมูลจัดส่ง${v.placeName ? ` · ${v.placeName}` : ''}${v.distanceKm != null ? ` · ${v.distanceKm} กม.` : ''}${oldFee !== v.shippingFee ? ` · ค่าส่ง ${money(oldFee)} → ${money(v.shippingFee)}` : ''}`)
  rememberPlaceOf(order.customerId, order)
  if (delivKey() !== before) notifyOrder('delivery_changed', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}
// ค่าส่งที่แนะนำจากระยะทาง (null = ปิดใช้/ไม่มีเรต)
export const suggestShipping = (km) => deliveryFee(km, db.shop.delivery)

// ---------- สถานที่จัดส่งที่ลูกค้าเคยใช้ (พนักงานจัดการ) ----------
export function savePlace(customerId, place) {
  const c = findCustomer(customerId)
  if (!c || !can('createOrder')) return { error: 'ไม่พบลูกค้า' }
  const r = cleanDelivery({ ...place, shippingFee: 0 })
  if (r.error) return r
  if (!r.value.address) return { error: 'กรอกที่อยู่' }
  const list = c.places || (c.places = [])
  const cur = place.id ? list.find((x) => x.id === place.id) : null
  const v = r.value
  if (cur) Object.assign(cur, { name: v.placeName, address: v.address, mapUrl: v.mapUrl, detail: v.detail, distanceKm: v.distanceKm })
  else list.unshift({ id: uid('pl'), name: v.placeName, address: v.address, mapUrl: v.mapUrl, detail: v.detail, distanceKm: v.distanceKm, uses: 0, lastUsedAt: now() })
  if (list.length > 10) list.length = 10
  return { ok: true }
}
export function removePlace(customerId, placeId) {
  const c = findCustomer(customerId)
  if (!c || !can('createOrder') || !c.places) return false
  c.places = c.places.filter((x) => x.id !== placeId)
  return true
}
export function placeFirst(customerId, placeId) {
  const c = findCustomer(customerId)
  const i = c?.places?.findIndex((x) => x.id === placeId) ?? -1
  if (!c || i < 0 || !can('createOrder')) return false
  c.places.unshift(c.places.splice(i, 1)[0])
  return true
}

// แก้รายการสินค้าหลังสร้าง: คิดราคาใหม่ทุกรายการตามราคาปัจจุบัน
function repriceAll(order) {
  const base = order.items.filter((i) => !i.promoGift).map((i) => priceItem(i, orderDate(order)))
  if (!order.promoOn) { order.items = base; return }
  const w = withPromos(base, { at: new Date(order.createdAt) })
  order.items = w.items
  order.shipPromo = w.shipPromo
}

// ถ้าคูปองใดไม่เข้าเงื่อนไขหลังแก้ → คืนรายการเดิมและคืน error (ให้เอาคูปองออกก่อน)
export function saveOrderItem(order, item, opts = {}) {
  const i = order.items.findIndex((x) => x.id === item.id)
  const prev = { items: [...order.items], shipPromo: order.shipPromo }
  if (i >= 0) order.items[i] = item
  else order.items.push(item)
  repriceAll(order)
  const bad = refreshCouponsAfterChange(order)
  if (bad) {
    order.items = prev.items
    order.shipPromo = prev.shipPromo
    return { error: bad }
  }
  log(order, `${i >= 0 ? 'แก้ไข' : 'เพิ่ม'}สินค้า: ${item.name} × ${item.qty}`)
  notifyOrder('items_changed', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}

export function removeOrderItem(order, itemId, opts = {}) {
  const it = order.items.find((x) => x.id === itemId)
  if (!it || it.promoGift || order.items.filter((x) => !x.promoGift).length <= 1) return { error: 'ลบรายการนี้ไม่ได้' }
  const prev = { items: order.items, shipPromo: order.shipPromo }
  order.items = order.items.filter((x) => x.id !== itemId)
  repriceAll(order)
  const bad = refreshCouponsAfterChange(order)
  if (bad) {
    order.items = prev.items
    order.shipPromo = prev.shipPromo
    return { error: bad }
  }
  log(order, `ลบสินค้า: ${it.name}`)
  notifyOrder('items_changed', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}

export function setAdjustment(order, amount, reason, opts = {}) {
  // ส่วนลดจากการปรับราคา (ติดลบ) ต้องไม่เกินยอดสินค้า
  const a = Math.max(Number.isFinite(Number(amount)) ? Number(amount) : 0, -orderTotals(order).subtotal)
  order.adjustment = { amount: a, reason }
  log(order, `ปรับราคา ${money(a)} (${reason})`)
  notifyOrder('adjustment_changed', order, { skip: opts.notify === false, noSms: opts.sms === false })
}

// คูปองคืนเงิน: ยอดเท่าที่คืน ไม่มีวันหมดอายุ ใช้ได้หลายครั้งจนยอดหมด (balance = ยอดคงเหลือ · holds = ยอดที่จองกับแต่ละออร์เดอร์)
function creditRefundCoupon(cu, order, amount) {
  return newCoupon(cu, { type: 'discount', mode: 'credit', name: `คูปองคืนเงิน ${order.code}`, amount, balance: amount, holds: {}, minSpend: 0, pct: 0, cap: 0, productId: '', productName: '', source: 'refund', orderId: order.id, expiresAt: null })
}

// แก้เงินพักของออร์เดอร์ก่อนส่งมอบ · ลดแล้วชำระเกินยอดใหม่ต้องคืนส่วนเกินเงินสด/โอนให้พอดี (บันทึกเป็นการคืนชนิด hold)
// c = { refunds: [{ method: cash|transfer, amount }], reason, maxNotes } · คืน { ok } | { error }
export function setHoldMoney(order, hm, c = {}) {
  if (!order || ['draft', 'cancelled', 'delivered'].includes(order.status)) return { error: 'แก้เงินพักของออร์เดอร์นี้ไม่ได้' }
  if (!can('editItems')) return { error: 'ไม่มีสิทธิ์แก้เงินพัก' }
  const bad = holdErrors(hm, { maxNotes: Number(c.maxNotes) || 0 })
  if (bad) return { error: bad }
  const reason = String(c.reason || '').trim().slice(0, 200)
  if (!reason) return { error: 'ระบุเหตุผลการแก้เงินพัก' }
  const t = orderTotals(order)
  const payable = round2(t.total + Number(hm.amount))
  const excess = round2(Math.max(0, t.paidNet - payable))
  const date = dayOf(now())
  if (date && db.acct?.closedThrough && date <= db.acct.closedThrough) return { error: `งวดบัญชี (${date}) ปิดแล้ว แก้เงินพักไม่ได้` }
  if (date && order.vat && db.acct?.vatFilings?.[date.slice(0, 7)]?.filedAt) return { error: 'เดือนภาษีนี้ยื่น ภ.พ.30 แล้ว แก้เงินพักไม่ได้' }
  const refunds = normalizeRefunds({ refunds: c.refunds || [] }, excess)
  if (refunds.some((x) => x.method !== 'cash' && x.method !== 'transfer')) return { error: 'คืนเงินพักได้เฉพาะเงินสดหรือโอน' }
  if (excess > 0 && !refunds.length) return { error: `ต้องคืนเงินส่วนเกิน ${money(excess)}` }
  if (excess <= 0 && refunds.length) return { error: 'ไม่มียอดส่วนเกินให้คืน' }
  const err = refundErrors(refunds, { paid: excess, canCredit: false })
  if (err) return { error: err }
  if (excess > 0 && round2(refunds.reduce((a, x) => a + x.amount, 0)) !== excess) return { error: `คืนรวมต้องพอดี ${money(excess)}` }
  order.holdMoney = { kind: hm.kind, notes: { ...hm.notes }, amount: round2(Number(hm.amount)), at: now(), by: session.role }
  if (excess > 0) (order.returns ||= []).push({ id: uid('rf'), kind: 'hold', at: now(), by: session.role, reason, note: '', refunds, amount: excess })
  log(order, `แก้เงินพัก ${money(Number(hm.amount))}${excess > 0 ? ` · คืนส่วนเกิน ${money(excess)}` : ''} · ${reason}`)
  return { ok: true }
}

// ยกเลิกออร์เดอร์ + คืนเงิน: c = { reason, refunds: [{ method: cash | transfer | credit, amount }], refundNote }
// (รูปแบบเก่า { refundAmount, refundMethod } ยังใช้ได้) · คืนเป็นคูปองคืนเงิน = ออกคูปองยอดเท่าที่คืน (ไม่หมดอายุ)
// ตรวจก่อนแก้ข้อมูลทุกอย่าง → คืน { ok } หรือ { error }
// ตัวทำงานหลังยกเลิกออร์เดอร์ (เช่น บัญชีออกใบลดหนี้) ลงทะเบียนจากโมดูลอื่น — store ไม่ import โมดูลเหล่านั้น
export const cancelHooks = []
// ตัวทำงานหลังคืนเงินบางส่วนสำเร็จ (เช่น บัญชีออกใบลดหนี้บางส่วน) · (order, entry) · ตั้ง entry.creditNoteId ได้
export const refundHooks = []
// ตัวตรวจก่อนคืนเงิน (order, amount) → ข้อความผิดพลาด หรือ '' · ลงทะเบียนจากโมดูลอื่น
export const refundGuards = []
export function cancelOrder(order, c) {
  if (!order || order.status === 'cancelled') return { error: 'ออร์เดอร์นี้ยกเลิกแล้ว' }
  // ยกเลิกออร์เดอร์ที่ส่งมอบแล้วคือการย้อนสถานะ (รวมการ void บิลหน้าร้าน) ต้องมีสิทธิ์ย้อนสถานะ
  if (order.status === 'delivered' && !can('revertStatus')) return { error: 'ยกเลิกบิลที่ส่งมอบแล้วต้องมีสิทธิ์ย้อนสถานะ' }
  const tt = orderTotals(order)
  const paid = tt.goodsPaidNet // คืนสินค้าได้ไม่เกินยอดสินค้าที่ชำระ (เงินพักคืนแยกด้านล่าง)
  const refunds = normalizeRefunds(c, paid)
  const cu = findCustomer(order.customerId)
  const err = refundErrors(refunds, { paid, canCredit: !!cu && !cu.deleted })
  if (err) return { error: err }
  // เงินพักคืนตามสูตร: ไม่เกินเงินพักที่ค้าง และไม่เกินส่วนที่ชำระเกินยอดบิล · ต้องคืนให้พอดี (เงินสด/โอน)
  const holdR = holdCancelRefundOf({ liability: Math.min(tt.paid, tt.hold), paidNet: tt.paidNet, total: tt.total })
  const holdRows = normalizeRefunds({ refunds: c.holdRefunds || [] }, holdR)
  if (holdRows.some((x) => x.method !== 'cash' && x.method !== 'transfer')) return { error: 'คืนเงินพักได้เฉพาะเงินสดหรือโอน' }
  if (round2(holdRows.reduce((a, x) => a + x.amount, 0)) !== round2(holdR)) return { error: `คืนเงินพักต้องพอดี ${money(holdR)}` }
  const prevSt = order.status
  // ย้อนการยกเลิกได้เฉพาะ: ไม่มีเงินคืนจริง · ไม่เคยใช้คะแนน/คูปอง · ไม่ได้ยกเลิกจากสถานะส่งมอบแล้ว (undoLoyalty ถอนคะแนน/คูปองไปแล้ว)
  const restorable = !refunds.length && !holdRows.length && !order.pointsUsed && !order.couponsUsed.length && !order.loyalty && prevSt !== 'delivered'
  undoLoyalty(order)
  for (const x of refunds) if (x.method === 'credit') x.couponId = creditRefundCoupon(cu, order, x.amount).id
  const refundAmount = round2(refunds.reduce((n, x) => n + x.amount, 0))
  const summary = refunds.map((x) => `${REFUND_METHODS[x.method]} ${money(x.amount)}`).join(' + ')
  order.cancel = { reason: c.reason, refunds, refundAmount, refundMethod: refunds.map((x) => REFUND_METHODS[x.method]).join(' + '), refundNote: c.refundNote || '', at: now(), prevStatus: prevSt, restorable, holdRefunds: holdRows, holdRefundAmount: holdR }
  setStatus(order, 'cancelled', `ยกเลิก: ${c.reason}${refundAmount ? ` / คืนเงิน ${summary}` : ''}`, { notify: c.notify, sms: c.sms })
  for (const h of cancelHooks) h(order)
  return { ok: true }
}

// คืนเงินบางส่วนโดยไม่ยกเลิกออร์เดอร์/บิล (ออร์เดอร์: สิทธิ์ refundPartial · POS: posVoid)
// c = { reason, refunds: [{ method: cash | transfer | points, amount }], note, notify } · รวมทุกครั้งต้องไม่เกินยอดที่ชำระแล้ว
// คืนเป็นคะแนน = ยอด ÷ มูลค่าต่อคะแนน (ต้องหารลงตัว) · ไม่ย้อนสต็อก/คะแนนที่ได้จากการซื้อ (เป็นการชดเชยเงิน) · คืน { ok, entry } | { error }
export function refundOrder(order, c) {
  if (!order || ['draft', 'cancelled'].includes(order.status)) return { error: 'ออร์เดอร์นี้คืนเงินไม่ได้' }
  if (!can(order.channel === 'pos' ? 'posVoid' : 'refundPartial')) return { error: 'ไม่มีสิทธิ์คืนเงิน' }
  const reason = String(c?.reason || '').trim().slice(0, 200)
  if (!reason) return { error: 'ระบุเหตุผลการคืนเงิน' }
  const paidNet = orderTotals(order).goodsPaidNet
  if (!(paidNet > 0)) return { error: 'ไม่มียอดที่ชำระแล้วให้คืน' }
  const refunds = normalizeRefunds({ refunds: c?.refunds || [] }, paidNet)
  if (!refunds.length) return { error: 'ระบุยอดคืนอย่างน้อย 1 ช่องทาง' }
  const cu = findCustomer(order.customerId)
  const err = refundErrors(refunds, { paid: paidNet, canCredit: !!cu && !cu.deleted })
  if (err) return { error: err }
  // ตัวตรวจก่อนคืนเงิน (เช่น ยอดคืนเกินยอดคงเหลือของใบกำกับ) ลงทะเบียนจากโมดูลอื่น
  const refundAmount = round2(refunds.reduce((n, x) => n + x.amount, 0))
  for (const g of refundGuards) {
    const block = g(order, refundAmount)
    if (block) return { error: block }
  }
  // คืนสินค้ารายชิ้น (เฉพาะบิล POS): ไม่เกินจำนวนที่ซื้อและที่ยังไม่ได้คืน · ยอดคืนเงินตรวจด้านบนแล้ว
  const itemRows = []
  for (const line of Array.isArray(c?.items) ? c.items : []) {
    const qty = Math.floor(Number(line?.qty))
    if (!(qty > 0)) continue
    if (order.channel !== 'pos') return { error: 'คืนสินค้ารายชิ้นใช้ได้เฉพาะบิล POS' }
    const it = order.items.find((x) => x.id === line.id)
    if (!it) return { error: 'ไม่พบสินค้าในบิลนี้' }
    const left = it.qty - returnedQtyOf(order, it.id)
    if (qty > left) return { error: `คืน ${it.name} ได้ไม่เกิน ${left} ชิ้น` }
    const restock = restockUnits(it, qty, restockedQtyOf(order, it.id), c.restock !== false)
    itemRows.push({ id: it.id, retailId: it.retailId || null, name: it.name, qty, amount: itemReturnAmount(it, qty), restock })
  }
  for (const x of refunds) if (x.method === 'credit') x.couponId = creditRefundCoupon(cu, order, x.amount).id
  const amount = round2(refunds.reduce((n, x) => n + x.amount, 0))
  const entry = { id: uid('rf'), at: now(), by: session.role, reason, note: String(c?.note || '').trim().slice(0, 200), refunds, amount }
  if (itemRows.length) entry.items = itemRows
  for (const x of itemRows) {
    const src = x.restock > 0 ? db.retailItems.find((y) => y.id === x.retailId) : null
    if (src && src.stock != null) src.stock += x.restock
  }
  ;(order.returns ||= []).push(entry)
  const summary = refunds.map((x) => `${REFUND_METHODS[x.method]} ${money(x.amount)}`).join(' + ')
  const itemsText = itemRows.length ? ` · คืนสินค้า ${itemRows.map((x) => `${x.name} ×${x.qty}`).join(', ')}` : ''
  log(order, `คืนเงินบางส่วน ${summary}${itemsText} · ${reason}`)
  for (const h of refundHooks) h(order, entry)
  notifyOrder('order_refunded', order, { requested: amount, skip: c?.notify === false, noSms: c?.sms === false })
  return { ok: true, entry }
}

// ยกเลิกการคืนเงินบางส่วนรายการหนึ่ง (เก็บประวัติเป็น "ยกเลิกแล้ว" ไม่ลบ) · สิทธิ์เดียวกับการคืน
// ปฏิเสธเมื่อ: ออร์เดอร์/บิลถูกยกเลิก · งวดบัญชีปิดแล้ว · เดือนภาษียื่นแล้ว (มี VAT) · คะแนนที่คืนให้ถูกใช้ไปแล้ว
export function cancelRefund(order, returnId, c = {}) {
  if (!order) return { error: 'ไม่พบออร์เดอร์' }
  if (!can(order.channel === 'pos' ? 'posVoid' : 'refundPartial')) return { error: 'ไม่มีสิทธิ์ยกเลิกการคืนเงิน' }
  const r = (order.returns || []).find((x) => x.id === returnId)
  if (!r) return { error: 'ไม่พบรายการคืนเงิน' }
  if (r.cancelled) return { error: 'รายการนี้ยกเลิกไปแล้ว' }
  if (r.creditNoteId) return { error: 'การคืนนี้ออกใบลดหนี้ไปแล้ว ยกเลิกการคืนไม่ได้' }
  if (r.kind === 'hold') return { error: 'การลดเงินพักยกเลิกไม่ได้ ให้แก้เงินพักใหม่แทน' }
  // การคืนที่เกิดจากการแลกสินค้า: ต้องยกเลิกบิลใหม่ของการแลกก่อน มิฉะนั้นบิลใหม่ยังอยู่แต่การคืนถูกย้อน
  const exchanged = r.exchangeTo ? db.orders.find((x) => x.id === r.exchangeTo) : null
  if (exchanged && exchanged.status !== 'cancelled') return { error: `การคืนนี้เป็นส่วนของการแลกสินค้า ยกเลิกบิลใหม่ ${exchanged.code} ก่อน` }
  const reason = String(c.reason || '').trim().slice(0, 200)
  if (!reason) return { error: 'ระบุเหตุผลที่ยกเลิกการคืนเงิน' }
  if (order.status === 'cancelled') return { error: `${order.channel === 'pos' ? 'บิล' : 'ออร์เดอร์'}นี้ถูกยกเลิกแล้ว ยกเลิกการคืนเงินไม่ได้` }
  const A = db.acct
  const date = dayOf(r.at)
  if (date && A?.closedThrough && date <= A.closedThrough) return { error: `รายการบัญชีของการคืนนี้ (${date}) อยู่ในงวดที่ปิดแล้ว ยกเลิกไม่ได้` }
  if (date && order.vat && A?.vatFilings?.[date.slice(0, 7)]?.filedAt) return { error: `เดือนภาษี ${date.slice(0, 7)} ยื่น ภ.พ.30 แล้ว ยกเลิกการคืนไม่ได้` }
  // คะแนนที่คืนให้ต้องยังไม่ถูกใช้ (ตรวจทุกก้อนก่อนแก้ข้อมูล)
  const cu = findCustomer(order.customerId)
  const pts = (r.refunds || []).filter((x) => x.method === 'points')
  if (pts.length && !cu) return { error: 'ไม่พบลูกค้า' }
  const lots = []
  for (const x of pts) {
    const lot = cu?.ledger?.find((l) => (x.lotId ? l.id === x.lotId : l.orderId === order.id && l.reason === `คืนเงิน ${order.code}` && l.delta === x.points))
    // เจอก้อนในเครื่องแล้วถูกใช้ไป = ปฏิเสธ · ไม่เจอในเครื่อง (โหมดเซิร์ฟเวอร์) ให้เซิร์ฟเวอร์ตรวจตอนแก้ไข
    if (lot ? lot.remaining !== lot.delta : !pointsHook.call) return { error: 'คะแนนที่คืนให้ลูกค้าถูกใช้ไปแล้ว ยกเลิกการคืนไม่ได้' }
    lots.push({ lot, x })
  }
  // คูปองคืนเงินที่ออกจากการคืนนี้ ต้องยังไม่ถูกใช้/จองเลย (ยอดคงเหลือเท่าเดิม ไม่มียอดจองค้าง) ตรวจก่อนแก้ข้อมูล
  const credits = []
  for (const x of (r.refunds || []).filter((y) => y.method === 'credit')) {
    const cp = db.coupons.find((y) => y.id === x.couponId)
    if (!cp) return { error: 'ไม่พบคูปองคืนเงินของการคืนนี้ (ยังไม่ซิงก์) ลองใหม่อีกครั้ง' }
    if (Number(cp.balance) !== Number(x.amount) || Object.keys(cp.holds || {}).length) return { error: 'คูปองคืนเงินของการคืนนี้ถูกใช้ไปแล้ว ยกเลิกการคืนไม่ได้' }
    credits.push(cp)
  }
  // สินค้าที่คืนเข้าสต็อกไว้ ต้องยังมีสต็อกพอให้ตัดกลับ (ตรวจก่อนแก้ข้อมูล)
  const restocked = (r.items || []).filter((x) => x.restock > 0)
  for (const x of restocked) {
    const src = db.retailItems.find((y) => y.id === x.retailId)
    if (src && src.stock != null && src.stock < x.restock) return { error: `สต็อก ${x.name} ไม่พอให้ยกเลิกการคืนนี้ (เหลือ ${src.stock})` }
  }
  for (const cp of credits) Object.assign(cp, { status: 'void', balance: 0, voidedAt: now(), voidReason: reason })
  if (pointsHook.call) {
    const ops = lots.map(({ lot, x }) => ({ op: 'cut_refund', lotId: lot?.id || x.lotId || null, points: x.points, label: `คืนเงิน ${order.code}`, reason: `ยกเลิกการคืนเงิน ${order.code}`, orderId: order.id }))
    if (ops.length) ledgerRemote(cu.id, ops, order.id)
  } else {
    for (const { lot, x } of lots) {
      lot.remaining = 0
      cu.ledger.push({ id: uid('pt'), at: now(), delta: -x.points, reason: `ยกเลิกการคืนเงิน ${order.code}`, orderId: order.id, takes: [{ lotId: lot.id, n: x.points }] })
    }
  }
  for (const x of restocked) {
    const src = db.retailItems.find((y) => y.id === x.retailId)
    if (src && src.stock != null) src.stock -= x.restock
  }
  r.cancelled = { at: now(), by: session.role, reason }
  log(order, `ยกเลิกการคืนเงิน ${money(r.amount)} · ${reason}`)
  notifyOrder('order_refund_cancelled', order, { requested: r.amount, skip: c.notify !== true, noSms: c.sms === false })
  return { ok: true, entry: r }
}

// ---------- ย้อนสถานะทีละขั้น (สิทธิ์ revertStatus) ----------
// คืน { ok, from, to } | { error } · ต้องมีเหตุผล · ไม่ทำกับบิล POS (ใช้ยกเลิกบิล) · ไม่แจ้งลูกค้า (opts.notify === true จึงแจ้งสถานะใหม่ในกรณีที่มีข้อความ)
const dayOf = (iso) => String(iso || '').slice(0, 10)
function revertBlock(order, from) {
  const A = db.acct
  const closed = A?.closedThrough || ''
  const hasInv = (A?.taxInvoices || []).some((i) => i.orderId === order.id && i.type === 'invoice' && !i.voidedBy)
  let date = ''
  if (from === 'delivered') date = dayOf(order.deliveredAt)
  else if (from === 'payment_confirmed') date = dayOf([...order.payments].reverse().find((p) => p.status === 'confirmed')?.confirmedAt)
  else if (from === 'cancelled') date = dayOf(order.cancel?.at)
  else return ''
  if (date && closed && date <= closed) return `รายการบัญชีของขั้นนี้ (${date}) อยู่ในงวดที่ปิดแล้ว ย้อนไม่ได้`
  if (date && A?.vatFilings?.[date.slice(0, 7)]?.filedAt && order.vat) return `เดือนภาษี ${date.slice(0, 7)} ยื่น ภ.พ.30 แล้ว ย้อนไม่ได้`
  if (hasInv) return 'ออกใบกำกับภาษีไว้แล้ว ยกเลิกใบ (ออกใบลดหนี้) ก่อนจึงย้อนสถานะได้'
  return ''
}
export function revertStatus(order, reason, opts = {}) {
  if (!can('revertStatus')) return { error: 'ไม่มีสิทธิ์ย้อนสถานะ' }
  if (!order) return { error: 'ไม่พบออร์เดอร์' }
  if (order.channel === 'pos') return { error: 'บิลหน้าร้าน (POS) ย้อนสถานะไม่ได้ ใช้ยกเลิกบิลแทน' }
  if (!String(reason ?? '').trim()) return { error: 'ระบุเหตุผลที่ย้อนสถานะ' }
  const from = order.status
  const to = prevStatus(order)
  if (!to) return { error: from === 'cancelled' ? 'ออร์เดอร์ที่ยกเลิกนี้ย้อนไม่ได้ (มีการคืนเงิน/ใช้คะแนน-คูปอง/ยกเลิกหลังส่งมอบ หรือยกเลิกก่อนมีฟีเจอร์นี้)' : 'ไม่มีขั้นก่อนหน้า' }
  const block = revertBlock(order, from)
  if (block) return { error: block }
  const why = String(reason).trim().slice(0, 200)
  if (from === 'cancelled') {
    order.cancel = null
    order.status = to
  } else if (from === 'payment_confirmed') {
    const last = [...order.payments].reverse().find((p) => p.status === 'confirmed')
    if (!last) return { error: 'ไม่พบยอดที่ยืนยัน' }
    Object.assign(last, { status: 'cancelled', cancelledAt: now(), cancelledBy: session.role })
    if (!order.payments.some((x) => x.status === 'confirmed')) order.status = to
  } else if (from === 'payment_reported') {
    for (const p of order.payments) if (p.status === 'reported') p.status = 'cancelled'
    order.status = to
  } else if (from === 'awaiting_payment') {
    if (order.payments.some((p) => p.status !== 'cancelled')) return { error: 'มียอดชำระ/ยอดที่แจ้งอยู่ ยกเลิกยอดก่อน' }
    order.status = to
  } else if (from === 'order_confirmed') {
    if (order.approval) order.approval = { ...order.approval, status: 'revoked' }
    order.status = to
  } else {
    order.status = to
    if (from === 'delivered') {
      order.deliveredAt = null
      undoAwardRemote(order)
    }
  }
  log(order, `ย้อนสถานะ ${STATUS[from]?.label || from} → ${STATUS[order.status]?.label || order.status} · เหตุผล: ${why}`)
  if (opts.notify === true && order.status === 'prepared') notifyOrder('prepared', order, { noSms: opts.sms === false })
  return { ok: true, from, to: order.status }
}
export const canRevert = (order) => can('revertStatus') && order?.channel !== 'pos' && !!prevStatus(order)

// จำนวนออร์เดอร์ (ไม่นับยกเลิก) ในวันเดียวกัน และในชั่วโมงเดียวกัน
// near = ออร์เดอร์ที่นัดภายใน ±1 ชั่วโมงจากเวลาที่เลือก (ไม่นับตัวเอง/ที่ยกเลิก)
export function countPickups(pickupAt, excludeId) {
  if (!pickupAt) return { day: 0, hour: 0, near: 0 }
  const day = pickupAt.slice(0, 10)
  const hour = pickupAt.slice(0, 13)
  const t = new Date(pickupAt).getTime()
  const list = db.orders.filter((o) => o.status !== 'cancelled' && o.id !== excludeId)
  return {
    day: list.filter((o) => o.pickupAt.slice(0, 10) === day).length,
    hour: list.filter((o) => o.pickupAt.slice(0, 13) === hour).length,
    near: list.filter((o) => Math.abs(new Date(o.pickupAt).getTime() - t) <= 3600000).length,
  }
}

// เลขจำนวนเต็มในช่วงที่กำหนด · นอกช่วง/ไม่ใช่เลข → ใช้ค่า fallback (ค่าเดิม)
const intIn = (v, lo, hi, fallback) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : fallback }
export function saveShopSettings(d) {
  db.shop.name = (d.name || '').trim() || db.shop.name
  db.shop.slotMinutes = Math.max(5, Number(d.slotMinutes) || 30)
  // บริการเกี่ยวกับเงิน: เก็บฉบับที่ผ่านการทำให้ถูกต้องแล้ว (ค่าผิดรูปแบบ = ไม่เปิดให้บริการ)
  if (d.cashService !== undefined) {
    // ขอบเขตบริการ: ตัด id ของประเภท/ตัวเลือกที่ถูกลบแล้วออก (กันบริการใช้ไม่ได้โดยไม่รู้ตัว)
    const cs = cashSettingsOf({ cashService: d.cashService })
    const typeIds = (db.optionGroups.find((g) => g.key === 'type')?.options || []).map((o) => o.id)
    const optionIds = db.optionGroups.flatMap((g) => (g.options || []).map((o) => o.id))
    for (const k of CASH_KINDS) cs.services[k].scope = pruneScope(cs.services[k].scope, typeIds, optionIds)
    db.shop.cashService = cs
  }
  db.shop.dailyOrderCap =Math.min(9999, Math.max(0, Math.round(Number(d.dailyOrderCap) || 0)))
  db.shop.open = d.open || '09:00'
  db.shop.close = d.close || '20:00'
  db.shop.nearbyHours = Math.max(0, Number(d.nearbyHours) || 0)
  { const h = Math.round(Number(d.chatAutoHideHours)); db.shop.chatAutoHideHours = Number.isFinite(h) ? Math.min(720, Math.max(0, h)) : 24 }
  db.shop.customerLazy = d.customerLazy === true && db.scheduled?.server === true // โหลดลูกค้าเฉพาะที่ใช้ (มีผลเมื่อเข้าสู่ระบบใหม่)
  db.shop.leadPickup = Math.max(0, Number(d.leadPickup) || 0)
  db.shop.leadDelivery = Math.max(0, Number(d.leadDelivery) || 0)
  db.shop.depositPercent = Math.min(100, Math.max(0, Number(d.depositPercent) || 0))
  db.shop.birthdayDays = Math.max(0, Number(d.birthdayDays) || 0)
  db.shop.dueSoonHours = intIn(d.dueSoonHours, 1, 12, db.shop.dueSoonHours ?? 2)
  db.shop.pointsExpireDays = intIn(d.pointsExpireDays, 1, 90, db.shop.pointsExpireDays ?? 30)
  if (Array.isArray(d.prepCategories)) db.shop.prepCategories = [...new Set(d.prepCategories.map((x) => String(x).trim()).filter(Boolean))]
  db.shop.installmentAlertDays = intIn(d.installmentAlertDays, 0, 30, db.shop.installmentAlertDays ?? 1)
  db.shop.lineRetentionDays = intIn(d.lineRetentionDays, 7, 365, db.shop.lineRetentionDays ?? 180)
  db.shop.merchantCode = String(d.merchantCode ?? db.shop.merchantCode ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 20)
  db.shop.billerId = String(d.billerId ?? db.shop.billerId ?? '').replace(/\D/g, '').slice(0, 15)
  if (d.posQrExpireMin !== undefined) {
    const m = Math.round(Number(d.posQrExpireMin))
    db.shop.posQrExpireMin = m >= 1 && m <= 60 ? m : 10
  }
  if (d.orderAutoPayDaysBefore !== undefined) {
    const n = Math.round(Number(d.orderAutoPayDaysBefore))
    db.shop.orderAutoPayDaysBefore = n >= 0 && n <= 30 ? n : 3
  }
  if (d.posAutoAcceptNow !== undefined) db.shop.posAutoAcceptNow = d.posAutoAcceptNow === true
  if (d.payDueMin !== undefined) {
    const m = Math.round(Number(d.payDueMin))
    db.shop.payDueMin = m >= 1 ? Math.min(10080, m) : 30
  }
  if (d.payDueRule) {
    const r = d.payDueRule
    const h = Math.round(Number(r.hoursBefore)), dd = Math.round(Number(r.daysBefore))
    db.shop.payDueRule = {
      hoursBefore: h >= 1 && h <= 720 ? h : db.shop.payDueRule.hoursBefore,
      daysBefore: dd >= 0 && dd <= 30 ? dd : db.shop.payDueRule.daysBefore,
      atTime: isHHmm(r.atTime) ? r.atTime : db.shop.payDueRule.atTime,
    }
  }
  if (d.closures) {
    const r = cleanClosures(d.closures)
    if (r.error) return { error: r.error }
    db.shop.closures = r.value
  }
  if (d.delivery) db.shop.delivery = cleanDeliveryConfig(d.delivery)
  if (d.parcel) db.shop.parcel = d.parcel // ตารางค่าส่งพัสดุ: หน้าตั้งค่าเป็นผู้ clean ก่อนส่งเข้ามา
  if (d.payment) {
    const t = (v, n) => String(v ?? '').trim().slice(0, n)
    db.shop.payment = { accounts: payAccountsOf(d.payment), note: t(d.payment.note, 200) }
  }
  if (d.payReminderTime !== undefined) db.shop.payReminderTime = isHHmm(d.payReminderTime) ? d.payReminderTime : db.shop.payReminderTime
  if (d.vat) {
    const rate = Math.round((Number(d.vat.rate) || 0) * 100) / 100
    db.shop.vat = {
      enabled: !!d.vat.enabled, rate: rate > 0 && rate <= 100 ? rate : db.shop.vat.rate, mode: d.vat.mode === 'exclusive' ? 'exclusive' : 'inclusive',
      taxId: String(d.vat.taxId ?? '').replace(/\D/g, '').slice(0, 13), legalName: String(d.vat.legalName ?? '').trim().slice(0, 120),
      address: String(d.vat.address ?? '').trim().slice(0, 300), branch: /^\d{5}$/.test(String(d.vat.branch ?? '')) ? String(d.vat.branch) : '00000',
    }
  }
  return { ok: true }
}
// snapshot VAT ตอนสร้างออร์เดอร์ (ปิดอยู่ = null → ไม่คิด VAT) แก้ค่าตั้งภายหลังไม่กระทบออร์เดอร์เดิม
export const vatNow = () => vatOf(db.shop)

// แก้วันเวลานัด (หน้ารายละเอียด)
export function setPickup(order, pickupAt, opts = {}) {
  if (order.pickupAt === pickupAt) return { ok: true }
  const closed = pickupClosed(db.shop, pickupAt)
  if (closed) return { error: closedMsg(closed) }
  const fmt = (s) => s.replace('T', ' ')
  log(order, `เปลี่ยนวันนัด ${fmt(order.pickupAt)} → ${fmt(pickupAt)}`)
  order.pickupAt = pickupAt
  notifyOrder('pickup_changed', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}

// วันเกิดในออร์เดอร์ (null = ไม่มี)
export function setBirthday(order, b) {
  order.birthday = b?.md ? { name: b.name || '', md: b.md } : null
  log(order, order.birthday ? `บันทึกวันเกิด ${order.birthday.name || ''} ${order.birthday.md}`.replace('  ', ' ') : 'ลบวันเกิด')
}

// เวลาที่ต้องทำเสร็จ = เวลานัด − เวลาเผื่อ (รับที่ร้าน / จัดส่ง)
export function dueAt(order) {
  const lead = order.fulfillment === 'delivery' ? db.shop.leadDelivery : db.shop.leadPickup
  const d = new Date(order.pickupAt)
  d.setMinutes(d.getMinutes() - (Number(lead) || 0))
  return d
}

// มัดจำขั้นต่ำของออร์เดอร์ (ปัดขึ้นเป็นบาท)
export const depositOf = (total) => Math.ceil((Math.max(total, 0) * (Number(db.shop.depositPercent) || 0)) / 100)

// ---------- วันเกิด ----------
const bdKey = (b, year) => `${b.customerId}|${b.name}|${b.md}|${year}`

// วันเกิดจากออร์เดอร์ (ไม่นับยกเลิก) ไม่ซ้ำตาม ลูกค้า + ชื่อ + วัน ใช้ออร์เดอร์ล่าสุด
export function birthdayList(customerId = null) {
  const map = new Map()
  for (const o of db.orders) {
    if (!o.birthday?.md || o.status === 'cancelled') continue
    if (customerId && o.customerId !== customerId) continue
    const name = (o.birthday.name || '').trim()
    const k = `${o.customerId}|${name}|${o.birthday.md}`
    const cur = map.get(k)
    if (!cur || cur.order.pickupAt < o.pickupAt) map.set(k, { customerId: o.customerId, name, md: o.birthday.md, order: o })
  }
  return [...map.values()]
}

// วันเกิดที่จะถึงภายใน days วัน (วันนี้ = 0) เรียงใกล้สุดก่อน
export function upcomingBirthdays(days = db.shop.birthdayDays) {
  const today = toDateStr(new Date())
  return birthdayList()
    .map((b) => {
      const date = nextBirthday(b.md)
      const year = Number(date.slice(0, 4))
      return { ...b, date, inDays: daysBetween(today, date), greeted: db.birthdayGreeted.includes(bdKey(b, year)), year }
    })
    .filter((b) => b.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays)
}

export function setGreeted(b, on) {
  const k = bdKey(b, b.year)
  const i = db.birthdayGreeted.indexOf(k)
  if (on && i < 0) db.birthdayGreeted.push(k)
  if (!on && i >= 0) db.birthdayGreeted.splice(i, 1)
}

// เวลานัดที่เลือกได้ของวัน (HH:MM) ตามช่วงเวลา และตัดเวลาที่ผ่านไปแล้ว
// pickupSlotsInfo = ทุกช่องที่ยังไม่ผ่านเวลา พร้อมสถานะปิดร้าน [{ t, closed, reason }] · pickupSlots = เฉพาะช่องที่เลือกได้
export function pickupSlotsInfo(dateStr) {
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const out = []
  const now = new Date()
  for (let m = toMin(db.shop.open); m <= toMin(db.shop.close); m += db.shop.slotMinutes) {
    const t = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
    if (new Date(`${dateStr}T${t}`) > now) {
      const c = slotClosed(db.shop, dateStr, t)
      out.push({ t, closed: !!c, reason: c?.reason || '' })
    }
  }
  return out
}
export const pickupSlots = (dateStr) => pickupSlotsInfo(dateStr).filter((s) => !s.closed).map((s) => s.t)
export const pickupClosure = (pickupAt) => pickupClosed(db.shop, pickupAt)
const closedMsg = (c) => `ร้านปิด (${c.reason}) เลือกวัน-เวลานัดอื่น`

// ออร์เดอร์ (ไม่นับยกเลิก) ก่อน/หลังเวลานัด ภายใน hours ชั่วโมง (0 = ทั้งวัน)
export function nearbyOrders(pickupAt, hours, excludeId) {
  if (!pickupAt) return { before: [], after: [] }
  const at = new Date(pickupAt).getTime()
  const day = pickupAt.slice(0, 10)
  const list = db.orders
    .filter((o) => o.status !== 'cancelled' && o.id !== excludeId)
    .filter((o) => (hours ? Math.abs(new Date(o.pickupAt).getTime() - at) <= hours * 3600000 : o.pickupAt.slice(0, 10) === day))
    .sort((a, b) => a.pickupAt.localeCompare(b.pickupAt))
  return {
    before: list.filter((o) => new Date(o.pickupAt).getTime() < at),
    after: list.filter((o) => new Date(o.pickupAt).getTime() >= at),
  }
}

// ---------- คะแนนสะสม ----------
const today = () => toDateStr(new Date())
export const customerPoints = (c) => pointBalance(c?.ledger, today())

function earnPoints(c, points, reason, orderId = null) {
  if (!(points > 0)) return null
  const lot = { id: uid('pt'), at: now(), delta: points, reason, orderId, expiresAt: addDays(today(), db.loyalty.pointExpireDays), remaining: points }
  c.ledger.push(lot)
  return lot
}

function spendPoints(c, points, reason, orderId = null) {
  const takes = takePoints(c.ledger, points, today())
  if (!takes) return null
  const e = { id: uid('pt'), at: now(), delta: -points, reason, orderId, takes }
  c.ledger.push(e)
  return e
}

// แอดมินปรับคะแนนลูกค้า (+เพิ่ม / −ลด) · ต้องมีเหตุผล · ลดได้ไม่เกินคะแนนที่ใช้ได้ (ตัดล็อตเก่าก่อน) · บันทึกผู้ทำใน ledger
export function adjustPoints(customerId, delta, reason) {
  if (!can('adjustPoints')) return { error: 'เฉพาะแอดมิน' }
  const c = findCustomer(customerId)
  if (!c || c.deleted) return { error: 'ไม่พบลูกค้า' }
  const n = Number(delta)
  if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 1000000) return { error: 'ใส่จำนวนคะแนนเป็นจำนวนเต็ม (ไม่เกิน 1,000,000)' }
  const why = String(reason ?? '').trim().slice(0, 120)
  if (!why) return { error: 'ใส่เหตุผลในการปรับคะแนน' }
  if (!c.ledger) c.ledger = []
  const label = `${n > 0 ? 'เพิ่ม' : 'ลด'}คะแนนโดยแอดมิน: ${why}`
  if (n > 0) {
    const lot = earnPoints(c, n, label)
    Object.assign(lot, { adjust: true, by: session.role })
  } else {
    const have = customerPoints(c)
    if (-n > have) return { error: `ลดได้ไม่เกิน ${have} คะแนน (คงเหลือของลูกค้า)` }
    const e = spendPoints(c, -n, label)
    if (!e) return { error: 'ตัดคะแนนไม่ได้' }
    Object.assign(e, { adjust: true, by: session.role })
  }
  return { ok: true, balance: customerPoints(c) }
}

function refundPoints(c, entryId, reason) {
  const e = c.ledger.find((x) => x.id === entryId)
  if (!e || e.refunded) return
  returnPoints(c.ledger, e.takes)
  e.refunded = true
  c.ledger.push({ id: uid('pt'), at: now(), delta: -e.delta, reason, orderId: e.orderId, refund: true })
}

function newCoupon(c, data) {
  const cp = { id: uid('cp'), customerId: c.id, status: 'pending', createdAt: now(), expiresAt: addDays(today(), db.loyalty.couponExpireDays), ...data }
  db.coupons.unshift(cp)
  return cp
}

export const customerCoupons = (c) => db.coupons.filter((x) => x.customerId === c?.id)
export const usableDiscountCoupons = (c) => customerCoupons(c).filter((x) => x.type === 'discount' && couponUsable(x, today()))

// ใช้/ยกเลิกใช้แต้มกับออร์เดอร์ผ่านเซิร์ฟเวอร์แบบอะตอมิก (ยกเลิกเฉพาะส่วนลดเดิมของออร์เดอร์ค้าง · การใช้คะแนนลดราคาใหม่ถูกถอดแล้ว) (กันใช้แต้มซ้ำจากสองเครื่อง) · ไม่มีตัวเรียก (โหมดจำลอง) = ใช้ฟังก์ชันในเครื่องเดิม
// แปลงคะแนนที่ใช้ได้ทั้งหมดเป็นคูปองใบเดียว: มูลค่าเท่ายอดคะแนน · ใช้ครั้งเดียวทั้งใบ · หมดอายุ 30 วันนับจากวันแปลง
// โหมดเซิร์ฟเวอร์ใช้ RPC punpang_convert_points_to_coupon (ตัดคะแนนกับสร้างคูปองในธุรกรรมเดียว) · โหมดจำลองทำในเครื่อง
const CONVERT_MSG = { no_points: 'ไม่มีคะแนนที่ใช้ได้ให้แปลง', no_customer: 'ไม่พบลูกค้า', forbidden: 'ไม่มีสิทธิ์แปลงคะแนน' }
export const CONVERT_DAYS = 30
export async function convertPointsRemote(customerId) {
  if (!can('adjustPoints')) return { error: CONVERT_MSG.forbidden }
  const c = findCustomer(customerId)
  if (!c || c.deleted) return { error: CONVERT_MSG.no_customer }
  if (pointsHook.call) {
    const r = await pointsHook.call('punpang_convert_points_to_coupon', { p_customer: c.id }, { customer: c.id })
    if (r.error) return { error: CONVERT_MSG[r.error] || r.error }
    return { ok: true, points: r.points, amount: r.amount }
  }
  const plan = conversionPlan(c.ledger, today(), db.loyalty.pointValue)
  if (!plan) return { error: CONVERT_MSG.no_points }
  const takes = takePoints(c.ledger, plan.points, today())
  c.ledger.push({ id: uid('pt'), at: now(), delta: -plan.points, reason: 'แปลงเป็นคูปอง', orderId: null, takes })
  const cp = newCoupon(c, { type: 'discount', mode: 'fixed', amount: plan.amount, minSpend: 0, pct: 0, cap: 0, productId: '', productName: '', name: `คูปองแปลงคะแนน ${plan.points} คะแนน`, source: 'convert', points: plan.points, expiresAt: addDays(today(), CONVERT_DAYS) })
  return { ok: true, points: plan.points, amount: plan.amount, couponId: cp.id }
}

export const pointsHook = { call: null }
const PTS_MSG = {
  insufficient: 'คะแนนไม่พอ (อาจถูกใช้ไปจากอีกเครื่อง) กรุณารีเฟรช', already_used: 'ออร์เดอร์นี้ใช้คะแนนไปแล้ว', bad_status: 'ออร์เดอร์นี้ใช้คะแนนไม่ได้',
  no_order: 'ไม่พบออร์เดอร์บนเซิร์ฟเวอร์ (ยังไม่ซิงก์)', no_customer: 'ไม่พบลูกค้า', invalid: 'ข้อมูลไม่ถูกต้อง', none: 'ออร์เดอร์นี้ไม่ได้ใช้คะแนน',
  forbidden: 'ไม่มีสิทธิ์ทำรายการนี้', exceeds_total: 'ส่วนลดจากคะแนนต้องไม่เกินยอดของออร์เดอร์', not_delivered: 'ออร์เดอร์นี้ยังไม่ส่งมอบ ให้คะแนนไม่ได้',
}
// opts = { notify, sms } จากกล่องติ๊กในโมดัลยืนยัน · แจ้งลูกค้าหลังทำรายการสำเร็จเท่านั้น
// ยอดคงค้างในข้อความคิดส่วนลดคะแนนแล้ว (ส่งสถานะที่คาดหลังทำรายการ ไม่รอการซิงก์)
// ถอดการใช้คะแนนลดราคาแล้ว (1 คะแนน = 1 บาท ใช้ผ่านคูปองแทน) · ฟังก์ชันนี้ปฏิเสธทุกกรณี
export async function applyPointsRemote() {
  return { error: 'ไม่ใช้คะแนนลดราคาแล้ว ให้ใช้คูปองแทน' }
}
export async function removePointsRemote(order, opts = {}) {
  if (!order.pointsUsed) return { error: PTS_MSG.none }
  const { points: n, amount } = order.pointsUsed
  if (!pointsHook.call) removePoints(order)
  else {
    if (!can('useLoyalty')) return { error: 'ไม่มีสิทธิ์ใช้คะแนน' }
    const r = await pointsHook.call('punpang_remove_points', { p_order: order.id }, { order: order.id, customer: order.customerId })
    if (r.error) return { error: PTS_MSG[r.error] || r.error }
  }
  notifyOrder('points_removed', { ...order, pointsUsed: null }, { skip: opts.notify === false, noSms: opts.sms === false, points: n, pointsAmount: amount })
  return { ok: true }
}

// แอดมินปรับแต้ม (+/−) ผ่านเซิร์ฟเวอร์แบบอะตอมิก · ไม่มีตัวเรียก (โหมดจำลอง) = ใช้ adjustPoints ในเครื่องเดิม
export async function adjustPointsRemote(customerId, delta, reason) {
  if (!pointsHook.call) return adjustPoints(customerId, delta, reason)
  if (!can('adjustPoints')) return { error: 'เฉพาะแอดมิน' }
  const n = Number(delta)
  if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 1000000) return { error: 'ใส่จำนวนคะแนนเป็นจำนวนเต็ม (ไม่เกิน 1,000,000)' }
  if (!String(reason ?? '').trim()) return { error: 'ใส่เหตุผลในการปรับคะแนน' }
  const r = await pointsHook.call('punpang_adjust_points', { p_customer: customerId, p_delta: n, p_reason: String(reason).trim() }, { customer: customerId })
  if (r.error) return { error: r.error === 'insufficient' ? `ลดได้ไม่เกิน ${r.balance ?? 0} คะแนน (คงเหลือของลูกค้า)` : r.error === 'no_reason' ? 'ใส่เหตุผลในการปรับคะแนน' : PTS_MSG[r.error] || r.error }
  return { ok: true, balance: r.balance }
}

// ย้ายคะแนนจากระบบเดิม (ทีละคน) ผ่านเซิร์ฟเวอร์ · แต้ม = แต้มเดิม × 2 × ตัวคูณสูงสุด · ยอดสะสมเท่ากับเกณฑ์สูงสุด + 1 (ได้ระดับสูงสุด)
const LEGACY_ERR = {
  already_migrated: 'ลูกค้านี้ย้ายคะแนนไปแล้ว',
  no_config: 'ยังไม่ได้ตั้งค่าระดับสมาชิก (ต้องเปิดโหมดระดับก่อน)',
  no_customer: 'ไม่พบลูกค้านี้',
  invalid: 'ใส่แต้มเดิมเป็นจำนวนเต็มบวก',
}
export async function legacyMigrateRemote(customerId, oldPoints) {
  if (!pointsHook.call) return { error: 'ย้ายคะแนนได้เมื่อเชื่อมฐานข้อมูลเท่านั้น' }
  if (!can('adjustPoints')) return { error: 'เฉพาะแอดมิน' }
  const n = Number(oldPoints)
  if (!Number.isInteger(n) || n < 1 || n > 1000000) return { error: LEGACY_ERR.invalid }
  const r = await pointsHook.call('punpang_legacy_migrate', { p_customer: customerId, p_old_points: n }, { customer: customerId })
  if (r.error) return { error: LEGACY_ERR[r.error] || r.error }
  return { ok: true, points: r.points, level: r.level }
}
// ค้นหาคะแนนเก่าด้วยเบอร์ (ค้นหาอย่างเดียว ไม่ย้าย) · คืน { points } หรือ null
export async function legacyLookupRemote(tel) {
  if (!pointsHook.call || !can('adjustPoints')) return null
  const h = await telHash(tel)
  if (!h) return null
  const r = await pointsHook.call('punpang_legacy_lookup', { p_tel_hash: h })
  const n = Number(r?.points)
  return !r?.error && Number.isFinite(n) && n > 0 ? { points: Math.floor(n) } : null
}

export function removePoints(order) {
  const c = findCustomer(order.customerId)
  if (!c || !order.pointsUsed) return
  refundPoints(c, order.pointsUsed.entryId, `คืนคะแนน ${order.code}`)
  log(order, `ยกเลิกการใช้ ${order.pointsUsed.points} คะแนน`)
  order.pointsUsed = null
}

// คิดส่วนลดคูปองทั้งชุดใหม่ตามรายการปัจจุบันของออร์เดอร์ (ทีละใบตามลำดับเหมือนตอนใช้จริง) · ใบที่ไม่เข้าเงื่อนไขแล้ว → error พร้อมชื่อใบ (ไม่แก้ข้อมูล)
function recalcCoupons(order, ids) {
  const objs = []
  for (const id of ids) {
    const cp = db.coupons.find((x) => x.id === id)
    if (!cp) return { error: 'ไม่พบคูปองในออร์เดอร์' }
    objs.push(cp)
  }
  const r = quoteCouponList({ ...order, couponsUsed: [] }, objs)
  if (r.rejected.length) return { error: `คูปอง ${r.rejected[0].coupon.name} ใช้ไม่ได้แล้ว: ${r.rejected[0].reason} · เอาคูปองออกก่อนจึงแก้รายการได้` }
  return { coupons: r.used }
}
// หลังแก้รายการของออร์เดอร์ทั่วไป: คิดส่วนลดคูปองใหม่ (แบบ % ตามยอดใหม่) · มีใบที่ใช้ไม่ได้แล้ว → คืนข้อความให้ผู้เรียกคืนรายการเดิม
function refreshCouponsAfterChange(order) {
  const ids = (order.couponsUsed || []).map((u) => u.couponId)
  if (!ids.length) return ''
  // คูปองคืนเงินที่จองกับออร์เดอร์นี้: คืนยอดจองชั่วคราวก่อนคิดใหม่ ไม่งั้นยอดคงเหลือจะถูกนับซ้ำ
  const credits = ids.map((id) => db.coupons.find((x) => x.id === id)).filter((cp) => cp && isCredit(cp))
  const oldAmount = (id) => order.couponsUsed.find((u) => u.couponId === id)?.amount ?? 0
  for (const cp of credits) releaseCredit(cp, order.id)
  const r = recalcCoupons(order, ids)
  if (r.error) {
    for (const cp of credits) holdCredit(cp, order.id, oldAmount(cp.id))
    return r.error
  }
  order.couponsUsed = order.couponsUsed.map((u) => ({ ...u, amount: r.coupons.find((x) => x.couponId === u.couponId)?.amount ?? u.amount }))
  for (const cp of credits) holdCredit(cp, order.id, order.couponsUsed.find((u) => u.couponId === cp.id).amount)
  return ''
}

// ใช้คูปองกับออร์เดอร์ · ส่วนลดคิดตามประเภทคูปอง ณ ตอนใช้ (ลดเป็นบาท / ซื้อครบ % / ซื้อสินค้า %) · ไม่เข้าเงื่อนไข = ใช้ไม่ได้
export function applyCoupon(order, couponId) {
  const cp = db.coupons.find((x) => x.id === couponId)
  if (!cp || cp.type !== 'discount' || !couponUsable(cp, today())) return false
  const q = couponQuoteOf(cp, order)
  if (!q.ok) return false
  if (isCredit(cp)) holdCredit(cp, order.id, q.amount)
  else Object.assign(cp, { status: 'used', orderId: order.id, usedAt: now(), activatedAt: null, activatedUntil: null })
  order.couponsUsed.push({ couponId, name: cp.name, amount: q.amount, ...(isCredit(cp) ? { credit: true } : {}) })
  log(order, `ใช้คูปอง ${cp.name}${isCredit(cp) ? ` ${money(q.amount)}` : ''}`)
  return true
}
// คูปองคืนเงิน: จองยอดกับออร์เดอร์ (ตัดยอดคงเหลือ · เก็บยอดที่จองไว้ตามรหัสออร์เดอร์) · ยอดหมด = used
function holdCredit(cp, orderId, amount) {
  cp.balance = round2(creditBalanceOf(cp) - amount)
  cp.holds = { ...(cp.holds || {}), [orderId]: round2((Number(cp.holds?.[orderId]) || 0) + amount) }
  if (cp.balance <= 0) cp.status = 'used'
  Object.assign(cp, { activatedAt: null, activatedUntil: null })
}
// คืนยอดที่จองกับออร์เดอร์กลับคูปองคืนเงิน
function releaseCredit(cp, orderId) {
  cp.balance = round2(creditBalanceOf(cp) + (Number(cp.holds?.[orderId]) || 0))
  const h = { ...(cp.holds || {}) }
  delete h[orderId]
  cp.holds = h
  if (cp.balance > 0 && cp.status === 'used') cp.status = 'pending'
}

// จองคูปองกับเซิร์ฟเวอร์แบบอะตอมิกก่อนใช้ (กันสองเครื่องใช้คูปองใบเดียวกับสองออร์เดอร์) · ไม่มีตัวจอง (โหมดจำลอง) = ผ่านเลย
// ผล: { ok } | { error } · เซิร์ฟเวอร์ตอบ missing (ยังไม่มีแถวในฐานข้อมูล) ถือว่าใช้ต่อในเครื่องได้เหมือนเดิม
export const couponHook = { claim: null, release: null }
const CLAIM_MSG = { used: 'คูปองใบนี้ถูกใช้ไปแล้ว (อาจจากอีกเครื่อง) กรุณารีเฟรช', expired: 'คูปองหมดอายุแล้ว', invalid: 'ใช้คูปองนี้ไม่ได้', insufficient: 'ยอดคงเหลือของคูปองไม่พอ (อาจถูกใช้จากอีกเครื่อง) กรุณารีเฟรช' }
// amount = ยอดที่จองเฉพาะคูปองคืนเงิน (ของแบบอื่นไม่ส่ง) · เซิร์ฟเวอร์จองตามยอดนี้แบบอะตอมิก
export async function claimCoupon(couponId, orderId, amount = null) {
  if (!couponHook.claim) return { ok: true }
  let r
  try { r = await couponHook.claim(String(couponId), String(orderId), amount) } catch { r = 'error' }
  if (r === 'ok' || r === 'missing') return { ok: true }
  return { error: CLAIM_MSG[r] || 'ตรวจคูปองกับเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่' }
}
export async function claimAndApplyCoupon(order, couponId, opts = {}) {
  const cp = db.coupons.find((x) => x.id === couponId)
  if (!cp || cp.type !== 'discount' || !couponUsable(cp, today())) return { error: 'ใช้คูปองนี้ไม่ได้' }
  const q = couponQuoteOf(cp, order)
  if (!q.ok) return { error: `ใช้คูปองนี้ไม่ได้: ${q.reason}` } // ตรวจเงื่อนไขก่อนจองคูปองกับเซิร์ฟเวอร์
  const c = await claimCoupon(couponId, order.id, isCredit(cp) ? q.amount : null)
  if (c.error) return c
  if (!applyCoupon(order, couponId)) return { error: 'ใช้คูปองนี้ไม่ได้' }
  notifyOrder('coupon_applied', order, { skip: opts.notify === false, noSms: opts.sms === false })
  return { ok: true }
}
// POS: จองทุกใบก่อนขาย · ใบใดไม่ผ่าน → คืนใบที่จองไปแล้วทั้งหมด (คืน { ok, claimed } เพื่อให้ผู้เรียกคืนได้ถ้าขายไม่สำเร็จ)
export const POS_CLAIM_ORDER = 'pos-pending'
// orderId = รหัสบิลที่จะขาย (ผูกการจองกับบิลจริงตั้งแต่ต้น) · amounts = { couponId: ยอดที่ใช้ } เฉพาะคูปองคืนเงิน
export async function claimPosCoupons(ids, { orderId = POS_CLAIM_ORDER, amounts = {} } = {}) {
  const claimed = []
  for (const id of ids || []) {
    const cp = db.coupons.find((x) => x.id === id)
    const credit = !!cp && isCredit(cp)
    if (credit && !(Number(amounts[id]) > 0)) { await releaseCoupons(claimed, orderId); return { error: 'คำนวณยอดคูปองคืนเงินไม่ได้ ลองใหม่' } }
    const c = await claimCoupon(id, orderId, credit ? Number(amounts[id]) : null)
    if (c.error) { await releaseCoupons(claimed, orderId); return c }
    claimed.push(id)
  }
  return { ok: true, claimed, orderId }
}
export async function releaseCoupons(ids, orderId = POS_CLAIM_ORDER) {
  if (!couponHook.release) return
  for (const id of ids || []) { try { await couponHook.release(String(id), String(orderId)) } catch { /* ข้าม */ } }
}

export function removeCoupon(order, couponId) {
  const cp = db.coupons.find((x) => x.id === couponId)
  if (cp && isCredit(cp)) releaseCredit(cp, order.id)
  else if (cp) Object.assign(cp, { status: 'pending', orderId: null, usedAt: null, activatedAt: null, activatedUntil: null })
  order.couponsUsed = order.couponsUsed.filter((x) => x.couponId !== couponId)
  log(order, `ยกเลิกการใช้คูปอง ${cp?.name || ''}`)
}

// คะแนน + สิทธิ์หมุนที่ออร์เดอร์นี้จะได้ จาก "ยอดสินค้าสุทธิ" (หลังส่วนลดทุกประเภท ไม่รวมค่าส่ง/VAT)
// โปรคะแนนพิเศษคูณรายสินค้า (ช่วงเวลานับตาม at = เวลาสร้างออร์เดอร์) · ใช้ทั้งตอนให้จริงและแสดงตัวอย่างใน POS
// mult = ตัวคูณระดับสมาชิกของบิลนี้ (1 = ไม่คูณ) · โบนัสโปรไม่รวมตัวคูณระดับ
export function pointsFor(order, at = new Date(order.createdAt || Date.now()), mult = 1) {
  const nets = itemNets(order)
  // ฐานแต้ม/สิทธิ์หมุน = ยอดสินค้าสุทธิ "ก่อน VAT" (ตรงกับข้อกำหนดข้อ 8) · VAT ใน: ยอดรวม VAT แล้วจึงหารออก · VAT นอก/ไม่มี VAT: ไม่มี VAT ในยอดอยู่แล้ว · ใช้ VAT ที่บันทึกไว้ในออร์เดอร์นั้น
  const vr = Number(order.vat?.rate) || 0
  const exVat = (n) => (vr > 0 && order.vat.mode !== 'exclusive' ? (n * 100) / (100 + vr) : n)
  let base = 0
  let weighted = 0
  order.items.forEach((it, i) => {
    if (it.noPoints) return // สินค้าไม่คำนวณแต้ม: ไม่นับแต้ม/สิทธิ์หมุน
    const cat = it.kind === 'retail' ? db.retailItems.find((r) => r.id === it.retailId)?.category || '' : 'เค้กสั่งทำ'
    const net = exVat(nets[i])
    base += net
    weighted += net * pointMultiplier({ retailId: it.retailId, category: cat }, db.pointPromos, at)
  })
  const promo = Math.floor(weighted / db.loyalty.earnPer + 1e-9)
  const points = Math.floor((weighted * mult) / db.loyalty.earnPer + 1e-9)
  return { points, bonus: promo - Math.floor(base / db.loyalty.earnPer + 1e-9), spins: Math.floor(base / db.loyalty.spinPer + 1e-9), base: round2(base) }
}
// ส่งมอบ: ได้คะแนน + สิทธิ์หมุน (ดู pointsFor)
function awardOrder(order) {
  const c = findCustomer(order.customerId)
  if (!c || order.loyalty) return
  const { points, bonus, spins, base } = pointsFor(order)
  const lot = earnPoints(c, points, `ออร์เดอร์ ${order.code}${bonus > 0 ? ' (รวมโบนัสโปรคะแนน)' : ''}`, order.id)
  c.spins += spins
  order.loyalty = { points, bonus, spins, base, lotId: lot?.id || null }
  if (points || spins) log(order, `ได้ ${points} คะแนน${bonus > 0 ? ` (โบนัสโปร +${bonus})` : ''}${spins ? ` + สิทธิ์หมุน ${spins} ครั้ง` : ''}`)
}

// ยกเลิก: คืนคะแนน/คูปองที่ใช้ และตัดคะแนน/สิทธิ์หมุนที่ได้
function undoLoyalty(order) {
  if (order.pointsUsed) { if (pointsHook.call) serverRemovePoints(order); else removePoints(order) }
  for (const u of [...order.couponsUsed]) removeCoupon(order, u.couponId)
  undoAwardRemote(order)
}
// คิวคะแนนของเครื่องนี้: การให้/ถอนแต้มทำทีละครั้ง เรียงตามลำดับที่สั่ง (ส่งมอบแล้วย้อนทันที → ถอนต้องไม่แซงการให้)
let loyaltyChain = Promise.resolve()
function loyaltyQueue(fn) {
  const run = loyaltyChain.then(fn)
  loyaltyChain = run.catch(() => {})
  return run
}
// ส่งมอบ: ให้แต้มผ่านเซิร์ฟเวอร์ (RPC punpang_award_order กันให้ซ้ำด้วย data.loyalty ของออร์เดอร์) · ไม่มีตัวเรียก/ไม่มีลูกค้า = ทำแบบเดิมในเครื่อง
// ไม่ return ผลลัพธ์ให้ผู้เรียก: ผิดพลาดจะแจ้งด้วย toast (ออร์เดอร์ยังส่งมอบอยู่)
export function awardOrderRemote(order, onAwarded = null) {
  if (!pointsHook.call) return awardOrder(order)
  if (!order.customerId || !findCustomer(order.customerId) || order.loyalty) return
  return loyaltyQueue(async () => {
    try {
      const { points, bonus, spins, base } = pointsFor(order, undefined, await memberMultFor(order))
      const r = await pointsHook.call('punpang_award_order', { p_order: order.id, p_points: points, p_bonus: bonus, p_spins: spins, p_base: base }, { order: order.id, customer: order.customerId })
      if (r.ok && r.points > 0 && onAwarded) onAwarded(r.points) // รายการลูกค้าถูกรีเฟรชแล้ว (pointsHook.call)
      if (r.error && r.error !== 'already_awarded') showToast(`ให้คะแนนออร์เดอร์ ${order.code} ไม่สำเร็จ: ${PTS_MSG[r.error] || r.error} · ย้อนสถานะแล้วส่งมอบใหม่เพื่อลองอีกครั้ง`, 10000, 'error')
      return r.ok ? Number(r.points) || 0 : 0 // คืนจำนวนแต้มที่ได้ (ใช้ทำบรรทัดคะแนนในข้อความส่งมอบ)
    } catch (e) {
      showToast(`ให้คะแนนออร์เดอร์ ${order.code} ไม่สำเร็จ: ${e?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'} · ย้อนสถานะแล้วส่งมอบใหม่เพื่อลองอีกครั้ง`, 10000, 'error')
    }
  })
}
// แจ้งคะแนนหลังปิดบิล POS (เรียกหลังเซิร์ฟเวอร์ให้แต้มแล้ว) · X = แต้มที่ได้ · Y/Z คิดจากสมุดคะแนนที่รีเฟรชแล้ว
function notifyPointsEarned(order, earned) {
  const c = findCustomer(order.customerId)
  if (!c) return
  const vars = pointsEarnedVars(c.ledger || [], toDateStr(new Date()), earned, Number(db.shop.pointsExpireDays ?? 30))
  notify('points_earned', { customer: c, vars, orderId: order.id })
}
// ส่งมอบออร์เดอร์ปกติ: รอผลการให้แต้มก่อน (ไม่เกิน DELIVERED_WAIT_MS) แล้วส่งข้อความส่งมอบฉบับเดียว · มีบรรทัดคะแนนเมื่อได้แต้ม · เกินเวลา = ส่งโดยไม่มีบรรทัดคะแนน
const DELIVERED_WAIT_MS = 8000
function notifyDelivered(order, extra) {
  const award = awardOrderRemote(order)
  if (!award || typeof award.then !== 'function') return notifyOrder('delivered', order, { ...extra, pointsEarned: 0 })
  let timer
  const wait = new Promise((resolve) => { timer = setTimeout(() => resolve(0), DELIVERED_WAIT_MS) })
  Promise.race([award.then((n) => Number(n) || 0, () => 0), wait]).then((n) => {
    clearTimeout(timer)
    notifyOrder('delivered', order, { ...extra, pointsEarned: n })
  })
}
// ตัวคูณระดับของบิลนี้: เซิร์ฟเวอร์ตัดสิน (ใช้เฉพาะเมื่อ applied = โหมดใช้จริง) · ตอบไม่ได้ = 1 (แต้มปกติ ไม่เกินเพดาน) + แจ้งเตือน
async function memberMultFor(order) {
  const { base } = pointsFor(order)
  try {
    const pv = await pointsHook.call('punpang_member_preview', { p_order: order.id, p_base: base }, { order: order.id, customer: order.customerId })
    if (!pv?.error) return pv?.applied === true && Number(pv.mult) >= 1 ? Number(pv.mult) : 1
    showToast(`ตัวคูณระดับของออร์เดอร์ ${order.code} ไม่ได้ใช้ (${PTS_MSG[pv.error] || pv.error}) · ให้แต้มปกติ`, 8000, 'error')
  } catch {
    showToast(`ตัวคูณระดับของออร์เดอร์ ${order.code} ไม่ได้ใช้ (เชื่อมต่อไม่ได้) · ให้แต้มปกติ`, 8000, 'error')
  }
  return 1
}
// สมุดแต้มผ่านเซิร์ฟเวอร์ (RPC punpang_ledger_apply): รายการหลายอย่างของลูกค้าหนึ่งคนทำในธุรกรรมเดียว · ผิดพลาดทั้งชุดไม่เกิด
const LEDGER_MSG = { lot_missing: 'ไม่พบก้อนคะแนนเดิม', lot_used: 'คะแนนที่คืนให้ถูกใช้ไปแล้ว', dup_id: 'รหัสรายการซ้ำ', no_customer: 'ไม่พบลูกค้า', invalid_op: 'ข้อมูลไม่ถูกต้อง', forbidden: 'ไม่มีสิทธิ์', cap_exceeded: 'คะแนน/สิทธิ์หมุนเกินที่ออร์เดอร์นี้ให้ได้' }
function ledgerRemote(customerId, ops, orderId = null) {
  return loyaltyQueue(async () => {
    try {
      const r = await pointsHook.call('punpang_ledger_apply', { p_customer: customerId, p_ops: ops }, { customer: customerId, order: orderId })
      if (r.error) showToast(`บันทึกคะแนนไม่สำเร็จ: ${LEDGER_MSG[r.error] || r.error} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    } catch (e) {
      showToast(`บันทึกคะแนนไม่สำเร็จ: ${e?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    }
  })
}
// คืนคะแนนที่ตัดไปตอนใช้เป็นส่วนลดของออร์เดอร์ (ฝั่งเซิร์ฟเวอร์ ตามออร์เดอร์) · ใช้ตอนยกเลิกออร์เดอร์
function serverRemovePoints(order) {
  return loyaltyQueue(async () => {
    try {
      const r = await pointsHook.call('punpang_remove_points', { p_order: order.id }, { order: order.id, customer: order.customerId })
      if (r.error && r.error !== 'none') showToast(`คืนคะแนนที่ใช้ของออร์เดอร์ ${order.code} ไม่สำเร็จ: ${PTS_MSG[r.error] || r.error} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    } catch (e) {
      showToast(`คืนคะแนนที่ใช้ของออร์เดอร์ ${order.code} ไม่สำเร็จ: ${e?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    }
  })
}

// ย้อนส่งมอบ/ยกเลิก: ถอนแต้ม/สิทธิ์หมุนผ่านเซิร์ฟเวอร์ (ซ้ำได้ปลอดภัย · ไม่มีแต้มค้างอยู่ = ไม่ทำอะไร) · ไม่มีตัวเรียก = undoAward ในเครื่อง
export function undoAwardRemote(order) {
  if (!pointsHook.call) return undoAward(order)
  if (!order.customerId || !findCustomer(order.customerId)) return
  return loyaltyQueue(async () => {
    try {
      const r = await pointsHook.call('punpang_undo_award', { p_order: order.id }, { order: order.id, customer: order.customerId })
      if (r.error) showToast(`ถอนคะแนนออร์เดอร์ ${order.code} ไม่สำเร็จ: ${PTS_MSG[r.error] || r.error} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    } catch (e) {
      showToast(`ถอนคะแนนออร์เดอร์ ${order.code} ไม่สำเร็จ: ${e?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'} · ตรวจยอดคะแนนลูกค้า`, 10000, 'error')
    }
  })
}
// ถอนคะแนน/สิทธิ์หมุนที่ให้ตอนส่งมอบ (ไม่แตะส่วนลดที่ใช้)
function undoAward(order) {
  const c = findCustomer(order.customerId)
  if (c && order.loyalty) {
    const lot = c.ledger.find((x) => x.id === order.loyalty.lotId)
    if (lot) {
      const cut = lot.remaining
      lot.remaining = 0
      if (cut) c.ledger.push({ id: uid('pt'), at: now(), delta: -cut, reason: `ตัดคะแนน ${order.code} (ยกเลิก)`, orderId: order.id })
    }
    c.spins = Math.max(0, c.spins - order.loyalty.spins)
    order.loyalty = null
  }
}

// ---------- ลิงก์ออร์เดอร์ (ดูอย่างเดียว ไม่ต้องล็อกอิน) ----------
// token สุ่ม 192 บิต เก็บเฉพาะ hash · หมดอายุตาม shop.linkPolicy · เพิกถอน/หมดอายุ = ลบแถว · ข้อความผิดพลาดเดียวกันทุกกรณี
// จำลอง: ข้อมูลอยู่ในหน่วยความจำของเบราว์เซอร์นี้ ลิงก์เปิดข้ามเครื่องไม่ได้จนกว่าจะต่อ Supabase
const linkFails = []

// ---------- มุมมองออร์เดอร์ของลูกค้า (หน้าลิงก์ + หน้าบัญชีที่ล็อกอิน ใช้ข้อมูลชุดเดียวกัน) ----------
// owner=false (ลิงก์): ปิดบางส่วนเบอร์ ไม่ส่งที่อยู่/url/รายละเอียด · owner=true (ล็อกอินเป็นเจ้าของ): เห็นเต็มของตัวเอง · ไม่มีต้นทุน/กำไร/โน้ตภายใน/ประวัติภายใน
export const CUSTOMER_PAY = { perHour: 5, slipMaxChars: 3000000, noteMax: 200 }
const pendingCustomerSum = (o) => round2(o.payments.filter((p) => p.status === 'reported' && p.customerSubmitted).reduce((x, p) => x + (Number(p.amount) || 0), 0))
const recentCustomerSubmits = (o) => o.payments.filter((p) => p.customerSubmitted && Date.now() - new Date(p.submittedAt || 0).getTime() < 3600e3).length
// เหตุผลที่ลูกค้าชำระไม่ได้ ('' = ชำระได้)
export function customerPayBlock(o) {
  if (o.status === 'cancelled') return 'ออร์เดอร์นี้ถูกยกเลิกแล้ว'
  if (o.status === 'draft') return 'ออร์เดอร์ยังไม่เปิดรับชำระ'
  const t = orderTotals(o)
  if (t.balance <= 0) return 'ชำระครบแล้ว'
  if (overduePayments(o).length) return 'เกินกำหนดชำระ กรุณากดขอขยายเวลาก่อน'
  if (t.balance - pendingCustomerSum(o) <= 0) return 'ร้านกำลังตรวจสอบสลิปที่ส่งแล้ว'
  if (recentCustomerSubmits(o) >= CUSTOMER_PAY.perHour) return 'ส่งสลิปบ่อยเกินไป กรุณารอสักครู่'
  return ''
}
// ยอดขั้นต่ำที่ลูกค้าระบุเองได้ = มัดจำขั้นต่ำ (%) ของยอดรวม ปัดขึ้น ไม่เกินยอดคงค้างที่ยังชำระได้ · 0% = ไม่มีขั้นต่ำ
const minimumPayOf = (o, total, room) => {
  const pct = Number(o._depositPercent ?? db.shop.depositPercent) || 0
  return pct > 0 ? Math.min(Math.ceil(Math.max(total, 0) * pct / 100), Math.max(room, 0)) : 0
}
export function publicOrderView(o, { owner = false } = {}) {
  const t = orderTotals(o)
  const cu = findCustomer(o.customerId)
  const alive = cu && !cu.deleted
  const rv = reviewOfOrder(o.id)
  const dv = o.fulfillment === 'delivery'
  const pays = o.payments.filter((p) => p.status !== 'cancelled').map((p) => ({
    id: p.id, status: p.status, method: p.method, paidAt: p.paidAt,
    amount: p.status === 'confirmed' ? p.amount : (p.requested ?? p.amount),
    dueAt: p.status === 'reported' ? p.dueAt || '' : '', due: dueState(p), remaining: remainingText(p),
    extension: p.status === 'reported' ? p.extension?.status || null : null,
    submitted: !!p.customerSubmitted, shopRequested: p.source !== 'customer',
  }))
  const room = Math.max(0, round2(t.balance - pendingCustomerSum(o)))
  return {
    id: o.id, code: o.code, channel: o.channel || 'web', status: o.status, createdAt: o.createdAt, pickupAt: o.pickupAt, fulfillment: o.fulfillment,
    customer: alive ? (owner ? { name: cu.name, phone: cu.phone } : { name: String(cu.name || '').trim().split(/\s+/)[0], phone: maskPhone(cu.phone) }) : null,
    delivery: dv ? { placeName: o.placeName || '', distanceKm: o.distanceKm ?? null, shippingFee: t.shipping, shipFree: o.shipPromo?.free ? o.shipPromo.name : '', ...(owner ? { address: o.address || '', mapUrl: o.mapUrl || '', detail: o.detail || '' } : {}) } : null,
    birthday: owner && o.birthday ? { ...o.birthday } : null,
    items: o.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty, unitPrice: i.unitPrice, lines: describeSelections(i, db.optionGroups), note: owner ? i.note || '' : '', workPhotos: (i.workPhotos || []).map((p) => ({ id: p.id, image: p.image, at: p.at })) })),
    photoConsent: photoStatusOf(o),
    total: t.total, hold: t.hold, payable: t.payable, paid: t.paid, balance: Math.max(t.balance, 0), discountTotal: t.discountTotal, vat: t.vat, vatRate: t.vatRate, vatMode: t.vatMode,
    refunds: o.status === 'cancelled' ? refundList(o.cancel) : [],
    returns: (o.returns || []).filter((r) => !r.cancelled).map((r) => ({ id: r.id, at: r.at, amount: r.amount, items: r.refunds.map((x) => ({ label: REFUND_METHODS[x.method] || x.method, amount: x.amount, points: x.points ?? null })) })),
    payments: pays, payDue: orderDue(o), unpaidApproved: o.status === 'order_confirmed',
    pay: { block: customerPayBlock(o), room, minimum: minimumPayOf(o, t.total, room), info: { ...(o._payInfo || db.shop.payment) }, limitPerHour: CUSTOMER_PAY.perHour },
    review: owner && rv ? { rating: rv.rating, status: rv.status } : null,
  }
}

// ออร์เดอร์ตามสิทธิ์ลูกค้า: { token } (ลิงก์ที่ยังไม่หมดอายุ) หรือ { orderId } (ล็อกอินเป็นเจ้าของ) · ไม่เจอ/ไม่มีสิทธิ์ = null (ไม่บอกเหตุผล)
export function ctxOrder(ctx) {
  if (ctx?.token != null) {
    const at = Date.now()
    while (linkFails.length && at - linkFails[0] >= 5 * 60e3) linkFails.shift()
    if (failBlocked(linkFails, at)) return null
    const token = String(ctx.token)
    const link = isTokenShape(token) ? db.orderLinks.find((l) => l.tokenHash === hashToken(token)) : null
    if (!link || link.revokedAt || !linkAlive(link, db.shop.linkPolicy, at)) { linkFails.push(at); return null }
    return findOrder(link.orderId) || null
  }
  if (ctx?.orderId) {
    const c = myCustomer()
    const o = c ? findOrder(ctx.orderId) : null
    return o && o.customerId === c.id && o.status !== 'draft' ? o : null
  }
  return null
}
// ออร์เดอร์ที่โหลดมาจากเซิร์ฟเวอร์ (ธง _remote: ลิงก์ข้ามเครื่อง/บัญชีลูกค้า) — ฝั่งลูกค้าทำรายการผ่าน Edge Function customer-order (คืน Promise)
const SLIP_OK = /^(data:image\/(png|jpe?g|webp|gif);base64,|blob:)/
// ลูกค้าแจ้งชำระเอง (ไม่ต้องรอร้านแจ้งยอด) · แนบสลิป · แอดมินยืนยันเหมือนเดิม
export function customerPay(ctx, { amount, slip, note = '', paymentId = null, txnDate = '', txnTime = '', bankCode = '', ref = '', consent = false }) {
  const o = ctxOrder(ctx)
  if (!o) return { error: LINK_ERROR }
  const block = customerPayBlock(o)
  if (block) return { error: block }
  const t = orderTotals(o)
  const room = round2(t.balance - pendingCustomerSum(o))
  const amt = round2(Number(amount))
  if (!(amt > 0)) return { error: 'กรอกยอดที่โอน' }
  if (amt > room + 1e-9) return { error: `ยอดเกินคงค้าง (ชำระได้ไม่เกิน ${money(room)})` }
  if (typeof slip !== 'string' || !SLIP_OK.test(slip)) return { error: 'แนบสลิปเป็นรูปภาพ (PNG / JPG / WEBP)' }
  if (slip.length > CUSTOMER_PAY.slipMaxChars) return { error: 'ไฟล์สลิปใหญ่เกินไป (ไม่เกิน 2 MB)' }
  const nt = String(note).trim().slice(0, CUSTOMER_PAY.noteMax)
  // วัน-เวลาที่โอน/ธนาคาร/เลขอ้างอิง: ตรวจรูปแบบและกติกาเบื้องต้นตรงนี้ · เซิร์ฟเวอร์ตรวจซ้ำและกันเลขอ้างอิงซ้ำทั้งระบบเสมอ
  const txn = checkCustomerTxn({ txnDate, txnTime, bankCode, ref, createdAt: o.createdAt })
  if (txn.error) return { error: txn.error }
  if (o._remote) return remoteOrderAction(db, ctx, 'pay', { amount: amt, slip, note: nt, paymentId, txnDate, txnTime, bankCode: txn.value.bankCode, ref: txn.value.ref, consent: consent === true }) // Promise · เซิร์ฟเวอร์บันทึก/ออกเลข PAY
  // โหมดจำลองไม่มีการอ่าน QR → ธนาคารที่กรอกต้องเลือกจากรายการ และเลขอ้างอิงที่กรอกห้ามซ้ำกับทุกออร์เดอร์
  if (txn.value.bankCode && !bankByCode(txn.value.bankCode)) return { error: PAY_MSG.bank }
  if (txn.value.ref && db.orders.some((x) => (x.id !== o.id || ['delivered', 'cancelled'].includes(o.status)) && refTaken(x.payments, txn.value.ref))) return { error: PAY_MSG.refTaken }
  const txnFields = { paidAt: txn.value.paidAt, bankCode: txn.value.bankCode || null, bankName: txn.value.bankCode ? bankByCode(txn.value.bankCode).name : null, ref: txn.value.ref, refSource: txn.value.ref ? 'typed' : '' }
  let p = null
  if (paymentId) {
    p = o.payments.find((x) => x.id === paymentId)
    if (!p || p.status !== 'reported' || (p.source === 'customer' && !p.qrRequest)) return { error: 'ไม่พบยอดที่ร้านแจ้ง' }
    if (p.customerSubmitted) return { error: 'ส่งสลิปของยอดนี้แล้ว รอร้านตรวจสอบ' }
    if (p.qrRequest && amt !== round2(Number(p.amount))) return { error: 'ยอดต้องตรงกับ QR ที่สร้างไว้' }
    if (dueState(p) === 'overdue') return { error: 'ยอดนี้เกินกำหนดชำระ กรุณากดขอขยายเวลาก่อน' }
    Object.assign(p, { amount: amt, slip, note: nt, customerSubmitted: true, submittedAt: now(), ...txnFields })
  } else {
    p = { id: uid('pay'), code: numbering.next('PAY'), requested: amt, amount: amt, method: 'โอนเงิน', slip, note: nt, dueAt: '', extension: null, status: 'reported', source: 'customer', customerSubmitted: true, submittedAt: now(), createdAt: now(), reportedBy: 'customer', confirmedBy: null, ...txnFields }
    o.payments.push(p)
  }
  log(o, `ลูกค้าแจ้งชำระ ${money(amt)} ผ่านหน้าออร์เดอร์ (รอตรวจสลิป)`, { team: false })
  if (o.status === 'awaiting_payment') o.status = 'payment_reported'
  notify('team_customer_paid', { vars: { ...orderVars(o), ยอดที่แจ้ง: money(amt) }, orderId: o.id })
  return { ok: true, paymentId: p.id }
}
// ขอ QR ชำระ (ลูกค้า): สร้างรายการแจ้งชำระใหม่ทุกครั้ง · เซิร์ฟเวอร์บันทึกให้ (โหมดจำลองบันทึกในเครื่อง)
export function customerRequestQr(ctx, amount, consent = false) {
  const o = ctxOrder(ctx)
  if (!o) return { error: LINK_ERROR }
  const block = customerPayBlock(o)
  if (block) return { error: block }
  const amt = round2(Number(amount))
  if (!(amt > 0)) return { error: 'เลือกยอดก่อนสร้าง QR' }
  if (o._remote) return remoteOrderAction(db, ctx, 'qr_request', { amount: amt, consent: consent === true }) // Promise · เซิร์ฟเวอร์บันทึก/ออกรหัส
  const t = orderTotals(o)
  const room = round2(t.balance - pendingCustomerSum(o))
  if (amt > room + 1e-9) return { error: `ยอดเกินคงค้าง (ชำระได้ไม่เกิน ${money(room)})` }
  const qrRef = uniqueQrRef(o)
  const pay = { id: uid('pay'), code: numbering.next('PAY'), requested: amt, amount: amt, method: 'โอนเงิน', slip: '', note: '', dueAt: '', extension: null, status: 'reported', source: 'customer', qrRequest: true, qrRef, customerSubmitted: false, createdAt: now(), reportedBy: 'customer', confirmedBy: null }
  o.payments.push(pay)
  log(o, `ลูกค้าขอ QR ชำระ ${money(amt)} (รอแนบสลิป)`, { team: false })
  return { ok: true, paymentId: pay.id, qrRef, amount: amt }
}
// อ่าน QR ในสลิปที่ลูกค้าแนบ (ออร์เดอร์ที่เชื่อมเซิร์ฟเวอร์) · โหมดจำลองอ่านไม่ได้ → ลูกค้ากรอกเองได้
export function customerReadSlip(ctx, slip) {
  const o = ctxOrder(ctx)
  if (!o) return { error: LINK_ERROR }
  if (typeof slip !== 'string' || !SLIP_OK.test(slip)) return { error: 'แนบสลิปเป็นรูปภาพ (PNG / JPG / WEBP)' }
  if (o._remote) return remoteReadSlip(ctx, slip) // Promise
  return { error: 'อ่านสลิปอัตโนมัติใช้ได้เมื่อเชื่อมต่อระบบออนไลน์' }
}
// ลูกค้าขอขยายเวลาชำระ (เมื่องวดเกินกำหนด)
export function customerRequestExtension(ctx, paymentId, note = '') {
  const o = ctxOrder(ctx)
  if (!o) return { error: LINK_ERROR }
  const p = o.payments.find((x) => x.id === paymentId)
  if (!p || p.source === 'customer') return { error: 'ไม่พบยอดที่ร้านแจ้ง' }
  if (o._remote) return remoteOrderAction(db, ctx, 'extend', { paymentId, note }) // Promise
  if (!requestPayExtension(o, paymentId, note)) return { error: 'ขอขยายเวลาไม่ได้ (ยังไม่เกินกำหนด หรือมีคำขอรออยู่)' }
  return { ok: true }
}
// มุมมองสำหรับหน้าลิงก์/บัญชี (รีเฟรชหลังทำรายการ)
export function customerOrderView(ctx) {
  const o = ctxOrder(ctx)
  return o ? publicOrderView(o, { owner: !!ctx.orderId }) : null
}
// ---------- ลุ้นโชคท้ายบิล (QR ท้ายใบเสร็จ POS) ----------
// ออก token ให้บิลที่ขายเสร็จแล้ว · ได้ลุ้นแยกตามโครงการที่บิลนี้เข้าเงื่อนไข (ช่วงวันเช็กจากเวลาที่ขาย) · ลุ้นได้ถึงเวลาสิ้นสุดของโครงการที่ช้าที่สุด
// เก็บเฉพาะ hash ของ token · คืน token เต็มและ URL ของ QR (ใช้ตอนพิมพ์/แสดงครั้งนี้เท่านั้น) · ไม่มีโครงการที่ได้ลุ้นจะไม่ออก QR
export async function issueLuckyToken(order) {
  const cfg = db.shop?.luckyDraw
  if (!order || order.channel !== 'pos' || order.status !== 'delivered' || !can('pos')) return null
  const byProject = luckyDrawsByProject(order, cfg, Date.now())
  const total = Object.values(byProject).reduce((s, n) => s + n, 0)
  if (total < 1) return null
  const ends = luckyProjectsOf(cfg).filter((p) => byProject[p.id]).map((p) => Date.parse(p.to))
  const token = genLuckyToken()
  db.luckyTokens.push({
    id: uid('lk'), tokenHash: await hashLuckyToken(token), orderId: order.id, orderCode: order.code, createdAt: now(),
    expiresAt: new Date(Math.max(...ends)).toISOString(), draws: byProject, spinCount: 0, spins: [],
  })
  return { token, url: luckyUrl(cfg.siteUrl, token), draws: total }
}
// ตั้งค่าลุ้นโชคท้ายบิล (เฉพาะแอดมิน): รายการโครงการ (หลายรายการได้) · URL หน้าเว็บขึ้นต้น https
// แต่ละโครงการ: ชื่อ · เปิด/ปิด · เงื่อนไข (ซื้อสินค้าที่เลือก หรือ ซื้อครบทุก X บาท) · ช่วงวัน · อายุคูปอง · รางวัลวนตามลำดับของโครงการนั้น (ไม่จำกัดจำนวน)
export function saveLuckyDraw(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมินตั้งค่าลุ้นโชคได้' }
  const siteUrl = String(d.siteUrl || LUCKY_SITE_URL).trim().replace(/\/+$/, '')
  if (!/^https:\/\/[^\s]+$/.test(siteUrl)) return { error: 'URL หน้าเว็บต้องขึ้นต้นด้วย https://' }
  const projects = (d.projects || []).map((p) => {
    const kind = p.kind === 'amount' ? 'amount' : 'items'
    const from = p.from ? new Date(p.from) : null
    const to = p.to ? new Date(p.to) : null
    const valid = from && to && !Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from
    return {
      id: String(p.id || uid('lpj')),
      name: String(p.name ?? '').trim(),
      enabled: !!p.enabled,
      kind,
      itemIds: kind === 'items' ? [...new Set((p.itemIds || []).map((x) => String(x)).filter(Boolean))] : [],
      everyBaht: kind === 'amount' ? Number(p.everyBaht) : null,
      roundDraws: kind === 'amount' ? Math.round(Number(p.roundDraws)) : null,
      prizePct: kind === 'amount' ? Number(p.prizePct) : null,
      from: valid ? from.toISOString() : '',
      to: valid ? to.toISOString() : '',
      couponDays: Math.round(Number(p.couponDays)),
      prizes: (p.prizes || []).map((x) => {
        const pk = ['discount', 'reward', 'points', 'none'].includes(x.kind) ? x.kind : 'discount'
        return {
          id: x.id || uid('lp'), kind: pk,
          name: String(x.name ?? '').trim() || (pk === 'none' ? 'ไม่ได้รางวัล' : ''),
          amount: pk === 'discount' ? Number(x.amount) || 0 : 0,
          value: pk === 'reward' ? Number(x.value) || 0 : 0,
          points: pk === 'points' ? Number(x.points) || 0 : 0,
        }
      }),
    }
  })
  const cfgErr = validateLuckyConfig({ projects, pointValue: db.loyalty.pointValue })
  if (cfgErr) return { error: cfgErr }
  db.shop.luckyDraw = { siteUrl, projects }
  return { ok: true }
}
export function orderLinkUrl(token) {
  const base = typeof location !== 'undefined' ? `${location.origin}${location.pathname}` : ''
  return `${base}#/o/${token}`
}
export function purgeOrderLinks() {
  db.orderLinks = db.orderLinks.filter((l) => !l.revokedAt && linkAlive(l, db.shop.linkPolicy))
}
export function createOrderLink(order, { system = false } = {}) {
  if (!system && !can('createOrder')) return { error: 'ไม่มีสิทธิ์สร้างลิงก์' }
  if (!order || order.status === 'draft' || order.channel === 'pos') return { error: 'ออร์เดอร์นี้สร้างลิงก์ไม่ได้' }
  purgeOrderLinks()
  const token = genToken()
  const link = { id: uid('ol'), orderId: order.id, tokenHash: hashToken(token), createdAt: now(), lastOpenedAt: null, openCount: 0, revokedAt: null }
  db.orderLinks.push(link)
  if (!system) log(order, 'สร้างลิงก์ออร์เดอร์ให้ลูกค้า')
  return { ok: true, token, url: orderLinkUrl(token), link }
}
export function orderLinksOf(orderId) {
  purgeOrderLinks()
  return db.orderLinks.filter((l) => l.orderId === orderId).map((l) => ({ id: l.id, createdAt: l.createdAt, lastOpenedAt: l.lastOpenedAt, openCount: l.openCount, expiresAt: new Date(linkExpiresAt(l, db.shop.linkPolicy)).toISOString() }))
}
export function revokeOrderLinks(order) {
  if (!can('createOrder')) return { error: 'ไม่มีสิทธิ์' }
  const n = db.orderLinks.filter((l) => l.orderId === order.id).length
  db.orderLinks = db.orderLinks.filter((l) => l.orderId !== order.id)
  if (n) log(order, `เพิกถอนลิงก์ออร์เดอร์ ${n} ลิงก์`)
  return { ok: true, count: n }
}
// รูปบนการ์ด Messenger: รูปสินค้าแรกของรายการ (https เท่านั้น) · ไม่มี = รูปหน้าร้าน (storefront) · ไม่มีอีก = ไม่ใส่รูป
const isHttps = (u) => typeof u === 'string' && /^https:\/\//i.test(u)
function cardImageOf(items) {
  for (const i of items || []) {
    const r = i.kind === 'retail' ? db.retailItems.find((x) => x.id === i.retailId) : null
    const img = (r?.images || []).find(isHttps)
    if (img) return img
  }
  return isHttps(db.storefront?.heroImage) ? db.storefront.heroImage : ''
}
const viewCardOf = (order, url) => viewCard(order, { title: `ส่งมอบแล้ว · ${orderNo(order.code)}`, subtitle: 'ขอบคุณที่อุดหนุนค่ะ', url, image: cardImageOf(order.items) })
// การ์ดปุ่ม "ดูออร์เดอร์" ทั่วไปของข้อความที่เกี่ยวกับออร์เดอร์ (บรรทัดรอง = ยอดรวม/คงค้าง)
const orderLinkCardOf = (order, url) => {
  const t = orderTotals(order)
  return viewCard(order, { title: 'ออร์เดอร์ ' + order.code, subtitle: 'ยอดรวม ' + money(t.total) + ' · ' + (t.balance > 0.004 ? 'คงค้าง ' + money(t.balance) : 'ชำระครบแล้ว'), url, image: cardImageOf(order.items) })
}
const payCardOf = (order, totals, paid, url) => payCard(order, totals, { paid, url, image: cardImageOf(order.items) })
export function sendOrderLinkToChat(order, url) {
  const chat = (order.chatId && findChat(order.chatId)) || chatFor(order.customerId)
  if (!chat) return { error: 'ลูกค้าคนนี้ยังไม่มีแชท' }
  sendChat(chat.id, 'staff', `ดูออร์เดอร์ ${orderNo(order.code)} ได้ที่ลิงก์นี้ค่ะ (ใช้ดูอย่างเดียว) ${url}`, { orderId: order.id, by: session.role, fbCard: linkCardMsg(order, url, db.shop.name, { image: cardImageOf(order.items) }) })
  return { ok: true }
}
const maskPhone = (p) => (phoneDigits(p).length >= 6 ? `xxx-xxx-${phoneDigits(p).slice(-3)}` : '')
// เปิดลิงก์: ผ่าน → คืนข้อมูลที่ตัดแล้ว (ไม่มีต้นทุน/กำไร/บันทึกภายใน/ประวัติ/ที่อยู่/เบอร์เต็ม) และเลื่อนอายุ
export function openOrderLink(token) {
  const at = Date.now()
  while (linkFails.length && at - linkFails[0] >= 5 * 60e3) linkFails.shift()
  if (failBlocked(linkFails, at)) return { error: 'ลองบ่อยเกินไป กรุณารอสักครู่', blocked: true }
  const fail = () => { linkFails.push(at); return { error: LINK_ERROR } }
  if (!isTokenShape(token)) return fail()
  const h = hashToken(token)
  const link = db.orderLinks.find((l) => l.tokenHash === h)
  if (!link) return fail()
  if (link.revokedAt || !linkAlive(link, db.shop.linkPolicy, at)) {
    db.orderLinks = db.orderLinks.filter((l) => l !== link)
    return fail()
  }
  const o = findOrder(link.orderId)
  if (!o) return fail()
  link.lastOpenedAt = new Date(at).toISOString()
  link.openCount++
  return { ok: true, order: publicOrderView(o), expiresAt: new Date(linkExpiresAt(link, db.shop.linkPolicy)).toISOString() }
}
export function saveLinkSettings({ policy, allowlist }) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  db.shop.linkPolicy = cleanPolicy(policy)
  db.shop.linkAllowlist = cleanAllowlist(allowlist)
  return { ok: true }
}

// ---------- ลิงก์ย่อ (#/s/:code) ----------
// ภายใน = path ขึ้นต้น / · ภายนอก = https เฉพาะโฮสต์ใน linkAllowlist (ตรวจซ้ำตอนคลิก)
export function saveShortLink(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const chk = checkTarget(d.target, db.shop.linkAllowlist)
  if (chk.error) return chk
  let code = String(d.code ?? '').trim().toLowerCase()
  const cur = d.id ? db.shortLinks.find((x) => x.id === d.id) : null
  // แก้ลิงก์เดิมโดยไม่เปลี่ยนรหัส ไม่ต้องตรวจรูปแบบรหัสซ้ำ (รหัสเดิมที่ยาวกว่า 10 ตัวยังใช้ได้)
  if (code && code !== cur?.code && !isCodeShape(code)) return { error: 'รหัสใช้ได้เฉพาะ a-z 0-9 และ - (3–10 ตัว)' }
  if (!code) do code = genCode() 
  while (db.shortLinks.some((x) => x.code === code))
  if (db.shortLinks.some((x) => x.code === code && x !== cur)) return { error: 'รหัสนี้ถูกใช้แล้ว' }
  const expiresAt = d.expiresAt ? new Date(`${d.expiresAt}T23:59:59`).toISOString() : null
  const row = { code, target: chk.target, kind: chk.kind, expiresAt, active: d.active !== false, note: String(d.note ?? '').trim().slice(0, 120) }
  if (cur) Object.assign(cur, row)
  else db.shortLinks.unshift({ id: uid('sl'), clicks: 0, createdAt: now(), ...row })
  return { ok: true, code }
}
export function removeShortLink(id) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  db.shortLinks = db.shortLinks.filter((x) => x.id !== id)
  return { ok: true }
}
export const shortLinkUrl = (code) => orderLinkUrl('').replace('#/o/', `#/s/${code}`)
export function resolveShortLink(code) {
  const l = db.shortLinks.find((x) => x.code === String(code ?? '').toLowerCase())
  if (!l || !l.active || (l.expiresAt && Date.now() > new Date(l.expiresAt).getTime())) return { error: 'ลิงก์ไม่ถูกต้องหรือหมดอายุ' }
  const chk = checkTarget(l.target, db.shop.linkAllowlist) // allowlist อาจถูกเอาออกหลังสร้าง
  if (chk.error) return { error: 'ลิงก์ไม่ถูกต้องหรือหมดอายุ' }
  l.clicks++
  return { ok: true, kind: chk.kind, target: chk.target }
}

// ---------- เปลี่ยนผู้ซื้อ ----------
// ดูผลก่อนยืนยัน: ส่วนลดจากคะแนน/คูปองที่ใช้ในออร์เดอร์จะถูกนำออก (คืนผู้ซื้อเดิม) → ยอดรวมเพิ่ม · ส่งมอบแล้ว: คะแนน/สิทธิ์หมุนที่ได้โอนไปผู้ซื้อใหม่
export function changeBuyerPreview(order, newId) {
  if (!order || order.status === 'cancelled') return { error: 'ออร์เดอร์ที่ยกเลิกแล้วเปลี่ยนผู้ซื้อไม่ได้' }
  const to = findCustomer(newId)
  if (!to || to.deleted || to.active === false) return { error: 'ไม่พบลูกค้า' }
  if (to.id === order.customerId) return { error: 'เป็นผู้ซื้อคนเดิมอยู่แล้ว' }
  if (!phoneValid(to.phone)) return { error: 'ลูกค้าใหม่ต้องมีเบอร์โทร' }
  const t = orderTotals(order)
  const after = orderTotals({ ...order, pointsUsed: null, couponsUsed: [] })
  return {
    ok: true, from: findCustomer(order.customerId) || null, to,
    removedPoints: order.pointsUsed?.points || 0, removedCoupons: (order.couponsUsed || []).map((x) => x.name), removedAmount: t.pointsDiscount + t.couponDiscount,
    oldTotal: t.total, newTotal: after.total, newBalance: after.balance, transfer: order.loyalty ? { points: order.loyalty.points, spins: order.loyalty.spins } : null,
  }
}
export async function changeBuyer(order, newId, reason = '') {
  if (!can('changeBuyer')) return { error: 'ไม่มีสิทธิ์เปลี่ยนผู้ซื้อ' }
  const pv = changeBuyerPreview(order, newId)
  if (pv.error) return pv
  const { from, to } = pv
  const remote = !!pointsHook.call
  if (order.pointsUsed) {
    if (remote) {
      // โหมดเซิร์ฟเวอร์: คืนคะแนนด้วย RPC เดียวกับตอนยกเลิกการใช้คะแนน (คืนเข้าสมุดของผู้ซื้อเดิมและล้าง pointsUsed ในธุรกรรมเดียว)
      // ต้องสำเร็จก่อนเปลี่ยนผู้ซื้อ มิฉะนั้นคะแนนจะไปคืนให้ผู้ซื้อใหม่ · ไม่สำเร็จ = ไม่เปลี่ยนผู้ซื้อ
      let r
      try { r = await pointsHook.call('punpang_remove_points', { p_order: order.id }, { order: order.id, customer: order.customerId }) }
      catch (e) { return { error: e?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' } }
      if (r?.error && r.error !== 'none') return { error: PTS_MSG[r.error] || r.error }
      // รีเฟรชหลังคืนคะแนนอาจแทนที่อ็อบเจกต์ของออร์เดอร์ในรายการ → ใช้อ็อบเจกต์ที่อยู่ในรายการ มิฉะนั้นการเปลี่ยนผู้ซื้อจะไม่ถูกบันทึก
      order = db.orders.find((x) => x.id === order.id) || order
      order.pointsUsed = null
    } else removePoints(order)
  }
  for (const u of [...(order.couponsUsed || [])]) removeCoupon(order, u.couponId)
  const l = order.loyalty
  if (l && from && remote) {
    const lid = l.points > 0 ? uid('pt') : null
    const cutOps = [...(l.lotId ? [{ op: 'cut', lotId: l.lotId, reason: `โอนคะแนน ${order.code} ไปผู้ซื้อใหม่`, orderId: order.id }] : []), ...(l.spins ? [{ op: 'spins', delta: -l.spins, orderId: order.id }] : [])]
    if (cutOps.length) ledgerRemote(from.id, cutOps, order.id)
    const earnOps = [...(lid ? [{ op: 'earn', id: lid, points: l.points, reason: `โอนมาจากออร์เดอร์ ${order.code}`, orderId: order.id, transfer: true }] : []), ...(l.spins ? [{ op: 'spins', delta: l.spins, orderId: order.id, transfer: true }] : [])]
    if (earnOps.length) ledgerRemote(to.id, earnOps, order.id)
    order.loyalty = { ...l, lotId: lid }
  } else if (l && from) {
    const lot = from.ledger.find((x) => x.id === l.lotId)
    if (lot) {
      const cut = lot.remaining
      lot.remaining = 0
      if (cut) from.ledger.push({ id: uid('pt'), at: now(), delta: -cut, reason: `โอนคะแนน ${order.code} ไปผู้ซื้อใหม่`, orderId: order.id })
    }
    from.spins = Math.max(0, from.spins - l.spins)
    const lot2 = earnPoints(to, l.points, `โอนมาจากออร์เดอร์ ${order.code}`, order.id)
    to.spins += l.spins
    order.loyalty = { ...l, lotId: lot2?.id || null }
  } else if (l) {
    order.loyalty = null // ไม่มีผู้ซื้อเดิมให้โอนจาก → คำนวณให้ผู้ซื้อใหม่ด้านล่าง
  }
  order.customerId = to.id
  if (order.chatId && findChat(order.chatId)?.customerId !== to.id) order.chatId = null
  log(order, `เปลี่ยนผู้ซื้อ ${from?.name || 'ไม่ระบุ'} → ${to.name}${reason ? ` (${String(reason).trim()})` : ''}${pv.removedAmount ? ` · นำส่วนลดคะแนน/คูปอง ${money(pv.removedAmount)} ออก` : ''}`)
  if (order.status === 'delivered' && !order.loyalty) awardOrderRemote(order) // บิลที่ไม่เคยมีสมาชิก
  return { ok: true, ...pv }
}

// ---------- ฝั่งลูกค้า: แลกของ / หมุนกาชา ----------
export function redeemReward(c, rewardId) {
  const rw = db.rewards.find((x) => x.id === rewardId && x.active !== false)
  if (!rw || !spendPoints(c, rw.points, `แลก ${rw.name}`)) return null
  // คูปองส่วนลด: นำไปใช้ที่ POS/ออร์เดอร์ (มีขั้นต่ำ/อายุตามที่ตั้ง) · ของรางวัล: รับที่ร้าน
  if (rw.kind === 'coupon') {
    return newCoupon(c, { type: 'discount', rewardId: rw.id, points: rw.points, name: rw.name, ...couponFieldsOf(rw), source: 'redeem', ...(Number(rw.validDays) > 0 ? { expiresAt: addDays(today(), Number(rw.validDays)) } : {}) })
  }
  return newCoupon(c, { type: 'reward', rewardId: rw.id, points: rw.points, name: rw.name, source: 'redeem' })
}

// usePoints = true ใช้คะแนนหมุน, false ใช้สิทธิ์หมุน
export function spinGacha(c, usePoints) {
  if (usePoints) {
    if (!spendPoints(c, db.loyalty.spinCost, 'หมุนกาชา')) return null
  } else {
    if (!(c.spins > 0)) return null
    c.spins -= 1
  }
  const prize = pickPrize(db.gachaPrizes)
  if (!prize) return null
  if (prize.type === 'points') earnPoints(c, Number(prize.value) || 0, `กาชา: ${prize.name}`)
  if (prize.type === 'reward') {
    const rw = db.rewards.find((x) => x.id === prize.rewardId)
    newCoupon(c, { type: 'reward', rewardId: prize.rewardId, name: rw?.name || prize.name, source: 'gacha' })
  }
  if (prize.type === 'discount') newCoupon(c, { type: 'discount', amount: Number(prize.value) || 0, name: prize.name, source: 'gacha' })
  db.spinLog.unshift({ id: uid('sp'), customerId: c.id, at: now(), prizeId: prize.id, prizeName: prize.name, via: usePoints ? 'points' : 'spin' })
  return prize
}
// โหมด Supabase (ลูกค้าที่ล็อกอินแล้ว): แลก/หมุนทำบนเซิร์ฟเวอร์ แล้วรีเฟรชข้อมูลลูกค้าในเครื่อง · ไม่ใช่โหมดนี้ให้ใช้ redeemReward/spinGacha เดิม
export const usesServerLoyalty = () => remoteCust()
export async function redeemRewardRemote(rewardId) {
  const r = await callLoyalty('redeem', { session: readSessionToken(), rewardId })
  if (r.error) return { error: r.error }
  injectBundle(db, r)
  return { ok: true, coupon: r.result?.coupon || null }
}
export async function spinGachaRemote(usePoints) {
  const r = await callLoyalty('spin', { session: readSessionToken(), usePoints: !!usePoints })
  if (r.error) return { error: r.error }
  injectBundle(db, r)
  return { ok: true, prize: r.result?.prize || null }
}

// ---------- คูปอง/ของรางวัลที่ร้าน: ลูกค้าต้องกด "ใช้ที่ร้านตอนนี้" ในระบบลูกค้าก่อน จึงจะขึ้นบน POS (ยืนยันว่าลูกค้าทำรายการเอง) ----------
// ครบเวลา (db.loyalty.activationMin นาที) โดยร้านยังไม่มอบ/ใช้ = ถือว่าใช้ไปแล้ว (lapsed ใช้ซ้ำไม่ได้)
export const phaseOfCoupon = (cp, nowIso = now()) => couponPhase(cp, today(), nowIso)
export function sweepCoupons(nowIso = now()) {
  let n = 0
  for (const cp of db.coupons) {
    if (cp.status === 'pending' && cp.activatedUntil && cp.activatedUntil <= nowIso) { Object.assign(cp, { status: 'lapsed', lapsedAt: nowIso }); n++ }
  }
  return n
}
export const activeCouponsOf = (c, nowIso = now()) => customerCoupons(c).filter((x) => phaseOfCoupon(x, nowIso) === 'active')
// POS เห็นเฉพาะที่ลูกค้ากดแสดงอยู่
export const posCoupons = (c, nowIso = now()) => activeCouponsOf(c, nowIso).filter((x) => x.type === 'discount')
export const pendingRewards = (c, nowIso = now()) => activeCouponsOf(c, nowIso).filter((x) => x.type === 'reward')
// จำนวนที่ลูกค้ามีแต่ยังไม่ได้กดแสดง (ไว้บอกพนักงานให้ลูกค้ากดเอง)
export const notShownCount = (c, nowIso = now()) => customerCoupons(c).filter((x) => phaseOfCoupon(x, nowIso) === 'pending').length
// ฝั่งลูกค้า: กด "ใช้ที่ร้านตอนนี้" (ต้องล็อกอิน · เป็นเจ้าของ · ยกเลิกไม่ได้)
export function activateCouponAtStore(couponId) {
  sweepCoupons()
  const c = myCustomer()
  const cp = db.coupons.find((x) => x.id === couponId)
  if (!c || !cp || cp.customerId !== c.id) return { error: 'ไม่พบคูปอง' }
  const ph = phaseOfCoupon(cp)
  const msg = { active: 'แสดงที่ร้านอยู่แล้ว', lapsed: 'หมดเวลาแล้ว (ถือว่าใช้ไปแล้ว)', delivered: 'ใช้/รับไปแล้ว', used: 'ใช้ไปแล้ว', refunded: 'ใช้ไม่ได้ (ร้านคืนคะแนนแล้ว)', expired: 'หมดอายุแล้ว' }[ph]
  if (msg) return { error: msg }
  const min = Math.min(120, Math.max(1, Math.round(Number(db.loyalty.activationMin) || 15)))
  const at = now()
  Object.assign(cp, { activatedAt: at, activatedUntil: new Date(Date.now() + min * 60e3).toISOString() })
  notify('team_coupon_shown', { vars: { ชื่อลูกค้า: c.name, รายการ: cp.name, นาที: String(min) } })
  return { ok: true, coupon: cp, minutes: min }
}
// POS: ตรวจก่อนขาย (กดช้าจนหมดเวลา/ไม่ใช่ของลูกค้า/ยังไม่ได้กดแสดง) · คืนข้อความผิดพลาด หรือ ''
export function posCouponProblem({ customerId, couponIds = [] }) {
  sweepCoupons()
  for (const id of couponIds) {
    const cp = db.coupons.find((x) => x.id === id)
    if (!cp || cp.type !== 'discount' || cp.customerId !== customerId) return 'คูปองไม่ถูกต้อง'
    if (phaseOfCoupon(cp) !== 'active') return `คูปอง ${cp.name} หมดเวลาแสดงแล้ว (ถือว่าใช้แล้ว) หรือลูกค้ายังไม่ได้กดใช้ที่ร้าน`
  }
  return ''
}
// POS: มอบของรางวัลที่ลูกค้ากดแสดงอยู่ (= ใช้แล้ว หายจากจอ)
export function posHandOver(customerId, couponId) {
  if (!can('useLoyalty')) return { error: 'ไม่มีสิทธิ์' }
  sweepCoupons()
  const c = findCustomer(customerId)
  const cp = db.coupons.find((x) => x.id === couponId)
  if (!c || !cp || cp.customerId !== c.id || cp.type !== 'reward') return { error: 'ไม่พบของรางวัล' }
  const ph = phaseOfCoupon(cp)
  if (ph !== 'active') return { error: { delivered: 'มอบไปแล้ว', lapsed: 'หมดเวลาแล้ว (ถือว่าใช้ไปแล้ว)', refunded: 'ร้านคืนคะแนนแล้ว', expired: 'หมดอายุแล้ว', pending: 'ลูกค้ายังไม่ได้กด "ใช้ที่ร้านตอนนี้" ในระบบลูกค้า' }[ph] || 'มอบไม่ได้' }
  markCouponDelivered(cp)
  return { ok: true, coupon: cp }
}
// หลังบ้าน: คืนคะแนนตามคูปอง/ของรางวัลที่ไม่ได้ใช้จริง (pending/active/lapsed/expired) · ต้องเหตุผล · สิทธิ์ adjustPoints
export function refundCoupon(couponId, reason, opts = {}) {
  if (!can('adjustPoints')) return { error: 'ไม่มีสิทธิ์' }
  sweepCoupons()
  const cp = db.coupons.find((x) => x.id === couponId)
  if (!cp) return { error: 'ไม่พบคูปอง' }
  if (isCredit(cp)) return { error: 'คูปองคืนเงินไม่ได้แลกด้วยคะแนน ไม่มีคะแนนให้คืน' }
  const c = findCustomer(cp.customerId)
  if (!c || c.deleted) return { error: 'ไม่พบลูกค้า' }
  if (!String(reason ?? '').trim()) return { error: 'ใส่เหตุผลที่คืนคะแนน' }
  const ph = phaseOfCoupon(cp)
  if (['delivered', 'used'].includes(ph)) return { error: 'ใช้/มอบไปแล้ว คืนคะแนนไม่ได้' }
  if (ph === 'refunded') return { error: 'คืนคะแนนไปแล้ว' }
  const pts = Number(cp.points) || (cp.rewardId && cp.source !== 'gacha' ? Number(db.rewards.find((r) => r.id === cp.rewardId)?.points) || 0 : 0)
  if (!(pts > 0)) return { error: 'ได้จากกาชา/ไม่มีคะแนนที่จ่าย ไม่มีคะแนนให้คืน' }
  const why = `คืนคะแนน ${cp.name} (${String(reason).trim().slice(0, 80)})`
  if (pointsHook.call) { if (Math.round(pts) > 0) ledgerRemote(c.id, [{ op: 'earn', id: uid('pt'), points: Math.round(pts), reason: why }]) }
  else earnPoints(c, pts, why)
  Object.assign(cp, { status: 'refunded', refundedAt: now(), refundedBy: session.role, refundReason: String(reason).trim().slice(0, 200), activatedAt: null, activatedUntil: null })
  if (opts.notify !== false) {
    const rule = db.notifyRules.find((x) => x.event === 'coupon_refunded')
    if (rule?.enabled) notify('coupon_refunded', { customer: c, vars: { ชื่อลูกค้า: c.name, รายการ: cp.name, คะแนน: String(pts) } })
  } else db.outbox.unshift({ id: uid('msg'), at: now(), event: 'coupon_refunded', channel: null, to: c.name, text: '(พนักงานเลือกไม่แจ้งลูกค้า)', orderId: null, status: 'skipped' })
  return { ok: true, points: pts }
}

// หลังบ้าน: มอบของรางวัลแล้ว
export function markCouponDelivered(cp) {
  Object.assign(cp, { status: 'delivered', deliveredAt: now(), deliveredBy: session.role })
}

// บันทึกของแลก · คูปองแบบ % / ซื้อสินค้าเก็บชื่อสินค้าไว้ด้วย (ลูกค้าเห็นเงื่อนไขได้โดยไม่ต้องดึงรายการสินค้า) · ผิดกติกา = { error }
export function saveReward(d) {
  const kind = d.kind === 'coupon' ? 'coupon' : 'item'
  if (kind === 'coupon') {
    const err = validateCouponReward(d)
    if (err) return { error: err }
  }
  const productName = db.retailItems.find((x) => x.id === String(d.productId || ''))?.name || ''
  const fields = kind === 'coupon' ? couponFieldsOf({ ...d, productName }) : couponFieldsOf({ mode: 'fixed', amount: d.amount, minSpend: d.minSpend })
  return upsert(db.rewards, 'rw', { ...d, ...fields, kind, points: Number(d.points) || 0, validDays: Number(d.validDays) || 0 })
}
export const savePrize = (d) => upsert(db.gachaPrizes, 'gp', { ...d, chance: Number(d.chance) || 0, value: Number(d.value) || 0 })
export function saveLoyaltySettings(d) {
  for (const k of Object.keys(db.loyalty)) db.loyalty[k] = Math.max(Number(d[k]) || 0, 0)
  // เวลาที่คูปองแสดงที่ร้านหลังลูกค้ากด "ใช้ที่ร้านตอนนี้" (นาที) 1–120
  db.loyalty.activationMin = Number.isFinite(Number(d.activationMin)) && d.activationMin !== '' && d.activationMin != null ? Math.min(120, Math.max(1, Math.round(Number(d.activationMin)))) : 15
}

// ตั้งค่าระดับสมาชิก: ตรวจกติกาเดียวกับเซิร์ฟเวอร์ก่อนบันทึก (ค่าไม่ถูกต้อง = ไม่บันทึก · คืนรายการข้อผิดพลาด)
export function saveMemberLevels(d) {
  const c = {
    mode: d.mode,
    levels: (d.levels || []).map((l) => ({ name: String(l?.name ?? '').trim(), min: l?.min, mult: l?.mult })),
    renewGross: d.renewGross, inactiveDays: d.inactiveDays, goldenDays: d.goldenDays, downgradeDays: d.downgradeDays, bigBill: d.bigBill,
    cakeCategories: [...new Set((d.cakeCategories || []).map((x) => String(x).trim()).filter(Boolean))].slice(0, 50),
    cakeItemIds: [...new Set((d.cakeItemIds || []).map((x) => String(x).trim()).filter(Boolean))].slice(0, 200),
  }
  const errors = memberCfgErrors(c)
  if (errors.length) return { errors }
  Object.assign(db.memberLevels, structuredClone(c))
  return { ok: true }
}

// ---------- ออร์เดอร์ตัวอย่าง ----------
function seed() {
  const o1 = createOrder({
    customerId: 'c1', pickupAt: at(1, 14), fulfillment: 'pickup', birthday: { name: 'แม่', md: at(5, 0).slice(5, 10) },
    items: [{ id: uid('i'), kind: 'custom', name: 'เค้กครีม · ช็อกโกแลต · 2 ปอนด์', qty: 1, note: 'ตามรูปตัวอย่าง', images: [],
      tiers: [{ selections: { g_size: 's2', g_sponge: 'sp2', g_filling: ['f2'], g_type: 't1', g_shape: 'sh3', g_color: 'ชมพูพาสเทล', g_topping: ['tp2'] } }],
      selections: { g_message: 'HBD แม่ 60 ปี', g_extra: ['x2'] } }],
  })
  reportPayment(o1, { amount: 600, method: 'โอนเงิน', paidAt: at(0, 9) })
  confirmPayment(o1, o1.payments[0].id)

  const o2 = createOrder({
    customerId: 'c2', pickupAt: at(1, 14, 30), fulfillment: 'delivery', address: '99/9 ซ.สุขุมวิท 50 กรุงเทพฯ', shippingFee: 120,
    items: [{ id: uid('i'), kind: 'retail', retailId: 'rt8', retailPrice: 430, sizeId: 's1', typeId: 't1', name: 'เค้กช็อกโกแลตฟัดจ์', qty: 1, note: '', images: [], selections: { g_message: 'Happy Birthday', g_diet: ['dt1'] } }],
  })
  reportPayment(o2, { amount: 540, method: 'โอนเงิน', paidAt: at(0, 10) })

  createOrder({
    customerId: 'c3', pickupAt: at(3, 10), fulfillment: 'pickup',
    items: [{ id: uid('i'), kind: 'retail', retailId: 'rt10', retailPrice: 1050, sizeId: 's2', typeId: 't3', name: 'เค้กใบเตยมะพร้าวอ่อน', qty: 3, note: '', images: [], selections: { g_extra: ['x6'] } }],
  })

  const o4 = createOrder({
    customerId: 'c1', pickupAt: at(0, 17), fulfillment: 'delivery', address: '12 ถ.พระราม 9 กรุงเทพฯ', shippingFee: 80,
    items: [{ id: uid('i'), kind: 'retail', retailId: 'rt11', retailPrice: 550, sizeId: 's1', typeId: 't2', name: 'เรดเวลเวท', qty: 1, note: '', images: [], selections: {} }],
  })
  reportPayment(o4, { amount: 530, method: 'เงินสด', paidAt: at(-1, 15) })
  confirmPayment(o4, o4.payments[0].id)
  setStatus(o4, 'preparing', 'เริ่มเตรียมสินค้า')

  createOrder({
    customerId: 'c2', pickupAt: at(5, 13), fulfillment: 'pickup',
    items: [{ id: uid('i'), kind: 'retail', retailId: 'rt9', retailPrice: 400, sizeId: 's1', typeId: 't1', name: 'เค้กส้ม', qty: 1, note: '', images: [], selections: {} }],
  }, true)
}

// คะแนนตัวอย่าง
earnPoints(db.customers[0], 120, 'คะแนนตัวอย่าง')
db.customers[0].spins = 2
const nearLot = earnPoints(db.customers[1], 40, 'คะแนนตัวอย่าง')
nearLot.expiresAt = addDays(today(), 10)

// ---------- การเชื่อมต่อ & แจ้งเตือน (จำลอง) ----------
// ทีม = Telegram · ลูกค้า = ทุกช่องทางที่มี (Facebook, SMS) ที่กฎอนุญาต + เปิดใช้ช่องทาง + ลูกค้ามีข้อมูลติดต่อ
const TEAM_OF = { order_created: 'team_new_order', payment_confirmed: 'team_payment_confirmed', cancelled: 'team_cancelled' }
// LINE: ไม่รู้ล่วงหน้าว่าผูกหรือยัง → ใช้รหัสลูกค้าเป็นที่อยู่ (เซิร์ฟเวอร์ตอบ no_line ถ้ายังไม่ผูก)
const customerAddr = (c, ch) => (ch === 'facebook' ? c?.fbPsid : ch === 'sms' ? c?.phone : ch === 'line' ? c?.id : '')
export function fillTemplate(tpl, vars) {
  return Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(v ?? ''), tpl || '')
}
// ข้อความธรรมดา (SMS/Facebook): ตัดอีโมจิและเส้นตกแต่ง แล้วยุบบรรทัดว่าง
export const plainText = (s) => String(s ?? '').replace(/[\p{Extended_Pictographic}\u200d\ufe0f━]/gu, '').replace(/[ \t]+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
// Telegram HTML: escape ค่าตัวแปรก่อนแทรกลงเทมเพลต (กัน < > & ทำข้อความเพี้ยน)
const escapeHtml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeVars = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escapeHtml(x)]))
function orderVars(order, extra = {}) {
  const c = findCustomer(order.customerId)
  const t = orderTotals(order)
  return {
    ชื่อลูกค้า: c?.name || '',
    เลขออร์เดอร์: orderNo(order.code),
    ยอดรวม: money(t.total),
    คงค้าง: money(Math.max(t.balance, 0)),
    ยอดที่แจ้ง: extra.requested != null ? money(extra.requested) : '',
    ยอดที่ชำระ: extra.paid != null ? money(extra.paid) : '',
    เหตุผล: extra.reason ?? '',
    ชำระแล้ว: money(Math.max(t.paid, 0)),
    ชำระก่อน: extra.dueAt ? dueText(extra.dueAt) : 'ไม่กำหนด',
    วันนัด: dateOnly(order.pickupAt),
    เวลานัด: timeOnly(order.pickupAt),
    ส่งมอบ: order.fulfillment === 'delivery' ? 'จัดส่ง' : 'รับ',
    ข้อความรับสินค้า: order.fulfillment === 'delivery' ? '' : `สามารถรับสินค้าได้แล้ว แต่ต้องไม่เกินเวลาร้านปิด ${db.shop.close || ''} น.`,
    เวลาปิดร้าน: db.shop.close || '',
    ข้อความขอใช้ภาพ: hasWorkPhotos(order) && photoStatusOf(order) === 'ok' ? 'ขออนุญาตนำภาพสินค้าของออร์เดอร์นี้ไปใช้เผยแพร่ หากไม่ยินยอมสามารถแจ้งได้เลยค่ะ (กดปุ่ม "ดูออร์เดอร์" แล้วเลือก "ไม่อนุญาตให้ใช้รูปเผยแพร่" หรือพิมพ์แจ้งในแชทนี้)' : '',
    ชื่อวันเกิด: order.birthday?.name || c?.name || '',
    คะแนน: extra.points != null ? String(extra.points) : '',
    ส่วนลดคะแนน: extra.pointsAmount != null ? money(extra.pointsAmount) : '',
    ข้อความคะแนน: c && extra.pointsEarned > 0 ? pointsLineOf(c.ledger || [], toDateStr(new Date()), extra.pointsEarned, Number(db.shop.pointsExpireDays ?? 30)) : '',
    ลิงก์ออร์เดอร์: '',
    // รายละเอียดครบชุดสำหรับสรุป (ว่างได้ · บรรทัดที่ว่างถูกตัดทิ้งตอนส่ง)
    เบอร์ลูกค้า: formatPhone(c?.phone || ''),
    รายการสินค้า: (order.items || []).length
      ? order.items.map((i) => `• ${i.name || 'สินค้า'} × ${i.qty || 1}${i.note ? ` (${String(i.note).trim()})` : ''} — ${money((Number(i.unitPrice) || 0) * (Number(i.qty) || 1))}`).join('\n')
      : '• -',
    บรรทัดที่อยู่: order.fulfillment === 'delivery' && order.address ? `📍 ${[order.placeName, order.address, order.detail].filter(Boolean).map((s) => String(s).trim()).join(' · ')}` : '',
    บรรทัดค่าส่ง: order.fulfillment === 'delivery' && t.shipping > 0 ? `🚚 ค่าส่ง ${money(t.shipping)}` : '',
    บรรทัดหมายเหตุ: c?.note ? `📝 หมายเหตุลูกค้า: ${String(c.note).trim()}` : '',
  }
}
function pushOut(event, channel, to, text, orderId = null, customer = null, opts = {}) {
  db.outbox.unshift({ id: uid('msg'), at: now(), event, channel, to, text, orderId, status: channel ? 'simulated' : 'no_channel' })
  const row = db.outbox[0]
  // ส่งทาง Facebook: ลงเธรดของช่องทางนั้นในศูนย์รวมแชทด้วย (สร้างออร์เดอร์ = การ์ดสรุป) · Facebook ส่งถึง Messenger จริงและอัปเดตสถานะของรายการนี้
  const chat = customer && channel === 'facebook' ? chatFor(customer.id, channel) : customer && channel === 'web' ? webChatFor(customer) : null
  if (chat) {
    const order = orderId ? findOrder(orderId) : null
    if (event === 'order_created' && order) postOrderCard(order, chat, row)
    else if (opts.card) sendChat(chat.id, 'staff', text, { orderId, by: 'ระบบ', row, fbCard: opts.card })
    else sendChat(chat.id, 'staff', text, { orderId, by: 'ระบบ', row })
  } else if (channel === 'facebook' && customer && fbHook.send) {
    row.status = 'failed'; row.error = 'ลูกค้ายังไม่มีแชท Facebook ที่ผูกไว้'
    emitStaffBell('notify_failed', { text: `${customer.name || 'ลูกค้า'}: ยังไม่มีแชท Facebook ที่ผูกไว้ แจ้งทางอื่นเอง` })
  }
  if (channel === 'sms' && customer?.phone) deliverSms(db.outbox[0], customer.phone, text, 'notify', customer.name)
  if (channel === 'telegram') deliverTg(db.outbox[0], text, 'notify', opts.parseMode || '')
  if (channel === 'line' && customer) deliverLine(db.outbox[0], customer, text)
}
// ส่ง LINE จริงผ่าน Edge Function line-push (ตั้งโดยชั้นเชื่อม Supabase) · ไม่ผูก LINE = ไม่ใช่ข้อผิดพลาด (สถานะ no_line)
export const lineHook = { send: null }
function deliverLine(row, customer, text) {
  if (!lineHook.send) return
  row.status = 'sending'
  lineHook.send(customer.id, text).then((r) => {
    if (r.ok) row.status = 'sent'
    else if (r.code === 'no_line') row.status = 'no_line'
    else { row.status = 'failed'; row.error = r.error || '' }
  }, () => { row.status = 'failed' })
}
// ส่ง SMS จริงผ่านเกตเวย์ (ตั้งโดยชั้นเชื่อม Supabase) · ไม่มีตัวส่ง = คงสถานะจำลองไว้
export const smsHook = { send: null }
function deliverSms(row, number, text, kind, who = '') {
  if (!smsHook.send) return
  row.status = 'sending'
  // คีย์กันส่งซ้ำ: ผูกกับแถวคิวเดิม ลองใหม่กี่ครั้งก็ใช้คีย์เดิม (เกตเวย์ไม่สร้างงานซ้ำ)
  row.idem ??= 'ob' + (globalThis.crypto?.randomUUID?.().replace(/-/g, '') || `${Date.now()}${Math.random().toString(36).slice(2)}`)
  // ส่งไม่สำเร็จ → เตือนพนักงานให้ตามเอง (เหมือนช่อง Facebook)
  const failed = (err = '') => {
    row.status = 'failed'
    row.error = err
    emitStaffBell('notify_failed', { text: `${who || 'ลูกค้า'}: ส่ง SMS ไม่สำเร็จ${err ? ` (${err})` : ''}` })
  }
  smsHook.send(number, text, kind, row.idem).then((r) => { if (r.ok) row.status = 'sent'; else failed(r.error || '') }, () => failed())
}
// ส่ง Telegram จริงเข้ากลุ่มทีม (Edge Function telegram-send · token/chat id เป็น secret ฝั่งเซิร์ฟเวอร์) · ไม่มีตัวส่ง = คงสถานะจำลองไว้
export const tgHook = { send: null }
function deliverTg(row, text, kind, parseMode = '') {
  if (!tgHook.send) return
  row.status = 'sending'
  tgHook.send(text, kind, parseMode).then((r) => { row.status = r.ok ? 'sent' : 'failed'; if (!r.ok) row.error = r.error || '' }, () => { row.status = 'failed' })
}
// QR พร้อมเพย์ของยอดที่แจ้งชำระ → แชท Facebook ของลูกค้า (ตามช่องทางที่ข้อความแจ้งชำระใช้จริง) · ไม่มีบัญชีพร้อมเพย์/ไม่มีแชท/โหมดจำลอง = ข้าม
// การเปลี่ยนแปลงออร์เดอร์ → ทีม (Telegram) · บิลหน้าร้าน (POS) ไม่แจ้ง ตามกฎเดิม · ไม่มีตัวส่ง/ปิดช่อง = ข้าม
function notifyOrderChange(order, text) {
  if (order.channel === 'pos' || !tgHook.send || !db.integrations.telegram.enabled) return
  const c = findCustomer(order.customerId)
  const t = orderTotals(order)
  const who = db.users.find((x) => x.id === session.userId)?.name || ''
  const body = [
    `🔄 <b>อัปเดตออร์เดอร์ ${escapeHtml(order.code)}</b>`,
    '━━━━━━━━━━━━━━',
    `📝 ${escapeHtml(text)}`,
    `👤 <b>${escapeHtml(c?.name || '-')}</b>${c?.phone ? ` · <code>${escapeHtml(formatPhone(c.phone))}</code>` : ''}`,
    `📅 นัด${order.fulfillment === 'delivery' ? 'จัดส่ง' : 'รับที่ร้าน'} ${escapeHtml(dateOnly(order.pickupAt))} เวลา ${escapeHtml(timeOnly(order.pickupAt))}`,
    `💰 ยอดรวม <b>${escapeHtml(money(t.total))}</b> · ⏳ คงค้าง <b>${escapeHtml(money(Math.max(t.balance, 0)))}</b>`,
    `📌 สถานะ: ${escapeHtml(STATUS[order.status]?.label || order.status)}`,
    `🕒 ${escapeHtml(dateOnly(now()))} ${escapeHtml(timeOnly(now()))}${who ? ` · โดย ${escapeHtml(who)}` : ''}`,
  ].join('\n')
  pushOut('order_change', 'telegram', 'กลุ่มทีม', body, order.id, null, { parseMode: 'HTML' })
}
// ---------- กระดิ่งแจ้งเตือนในแอป ----------
function bellPush(item) {
  db.bell.unshift({ id: uid('bl'), at: now(), ...item })
  if (db.bell.length > BELL_MAX) db.bell.length = BELL_MAX
}
// เรียกที่ต้น notify() — ไม่ขึ้นกับกฎ/ช่องทางเปิดปิด
function emitBell(event, { customer = null, vars = {}, orderId = null } = {}) {
  const ev = NOTIFY_EVENTS[event]
  if (!ev) return
  if (ev.audience === 'team') {
    const d = BELL_STAFF[event]
    if (!d) return
    bellPush({ audience: 'staff', event, title: d.title, text: bellText(event, vars), orderId, readBy: [] })
    return
  }
  const d = BELL_CUSTOMER[event]
  if (!d || !customer || customer.deleted) return
  if (d.marketing && !marketingAllowed(customer)) return
  bellPush({ audience: 'customer', customerId: customer.id, event, title: d.title, text: bellText(event, vars), orderId, read: false })
}
// แชท/คำขอระบบที่ไม่ผ่าน notify()
function emitStaffBell(event, { text = '', chatId = null, orderId = null } = {}) {
  const d = BELL_STAFF[event]
  if (!d) return
  bellPush({ audience: 'staff', event, title: d.title, text, chatId, orderId, readBy: [] })
}
// ข้อความแชทใหม่จากลูกค้า: ยุบรายการที่ยังไม่มีใครอ่านของแชทเดียวกันเป็นรายการเดียว
function emitChatBell(chat, text) {
  const t = `${chat.profileName || 'ลูกค้า'}: ${String(text).slice(0, 60)}`
  const old = db.bell.find((i) => i.audience === 'staff' && i.event === 'chat_inbound' && i.chatId === chat.id && !i.readBy.length)
  if (old) {
    old.count = (old.count || 1) + 1
    old.text = `${t}${old.count > 1 ? ` (+${old.count - 1})` : ''}`
    old.at = now()
    db.bell.splice(db.bell.indexOf(old), 1)
    db.bell.unshift(old)
    return
  }
  emitStaffBell('chat_inbound', { text: t, chatId: chat.id })
}
// รายการของผู้ใช้ปัจจุบัน: audience 'staff' = ตามสิทธิ์ของ session · 'customer' = ของลูกค้าที่ล็อกอิน
export function bellFeed(audience = 'staff') {
  if (audience === 'customer') return visibleToCustomer(db.bell, customerSession.customerId)
  return visibleToStaff(db.bell, can, IS_STAFF_APP)
}
export const bellIsRead = (item, audience = 'staff') => (audience === 'customer' ? !!item.read : isReadStaff(item, session.userId))
export function bellUnreadCount(audience = 'staff') {
  return audience === 'customer' ? unreadCustomer(db.bell, customerSession.customerId) : unreadStaff(db.bell, session.userId, can, IS_STAFF_APP)
}
export function bellMarkRead(id, audience = 'staff') {
  const i = db.bell.find((x) => x.id === id)
  if (!i) return
  if (audience === 'customer') {
    if (i.audience === 'customer' && i.customerId === customerSession.customerId) i.read = true
  } else if (i.audience === 'staff' && !i.readBy.includes(session.userId)) i.readBy.push(session.userId)
}
export function bellMarkUnread(id, audience = 'staff') {
  const i = db.bell.find((x) => x.id === id)
  if (!i) return
  if (audience === 'customer') {
    if (i.audience === 'customer' && i.customerId === customerSession.customerId) i.read = false
  } else if (i.audience === 'staff') i.readBy = i.readBy.filter((u) => u !== session.userId)
}
export function bellMarkAll(audience = 'staff') {
  for (const i of bellFeed(audience)) bellMarkRead(i.id, audience)
}
// ช่องทางที่อนุญาตต่อ event: ออร์เดอร์ > ลูกค้า > ระบบ (กฎของ event) · คีย์ที่ไม่ได้ตั้ง = สืบทอดระดับถัดไป
// คืน { facebook, sms } (true=อนุญาต) และ src = ระดับที่ตัดสินแต่ละช่อง ('order' | 'customer' | 'system')
export function effectiveChannels(rule, customer = null, order = null) {
  const out = {}, src = {}
  for (const k of CUSTOMER_CHANNEL_ORDER) {
    const o = order?.notifyChannels?.[k], c = customer?.notifyChannels?.[k]
    if (typeof o === 'boolean') { out[k] = o; src[k] = 'order' } else if (typeof c === 'boolean') { out[k] = c; src[k] = 'customer' } else { out[k] = !!rule?.channels?.includes(k); src[k] = 'system' }
  }
  return { ...out, src }
}
// ตั้งช่องทางของออร์เดอร์/ลูกค้า: value = true/false หรือ null (ตามระดับถัดไป) · 
function setNotifyCh(target, ch, value) {
  const cur = { ...(target.notifyChannels || {}) }
  if (typeof value === 'boolean') cur[ch] = value; else delete cur[ch]
  target.notifyChannels = cur // เก็บ {} ได้ (ฟอร์มบันทึกด้วยการ merge จึงต้องมีคีย์เสมอ เพื่อให้ "ตามเดิม" ล้างค่าเก่าได้)
}
export const setOrderNotifyChannel = (order, ch, value) => setNotifyCh(order, ch, value)
export const setCustomerNotifyChannel = (customer, ch, value) => setNotifyCh(customer, ch, value)
// ส่งตามกฎของ event (คืนจำนวนข้อความที่เข้าคิว)
// ตัดป้ายลิงก์ที่เหลือท้ายข้อความ (เช่น "ดูออร์เดอร์:") เมื่อช่องนั้นใช้ปุ่มแทน
const stripLinkLabel = (s) => String(s).replace(/\s*(ดูออร์เดอร์|ดู\/ชำระที่|ชำระที่|ดูได้ที่)\s*:?\s*$/, '').trim()
const hasWebAccount = (customer) => !!customer && (db.customerAccounts.some((a) => a.customerId === customer.id) || !!chatFor(customer.id, 'web'))
// การ์ดของ event ที่ส่งเข้าแชทเว็บ: การชำระเงินต้องมียอดของงวดที่แจ้ง (ไม่มียอด = ไม่แสดงการ์ด)
function webCardOf(card, order, url) {
  if (!card) return null
  if (card.kind === 'payreq') {
    const p = (order?.payments || []).find((x) => x.id === card.paymentId)
    return { kind: 'payreq', title: 'แจ้งยอดชำระ', subtitle: p ? `ยอด ${money(p.amount)} บาท` : '', ...(url ? { url, pay: true } : {}) }
  }
  return card
}
// แชทเว็บของลูกค้า: ใช้แชทเดิม หรือสร้างใหม่ (ลูกค้ามีบัญชีแต่ยังไม่เคยคุยในแชท)
function webChatFor(customer) {
  const existing = chatFor(customer.id, 'web')
  if (existing) return existing
  const c = { id: uid('ch'), channel: 'web', externalId: customer.id, customerId: customer.id, profileName: customer.name || 'ลูกค้า', messages: [], unreadStaff: 0, lastInboundAt: null, updatedAt: now(), pendingAsk: null }
  db.chats.unshift(c)
  return c
}

export function notify(event, { customer = null, vars = {}, orderId = null, noSms = false, card = null } = {}) {
  emitBell(event, { customer, vars, orderId })
  const r = db.notifyRules.find((x) => x.event === event)
  const ev = NOTIFY_EVENTS[event]
  if (!r || !r.enabled || !ev) return 0
  // ข้อความถึงลูกค้าที่เกี่ยวกับออร์เดอร์ (ไม่ใช่การตลาด) ต้องมีลิงก์ดูออร์เดอร์เสมอ · เทมเพลตไม่มีลิงก์ → ต่อท้ายเป็นบรรทัด "ดูออร์เดอร์: <ลิงก์>"
  const order = orderId ? findOrder(orderId) : null
  const orderMsg = ev.audience === 'customer' && !ev.marketing && !!order && order.channel !== 'pos'
  const url = vars.ลิงก์ออร์เดอร์ || (orderMsg ? createOrderLink(order, { system: true }).url || '' : '')
  // เทมเพลตตามแพลตฟอร์ม: r.channelTemplates[ช่อง] ถ้ามี · ไม่มี = เทมเพลตหลัก (ทั่วไป)
  const renderFor = (chKey, v, link = url) => {
    const tpl = channelTplOf(r, chKey)
    // ลิงก์เป็นข้อความเฉพาะ SMS และทีม (Telegram) · ช่องทางอื่นแสดงเป็นปุ่มด้านล่างของการ์ด
    const withLink = chKey === 'sms' || chKey === 'telegram'
    // บรรทัดที่กลายเป็นว่างเพราะตัวแปรว่าง → ตัดทิ้ง · บรรทัดว่างที่เขียนไว้ในเทมเพลต (แบ่งหมวด) → คงไว้ แต่ไม่เกิน 1 บรรทัด
    const lines = tpl.split('\n')
    const body = lines.map((ln) => fillTemplate(ln, { ...v, ลิงก์ออร์เดอร์: withLink ? link : '' })).filter((ln, i) => ln.trim() !== '' || lines[i].trim() === '').join('\n').replace(/\n{3,}/g, '\n\n').trim()
    if (!withLink) return { tpl, text: stripLinkLabel(body) }
    return { tpl, text: link && !tpl.includes('{ลิงก์ออร์เดอร์}') ? `${body}\nดูออร์เดอร์: ${link}` : body }
  }
  if (ev.audience === 'team') {
    if (!r.channels.includes('telegram') || !db.integrations.telegram.enabled) return 0
    // ทีม (Telegram) ส่งแบบ HTML: ค่าทุกตัวต้อง escape ก่อน
    const { text } = renderFor('telegram', escapeVars(vars), escapeHtml(url))
    pushOut(event, 'telegram', 'กลุ่มทีม', text, orderId, null, { parseMode: 'HTML' })
    return 1
  }
  if (ev.marketing && customer && !marketingAllowed(customer)) return 0
  // ส่งทุกช่องทางที่ลูกค้ามี (ตามกฎ + ช่องทางเปิดใช้ + มีข้อมูลติดต่อ) ไม่หยุดที่ช่องแรก · ข้อความการตลาดส่งช่องแรกช่องเดียว (เหมือนเดิม)
  // ทุกออเดอร์: เว็บ/แอป (มีบัญชีหรือแชทเว็บ) → Facebook (ถ้าร้านเปิดไว้) → SMS · ตามกติกาของ event
  const allowed = effectiveChannels(r, customer, order)
  const targets = customerTargets({
    order: CUSTOMER_CHANNEL_ORDER,
    allowed,
    integrations: { ...db.integrations, web: { enabled: true } },
    addressOf: (k) => (k === 'web' ? (hasWebAccount(customer) ? String(customer.id) : '') : customerAddr(customer, k)),
    noSms,
    marketing: !!ev.marketing,
  })
  // ไม่มีช่องทางไหนส่งได้ → บันทึกคิวไว้โดยไม่มีช่องทาง (เหมือนเดิม)
  if (!targets.length) {
    pushOut(event, null, customer?.name || '-', renderFor('web', vars).text, orderId, customer, {})
    return 1
  }
  // ข้อความของแต่ละช่อง (เทมเพลตตามแพลตฟอร์ม) · SMS/Facebook เป็นข้อความธรรมดา (ตัดอีโมจิ)
  const plainFor = (chKey, s) => (chKey === 'sms' || chKey === 'facebook' ? plainText(s) : s)
  for (const ch of targets) {
    const to = `${channelLabel(ch)}: ${customer?.name || ''}${ch === 'sms' ? ` (${formatPhone(customer.phone)})` : ''}`
    // Facebook/เว็บ: การ์ดปุ่ม "ดูออร์เดอร์" ด้านล่าง (card ที่ส่งมา หรือการ์ดลิงก์ที่สร้างให้) · SMS: ข้อความที่มีลิงก์
    const buttonCard = ch === 'facebook' ? (card || (orderMsg && url ? orderLinkCardOf(order, url) : null))
      : ch === 'web' ? webCardOf(card || (orderMsg && url ? orderLinkCardOf(order, url) : null), order, url) : null
    const main = renderFor(ch, vars)
    const text = plainFor(ch, main.text)
    pushOut(event, ch, to, text, orderId, customer, buttonCard ? { card: { text, card: buttonCard } } : {})
  }
  return targets.length
}
// เหตุการณ์ของออร์เดอร์ → ลูกค้า + ทีม (ถ้ามีคู่ของทีม)
export function notifyOrder(event, order, extra = {}) {
  if (order.status === 'draft') return // ร่างยังไม่ส่งถึงลูกค้า
  // บิลหน้าร้านก็แจ้งลูกค้าตามช่องทางที่มี (ไม่สนใจว่าทำรายการจากช่องทางไหน)
  // สรุปออร์เดอร์ให้ลูกค้าย้ายไปอยู่ในข้อความแจ้งชำระ (พร้อมวัน-เวลาชำระ) → ตอนสร้างออร์เดอร์ส่งให้ทีมอย่างเดียว
  if (event === 'order_created') {
    if (TEAM_OF[event]) notify(TEAM_OF[event], { vars: orderVars(order, extra), orderId: order.id })
    return
  }
  const vars = orderVars(order, extra)
  // พนักงานติ๊ก "ไม่แจ้งลูกค้า": ไม่ส่งหาลูกค้า (ทีมยังได้รับตามปกติ) · บันทึกไว้ในคิวว่าถูกข้าม เพื่อไล่ตรวจย้อนหลังได้
  if (extra.skip) {
    const r0 = db.notifyRules.find((x) => x.event === event)
    if (r0?.enabled && NOTIFY_EVENTS[event]?.audience === 'customer') db.outbox.unshift({ id: uid('msg'), at: now(), event, channel: null, to: findCustomer(order.customerId)?.name || '-', text: '(พนักงานเลือกไม่แจ้งลูกค้า)', orderId: order.id, status: 'skipped' })
    if (TEAM_OF[event]) notify(TEAM_OF[event], { vars, orderId: order.id })
    return
  }
  const rule = db.notifyRules.find((x) => x.event === event)
  // ลิงก์ดูออร์เดอร์ของทุกข้อความลูกค้าที่เกี่ยวกับออร์เดอร์ (ออร์เดอร์ร่าง/POS สร้างลิงก์ไม่ได้)
  const url = rule?.enabled && NOTIFY_EVENTS[event]?.audience === 'customer' && !NOTIFY_EVENTS[event]?.marketing ? createOrderLink(order, { system: true }).url || '' : ''
  vars.ลิงก์ออร์เดอร์ = url
  const customer = findCustomer(order.customerId)
  const card = event === 'payment_confirmed' ? payCardOf(order, orderTotals(order), extra.paid, url) : event === 'delivered' ? viewCardOf(order, url) : event === 'payment_requested' && extra.paymentId ? { kind: 'payreq', title: 'แจ้งยอดชำระ', paymentId: extra.paymentId } : null
  notify(event, { customer, vars, orderId: order.id, noSms: !!extra.noSms, card })
  if (TEAM_OF[event]) notify(TEAM_OF[event], { vars, orderId: order.id })
}
// เตือนลูกค้าที่เคยถูกแจ้งชำระแต่ยังไม่ชำระเลย เมื่อออร์เดอร์เป็นของพรุ่งนี้ ตั้งแต่เวลา payReminderTime (ครั้งเดียวต่อออร์เดอร์)
function payReminder(o, nowD, once) {
  if (['draft', 'cancelled', 'delivered', 'order_confirmed'].includes(o.status)) return
  const hm = `${pad(nowD.getHours())}:${pad(nowD.getMinutes())}`
  if (hm < db.shop.payReminderTime) return
  const tmr = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + 1)
  const tmrStr = toDateStr(tmr)
  if (String(o.pickupAt).slice(0, 10) !== tmrStr) return
  const asked = o.payments.filter((p) => p.source !== 'customer')
  if (!asked.some((p) => p.status === 'reported')) return // ยังไม่เคยแจ้งชำระ (ไม่มีงวดที่แจ้งไว้)
  if (o.payments.some((p) => p.status === 'confirmed') || orderTotals(o).paid > 0) return // มีการชำระแล้ว
  if (o.payments.some((p) => p.status === 'reported' && (p.slip || p.source === 'customer'))) return // ลูกค้าแจ้งโอนแล้ว รอตรวจ
  if (orderTotals(o).balance <= 0) return
  const open = asked.filter((p) => p.status === 'reported').sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))[0]
  once(`payrem|${o.id}|${tmrStr}`, () => { notifyOrder('payment_reminder', o, { dueAt: open?.dueAt || '' }); return 1 })
}
// จำลองรอบตรวจตามเวลา (ของจริงใช้ cron): งานใกล้เวลา, วันเกิด, คะแนนใกล้หมดอายุ (ตามที่ร้านตั้งไว้) · ส่งครั้งเดียวต่อ key
// ตัวตรวจตามเวลาจากโมดูลอื่น (เช่นบัญชี) ลงทะเบียนที่นี่ — store ไม่ import โมดูลเหล่านั้นเพื่อกัน import วน
export const scheduledHooks = []
export function runScheduledChecks() {
  let n = 0
  const nowMs = Date.now()
  // server = true → เซิร์ฟเวอร์ (Edge Function scheduled) ส่งเตือนลูกค้าและทีมแล้ว แอปข้ามส่วนนั้น (บัญชีและคูปองยังทำในแอป)
  const serverRuns = db.scheduled?.server === true
  const dueHours = Number(db.shop.dueSoonHours ?? 2)
  const pointsDays = Number(db.shop.pointsExpireDays ?? 30)
  const once = (key, fn) => {
    if (db.notifySent.includes(key)) return
    db.notifySent.push(key)
    n += fn()
  }
  for (const o of serverRuns ? [] : db.orders) {
    if (['draft', 'delivered', 'cancelled'].includes(o.status)) continue
    for (const p of overduePayments(o, new Date(nowMs))) once(`overdue|${p.id}|${p.dueAt}`, () => notify('team_pay_overdue', { vars: { ...orderVars(o), ชำระก่อน: dueText(p.dueAt) }, orderId: o.id }))
    payReminder(o, new Date(nowMs), once)
    const toDue = dueAt(o).getTime() - nowMs
    if (isDueSoonEligible(o) && toDue <= dueHours * 3600e3) once(`due|${o.id}`, () => notify('team_due_soon', { vars: { ...orderVars(o), ชั่วโมง: String(dueHours) }, orderId: o.id }))
  }
  for (const b of serverRuns ? [] : upcomingBirthdays()) {
    const c = findCustomer(b.customerId)
    once(`bd|${b.customerId}|${b.name}|${b.md}|${b.year}`, () => notify('birthday', { customer: c, vars: { ...orderVars(b.order), ชื่อวันเกิด: b.name || c?.name || '' }, orderId: b.order.id }))
  }
  const today = toDateStr(new Date())
  sweepCoupons()
  for (const h of scheduledHooks) n += h(once, today) || 0
  for (const c of serverRuns ? [] : db.customers) {
    const soon = expiringSoon(c.ledger || [], today, pointsDays)
    if (soon?.points > 0) once(`pts|${c.id}|${soon.date}`, () => notify('points_expiring', { customer: c, vars: { ชื่อลูกค้า: c.name, คะแนน: String(soon.points) } }))
  }
  return n
}
export const saveNotifyRule = (event, d) => {
  const r = db.notifyRules.find((x) => x.event === event)
  if (r) Object.assign(r, { channels: [...d.channels], template: d.template.trim(), enabled: d.enabled !== false })
}
export const clearOutbox = () => db.outbox.splice(0)

// ---------- ศูนย์รวมแชท Facebook (จำลอง: ของจริงรับผ่าน webhook ส่งผ่าน Send API) ----------
// chat: { channel: 'facebook', externalId (FB PSID), profileName, customerId (null = ยังไม่ผูก), lastInboundAt }
export const findChat = (id) => db.chats.find((c) => c.id === id)
const idField = () => 'fbPsid'
export const chatsOfCustomer = (customerId) => db.chats.filter((c) => c.customerId === customerId)
// แชทของลูกค้าในช่องทางนั้น (หรือแชทล่าสุดถ้าไม่ระบุช่องทาง)
export const chatFor = (customerId, channel = null) => db.chats.find((c) => c.customerId === customerId && (!channel || c.channel === channel)) || null
// Facebook ตอบข้อความทั่วไปได้ภายใน 24 ชม. หลังลูกค้าทักล่าสุด
export const fbWindowLeft = (chat) => (chat?.lastInboundAt ? 24 * 3600e3 - (Date.now() - new Date(chat.lastInboundAt).getTime()) : 0)
export const fbWindowOpen = (chat) => !['facebook', 'instagram'].includes(chat?.channel) || fbWindowLeft(chat) > 0
function newChat(channel, externalId, profileName) {
  const owner = db.customers.find((c) => c[idField(channel)] && c[idField(channel)] === externalId)
  const c = { id: uid('ch'), channel, externalId, profileName: profileName || 'ไม่ทราบชื่อ', customerId: owner?.id || null, messages: [], unreadStaff: 0, lastInboundAt: null, updatedAt: now(), pendingAsk: null }
  db.chats.unshift(c)
  return c
}
export function sendChat(chatId, from, text, extra = {}) {
  const c = findChat(chatId)
  const t = (text || '').trim()
  const hasImg = !!extra.attachments?.length
  if (!c || (!t && !hasImg && !['order', 'quote'].includes(extra.kind))) return null
  const at = extra.at || now()
  const m = { id: uid('cm'), from, kind: extra.kind || 'text', text: t, orderId: extra.orderId || null, quoteId: extra.quoteId || null, replyTo: extra.replyTo || null, ask: extra.ask || null, answerFor: extra.answerFor || null, filled: extra.filled || null, at, by: extra.by || (from === 'staff' ? session.role : 'ลูกค้า'), delivery: from === 'staff' ? 'simulated' : null, ...(hasImg ? { attachments: extra.attachments } : {}) }
  // การ์ดแจ้งเตือน/ลิงก์ในแชทเว็บ: เก็บข้อความและการ์ดไว้ด้วยกัน (แสดงให้ลูกค้าเป็นการ์ดอ่านอย่างเดียว)
  if (from === 'staff' && c.channel === 'web' && extra.fbCard && m.kind === 'text') {
    m.kind = 'card'
    m.card = extra.fbCard.card
    m.cardText = extra.fbCard.text || t
  }
  // สรุปออร์เดอร์ในแชทเว็บ: เก็บการ์ดแบบเดียวกับ Facebook (รายการ ยอด ลิงก์ดูออร์เดอร์) ไว้กับข้อความ
  if (from === 'staff' && c.channel === 'web' && m.kind === 'order') {
    const o = findOrder(m.orderId)
    if (o) {
      const lk = o.status !== 'draft' && o.channel !== 'pos' ? createOrderLink(o, { system: true }) : null
      const k = orderCardMsg(o, orderTotals(o), db.shop.name, { image: cardImageOf(o.items), url: lk?.url })
      m.card = k.card
      m.cardText = k.text
    }
  }
  // ใบเสนอในแชทเว็บ: เก็บการ์ดที่ลูกค้าเห็น (รายการ วันนัด ยอดรวม) ไว้กับข้อความ · ข้อมูลภายใน (ต้นทุน กำไร) ไม่ถูกเก็บ
  if (from === 'staff' && c.channel === 'web' && m.kind === 'quote') {
    const q = findQuote(m.quoteId)
    if (q) {
      const k = quoteCardMsg(q, orderTotals({ ...q.payload, payments: [], adjustment: null, couponsUsed: [] }), db.shop.name, { image: cardImageOf(q.payload?.items) })
      m.card = k.card
      m.cardText = k.text
    }
  }
  c.messages.push(m)
  c.updatedAt = at
  if (from === 'customer') {
    c.unreadStaff++
    c.lastInboundAt = at
  }
  // แชทล่าสุดขึ้นบนสุด
  db.chats.splice(db.chats.indexOf(c), 1)
  db.chats.unshift(c)
  if (from === 'staff' && (c.channel === 'facebook' || c.channel === 'instagram')) {
    if (m.kind === 'text') {
      if (extra.fbCard) deliverFb(c, m, extra.fbCard.text, extra.row, { card: extra.fbCard.card })
      else deliverFb(c, m, m.text, extra.row, hasImg ? { images: m.attachments.filter((a) => a.type === 'image' && a.path).map((a) => a.path) } : {})
    } else if (m.kind === 'order') { const o = findOrder(m.orderId); if (o) { const lk = o.status !== 'draft' && o.channel !== 'pos' ? createOrderLink(o, { system: true }) : null; const k = orderCardMsg(o, orderTotals(o), db.shop.name, { image: cardImageOf(o.items), url: lk?.url }); deliverFb(c, m, k.text, extra.row, { card: k.card }) } }
    else if (m.kind === 'quote') { const q = findQuote(m.quoteId); if (q) { const k = quoteCardMsg(q, orderTotals({ ...q.payload, payments: [], adjustment: null, couponsUsed: [] }), db.shop.name, { image: cardImageOf(q.payload?.items) }); deliverFb(c, m, k.text, extra.row, { quoteId: q.id, card: k.card }) } }
  }
  return m
}
// ส่ง Messenger จริงเมื่อพนักงาน/บอท/ระบบตอบในแชท Facebook (ผ่าน Edge Function fb-send · ตั้งโดยชั้นเชื่อม Supabase) · ไม่มีตัวส่ง = คงสถานะจำลอง
export const fbHook = { send: null }
function deliverFb(chat, m, text = m.text, row = null, opts = {}) {
  if (!fbHook.send || !m || !chat.externalId) return
  const fail = (err) => {
    m.delivery = 'failed'; m.deliveryError = err || ''
    if (row) { row.status = 'failed'; row.error = err || '' }
    // ข้อความอัตโนมัติของระบบ (แจ้งลูกค้า) ส่งไม่ถึง → เตือนพนักงานให้ตามเอง
    if (m.by === 'ระบบ') emitStaffBell('notify_failed', { text: `${chat.profileName || 'ลูกค้า'}: ส่งทาง ${chat.channel === 'instagram' ? 'Instagram' : 'Facebook'} ไม่สำเร็จ${err ? ` (${err})` : ''}`, chatId: chat.id })
  }
  if (!fbWindowOpen(chat)) return fail(`เกิน 24 ชั่วโมงหลังลูกค้าทักล่าสุด ส่งทาง ${chat.channel === 'instagram' ? 'Instagram' : 'Messenger'} ไม่ได้`)
  m.delivery = 'sending'
  if (row) row.status = 'sending'
  fbHook.send(chat.externalId, text, { ...opts, channel: chat.channel }).then((r) => {
    if (!r.ok) return fail(r.error)
    m.delivery = 'sent'
    if (row) row.status = 'sent'
  }, () => fail('เชื่อมต่อไม่ได้'))
}
// ข้อความเข้าจาก Facebook (ของจริงมาจาก webhook) · ผูกอัตโนมัติถ้า PSID ตรงกับลูกค้า
// ถ้ามีคำถามค้าง (ปุ่มถาม) ข้อความนี้ = คำตอบ → ผูกกับคำถามและกรอกลงร่างอัตโนมัติ
export function receiveMessage(channel, externalId, profileName, text, at = null) {
  const c = db.chats.find((x) => x.channel === channel && x.externalId === externalId) || newChat(channel, externalId, profileName)
  if (profileName) c.profileName = profileName
  const ask = c.pendingAsk
  const parsed = ask ? parseAnswer(ask.field, text) : null
  const m = sendChat(c.id, 'customer', text, { at, ...(ask ? { replyTo: ask.messageId, answerFor: ask.field } : {}) })
  if (m) emitChatBell(c, text)
  if (ask && parsed) {
    m.filled = applyToDraft(c.id, parsed)
    c.pendingAsk = null
  } else runBot(c, m)
  return c
}
// ข้อความจริงที่ webhook เขียนลงฐานข้อมูลแล้ว (ไม่ผ่าน receiveMessage ซึ่งเป็นของตัวจำลอง) → ทำส่วนที่เหลือแบบเดียวกัน: ตอบคำถามค้าง หรือเรียกบอท
// ผู้เรียกต้อง "จองสิทธิ์" ข้อความนี้ในฐานข้อมูลก่อน (กันหลายแท็บ/หลายพนักงานตอบซ้ำ) · ข้อความที่มีไฟล์แนบไม่ผ่านบอท (ให้พนักงานดูเอง)
export function processInbound(chatId, mid) {
  const c = findChat(chatId)
  if (!c || !['facebook', 'instagram'].includes(c.channel) || !mid) return null
  const m = c.messages[c.messages.length - 1]
  if (!m || m.from !== 'customer' || m.fbMid !== mid) return null // มีข้อความใหม่กว่าแล้ว หรือไม่ใช่ข้อความนี้
  if (m.noBot || m.attachments?.length || !String(m.text || '').trim()) return null
  const ask = c.pendingAsk
  const parsed = ask ? parseAnswer(ask.field, m.text) : null
  if (ask) { m.replyTo = ask.messageId; m.answerFor = ask.field }
  if (ask && parsed) {
    m.filled = applyToDraft(c.id, parsed)
    c.pendingAsk = null
  } else runBot(c, m)
  return m
}

// ---------- บอทตอบแชท ----------
// ทำงานเมื่อมีข้อความจากลูกค้า (Facebook): suggest = เก็บร่างให้พนักงานกดส่ง · auto = ส่งเองหลังหน่วงเวลา (Facebook ต้องอยู่ในหน้าต่าง 24 ชม.)
// ไม่แน่ใจ/เรื่องเงิน/ร้องเรียน/ยืนยันตัวตนไม่ได้ → ส่งต่อพนักงาน + แจ้ง Telegram · ข้อความลูกค้าประมวลผลในเบราว์เซอร์เท่านั้น
// Facebook: บอทฝั่งเซิร์ฟเวอร์ (fb-webhook/bot.ts) ตอบแทนแล้ว → เบราว์เซอร์ไม่ตอบซ้ำ · ช่องอื่น ๆ ยังทำงานในเบราว์เซอร์
const SERVER_BOT_CHANNELS = ['facebook', 'instagram']
const botOn = (c) => db.bot.enabled && db.bot.mode !== 'off' && !SERVER_BOT_CHANNELS.includes(c.channel) && !!db.bot.channels[c.channel] && !c.botOff
function botDeliver(c, res) {
  if (res.prefix) sendChat(c.id, 'staff', res.prefix, { by: 'บอท' }) // ข้อความแจ้งร้านปิด (ส่งก่อนคำตอบ)
  if (res.askField) askCustomer(c.id, res.askField)
  else sendChat(c.id, 'staff', res.reply, { by: 'บอท' })
  db.bot.stats.answered++
}
// ข้อความแจ้งร้านปิด: เฉพาะข้อความแรกของวัน (ของแชทนี้) ที่ทักมาตอนร้านปิด · คืน null ถ้าไม่ต้องแจ้ง
function closedNoticeFor(c, m, at = new Date()) {
  const cn = db.bot.closedNotice
  if (!cn?.enabled) return null
  const closure = isClosedNow(db.shop, at)
  if (!closure) return null
  const day = toDateStr(at)
  if (c.closedNoticeDay === day) return null
  const earlier = c.messages.some((x) => x.from === 'customer' && x.id !== m.id && toDateStr(new Date(x.at)) === day)
  if (earlier) return null
  c.closedNoticeDay = day
  const nx = nextOpen(db.shop, at)
  return fillTemplate(cn.text, { เหตุผล: closure.reason || 'ตามเวลาทำการ', เปิดอีกครั้ง: nx ? `${dateOnly(nx)} ${pad(nx.getHours())}:${pad(nx.getMinutes())} น.` : 'ตามที่ร้านแจ้ง' })
}
// ส่งเองได้เมื่อประเภทนั้นตั้งเป็นตอบเอง (ประเภทล็อกส่งเองไม่ได้) และ Facebook ยังอยู่ในหน้าต่าง 24 ชม.
const autoFor = (c, source) => !LOCKED_SOURCES.includes(source) && (db.bot.sourceModes?.[source] || db.bot.mode) === 'auto' && fbWindowOpen(c)
export function runBot(c, m) {
  if (!m || m.kind !== 'text' || !botOn(c)) return null
  const notice = closedNoticeFor(c, m)
  let auto = false // ตัดสินหลังรู้ประเภทคำตอบ (ดูด้านล่าง)
  let noticeDone = !notice
  const sendNotice = () => { if (!noticeDone) { noticeDone = true; sendChat(c.id, 'staff', notice, { by: 'บอท' }) } }
  const prefixOf = () => { if (!noticeDone && !auto) { noticeDone = true; return notice } return null }
  // ไม่มีข้อความตอบ (ส่งต่อ/ความมั่นใจต่ำ) → ยังแจ้งร้านปิดให้ลูกค้า (ส่งเอง หรือเป็นร่างให้พนักงานกดส่ง)
  const flushNotice = () => {
    if (noticeDone) return
    if (auto) sendNotice()
    else { noticeDone = true; c.botDraft = c.botDraft || { text: notice, source: 'closed', confidence: 1, reason: 'ร้านปิด — แจ้งครั้งแรกของวัน', at: now() } }
  }
  const res = botReply(String(m.text).replace(CODE_RE, ' '), { db, chat: c, draft: db.chatDrafts[c.id] || null })
  auto = autoFor(c, res.source)
  c.botDraft = null
  c.botHandoff = false
  if (res.handoff) {
    db.bot.stats.handoff++
    c.botHandoff = true
    emitStaffBell('bot_handoff', { text: `${c.profileName || 'ลูกค้า'}: ${res.reason || ''}`.trim(), chatId: c.id })
    if (db.bot.handoff.notifyTelegram && db.integrations.telegram.enabled) pushOut('bot_handoff', 'telegram', 'กลุ่มทีม', `🤖 <b>บอทส่งต่อลูกค้า</b>\n👤 <b>${escapeHtml(c.profileName || 'ลูกค้า')}</b> (${escapeHtml(c.channel)})\n💬 "${escapeHtml(String(m.text).trim())}"\n📌 เหตุผล: ${escapeHtml(res.reason || '-')}`, null, null, { parseMode: 'HTML' })
    if (res.source === 'order_unverified' || res.source === 'handoff') {
      if (auto) { sendNotice(); sendChat(c.id, 'staff', res.reply, { by: 'บอท' }) }
      else c.botDraft = { text: res.reply, source: res.source, confidence: res.confidence, reason: res.reason, handoff: true, prefix: prefixOf(), at: now() }
    }
    flushNotice()
    return res
  }
  if (res.confidence < db.bot.confidence) {
    db.bot.stats.handoff++
    c.botHandoff = true
    emitStaffBell('bot_handoff', { text: `${c.profileName || 'ลูกค้า'}: ความมั่นใจต่ำ`, chatId: c.id })
    flushNotice()
    return { ...res, handoff: true, reason: `ความมั่นใจ ${Math.round(res.confidence * 100)}% ต่ำกว่าที่ตั้งไว้` }
  }
  if (res.ruleId) {
    const r = db.bot.rules.find((x) => x.id === res.ruleId)
    if (r) r.hits = (r.hits || 0) + 1
  }
  if (res.learnedId) {
    const l = db.bot.learned.find((x) => x.id === res.learnedId)
    if (l) { l.uses++; l.lastAt = now() }
  }
  if (auto) {
    sendNotice()
    const fire = () => { if (botOn(c) && findChat(c.id)) botDeliver(c, res) }
    if (db.bot.delaySec > 0) setTimeout(fire, db.bot.delaySec * 1000)
    else fire()
  } else {
    c.botDraft = { text: res.reply, source: res.source, confidence: res.confidence, reason: res.reason, askField: res.askField || null, prefix: prefixOf(), at: now() }
    db.bot.stats.suggested++
  }
  return res
}
// แนะนำสินค้า: ส่งข้อความแนะนำเข้าแชท / เพิ่มสินค้าสำเร็จลงร่างออร์เดอร์ของแชท (เค้กสั่งทำต้องเลือกตัวเลือกเอง จึงเพิ่มลงร่างอัตโนมัติไม่ได้)
export function recommendText(recs) {
  const lines = recs.map((r) => `• ${r.name} ${r.kind === 'custom' && r.from ? 'เริ่มต้น ' : ''}${money(r.price)}`)
  return `แนะนำสำหรับคุณลูกค้าค่ะ\n${lines.join('\n')}\nดูเมนูทั้งหมดได้ที่เว็บร้านนะคะ`
}
export function addRecommendToDraft(chatId, rec) {
  if (!findChat(chatId) || rec.kind !== 'ready') return { error: 'เพิ่มลงร่างอัตโนมัติได้เฉพาะสินค้าสำเร็จ' }
  const p = db.retailItems.find((x) => x.id === rec.id)
  if (!p || p.active === false) return { error: 'ไม่พบสินค้า' }
  const d = draftOf(chatId)
  d.items.push(priceItem({ id: uid('i'), kind: 'retail', retailId: p.id, retailPrice: Number(p.price) || 0, sizeId: p.sizeId || null, typeId: p.typeId || null, name: p.name, qty: 1, note: '', images: [], selections: {}, tiers: [] }))
  return { ok: true }
}
export function sendBotDraft(chatId) {
  const c = findChat(chatId)
  if (!c?.botDraft || !fbWindowOpen(c)) return { error: 'ส่งไม่ได้' }
  const d = c.botDraft
  c.botDraft = null
  c.botHandoff = false
  botDeliver(c, { reply: d.text, askField: d.askField, prefix: d.prefix || null })
  return { ok: true }
}
export function dismissBotDraft(chatId) {
  const c = findChat(chatId)
  if (c) c.botDraft = null
}
export function setChatBot(chatId, on) {
  const c = findChat(chatId)
  if (c) { c.botOff = !on; if (!on) c.botDraft = null }
}
// เรียกหลังพนักงานพิมพ์ตอบเอง: เรียนรู้คู่ ถาม→ตอบ (ตัดข้อมูลส่วนบุคคล) · แก้ร่างบอท = เก็บคำตอบของพนักงานเป็นคำตอบที่ดีกว่า
export function staffReplied(chatId, text) {
  const c = findChat(chatId)
  const a = String(text ?? '').trim()
  if (!c || !a) return null
  const draft = c.botDraft
  c.botDraft = null
  c.botHandoff = false
  const msgs = c.messages.filter((x) => x.kind === 'text')
  let q = ''
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].from === 'staff' && msgs[i].text === a) continue
    if (msgs[i].from === 'customer') q = msgs[i].text
    break
  }
  if (draft && !draft.handoff) {
    if (similarity(a, draft.text) < 0.98) db.bot.stats.staffEdited++
    else db.bot.stats.answered++
  }
  if (!q || isSensitive(q) || isSensitive(a) || a.length < 4) return null
  const cu = findCustomer(c.customerId)
  const names = [c.profileName, cu?.name, cu?.name?.split(/\s+/)[0]]
  const qq = scrubPII(q, names).slice(0, 200)
  const aa = scrubPII(a, names).slice(0, 500)
  if (qq.replace(/\{[^}]+\}/g, '').trim().length < 4) return null
  const ex = db.bot.learned.find((l) => similarity(l.q, qq) >= 0.85)
  if (ex) { ex.a = aa; ex.lastAt = now(); return ex }
  const row = { id: uid('bl'), q: qq, a: aa, uses: 0, createdAt: now(), lastAt: now() }
  db.bot.learned.unshift(row)
  if (db.bot.learned.length > LEARN_MAX) db.bot.learned.length = LEARN_MAX
  return row
}
export function saveBotSettings(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const b = db.bot
  b.enabled = !!d.enabled
  b.mode = ['suggest', 'auto'].includes(d.mode) ? d.mode : 'suggest'
  b.sourceModes = Object.fromEntries(AUTO_SOURCES.map((k) => [k, d.sourceModes?.[k] === 'auto' ? 'auto' : 'suggest']))
  b.channels = { facebook: !!d.channels?.facebook, instagram: !!d.channels?.instagram, line: !!d.channels?.line }
  b.confidence = Math.min(0.95, Math.max(0.3, Number(d.confidence) || 0.6))
  b.delaySec = Math.min(60, Math.max(0, Math.round(Number(d.delaySec) || 0)))
  b.offHours = { enabled: !!d.offHours?.enabled, text: String(d.offHours?.text ?? '').trim().slice(0, 300) || BOT_DEFAULTS.offHours.text }
  b.closedNotice = { enabled: !!d.closedNotice?.enabled, text: String(d.closedNotice?.text ?? '').trim().slice(0, 300) || BOT_DEFAULTS.closedNotice.text }
  b.handoff = { notifyTelegram: !!d.handoff?.notifyTelegram, text: String(d.handoff?.text ?? '').trim().slice(0, 300) || BOT_DEFAULTS.handoff.text }
  const ai = d.ai || {}
  b.ai = {
    enabled: !!ai.enabled,
    provider: 'anthropic', // รองรับ Claude API ก่อน · ผู้ให้บริการอื่นเพิ่มภายหลังในเซิร์ฟเวอร์
    model: AI_MODELS.includes(ai.model) ? ai.model : BOT_DEFAULTS.ai.model, // เลือกได้เฉพาะรายการโมเดลที่กำหนด
    mode: ai.mode === 'auto' ? 'auto' : 'suggest',
    dataMode: ai.dataMode === 'full' ? 'full' : 'basic', // basic = เฉพาะข้อความ+ข้อมูลร้าน · full = 100% (ตอบได้ทุกเรื่อง รวมออร์เดอร์ของลูกค้าคนนั้นเมื่อถามเรื่องออร์เดอร์ และเรื่องออร์เดอร์เป็นร่างเสมอ)
    dailyLimit: Math.min(1000, Math.max(0, Math.round(Number(ai.dailyLimit) || 0))),
    maxTokens: Math.min(1024, Math.max(50, Math.round(Number(ai.maxTokens) || BOT_DEFAULTS.ai.maxTokens))),
    waiEnabled: ai.waiEnabled === true, // Workers AI ตอบก่อน (เปิดปิดแยกจาก Claude)
    waiModel: AI_WAI_MODELS.includes(ai.waiModel) ? ai.waiModel : BOT_DEFAULTS.ai.waiModel,
    waiDailyLimit: Math.min(1000, Math.max(0, Math.round(Number(ai.waiDailyLimit) || 0))), // 0 = ไม่เรียก Workers AI
    claudeEnabled: ai.claudeEnabled !== false, // Claude เป็นตัวสำรอง (ค่าเริ่มต้นเปิด)
  }
  // สถานะพิมพ์/อ่านแล้วที่ลูกค้าเห็นของร้าน (ร้านเห็นลูกค้าเสมอ)
  b.presence = { typing: d.presence?.typing !== false, read: d.presence?.read !== false }
  return { ok: true }
}
export function saveBotRule(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const keywords = String(Array.isArray(d.keywords) ? d.keywords.join(',') : d.keywords ?? '').split(/[,\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 20)
  const name = String(d.name ?? '').trim().slice(0, 60)
  const reply = String(d.reply ?? '').trim().slice(0, 500)
  if (!name || !keywords.length || !reply) return { error: 'กรอกชื่อ คีย์เวิร์ด และคำตอบ' }
  if (keywords.some((k) => k.length < 2)) return { error: 'คีย์เวิร์ดสั้นเกินไป (อย่างน้อย 2 ตัวอักษร)' }
  const cur = d.id ? db.bot.rules.find((x) => x.id === d.id) : null
  if (cur) Object.assign(cur, { name, keywords, reply, active: d.active !== false })
  else db.bot.rules.push({ id: uid('br'), name, keywords, reply, active: d.active !== false, hits: 0 })
  return { ok: true }
}
export function removeBotRule(id) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  db.bot.rules = db.bot.rules.filter((x) => x.id !== id)
  return { ok: true }
}
export function removeLearned(id) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  db.bot.learned = db.bot.learned.filter((x) => x.id !== id)
  return { ok: true }
}
// ยืนยันคู่ที่เรียนมาเป็นกฎ (คีย์เวิร์ด = ข้อความคำถามเดิม) แล้วเอาออกจากรายการเรียนรู้
export function promoteLearned(id, keywords) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const l = db.bot.learned.find((x) => x.id === id)
  if (!l) return { error: 'ไม่พบรายการ' }
  const r = saveBotRule({ name: `จากการเรียนรู้: ${l.q.slice(0, 30)}`, keywords: keywords || l.q, reply: l.a })
  if (r.error) return r
  db.bot.learned = db.bot.learned.filter((x) => x.id !== id)
  return { ok: true }
}
// ทดสอบในหน้าตั้งค่า: ไม่ส่งจริง ไม่นับสถิติ · customerId = จำลองว่าแชทผูกกับลูกค้านี้
export function testBot(text, { customerId = null, at = null } = {}) {
  const chat = { channel: 'facebook', customerId, profileName: 'ลูกค้าทดสอบ', messages: [] }
  return botReply(text, { db, chat, now: at || new Date() })
}

// ---------- ถามลูกค้า / กรอกร่างจากแชท ----------
export const ASK_FIELDS = {
  phone: { label: 'ขอเบอร์', text: 'รบกวนขอเบอร์โทรติดต่อด้วยค่ะ' },
  datetime: { label: 'ขอวันเวลารับ', text: 'ต้องการรับเค้กวันไหน เวลากี่โมงคะ' },
  address: { label: 'ขอที่อยู่', text: 'รบกวนขอที่อยู่จัดส่งด้วยค่ะ' },
  message: { label: 'ขอข้อความบนเค้ก', text: 'ต้องการเขียนข้อความบนเค้กว่าอะไรคะ' },
  name: { label: 'ขอชื่อ', text: 'รบกวนขอชื่อผู้สั่งด้วยค่ะ' },
}
export function askCustomer(chatId, field) {
  const c = findChat(chatId)
  if (!c || !ASK_FIELDS[field]) return null
  const m = sendChat(chatId, 'staff', ASK_FIELDS[field].text, { ask: field })
  c.pendingAsk = { field, messageId: m.id }
  return m
}
export function cancelAsk(chatId) {
  const c = findChat(chatId)
  if (c) c.pendingAsk = null
}
// เพิ่มสินค้าสั่งทำจากรหัสที่ลูกค้าคัดลอกมา (#CK1…) ลงร่างออร์เดอร์ของแชท · คืน { added: [ชื่อ], warnings: [], errors: [] }
export function addCakeCodesToDraft(chatId, rawText) {
  const c = findChat(chatId)
  const out = { added: [], warnings: [], errors: [] }
  if (!c) return { ...out, errors: ['ไม่พบแชท'] }
  const codes = findCodes(rawText)
  if (!codes.length) return { ...out, errors: ['ไม่พบรหัสสินค้า (#CK1…) ในข้อความ'] }
  const d = draftOf(chatId)
  for (const code of codes) {
    const r = decodeCake(code, { groups: db.optionGroups, products: db.retailItems, active: activeListsAt(''), bundles: db.bundles })
    if (r.error) { out.errors.push(r.error); continue }
    d.items.push(r.item)
    out.added.push(`${r.item.name} × ${r.item.qty}`)
    out.warnings.push(...r.warnings.map((w) => w.text))
  }
  return out
}
// กรอกข้อมูลลงร่างของแชท (หรือเบอร์ลูกค้าที่ผูกแล้ว) → คืนรายการที่กรอก [{ label, value }] + suggest (ลูกค้าที่เบอร์ตรง)
export function applyToDraft(chatId, data) {
  const c = findChat(chatId)
  if (!c) return null
  const d = draftOf(chatId)
  const done = []
  let suggest = null
  if (data.phone) {
    const cu = findCustomer(c.customerId)
    if (cu && !phoneValid(cu.phone)) {
      cu.phone = data.phone
      done.push({ label: 'เบอร์ลูกค้า', value: formatPhone(data.phone) })
    } else if (!cu) {
      d.contactPhone = data.phone
      done.push({ label: 'เบอร์ (ร่าง)', value: formatPhone(data.phone) })
      const match = db.customers.find((x) => x.phone === data.phone)
      if (match) suggest = match.id
    } else done.push({ label: 'เบอร์', value: `${formatPhone(data.phone)} (ลูกค้ามีเบอร์แล้ว ไม่เปลี่ยน)` })
  }
  if (data.date) {
    d.date = data.date
    done.push({ label: 'วันนัด', value: dateOnly(data.date) })
  }
  if (data.time) {
    d.time = data.time
    done.push({ label: 'เวลา', value: data.time })
  }
  if (data.address) {
    d.address = data.address
    d.fulfillment = 'delivery'
    done.push({ label: 'ที่อยู่จัดส่ง', value: data.address })
  }
  if (data.message) {
    d.cakeMessage = data.message
    const g = db.optionGroups.find((x) => x.type === 'text' && x.name.includes('ข้อความ'))
    if (g) for (const it of d.items) if (!it.selections?.[g.id]) it.selections = { ...(it.selections || {}), [g.id]: data.message }
    done.push({ label: 'ข้อความบนเค้ก', value: data.message })
  }
  if (data.name) {
    d.contactName = data.name
    done.push({ label: 'ชื่อ (ร่าง)', value: data.name })
  }
  return { done, suggest }
}
export const saveCanned = (d) => upsert(db.cannedReplies, 'cr', { ...d, title: d.title.trim(), text: d.text.trim() })
export function removeCanned(id) {
  const i = db.cannedReplies.findIndex((x) => x.id === id)
  if (i >= 0) db.cannedReplies.splice(i, 1)
}

// ---------- เชื่อมบัญชี Facebook (จำลอง: ของจริงใช้ Facebook OAuth) ----------
export function connectIntegration(key, info) {
  Object.assign(db.integrations[key], { status: 'connected', enabled: true, connectedAt: now(), accountName: info.accountName || '', accountId: info.accountId || '', tokenHint: info.tokenHint || '' })
}
export function disconnectIntegration(key) {
  Object.assign(db.integrations[key], { status: 'not_connected', accountName: '', accountId: '', connectedAt: null, tokenHint: '', url: '', sender: '' })
}
// Telegram: bot token + chat id (จำลอง ไม่ยิง API จริง · เก็บเฉพาะ 4 ตัวท้ายของ token) · SMS ไม่มีฟอร์ม: ค่าอยู่ที่ Supabase secrets
export function connectTelegram({ token, chatId }) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const c = checkTelegram(token, chatId)
  if (c.error) return c
  connectIntegration('telegram', { accountName: 'บอททีม', accountId: c.chatId, tokenHint: c.token.slice(-4) })
  return { ok: true }
}
// ส่งข้อความทดสอบ (Telegram: ส่งจริงถ้าตั้ง secret · SMS ทดสอบที่หน้า /admin/settings/sms)
export function sendIntegrationTest(key) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const it = db.integrations[key]
  if (!it || it.status !== 'connected') return { error: 'ยังไม่ได้เชื่อม' }
  if (key !== 'telegram') return { error: 'ช่องทางนี้ทดสอบที่หน้า SMS Gateway' }
  const text = `[ทดสอบ] ข้อความทดสอบจาก ${db.shop.name} · ${dateOnly(now())} ${timeOnly(now())}`
  const toLabel = 'กลุ่มทีม'
  db.outbox.unshift({ id: uid('msg'), at: now(), event: 'test', channel: key, to: toLabel, text, orderId: null, status: 'simulated' })
  deliverTg(db.outbox[0], text, 'test')
  return { ok: true, text, to: toLabel }
}
export function markRead(chatId) {
  const c = findChat(chatId)
  if (c) c.unreadStaff = 0
}
// ซ่อน/แสดงแชท (ทีมเห็นตรงกัน) · ลูกค้าทักมาใหม่หลังซ่อน → แสดงกลับเอง (ดู chatVisibility.js)
export function setChatHidden(chatId, hidden) {
  const c = findChat(chatId)
  if (!c) return
  c.hiddenAt = hidden ? now() : null
  c.showAt = hidden ? null : now()
}
export function setChatPinned(chatId, on) {
  const c = findChat(chatId)
  if (c) c.pinnedAt = on ? now() : null
}
// ผูกแชทกับลูกค้า (จำ FB PSID ไว้กับลูกค้า)
export function linkChat(chatId, customerId) {
  const c = findChat(chatId)
  const cu = findCustomer(customerId)
  if (!c || !cu) return
  c.customerId = cu.id
  cu[idField(c.channel)] = c.externalId
  const d = db.chatDrafts[c.id]
  if (d) d.customerId = cu.id
}
// ลูกค้าทุกคนต้องมีเบอร์โทร
export function createCustomerFromChat(chatId, phone, name = '') {
  const c = findChat(chatId)
  if (!c || !phoneValid(phone)) return null
  const cu = addCustomer({ name: (name || c.profileName).trim(), phone, note: 'จาก Facebook' })
  if (cu.error) return cu
  linkChat(chatId, cu.id)
  return cu
}
// ---------- จัดการข้อมูลที่อาจเป็นขยะ (ลบตามจำนวนวันที่ร้านตั้งไว้) ----------
// ค่าที่บันทึกผ่านการตรวจแล้วเท่านั้น (หมวด/ขั้นต่ำ/สูงสุดอยู่ใน lib/retention.js) · ฐานข้อมูลเป็นผู้ลบจริง
export function saveRetentionSettings(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const errors = validateRetention(d)
  const bad = RETENTION_CATS.find((c) => errors[c.key])
  if (bad) return { error: `${bad.title}: ${errors[bad.key]}` }
  db.retention = Object.fromEntries(RETENTION_CATS.map((c) => [c.key, { enabled: d[c.key].enabled === true, days: Number(d[c.key].days) }]))
  return { ok: true }
}
// ---------- สลิปในแชท: โหมดแมนนวล (ร้านเลือกออร์เดอร์ผูกเอง) ----------
// db.slipQr (punpang_kv config slipQr): enabled = ตรวจรูปสลิปในแชท · mode = auto | manual (ค่าอื่น = auto)
export function saveSlipQrSettings(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const prevOcr = { ...(db.slipQr.ocr || {}) }
  delete prevOcr.enabled // ค่าเดิมถูกแทนด้วยสวิตช์ claude
  const ac = d?.autoConfirm || {}
  Object.assign(db.slipQr, { enabled: d?.enabled !== false, mode: d?.mode === 'manual' ? 'manual' : 'auto', ocr: { ...prevOcr, wai: d?.ocr?.wai === true, claude: d?.ocr?.claude === true }, autoConfirm: { enabled: ac.enabled === true, days: intIn(ac.days, 0, 30, db.slipQr.autoConfirm?.days ?? 3) } })
  return { ok: true }
}
// ตัวเลือกของสลิปที่รอผูก: ที่แนะนำ (ออร์เดอร์ที่คุยล่าสุด) + ออร์เดอร์อื่นของลูกค้าคนเดียวกัน · room = ยอดที่ผูกได้ (0 = ผูกไม่ได้)
export function slipChatChoices(chatId, msgId) {
  const c = findChat(chatId)
  const s = c?.messages.find((x) => x.id === msgId)?.slipCheck
  const { suggested, others } = slipChoices({ suggestedId: s?.orderId || null, orders: db.orders, customerId: c?.customerId || null })
  const pick = (o) => ({ order: o, room: slipRoom(orderTotals(o).balance, o.payments) })
  return { suggested: suggested ? pick(suggested) : null, others: others.map(pick) }
}
// รับชำระจากสลิปที่ลูกค้าส่งในแชท (ออร์เดอร์ที่พนักงานเลือก) · ขั้นตอนเหมือนรับชำระทันที
// data = { amount, paidAt: 'YYYY-MM-DDTHH:mm', method, note } · คืน { ok, code } | { error }
export function receiveChatSlip(chatId, msgId, orderId, data = {}) {
  if (!can('confirmPayment')) return { error: 'ไม่มีสิทธิ์ยืนยันรับชำระ' }
  const c = findChat(chatId)
  const m = c?.messages.find((x) => x.id === msgId)
  const s = m?.slipCheck
  const order = findOrder(orderId)
  if (!order) return { error: 'ไม่พบออร์เดอร์' }
  const amount = round2(Number(data.amount))
  const err = slipBindError({
    slip: s, orderInactive: order.channel === 'pos' || ['draft', 'cancelled'].includes(order.status),
    room: slipRoom(orderTotals(order).balance, order.payments), amount, paidAt: data.paidAt, createdAt: order.createdAt,
    refUsed: !!s?.ref && db.orders.some((o) => (o.id !== order.id || ['delivered', 'cancelled'].includes(order.status)) && refTaken(o.payments, s.ref)),
  })
  if (err) return { error: err }
  if (['awaiting_payment', 'payment_reported'].includes(order.status) && gateStops(order, 'payment_confirmed')) return { error: GATE_MESSAGE }
  const stamp = now()
  // รับชำระทันที: ยืนยันยอดเลย (เหมือน receivePaymentNow) · สลิปเป็นหลักฐานอ้างอิงของรายการนี้
  const pay = {
    id: uid('pay'), code: numbering.next('PAY'),
    requested: amount, amount, method: data.method || 'โอนเงิน', paidAt: thaiMinute(data.paidAt), slip: s.slipRef,
    note: [SLIP_RECEIVE_NOTE, String(data.note || '').trim()].filter(Boolean).join(' · '),
    dueAt: '', extension: null, createdAt: stamp, status: 'confirmed', source: 'direct',
    reportedBy: session.role, confirmedBy: session.role, confirmedAt: stamp,
    slipKey: s.slipKey, bankCode: s.bankCode, bankName: s.bankName ?? null, ref: s.ref, refSource: 'qr',
  }
  order.payments.push(pay)
  if (['awaiting_payment', 'payment_reported'].includes(order.status)) order.status = 'payment_confirmed'
  log(order, `รับชำระจากสลิปในแชท (QR) ${money(amount)} (${pay.method})`, { team: false })
  m.slipCheck = { ...s, status: 'received', orderId: order.id, orderCode: order.code, paymentId: pay.id, boundBy: session.role, at: stamp }
  notifyOrder('payment_confirmed', order, { skip: data.notify === false, noSms: data.sms === false, paid: amount })
  return { ok: true, code: pay.code }
}
// ยกเลิกสลิปที่รอร้านรับชำระ (ไม่ผูกกับออร์เดอร์) · ลูกค้าส่งรูปเดิมซ้ำได้
export function cancelChatSlip(chatId, msgId, opts = {}) {
  if (!can('reportPayment')) return { error: 'ไม่มีสิทธิ์' }
  const reason = String(opts.reason ?? '').trim()
  if (!reason) return { error: 'ใส่เหตุผลการยกเลิก' }
  const m = findChat(chatId)?.messages.find((x) => x.id === msgId)
  if (!m?.slipCheck || m.slipCheck.status !== 'manual') return { error: 'ยกเลิกได้เฉพาะสลิปที่รอร้านรับชำระ' }
  const orderId = m.slipCheck.orderId || null
  m.slipCheck = { ...m.slipCheck, status: 'cancelled', cancelledAt: now(), cancelledBy: session.role, cancelReason: reason }
  const order = orderId ? findOrder(orderId) : null
  if (order) notifyOrder('slip_cancelled', order, { skip: opts.notify === false, noSms: opts.sms === false, reason })
  return { ok: true }
}
// การ์ดสรุปออร์เดอร์ในแชท (แชทของออร์เดอร์ ถ้าไม่มีใช้แชทล่าสุดของลูกค้า)
export function postOrderCard(order, chat = null, row = null) {
  const c = chat || (order.chatId ? findChat(order.chatId) : chatFor(order.customerId))
  if (!c) return
  if (!order.chatId) order.chatId = c.id
  sendChat(c.id, 'staff', '', { kind: 'order', orderId: order.id, by: 'ระบบ', row })
}
// ---------- ร่างออร์เดอร์ต่อแชท ----------
export function draftOf(chatId) {
  if (!db.chatDrafts[chatId]) {
    const c = findChat(chatId)
    db.chatDrafts[chatId] = {
      customerId: c?.customerId || null, date: toDateStr(new Date()), time: '', fulfillment: 'pickup', address: '', shippingFee: 0, placeName: '', mapUrl: '', detail: '', distanceKm: '', feeManual: false,
      items: [], birthday: { name: '', day: '', month: '' }, step: 1,
    }
  }
  return db.chatDrafts[chatId]
}
export const hasDraft = (chatId) => !!db.chatDrafts[chatId] && (db.chatDrafts[chatId].items.length > 0 || !!db.chatDrafts[chatId].time)
export function clearDraft(chatId) {
  delete db.chatDrafts[chatId]
}

// ---------- ใบเสนอในแชท ----------
export const findQuote = (id) => db.quotes.find((q) => q.id === id)
// ใบเสนอ: ถ้าเชื่อมต่อเซิร์ฟเวอร์ (staffAuth) ใช้ quote-create — เซิร์ฟเวอร์คิดราคาจากแคตาล็อกแล้วบันทึกเอง
// โหมดเดโม/ไม่เชื่อมต่อ คิดในเครื่องด้วยตรรกะชุดเดียวกัน · ใบเดิมที่ยังรออยู่ในแชทเดียวกัน → superseded
function localQuote(chatId, draft) {
  const c = findChat(chatId)
  if (!c) return { error: 'ไม่พบแชท' }
  const r = buildQuotePayload({ draft, customerId: c.customerId, catalog: catalogOf(), nowMs: Date.now(), customerFacing: true })
  if (!r.ok) return { error: r.error }
  return { quote: { id: uid('qt'), code: numbering.next('QT'), chatId, customerId: c.customerId, payload: r.payload, status: 'pending', orderId: null, createdAt: now(), respondedAt: null } }
}
function commitQuote(chatId, q) {
  for (const old of db.quotes) if (old.chatId === chatId && old.status === 'pending') old.status = 'superseded'
  db.quotes.unshift(q)
  sendChat(chatId, 'staff', '', { kind: 'quote', quoteId: q.id })
  return q
}
let quoteServer = async (chatId, draft) => localQuote(chatId, draft)
export const setQuoteServer = (fn) => { quoteServer = fn || (async (chatId, draft) => localQuote(chatId, draft)) }
// ส่งใบเสนอ (ผู้เรียกต้องรอผล) · คืน { quote } | { error }
export async function sendQuote(chatId, draft) {
  if (!findChat(chatId)) return { error: 'ไม่พบแชท' }
  const r = await quoteServer(chatId, draft)
  if (r.error) return { error: r.error }
  return { quote: commitQuote(chatId, r.quote) }
}
// โหมดเดโม (ซิงก์ ไม่รอ): คิดในเครื่อง · คืนใบเสนอ หรือ null
export function sendQuoteLocal(chatId, draft) {
  const r = localQuote(chatId, draft)
  return r.error ? null : commitQuote(chatId, r.quote)
}
// ลูกค้ายืนยัน → สร้างออร์เดอร์ (รอชำระ) จากใบเสนอ
// แชทพร้อมสร้างออร์เดอร์ไหม: ผูกลูกค้าแล้ว + ลูกค้ามีเบอร์ (คืนเหตุผลถ้ายังไม่พร้อม)
export function chatOrderBlock(chatId) {
  const c = findChat(chatId)
  const cu = c ? findCustomer(c.customerId) : null
  if (!cu) return 'ยังไม่ได้ผูกบัญชีลูกค้า'
  if (!phoneValid(cu.phone)) return 'ลูกค้ายังไม่มีเบอร์โทร'
  return ''
}
function quoteToOrder(q) {
  const c = findChat(q.chatId)
  const o = createOrder({ ...JSON.parse(JSON.stringify(q.payload)), customerId: c.customerId, chatId: q.chatId, quoteItems: true, quoteId: q.id })
  if (o.error) return o
  Object.assign(q, { status: 'accepted', orderId: o.id })
  clearDraft(q.chatId)
  return o
}
// ลูกค้ากดยืนยัน (postback) · ถ้ายังไม่ผูก/ไม่มีเบอร์ → ขอเบอร์ และรอพนักงานสร้างออร์เดอร์
export function acceptQuote(quoteId) {
  const q = findQuote(quoteId)
  if (!q || q.status !== 'pending') return { error: 'ใบเสนอนี้ใช้ไม่ได้แล้ว' }
  if (new Date(q.payload.pickupAt) <= new Date()) return { error: 'เวลานัดผ่านแล้ว กรุณาขอใบเสนอใหม่' }
  sendChat(q.chatId, 'customer', `ยืนยันใบเสนอ ${q.code}`)
  q.respondedAt = now()
  if (chatOrderBlock(q.chatId)) {
    q.status = 'need_phone'
    sendChat(q.chatId, 'staff', 'ขอบคุณค่ะ รบกวนแจ้งชื่อและเบอร์โทรเพื่อยืนยันออร์เดอร์นะคะ', { by: 'ระบบ' })
    return { needPhone: true }
  }
  const o = quoteToOrder(q)
  return o.error ? { error: o.error } : { order: o }
}
// พนักงานสร้างออร์เดอร์จากใบเสนอที่ลูกค้ายืนยันแล้ว (หลังผูก/ได้เบอร์)
export function convertQuote(quoteId) {
  const q = findQuote(quoteId)
  if (!q || !['need_phone', 'customer_ok', 'converting'].includes(q.status)) return { error: 'ใบเสนอนี้ใช้ไม่ได้แล้ว' }
  const block = chatOrderBlock(q.chatId)
  if (block) return { error: block }
  if (new Date(q.payload.pickupAt) <= new Date()) return { error: 'เวลานัดผ่านแล้ว ส่งใบเสนอใหม่' }
  const o = quoteToOrder(q)
  return o.error ? { error: o.error } : { order: o }
}
// ลูกค้ากดยืนยันใบเสนอบน Messenger (webhook ตั้ง customer_ok · ผู้เรียกจองสิทธิ์ใน DB แล้ว = converting) → สร้างออร์เดอร์ ถ้ายังไม่ผูก/ไม่มีเบอร์ → ขอเบอร์ รอพนักงาน
// (ข้อความ "ยืนยัน" และคำตอบลูกค้าลงแชทโดย webhook แล้ว ที่นี่ไม่ส่งซ้ำ)
export function processQuoteConfirm(quoteId) {
  const q = findQuote(quoteId)
  if (!q || !['customer_ok', 'converting'].includes(q.status)) return null
  if (new Date(q.payload.pickupAt) <= new Date()) {
    q.status = 'revise'
    sendChat(q.chatId, 'staff', 'ใบเสนอนี้เลยเวลานัดแล้วค่ะ รบกวนแจ้งวันเวลาใหม่ ร้านจะส่งใบเสนอให้ใหม่นะคะ', { by: 'ระบบ' })
    return { expired: true }
  }
  if (chatOrderBlock(q.chatId)) {
    q.status = 'need_phone'
    sendChat(q.chatId, 'staff', 'ขอบคุณค่ะ รบกวนแจ้งชื่อและเบอร์โทรเพื่อยืนยันออร์เดอร์นะคะ', { by: 'ระบบ' })
    return { needPhone: true }
  }
  const o = quoteToOrder(q)
  if (o.error) { q.status = 'need_phone'; return { error: o.error } } // สร้างไม่ได้ → ให้พนักงานกดสร้างเอง
  return { order: o }
}
export function reviseQuote(quoteId, note = '') {
  const q = findQuote(quoteId)
  if (!q || q.status !== 'pending') return
  Object.assign(q, { status: 'revise', respondedAt: now(), note })
  sendChat(q.chatId, 'customer', `ขอแก้ไขใบเสนอ ${q.code}${note ? `: ${note}` : ''}`)
}

export const unreadChats = () => db.chats.filter((c) => c.unreadStaff > 0).length

// ---------- POS หน้าร้าน ----------
export const currentShift = () => db.shifts.find((s) => !s.closedAt) || null
// คิวไปทำ: รายการที่ขายแล้วในกะปัจจุบัน และหมวดอยู่ในรายการ "หมวดที่ต้องเตรียม" · ยังไม่กดเสร็จ · เรียงตามเวลาขาย
export function prepQueue() {
  const shift = currentShift()
  const cats = db.shop.prepCategories || []
  if (!shift || !cats.length) return []
  const out = []
  for (const o of db.orders) {
    if (o.channel !== 'pos' || o.shiftId !== shift.id || o.cancel || o.status !== 'delivered') continue
    for (const it of o.items) {
      if (it.prepDone || it.kind !== 'retail') continue
      const src = db.retailItems.find((x) => x.id === it.retailId)
      if (src?.category && cats.includes(src.category)) {
        // สูตรเตรียม: ต่อชิ้น = คูณจำนวนที่สั่ง · ต่อปอนด์ = ไม่คูณ (ตามที่ตั้งไว้ในสูตร)
        const recipe = (src.recipe || []).filter((l) => l.ingredientId).map((l) => {
          const m = db.ingredients.find((x) => x.id === l.ingredientId)
          const base = Number(l.qty) || 0
          // ตัวเลือกที่ปรับวัตถุดิบนี้ (เช่น ความหวาน) คูณสัดส่วนเข้าไป
          const factor = (it.mods || []).reduce((f, md) => (md.adjust?.ingredientId === l.ingredientId ? f * (md.adjust.pct / 100) : f), 1)
          return { name: m?.name || '(ไม่พบวัตถุดิบ)', unit: m?.unit || '', per: l.per, amount: Math.round((l.per === 'piece' ? base * it.qty : base) * factor * 100) / 100 }
        })
        out.push({ orderId: o.id, orderCode: o.code, itemId: it.id, name: it.name, qty: it.qty, mods: it.mods || [], recipe, at: o.deliveredAt || o.createdAt })
      }
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at))
}
// กดเสร็จรายการในคิว (ไม่กระทบยอดขาย/สต็อก)
export function markPrepDone(orderId, itemId) {
  const it = db.orders.find((x) => x.id === orderId)?.items.find((x) => x.id === itemId)
  if (it) { it.prepDone = true; it.prepDoneAt = now() }
}
export function openShift(float) {
  if (currentShift()) return currentShift()
  const s = { id: uid('sh'), openedAt: now(), openedBy: session.role, float: Number(float) || 0, closedAt: null, counted: null, note: '' }
  db.shifts.unshift(s)
  return s
}
export const shiftBills = (shiftId) => db.orders.filter((o) => o.channel === 'pos' && o.shiftId === shiftId)
// สรุปกะ: ยอดตามช่องทาง (ไม่นับบิลยกเลิก) · เงินสดที่ควรมี = ตั้งต้น + ขายเงินสด
export function shiftSummary(shift) {
  const bills = shiftBills(shift.id)
  const live = bills.filter((o) => o.status !== 'cancelled' && o.status !== 'pos_parked') // บิลพักยังไม่มีการรับเงิน จึงไม่นับในสรุปกะ
  const byMethod = {}
  for (const o of live) {
    for (const p of o.payments) if (p.status === 'confirmed') byMethod[p.posMethod || 'cash'] = (byMethod[p.posMethod || 'cash'] || 0) + p.amount
    // คืนเงินบางส่วน: เงินสดหักจากเงินสด · โอนหักจากช่องทางไม่ใช่เงินสดของบิลนั้น (โอน/บัตร) · คืนเป็นคะแนนไม่กระทบยอดรับเงิน
    const rb = returnedByMethod(o)
    if (rb.cash) byMethod.cash = round2((byMethod.cash || 0) - rb.cash)
    if (rb.transfer) {
      const pm = o.payments.find((p) => p.status === 'confirmed' && (p.posMethod || 'cash') !== 'cash')?.posMethod || 'transfer'
      byMethod[pm] = round2((byMethod[pm] || 0) - rb.transfer)
    }
  }
  const total = Object.values(byMethod).reduce((a, b) => a + b, 0)
  return { bills: bills.length, cancelled: bills.length - live.length, byMethod, total, expectedCash: shift.float + (byMethod.cash || 0) }
}
export function closeShift(counted, note = '') {
  const s = currentShift()
  if (!s) return null
  Object.assign(s, { closedAt: now(), closedBy: session.role, counted: Number(counted) || 0, note, summary: shiftSummary(s) })
  notify('team_daily_summary', { vars: dailySummaryVars({ shopName: db.shop.name, shift: s, summary: s.summary, counted: s.counted, closedBy: session.role, closedAt: s.closedAt }) })
  return s
}
// ตัวเลือกที่เลือก [{ groupId, optionId }] → สำเนา { group, name, price } (เก็บในรายการ ไม่เปลี่ยนตามการแก้ภายหลัง)
export function modsOf(sel = []) {
  return sel
    .map((x) => {
      const g = db.posModifiers.find((m) => m.id === x.groupId)
      const o = g?.options.find((y) => y.id === x.optionId)
      return o ? { groupId: g.id, optionId: o.id, group: g.name, name: o.name, price: Number(o.price) || 0, adjust: o.adjustIngredientId ? { ingredientId: o.adjustIngredientId, pct: Number(o.adjustPct) } : null } : null
    })
    .filter(Boolean)
}
export const modsText = (mods) => (mods || []).map((m) => m.name).join(' · ')
// key ของบรรทัดตะกร้า: สินค้า + ชุดตัวเลือก
export const lineKey = (l) => `${l.kind}|${l.refId}|${(l.mods || []).map((m) => `${m.groupId}:${m.optionId}`).sort().join(',')}${l.price != null ? `|p${l.price}` : ''}`
export const saveModifier = (d) =>
  upsert(db.posModifiers, 'md', { ...d, options: (d.options || []).filter((o) => o.name?.trim()).map((o) => {
    // ปรับวัตถุดิบในสูตรตามตัวเลือก เช่น หวานน้อย = น้ำตาล 50% (ไม่กรอก = ไม่ปรับ)
    const adj = o.adjustIngredientId && String(o.adjustPct).trim() !== '' ? { adjustIngredientId: o.adjustIngredientId, adjustPct: Number(o.adjustPct) } : {}
    return { id: o.id || uid('mo'), name: o.name.trim(), price: Number(o.price) || 0, ...adj }
  }) })

// ตะกร้า → รายการออร์เดอร์ (ราคาตามปัจจุบัน + โปรโมชัน POS ที่ใช้อยู่ ณ เวลานั้น)
// บรรทัดเดียวอาจแตกเป็นหลายรายการ ถ้าชิ้นได้ส่วนลดไม่เท่ากัน (เช่น บันเดิ้ลใช้แค่ 1 ใน 3 ชิ้น) · ส่วนลดเก็บใน item.discounts (kind promo | bundle)
// ตะกร้า POS → { items (รายการ + แถวของแถม), hints, shipFree } · โปรส่วนลด/บันเดิ้ล/ดีล ณ เวลานั้น
const dealCatalog = () => dealCatalogOf(db.retailItems)
function giftRow(g) {
  return giftRowOn(g, catalogOf(), toDateStr(new Date()))
}
export function posPromoInfo(cart, at = new Date()) {
  const raws = cart.map((l) => {
    const r = db.retailItems.find((x) => x.id === l.refId)
    const mods = modsOf(l.mods)
    // สินค้าไม่กำหนดราคา: ใช้ราคาที่ผู้ขายกรอกตอนขาย (ต้องผ่านการตรวจ openPriceOk)
    return { l, r, mods, price: r?.openPrice ? Number(l.price) || 0 : (r?.price || 0) + mods.reduce((s, m) => s + m.price, 0) }
  })
  const res = applyPosPromos(
    raws.map((x) => ({ retailId: x.l.refId, category: x.r?.category || '', price: x.price, qty: x.l.qty })),
    { discounts: db.posDiscounts, bundles: db.posBundles, deals: db.posDeals, catalog: dealCatalog(), now: at },
  )
  const items = raws.flatMap((x, i) =>
    res.lines[i].map((seg) => {
      const it = priceItem({ id: uid('i'), kind: 'retail', retailId: x.l.refId, retailPrice: x.price, sizeId: x.r?.sizeId || null, typeId: x.r?.typeId || null, mods: x.mods, name: x.r?.name || '', qty: seg.qty, selections: {}, note: '', images: [] })
      return seg.entries.length ? { ...it, unitPrice: round2(it.unitPrice - seg.perUnit), discounts: [...(it.discounts || []), ...seg.entries] } : it
    }),
  )
  return { items: [...items, ...res.gifts.map(giftRow)], hints: res.hints, shipFree: res.shipFree, gifts: res.gifts }
}
export const posItems = (cart, at = new Date()) => posPromoInfo(cart, at).items

// ---- โปรในออร์เดอร์ (สินค้าสำเร็จ + ยอดทั้งบิลรวมเค้กสั่งทำ) ----
// items = รายการที่คิดราคาแล้ว (priceItem) → { items (ติดส่วนลด + แถวของแถม promoGift), shipPromo { name, free } | null, hints }
// ไม่แยกรายการเมื่อชิ้นได้ส่วนลดไม่เท่ากัน (เฉลี่ยต่อชิ้น) เพื่อให้รหัสรายการ/รูปงานคงเดิม · เรียกซ้ำกับรายการชุดเดิมได้ผลเท่าเดิม
export function withPromos(items, { at = new Date() } = {}) {
  return withPromosOn(items, catalogOf(), { at, dateStr: toDateStr(new Date()) })
}
const stockOf = (l) => db.retailItems.find((x) => x.id === l.refId)
// ขาย: สร้างบิล (ออร์เดอร์ channel 'pos') ส่งมอบทันที + ตัดสต็อก + คะแนน
// ---------- POS: QR โอนหน้าร้าน ----------
// ref2 = POS + เลขสุ่ม 12 หลัก + รหัสสุ่ม 5 ตัว (ไม่ใช่เลขที่บิล) · ไม่ซ้ำทั้งระบบ
export function newPosQrRef() {
  const used = (r) => db.orders.some((o) => (o.payments || []).some((x) => x.qrRef === r))
  for (let k = 0; k < 10; k++) {
    const r = 'POS' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b % 10).join('') + newQrSuffix()
    if (qrRefOk(r) && !used(r)) return r
  }
  return null
}
export const posQrExpired = (l, nowMs = Date.now()) => !!l?.qrExpiresAt && nowMs >= new Date(l.qrExpiresAt).getTime()
function posLinesOk(lines, total) {
  if (!Array.isArray(lines) || !lines.length) return false
  if (lines.some((l) => !POS_METHODS[l.method] || !(round2(Number(l.amount)) > 0))) return false
  if (Math.abs(round2(lines.reduce((s, l) => s + round2(Number(l.amount)), 0)) - total) > 0.005) return false
  for (const l of lines) {
    if (l.method === 'cash' && (Number(l.received) || 0) < round2(Number(l.amount))) return false
    if (l.method === 'transfer' && (!l.qrRef || !l.confirmed)) return false // หมดอายุตรวจตอนรับชำระแล้ว (รับเองหลังเวลา 3 นาทีได้)
    if (l.method === 'card' && !l.confirmed) return false // บัตรต้องยืนยันรับแล้วก่อนปิดบิล
  }
  return true
}
// รหัสบิลที่จองไว้ล่วงหน้า (ใช้จองคูปองก่อนขาย แล้วส่งเข้า posSale ให้รหัสตรงกัน)
export const reserveBillId = () => uid('o')
// billId = รหัสบิลที่จองคูปองไว้ล่วงหน้า (ให้รหัสตรงกับบิลจริง) · ไม่ส่ง = สร้างรหัสใหม่
// แจ้งทีม (Telegram) ทันทีเมื่อ POS ปิดบิล/ยกเลิกบิล/แลกสินค้ามีคืนเงิน (กันทุจริตของพนักงาน) · ตัวแปรของ NEW_TEAM_RULES
const posStaffNow = () => db.users?.find((u) => u.id === session.userId)?.name || session.role || ''
const posWhenNow = () => { const t = now(); return `${dateOnly(t)} ${timeOnly(t)}` }
const posMoneyRows = (rows) => (rows || []).map((x) => `${REFUND_METHODS[x.method] || POS_METHODS[x.method] || x.method} ${money(x.amount)}`).join(' + ')
function notifyPosSale(o, rows) {
  const adj = Number(o.adjustment?.amount) || 0
  notify('team_pos_sale', { orderId: o.id, vars: { ...orderVars(o), วิธีชำระ: posMoneyRows(rows), บรรทัดส่วนลด: adj < 0 ? `🏷 ส่วนลดหน้าร้าน ${money(-adj)}` : '', พนักงาน: posStaffNow(), เวลา: posWhenNow() } })
}
export function posSale({ cart, customerId = null, couponIds = [], discount = 0, method = 'cash', received = null, lines = null, partial = false, billId = null, quiet = false, birthDiscount = null }) {
  const shift = currentShift()
  if (!shift || !cart.length) return null
  // สินค้าไม่กำหนดราคาต้องมีราคาที่ผ่านการตรวจทุกบรรทัด (กันบิลราคา 0 หลุดเข้าระบบ)
  if (cart.some((l) => db.retailItems.find((x) => x.id === l.refId)?.openPrice && !openPriceOk(l.price).ok)) return null
  if (couponIds.length && (!customerId || posCouponProblem({ customerId, couponIds }))) return null // คูปองต้องที่ลูกค้ากดแสดงอยู่ (POS ตรวจก่อนด้วย posCouponProblem)
  const ts = now()
  const o = {
    id: billId || uid('o'), code: numbering.next('POS'), channel: 'pos', shiftId: shift.id, chatId: null,
    customerId, pickupAt: ts.slice(0, 16), fulfillment: 'pickup', birthday: null, address: '', shippingFee: 0,
    items: posItems(cart, new Date(ts)), adjustment: { amount: Number.isFinite(Number(discount)) && Number(discount) ? -Math.abs(Number(discount)) : 0, reason: Number.isFinite(Number(discount)) && Number(discount) ? 'ส่วนลดหน้าร้าน' : '' },
    pointsUsed: null, couponsUsed: [], loyalty: null, vat: vatNow(), status: 'payment_confirmed', payments: [], cancel: null, history: [], createdAt: ts,
  }
  if (o.adjustment.amount < -orderTotals(o).subtotal) o.adjustment.amount = -orderTotals(o).subtotal // ส่วนลดหน้าร้านไม่เกินยอดสินค้า
  // ส่วนลดเดือนเกิด (ไม่ซ้อนคูปอง · เซิร์ฟเวอร์ตรวจยอดซ้ำอีกครั้งตอนบันทึก)
  const bd = Number(birthDiscount?.amount) || 0
  if (bd > 0 && customerId && !couponIds.length) o.birthdayDiscount = { amount: Math.round(bd * 100) / 100, rate: Number(birthDiscount.rate) || 0, cap: Number(birthDiscount.cap) || 0, base: Number(birthDiscount.base) || 0 }
  // หลายช่องทาง: lines = [{ method, amount, received?, qrRef?, qrExpiresAt?, confirmed? }] ยอดรวมต้องเท่ายอดบิลพอดี · โอนที่มี QR ต้องยืนยันแล้วและยังไม่หมดอายุ
  db.orders.unshift(o)
  log(o, 'ขายหน้าร้าน (POS)')
  // POS ไม่ใช้คะแนนตรง ๆ แล้ว: ลูกค้าแลกคะแนนเป็นคูปองส่วนลดที่หน้าเว็บ แล้วนำมาใช้ที่นี่
  if (customerId) for (const id of couponIds) applyCoupon(o, id)
  const total = Math.max(orderTotals(o).total, 0)
  // ตรวจหลังใช้คูปองแล้ว (ยอดสุดท้ายของบิล) · POS ตรวจยอดตรงกันก่อนส่งมาแล้ว จึงไม่ค่อยเกิดกรณีนี้ · ถ้าเกิดให้ถอดบิลที่เพิ่งเพิ่มออก
  if (partial ? !partialLinesOk(lines, total) : (lines && !posLinesOk(lines, total))) { db.orders.splice(db.orders.indexOf(o), 1); return null }
  const rows = lines || [{ method, amount: total, received }]
  pushPosPayments(o, rows, ts)
  if (partial) {
    // รับบางส่วน: บิลค้างรอชำระส่วนที่เหลือ · ยังไม่ตัดสต็อก ไม่ส่งมอบ ไม่สะสมคะแนน
    o.status = 'pos_pending'
    log(o, `รับชำระบางส่วน ${money(paidOf(rows))} (${posRowsText(rows)}) · บิลค้าง คงเหลือ ${money(total - paidOf(rows))}`)
    return o
  }
  takePosStock(o)
  o.status = 'delivered'
  o.deliveredAt = ts
  log(o, `รับชำระ ${money(total)} (${posRowsText(rows)}) · ส่งมอบ`)
  if (!quiet) notifyPosSale(o, rows)
  awardOrderRemote(o, (n) => notifyPointsEarned(o, n))
  return o
}
// พักบิลหน้าร้าน: เก็บตะกร้า/สมาชิก/คูปอง/ส่วนลดไว้ในออร์เดอร์ (สถานะ pos_parked) · ยังไม่รับชำระ ไม่ตัดสต็อก ไม่ให้แต้ม
export function parkPosBill({ cart, customerId = null, couponIds = [], discount = 0 }) {
  const shift = currentShift()
  if (!shift) return { error: 'ต้องเปิดกะก่อนพักบิล' }
  if (!cart.length) return { error: 'ตะกร้าว่าง' }
  const ts = now()
  const o = {
    id: uid('o'), code: numbering.next('POS'), channel: 'pos', shiftId: shift.id, chatId: null,
    customerId, pickupAt: ts.slice(0, 16), fulfillment: 'pickup', birthday: null, address: '', shippingFee: 0,
    items: posItems(cart, new Date(ts)), adjustment: { amount: 0, reason: '' },
    pointsUsed: null, couponsUsed: [], loyalty: null, vat: vatNow(), status: 'pos_parked', payments: [], cancel: null, history: [], createdAt: ts,
    parked: { cart: cart.map((l) => ({ kind: l.kind, refId: l.refId, qty: l.qty, mods: l.mods || [], price: l.price ?? null })), couponIds: [...couponIds], discount: Number(discount) || 0 },
  }
  db.orders.unshift(o)
  log(o, 'พักบิลหน้าร้าน (POS)')
  return { order: o }
}
// เรียกบิลที่พักกลับมาขาย: คืนข้อมูลตะกร้าให้หน้าขาย แล้วปิดบิลที่พักเป็นยกเลิก (ไม่คืนสต็อกเพราะยังไม่ได้ตัด)
export function resumeParkedPosBill(order) {
  if (!order || order.channel !== 'pos' || order.status !== 'pos_parked') return { error: 'บิลนี้ไม่ได้พักไว้' }
  const shift = currentShift()
  if (!shift || order.shiftId !== shift.id) return { error: 'เรียกกลับได้เฉพาะในกะที่เปิดอยู่' }
  const p = order.parked || {}
  const before = order.status
  setStatus(order, 'cancelled', 'เรียกกลับมาขาย (พักบิล)', { notify: false, sms: false })
  if (order.status !== 'cancelled') { order.status = before; return { error: 'ไม่สามารถเรียกบิลที่พักกลับมาได้' } }
  order.cancel = { reason: 'เรียกกลับมาขาย', kind: 'resumed', refunds: [], refundAmount: 0, at: now(), prevStatus: 'pos_parked' }
  return { cart: (p.cart || []).map((l) => ({ ...l, mods: l.mods || [] })), customerId: order.customerId || null, couponIds: p.couponIds || [], discount: p.discount || 0 }
}
const paidOf = (rows) => round2(rows.reduce((s, l) => s + round2(Number(l.amount)), 0))
const posRowsText = (rows) => rows.map((l) => POS_METHODS[l.method]).join(' + ')
// บัตรที่นับเป็นยอดรับต้องผ่านการกดยืนยันรับบัตรแล้ว (ด่านหน้าจอ) → บันทึกธง cardConfirmed ให้ด่านฐานข้อมูลตรวจความสอดคล้อง (ธงนี้แอปตั้งเอง ไม่ใช่การยืนยันจากเซิร์ฟเวอร์)
function pushPosPayments(o, rows, ts) {
  for (const l of rows) {
    const amt = round2(Number(l.amount))
    const got = l.method === 'cash' ? Math.max(Number(l.received) || 0, amt) : amt
    o.payments.push({ id: uid('pay'), code: numbering.next('PAY'), requested: amt, amount: amt, method: POS_METHODS[l.method], posMethod: l.method, received: got, change: round2(got - amt), paidAt: ts.slice(0, 16), slip: '', note: '', status: 'confirmed', reportedBy: session.role, confirmedBy: session.role, ...(l.method === 'card' ? { cardConfirmed: true } : {}), ...(l.method === 'transfer' && l.qrRef ? { qrRef: l.qrRef, ...(l.maneeId ? { maneeId: l.maneeId } : {}), qrAccept: l.acceptedBy || 'staff' } : {}) })
  }
}
function takePosStock(o) {
  for (const it of o.items) {
    const src = it.kind === 'retail' ? db.retailItems.find((x) => x.id === it.retailId) : null
    if (src && src.stock != null) { const take = Math.min(src.stock, it.qty); it.stockTaken = take; src.stock -= take } // จดจำนวนที่ตัดจริง ตอนยกเลิกบิลคืนเท่านี้
  }
}
// รับชำระบางส่วนเพิ่มในบิลค้าง (ยังไม่ครบ) · ไม่ตัดสต็อก ไม่ส่งมอบ
export function addPosPartial(order, lines) {
  if (!order || order.channel !== 'pos' || order.status !== 'pos_pending') return { error: 'บิลนี้ไม่ได้รอชำระ' }
  const shift = currentShift()
  if (!shift || order.shiftId !== shift.id) return { error: 'รับชำระต่อได้เฉพาะในกะที่เปิดอยู่' }
  const bal = round2(orderTotals(order).balance)
  if (!partialLinesOk(lines, bal)) return { error: 'ยอดรับบางส่วนต้องน้อยกว่ายอดคงค้าง และข้อมูลช่องทางครบ' }
  pushPosPayments(order, lines, now())
  log(order, `รับชำระบางส่วน ${money(paidOf(lines))} (${posRowsText(lines)}) · คงเหลือ ${money(round2(bal - paidOf(lines)))}`)
  return { order }
}
// แก้รายการบิลค้าง POS (เฉพาะแอดมิน): เพิ่ม/ลบ/แก้จำนวนสินค้าได้ · คิดโปร/บันเดิ้ลรวมทั้งบิลตามตะกร้าใหม่
// คูปองเพิ่มได้ (ต้องเป็นของลูกค้าคนนี้และกดแสดงอยู่) · เอาคูปองเดิมออกได้ · ยอดรวมหลังแก้ต้องไม่ต่ำกว่ายอดที่รับไปแล้ว
// ยังไม่ตัดสต็อก/ไม่สะสมคะแนน (ทำตอนรับชำระครบและส่งมอบ)
export function editPosPending(order, cart, { dropCouponIds = [], addCouponIds = [] } = {}) {
  if (!order || order.channel !== 'pos' || order.status !== 'pos_pending') return { error: 'บิลนี้ไม่ได้รอชำระ' }
  const shift = currentShift()
  if (!shift || order.shiftId !== shift.id) return { error: 'แก้รายการได้เฉพาะในกะที่เปิดอยู่' }
  if (!can('editItems')) return { error: 'เฉพาะแอดมินที่แก้รายการบิลค้างได้' }
  if (!Array.isArray(cart) || !cart.length) return { error: 'ต้องมีสินค้าอย่างน้อย 1 รายการ (จะไม่ใช้บิลนี้ให้ยกเลิกบิล)' }
  const before = orderTotals(order)
  const items = posItems(cart, new Date())
  const subtotalNow = items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
  const adjustment = { ...(order.adjustment || { amount: 0, reason: '' }) }
  if (adjustment.amount < -subtotalNow) adjustment.amount = -subtotalNow // ส่วนลดหน้าร้านไม่เกินยอดสินค้า (เหมือนตอนขาย)
  const keepIds = (order.couponsUsed || []).filter((c) => !dropCouponIds.includes(c.couponId)).map((c) => c.couponId)
  const draft = { ...order, items, adjustment }
  if (addCouponIds.length) {
    const problem = posCouponProblem({ customerId: order.customerId, couponIds: addCouponIds })
    if (problem) return { error: problem }
    for (const id of addCouponIds) {
      const cp = db.coupons.find((x) => x.id === id)
      if (!cp || cp.type !== 'discount' || !couponUsable(cp, today())) return { error: 'ใช้คูปองนี้ไม่ได้' }
    }
  }
  // ส่วนลดคูปองทั้งชุดคิดใหม่ตามรายการที่แก้ (แบบ % คิดจากยอดใหม่) · ใบที่ไม่เข้าเงื่อนไขแล้วบันทึกไม่ได้
  const rc = recalcCoupons(draft, [...keepIds, ...addCouponIds])
  if (rc.error) return { error: rc.error }
  const after = orderTotals({ ...draft, couponsUsed: rc.coupons })
  if (after.total + 0.005 < before.paidNet) return { error: `ยอดรวมหลังแก้ ${money(after.total)} ต่ำกว่าที่รับไปแล้ว ${money(before.paidNet)} · แก้ได้ไม่ต่ำกว่านี้` }
  // ผ่านทุกเงื่อนไขแล้วจึงแก้จริง (การใช้คูปองที่เพิ่มผ่านเงื่อนไขเดียวกับ applyCoupon ไว้แล้ว)
  order.items = items
  order.adjustment = adjustment
  for (const id of dropCouponIds) if ((order.couponsUsed || []).some((c) => c.couponId === id)) removeCoupon(order, id)
  order.couponsUsed = order.couponsUsed.map((u) => ({ ...u, amount: rc.coupons.find((x) => x.couponId === u.couponId)?.amount ?? u.amount }))
  for (const id of addCouponIds) applyCoupon(order, id)
  log(order, `แก้รายการบิลค้าง · ยอดรวม ${money(before.total)} → ${money(orderTotals(order).total)}`)
  return { order }
}
// รับชำระส่วนที่เหลือของบิลค้าง → ตัดสต็อก ส่งมอบ สะสมคะแนนตามปกติ
export function finishPosBill(order, lines) {
  if (!order || order.channel !== 'pos' || order.status !== 'pos_pending') return { error: 'บิลนี้ไม่ได้รอชำระ' }
  const shift = currentShift()
  if (!shift || order.shiftId !== shift.id) return { error: 'รับชำระต่อได้เฉพาะในกะที่เปิดอยู่' }
  const bal = round2(orderTotals(order).balance)
  if (!posLinesOk(lines, bal)) return { error: 'ยอดรับชำระต้องเท่ายอดคงค้างพอดี' }
  const ts = now()
  pushPosPayments(order, lines, ts)
  takePosStock(order)
  order.status = 'delivered'
  order.deliveredAt = ts
  log(order, `รับชำระส่วนที่เหลือ ${money(bal)} (${posRowsText(lines)}) · ส่งมอบ`)
  notifyPosSale(order, lines)
  awardOrderRemote(order, (n) => notifyPointsEarned(order, n))
  return { order }
}
// แลกสินค้า (POS · กะที่เปิดอยู่ · เฉพาะสินค้าปลีก): คืนสินค้าเดิมในบิลเดิม (คืนเงินตามช่องทางที่เลือก และคืนสต็อกได้)
// แล้วขายสินค้าใหม่เป็นบิลใหม่ที่ผูกกับบิลเดิม (exchangeOf / exchangeTo) · ยอดสินค้าใหม่คิดโปร/ส่วนลด POS ปกติ
// ตรวจยอดรับชำระของบิลใหม่ก่อนแก้ข้อมูล · ถ้าขายใหม่ไม่สำเร็จจะยกเลิกการคืนที่เพิ่งทำให้อัตโนมัติ
export function exchangeSale({ order, returnItems = [], restock = true, refunds = [], newCart = [], method = 'cash', received = null, confirmed = false, reason = '' } = {}) {
  if (!order || order.channel !== 'pos' || ['cancelled', 'pos_pending', 'draft'].includes(order.status)) return { error: 'บิลนี้แลกสินค้าไม่ได้' }
  if (!can('pos') || !can('posVoid')) return { error: 'ไม่มีสิทธิ์แลกสินค้า' }
  const shift = currentShift()
  if (!shift || order.shiftId !== shift.id) return { error: 'แลกสินค้าได้เฉพาะบิลในกะที่เปิดอยู่' }
  if (!returnItems.length) return { error: 'เลือกสินค้าเดิมที่จะคืนอย่างน้อย 1 รายการ' }
  if (!newCart.length) return { error: 'เลือกสินค้าใหม่อย่างน้อย 1 รายการ' }
  if (newCart.some((l) => l.kind !== 'retail')) return { error: 'แลกได้เฉพาะสินค้าปลีก' }
  const draft = { items: posItems(newCart, new Date()), adjustment: { amount: 0, reason: '' }, vat: vatNow(), couponsUsed: [], pointsUsed: null, shippingFee: 0, shipPromo: null, fulfillment: 'pickup', payments: [] }
  const total = Math.max(orderTotals(draft).total, 0)
  const rows = [{ method, amount: total, received, confirmed }]
  if (!(total > 0) || !posLinesOk(rows, total)) return { error: 'ยอดรับชำระของสินค้าใหม่ไม่ครบหรือไม่ถูกต้อง' }
  const rf = refundOrder(order, { reason: reason || `แลกสินค้า ${order.code}`, refunds, items: returnItems, restock, notify: false, sms: false })
  if (rf.error) return rf
  const o = posSale({ cart: newCart, customerId: order.customerId || null, lines: rows, quiet: true })
  if (!o) {
    const back = cancelRefund(order, rf.entry.id, { reason: 'แลกสินค้าไม่สำเร็จ ยกเลิกการคืนอัตโนมัติ', notify: false })
    return { error: back.error ? `ขายสินค้าใหม่ไม่สำเร็จ และยกเลิกการคืนไม่ได้: ${back.error}` : 'ขายสินค้าใหม่ไม่สำเร็จ ยกเลิกการคืนให้แล้ว' }
  }
  rf.entry.exchangeTo = o.id
  o.exchangeOf = order.id
  log(order, `แลกสินค้า → บิล ${o.code}`)
  log(o, `แลกสินค้าจากบิล ${order.code}`)
  notify('team_pos_exchange', { orderId: order.id, vars: { ...orderVars(order, { reason: rf.entry.reason }), เลขบิลใหม่: orderNo(o.code), ยอดคืน: money(rf.entry.amount), วิธีคืน: posMoneyRows(rf.entry.refunds), ยอดบิลใหม่: money(orderTotals(o).total), พนักงาน: posStaffNow(), เวลา: posWhenNow() } })
  return { ok: true, order: o, entry: rf.entry }
}
// เงื่อนไขรับบางส่วน: ยอดรวมต้องน้อยกว่ายอดบิล (ยังขาด) และแต่ละช่องทางถูกต้อง
function partialLinesOk(lines, total) {
  if (!Array.isArray(lines) || !lines.length) return false
  if (lines.some((l) => !POS_METHODS[l.method] || !(round2(Number(l.amount)) > 0))) return false
  const sum = paidOf(lines)
  if (!(sum > 0) || sum >= round2(total) - 0.005) return false
  for (const l of lines) {
    if (l.method === 'cash' && (Number(l.received) || 0) < round2(Number(l.amount))) return false
    if (l.method === 'transfer' && (!l.qrRef || !l.confirmed)) return false
    if (l.method === 'card' && !l.confirmed) return false // รับบางส่วนด้วยบัตรต้องยืนยันก่อนนับเป็นยอดรับแล้ว
  }
  return true
}
// ยกเลิกบิล (แอดมิน): คืนสต็อก + คืนคะแนน/คูปองที่ใช้ + ตัดคะแนนที่ได้ + คืนเงินตาม refunds (ไม่ส่ง = คืนเต็มช่องทางที่จ่ายมา)
export function voidPosSale(order, reason = 'ยกเลิกบิล', refunds = null, refundNote = '') {
  if (order.channel !== 'pos' || order.status === 'cancelled') return { error: 'บิลนี้ยกเลิกแล้ว' }
  const pay = order.payments.find((p) => p.status === 'confirmed')
  const net = orderTotals(order).paidNet
  const rows = refunds || (pay && net > 0 ? [{ method: defaultRefundMethod(pay.posMethod), amount: net }] : [])
  // คืนไม่เต็มจำนวนที่ชำระแล้ว ต้องระบุเหตุผลในหมายเหตุการคืนเงิน
  const refundedNow = round2(rows.reduce((s, x) => s + (Number(x.amount) || 0), 0))
  if (refundedNow < round2(net) - 0.005 && !String(refundNote || '').trim()) return { error: 'คืนไม่เต็มจำนวน: ระบุเหตุผลในหมายเหตุการคืนเงิน' }
  const wasPending = order.status === 'pos_pending' // บิลค้างยังไม่ได้ตัดสต็อก จึงไม่คืน
  // สินค้าที่คืนเข้าสต็อกไปแล้วตอนคืนเป็นชิ้น ต้องไม่คืนซ้ำตอนยกเลิกบิล
  const restockedBefore = new Map(order.items.map((it) => [it.id, restockedQtyOf(order, it.id)]))
  const r = cancelOrder(order, { reason, refunds: rows, refundNote })
  if (r.error) return r
  if (!wasPending) for (const it of order.items) {
    const src = it.kind === 'retail' ? db.retailItems.find((x) => x.id === it.retailId) : null
    if (src && src.stock != null) src.stock += Math.max(0, (it.stockTaken ?? it.qty) - (restockedBefore.get(it.id) || 0))
  }
  const note = String(refundNote || '').trim()
  notify('team_pos_cancel', { orderId: order.id, vars: { ...orderVars(order, { reason }), บรรทัดคืนเงิน: refundedNow > 0 ? `↩️ คืนเงิน ${money(refundedNow)} (${posMoneyRows(rows)})` : '↩️ ไม่มีการคืนเงิน', บรรทัดหมายเหตุ: note ? `📝 หมายเหตุคืนเงิน ${note}` : '', พนักงาน: posStaffNow(), เวลา: posWhenNow() } })
  return r
}
// สรุปรอบฝากขาย: ยอดขายจากออร์เดอร์ที่ส่งมอบแล้วในช่วงวันที่ · รอบที่สรุปแล้วคงเดิม (ไม่คำนวณใหม่) · จ่ายแล้วล็อก
export function createConsignRound({ consignor, from, to }) {
  if (!can('manage')) return { ok: false, error: 'ไม่มีสิทธิ์สรุปยอดฝากขาย' }
  const name = String(consignor ?? '').trim()
  if (!name) return { ok: false, error: 'เลือกผู้ฝากขาย' }
  if (overlapsRound(db.consignRounds, name, from, to)) return { ok: false, error: 'ช่วงนี้ของผู้ฝากขายคนนี้ถูกสรุปไปแล้ว (ทับกัน)' }
  const s = settlementOf({ orders: db.orders, consignor: name, from, to, dayOf: (o) => bkkDay(o.createdAt) })
  if (!s.ok) return { ok: false, error: s.error }
  if (!s.terms) return { ok: false, error: 'ไม่มียอดขายสินค้าของผู้ฝากขายคนนี้ในช่วงนี้' }
  const round = { id: uid('cr'), consignor: name, from, to, sales: s.sales, payout: s.payout, shop: s.shop, orderIds: s.orderIds, terms: s.terms, createdAt: now(), createdBy: session.role || '', paidAt: null, paidBy: '' }
  db.consignRounds.unshift(round)
  return { ok: true, round }
}
// บันทึกว่าจ่ายผู้ฝากขายแล้ว · ทำได้ครั้งเดียว แล้วรอบนั้นล็อก
export function markConsignPaid(id) {
  if (!can('manage')) return { ok: false, error: 'ไม่มีสิทธิ์' }
  const r = db.consignRounds.find((x) => x.id === id)
  if (!r) return { ok: false, error: 'ไม่พบรอบ' }
  if (r.paidAt) return { ok: false, error: 'รอบนี้จ่ายแล้ว' }
  Object.assign(r, { paidAt: now(), paidBy: session.role || '' })
  return { ok: true, round: r }
}
export const saveRetailItem = (d) =>
  upsert(db.retailItems, 'rt', {
    ...d, modifierIds: [...(d.modifierIds || [])], price: Number(d.price) || 0, stock: d.stock === '' || d.stock == null ? null : Math.max(0, Number(d.stock) || 0),
    images: [...(d.images || [])], recipe: cleanRecipe(d.recipe), pinned: !!d.pinned, showInPos: d.showInPos !== false, showOnStore: !!d.showOnStore && !d.openPrice, noPoints: !!d.noPoints, openPrice: !!d.openPrice, consignment: !!d.consignment, consignorName: String(d.consignorName ?? '').trim().slice(0, 120), consignPayout: d.consignPayout === 'fixed' ? 'fixed' : 'percent', consignPercent: Number(d.consignPercent) || 0, consignFixed: Number(d.consignFixed) || 0,
    description: String(d.description ?? '').trim().slice(0, 300), typeId: d.typeId || null, flavorId: d.flavorId || null, sizeId: d.sizeId || null,
  })
// ---------- โปรโมชัน POS (เฉพาะแอดมิน) ----------
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const cleanSchedule = (x) => ({
  from: /^\d{4}-\d{2}-\d{2}$/.test(x?.from || '') ? x.from : '', to: /^\d{4}-\d{2}-\d{2}$/.test(x?.to || '') ? x.to : '',
  days: [...new Set((x?.days || []).map(Number).filter((n) => n >= 0 && n <= 6))].sort(), timeFrom: HHMM.test(x?.timeFrom || '') ? x.timeFrom : '', timeTo: HHMM.test(x?.timeTo || '') ? x.timeTo : '',
})
const ids = (a) => [...new Set(a || [])]
// คืน { error } ถ้าไม่ผ่าน · ผ่าน = { ok, item }
export function savePosDiscount(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const type = d.type === 'amount' ? 'amount' : 'percent'
  const value = Number(d.value)
  if (!String(d.name ?? '').trim()) return { error: 'กรอกชื่อโปร' }
  if (!(value > 0) || (type === 'percent' && value > 100)) return { error: type === 'percent' ? 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 1–100' : 'จำนวนเงินต้องมากกว่า 0' }
  const scope = ['items', 'category', 'all', 'bill'].includes(d.scope) ? d.scope : 'items'
  if (scope === 'items' && !(d.itemIds || []).length) return { error: 'เลือกสินค้าอย่างน้อย 1 รายการ' }
  if (scope === 'category' && !(d.categories || []).length) return { error: 'เลือกหมวดอย่างน้อย 1 หมวด' }
  return { ok: true, item: upsert(db.posDiscounts, 'pd', { ...d, name: d.name.trim(), type, value, scope, itemIds: ids(d.itemIds), categories: ids(d.categories), minSpend: Math.max(0, Number(d.minSpend) || 0), schedule: cleanSchedule(d.schedule) }) }
}
export function savePosBundle(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const items = (d.items || []).filter((x) => x.itemId && Number(x.qty) >= 1).map((x) => ({ itemId: x.itemId, qty: Math.floor(Number(x.qty)) }))
  if (!String(d.name ?? '').trim()) return { error: 'กรอกชื่อบันเดิ้ล' }
  if (!items.length || items.reduce((n, x) => n + x.qty, 0) < 2) return { error: 'บันเดิ้ลต้องมีสินค้าอย่างน้อย 2 ชิ้น' }
  const price = Number(d.price)
  if (!(price >= 0) || d.price === '' || d.price == null) return { error: 'กรอกราคาชุด' }
  const regular = items.reduce((sum, x) => sum + (db.retailItems.find((r) => r.id === x.itemId)?.price || 0) * x.qty, 0)
  if (price >= regular) return { error: `ราคาชุดต้องต่ำกว่าราคาปกติรวม (${regular} บาท)` }
  return { ok: true, item: upsert(db.posBundles, 'pb', { ...d, name: d.name.trim(), items, price, schedule: cleanSchedule(d.schedule) }) }
}
export function savePointPromo(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const multiplier = Number(d.multiplier)
  if (!String(d.name ?? '').trim()) return { error: 'กรอกชื่อโปร' }
  if (!(multiplier > 1) || multiplier > 100) return { error: 'ตัวคูณต้องมากกว่า 1 (เช่น 2 = คะแนนสองเท่า)' }
  const scope = ['items', 'category', 'all'].includes(d.scope) ? d.scope : 'items'
  if (scope === 'items' && !(d.itemIds || []).length) return { error: 'เลือกสินค้าอย่างน้อย 1 รายการ' }
  if (scope === 'category' && !(d.categories || []).length) return { error: 'เลือกหมวดอย่างน้อย 1 หมวด' }
  return { ok: true, item: upsert(db.pointPromos, 'pt', { ...d, name: d.name.trim(), multiplier, scope, itemIds: ids(d.itemIds), categories: ids(d.categories), schedule: cleanSchedule(d.schedule) }) }
}
export const DEAL_KINDS = { bogo: 'ซื้อ X แถม Y', nth: 'ชิ้นที่ N ลด % (ซื้อ 3 จ่าย 2)', spend_off: 'ซื้อครบ X ลด Y (ขั้นบันได)', spend_free: 'ซื้อครบ X ฟรีสินค้า', spend_addon: 'ซื้อครบ X ซื้อสินค้าราคาพิเศษ', free_ship: 'ส่งฟรีเมื่อครบ X' }
const posInt = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 1 && Math.floor(n) === n ? n : 0 }
const hasItem = (id) => db.retailItems.some((x) => x.id === id)
export function saveDeal(d) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const kind = d.kind
  if (!DEAL_KINDS[kind]) return { error: 'เลือกประเภทดีล' }
  const name = String(d.name ?? '').trim()
  if (!name) return { error: 'กรอกชื่อดีล' }
  const base = { id: d.id, kind, name, active: d.active !== false, schedule: cleanSchedule(d.schedule) }
  const scopeOf = () => {
    const scope = ['items', 'category', 'all'].includes(d.scope) ? d.scope : 'items'
    if (scope === 'items' && !(d.itemIds || []).length) return { error: 'เลือกสินค้าอย่างน้อย 1 รายการ' }
    if (scope === 'category' && !(d.categories || []).length) return { error: 'เลือกหมวดอย่างน้อย 1 หมวด' }
    return { scope, itemIds: scope === 'items' ? ids(d.itemIds) : [], categories: scope === 'category' ? ids(d.categories) : [] }
  }
  const minOf = (label = 'ยอดขั้นต่ำ') => { const n = Number(d.min); return Number.isFinite(n) && n > 0 ? { min: n } : { error: `${label}ต้องมากกว่า 0 บาท` } }
  let data
  if (kind === 'bogo' || kind === 'nth') {
    const sc = scopeOf()
    if (sc.error) return sc
    if (kind === 'bogo') {
      const buyQty = posInt(d.buyQty), giftQty = posInt(d.giftQty)
      if (!buyQty) return { error: 'จำนวนที่ต้องซื้อต้องเป็นจำนวนเต็ม ≥ 1' }
      if (!giftQty) return { error: 'จำนวนของแถมต้องเป็นจำนวนเต็ม ≥ 1' }
      if (d.giftItemId && !hasItem(d.giftItemId)) return { error: 'ไม่พบสินค้าของแถม' }
      data = { ...sc, buyQty, giftQty, giftItemId: d.giftItemId || '', repeat: d.repeat !== false, maxGifts: Math.max(0, Math.floor(Number(d.maxGifts) || 0)) }
    } else {
      const n = posInt(d.n), percent = Number(d.percent)
      if (n < 2) return { error: 'N ต้องเป็นจำนวนเต็ม ≥ 2 (เช่น 3 = ชิ้นที่ 3)' }
      if (!(percent > 0 && percent <= 100)) return { error: 'เปอร์เซ็นต์ต้องอยู่ระหว่าง 1–100 (100 = ฟรี)' }
      data = { ...sc, n, percent }
    }
  } else if (kind === 'spend_off') {
    const tiers = (d.tiers || []).map((t) => ({ min: Number(t.min), type: t.type === 'amount' ? 'amount' : 'percent', value: Number(t.value) })).filter((t) => t.min > 0 || t.value > 0)
    if (!tiers.length) return { error: 'เพิ่มขั้นส่วนลดอย่างน้อย 1 ขั้น' }
    if (tiers.some((t) => !(t.min > 0))) return { error: 'ยอดแต่ละขั้นต้องมากกว่า 0' }
    if (tiers.some((t) => !(t.value > 0) || (t.type === 'percent' && t.value > 100))) return { error: 'ส่วนลดแต่ละขั้นต้องมากกว่า 0 (เปอร์เซ็นต์ไม่เกิน 100)' }
    if (tiers.some((t) => t.type === 'amount' && t.value >= t.min)) return { error: 'ส่วนลดเป็นบาทต้องน้อยกว่ายอดของขั้นนั้น' }
    if (new Set(tiers.map((t) => t.min)).size !== tiers.length) return { error: 'ยอดของแต่ละขั้นซ้ำกัน' }
    data = { tiers: tiers.sort((a, b) => a.min - b.min) }
  } else if (kind === 'spend_free') {
    const m = minOf()
    if (m.error) return m
    if (!hasItem(d.giftItemId)) return { error: 'เลือกสินค้าที่แถมฟรี' }
    const giftQty = posInt(d.giftQty || 1)
    if (!giftQty) return { error: 'จำนวนของแถมต้องเป็นจำนวนเต็ม ≥ 1' }
    data = { ...m, giftItemId: d.giftItemId, giftQty }
  } else if (kind === 'spend_addon') {
    const m = minOf()
    if (m.error) return m
    if (!hasItem(d.itemId)) return { error: 'เลือกสินค้าที่ขายราคาพิเศษ' }
    const price = Number(d.price)
    if (d.price === '' || d.price == null || !(price >= 0)) return { error: 'กรอกราคาพิเศษ' }
    const regular = db.retailItems.find((x) => x.id === d.itemId).price
    if (price >= regular) return { error: `ราคาพิเศษต้องต่ำกว่าราคาปกติ (${regular} บาท)` }
    data = { ...m, itemId: d.itemId, price, limit: Math.max(1, Math.floor(Number(d.limit) || 1)) }
  } else {
    const m = minOf()
    if (m.error) return m
    data = { ...m }
  }
  return { ok: true, item: upsert(db.posDeals, 'dl', { ...base, ...data }) }
}
export function removePromo(list, id) {
  if (!can('manage')) return
  const a = { discount: db.posDiscounts, bundle: db.posBundles, point: db.pointPromos, deal: db.posDeals }[list]
  const i = a ? a.findIndex((x) => x.id === id) : -1
  if (i >= 0) a.splice(i, 1)
}
export function addStock(item, n) {
  item.stock = Math.max(0, (Number(item.stock) || 0) + (Number(n) || 0))
}


// ตัวอย่างแชท (Facebook ผูกแล้ว / Facebook เกิน 24 ชม.)
function seedChats() {
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString()
  const c1 = receiveMessage('facebook', 'PSID-mali', 'Mali', 'สวัสดีค่ะ อยากสั่งเค้กวันเกิดคุณแม่ 2 ปอนด์ค่ะ', ago(3))
  sendChat(c1.id, 'staff', 'ได้เลยค่ะ ต้องการรับวันไหน เวลากี่โมงคะ', { by: 'sales', at: ago(2.9) })
  const o1 = db.orders.find((o) => o.customerId === 'c1' && o.code === 'OR-0001')
  if (o1) postOrderCard(o1, c1)
  receiveMessage('facebook', 'PSID-mali', 'Mali', 'ขอบคุณค่ะ เดี๋ยวโอนให้นะคะ')
  receiveMessage('facebook', 'PSID-ploy', 'Ploy', 'มีเค้กหน้านิ่ม 1 ปอนด์ พรุ่งนี้ไหมคะ')
  db.customers.find((c) => c.id === 'c3').fbPsid = 'PSID-sweetco'
  receiveMessage('facebook', 'PSID-sweetco', 'Sweet Co.', 'สอบถามเค้กสำหรับงานบริษัท 5 ปอนด์ ราคาเท่าไหร่คะ', ago(1))
  const old = receiveMessage('facebook', 'PSID-old', 'Nok Nok', 'ยังรับออร์เดอร์อยู่ไหมคะ', ago(30))
  old.unreadStaff = 0
}

// ---------- หน้าร้าน: เนื้อหา + รีวิว (หลังบ้านแก้ ที่ /admin/settings/storefront) ----------
const pairs = (list, keys) =>
  (list || []).map((x) => Object.fromEntries(keys.map((k) => [k, String(x[k] ?? '').trim()]))).filter((x) => keys.some((k) => x[k]))
// ลิงก์ที่หน้าร้านแสดงเป็นปุ่ม (Facebook/แผนที่): รับเฉพาะ http(s) กัน javascript:/data: ที่ทำงานเมื่อลูกค้ากด · ไม่ถูกต้อง = ว่าง
const webUrl = (v) => {
  const s = String(v ?? '').trim()
  if (!s) return ''
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '' } catch { return '' }
}
export function saveStorefront(d) {
  Object.assign(db.storefront, {
    heroTitle: String(d.heroTitle ?? '').trim(), heroText: String(d.heroText ?? '').trim(), heroImage: d.heroImage || '',
    about: String(d.about ?? '').trim(), address: String(d.address ?? '').trim(), mapUrl: webUrl(d.mapUrl),
    phone: phoneDigits(d.phone), facebookUrl: webUrl(d.facebookUrl),
    hours: pairs(d.hours, ['days', 'time']), howToOrder: pairs(d.howToOrder, ['title', 'text']),
    faq: pairs(d.faq, ['q', 'a']), policies: pairs(d.policies, ['title', 'text']),
    gallery: (d.gallery || []).filter((g) => g.image).map((g) => ({ image: g.image, caption: String(g.caption ?? '').trim() })),
    displayAds: normalizeDisplayAds(d.displayAds),
  })
}
const clampRating = (v) => Math.min(5, Math.max(1, Math.round(Number(v) || 0)))
// แอดมินกรอกรีวิวเอง (อนุมัติทันที) · มี id = แก้
export function saveReview(d) {
  const name = String(d.name ?? '').trim()
  const text = String(d.text ?? '').trim()
  if (!name || !text) return null
  const data = { name: name.slice(0, 60), text: text.slice(0, 500), rating: clampRating(d.rating) }
  const cur = d.id ? db.reviews.find((x) => x.id === d.id) : null
  if (cur) return Object.assign(cur, data)
  const r = { id: uid('rv'), customerId: null, orderId: null, source: 'admin', status: 'approved', createdAt: now(), ...data }
  db.reviews.unshift(r)
  return r
}
export function setReviewStatus(id, status) {
  const r = db.reviews.find((x) => x.id === id)
  if (r && ['pending', 'approved', 'rejected'].includes(status)) r.status = status
}
export function removeReview(id) {
  const i = db.reviews.findIndex((x) => x.id === id)
  if (i >= 0) db.reviews.splice(i, 1)
}

// ---------- ระบบลูกค้า (จำลอง) ----------
// ทุกฟังก์ชันฝั่งลูกค้าอ่าน/เขียนผ่าน customerSession.customerId เท่านั้น (เลียน RLS: เห็น/แก้ได้เฉพาะของตัวเอง)
// ของจริง: ตาราง customer_accounts / otps + Edge Function + RLS (ดู docs/customer-auth.md)
export const customerSession = reactive({ customerId: null })
const liveCustomerByPhone = (phone) => db.customers.find((c) => !c.deleted && phone && phoneDigits(c.phone) === phone) || null
const accountByPhone = (phone) => db.customerAccounts.find((a) => a.phone === phone) || null
const myAccount = () => db.customerAccounts.find((a) => a.customerId === customerSession.customerId) || null
export const myCustomer = () => db.customers.find((c) => c.id === customerSession.customerId && !c.deleted) || null
// โหมด Supabase + ไม่ใช่พนักงาน: บัญชีลูกค้าอยู่ที่เซิร์ฟเวอร์ (Edge Function customer-auth) ไม่ใช่ข้อมูลจำลองในเครื่อง
const remoteCust = () => supabaseEnabled && !staffState.staff
const ACCT_BLOCK = 'ยังแก้ข้อมูลบัญชีผ่านหน้าเว็บไม่ได้ในตอนนี้ กรุณาแจ้งร้านทางแชท'
const REMOTE_OTP = ['register', 'reset', 'change_pin', 'change_phone', 'delete']
// OTP ของบัญชีที่ล็อกอินอยู่ (เปลี่ยน PIN/เบอร์/ลบข้อมูล) ต้องแนบเซสชัน · เซิร์ฟเวอร์ส่งไปเบอร์ของบัญชีเอง (change_phone ส่งไปเบอร์ใหม่)
const remoteOtpBody = (phone, purpose) => ({ phone: phoneDigits(phone), purpose, ...(NEEDS_LOGIN.includes(purpose) ? { session: readSessionToken() } : {}) })
export const customerLogout = () => {
  if (remoteCust()) {
    const t = readSessionToken()
    clearSessionToken()
    clearBundle(db, customerSession.customerId)
    if (t) callAuth('logout', { session: t })
  }
  customerSession.customerId = null
}
// คำสั่งของลูกค้าที่ล็อกอิน (แนบเซสชัน) → เซิร์ฟเวอร์ตรวจสิทธิ์และคืนข้อมูลล่าสุดของลูกค้า
async function remoteAct(action, body = {}) {
  const t = readSessionToken()
  if (!t || !customerSession.customerId) return { error: 'กรุณาเข้าสู่ระบบ' }
  const r = await callAuth(action, { ...body, session: t })
  if (r.ok && r.customer) { injectBundle(db, r); return { ok: true } }
  // 401 ของคำขอที่ใช้เซสชันเก่า ต้องไม่ลบเซสชันใหม่ที่เพิ่งเข้าสู่ระบบสำเร็จระหว่างนั้น
  if (r.status === 401 && readSessionToken() === t) { clearSessionToken(); clearBundle(db, customerSession.customerId); customerSession.customerId = null }
  return { error: r.error }
}
function enterRemote(r) {
  saveSessionToken(r.session.token)
  customerSession.customerId = injectBundle(db, r)
}
// เปิดหน้าเว็บใหม่: ถ้ามีเซสชันค้างอยู่ (14 วัน) → กลับเข้าบัญชีอัตโนมัติ
export async function restoreCustomerSession() {
  const t = readSessionToken()
  if (!t || !remoteCust() || customerSession.customerId) return false
  const r = await callAuth('session', { session: t })
  if (r.ok && r.customer) { customerSession.customerId = injectBundle(db, r); return true }
  if (r.status === 401 && readSessionToken() === t) clearSessionToken() // ไม่ลบเซสชันใหม่ที่เพิ่งเข้าสู่ระบบระหว่างรอ
  return false
}
// ดึงข้อมูลบัญชีล่าสุดจากเซิร์ฟเวอร์ (คูปอง คะแนน ออร์เดอร์) หลังกิจกรรมที่สร้างคูปองนอกหน้าบัญชี เช่น ลุ้นโชคท้ายบิล
export async function refreshCustomerBundle() {
  const t = readSessionToken()
  if (!t || !remoteCust()) return false
  const r = await callAuth('session', { session: t })
  if (r.ok && r.customer) { customerSession.customerId = injectBundle(db, r); return true }
  return false
}
const NEEDS_LOGIN = ['change_pin', 'change_phone', 'delete']

// ขอ OTP (จำลอง: คืน simCode ให้แสดงบนจอ · ของจริงส่ง SMS ผ่านระบบ SMS ของร้านและไม่คืนรหัส)
export function requestOtp(phoneRaw, purpose) {
  // โหมดออนไลน์: คืน Promise (เซิร์ฟเวอร์ส่ง SMS จริง ไม่คืนรหัส) · ผู้เรียกใช้ await เสมอ
  if (remoteCust()) return REMOTE_OTP.includes(purpose) ? callAuth('otp_request', remoteOtpBody(phoneRaw, purpose)) : Promise.resolve({ error: ACCT_BLOCK })
  if (!OTP_PURPOSE[purpose]) return { error: 'ไม่รู้จักประเภทรหัส' }
  let phone = phoneDigits(phoneRaw)
  const me = myAccount()
  if (NEEDS_LOGIN.includes(purpose)) {
    if (!me) return { error: 'กรุณาเข้าสู่ระบบก่อน' }
    if (purpose !== 'change_phone') phone = me.phone // ส่งไปเบอร์ของบัญชีเสมอ
  }
  if (!phoneValid(phone)) return { error: 'กรอกเบอร์โทรให้ถูกต้อง' }
  if (purpose === 'register' && accountByPhone(phone)) return { error: 'เบอร์นี้สมัครแล้ว กรุณาเข้าสู่ระบบ' }
  if (purpose === 'reset' && !accountByPhone(phone)) return { error: 'ไม่พบบัญชีของเบอร์นี้' }
  if (purpose === 'change_phone') {
    if (phone === me.phone) return { error: 'เป็นเบอร์เดิมของคุณ' }
    const owner = liveCustomerByPhone(phone)
    if (accountByPhone(phone) || (owner && owner.id !== me.customerId)) return { error: 'เบอร์นี้ถูกใช้แล้ว' }
  }
  const last = db.otps.filter((o) => o.phone === phone && o.purpose === purpose).sort((a, b) => b.sentAt - a.sentAt)[0]
  if (last && Date.now() - last.sentAt < OTP.resendMs) {
    const wait = Math.ceil((OTP.resendMs - (Date.now() - last.sentAt)) / 1000)
    return { error: `ขอรหัสใหม่ได้ในอีก ${wait} วินาที`, wait }
  }
  for (let i = db.otps.length - 1; i >= 0; i--) if (db.otps[i].phone === phone && db.otps[i].purpose === purpose) db.otps.splice(i, 1)
  const o = { id: uid('otp'), phone, purpose, code: genOtp(), sentAt: Date.now(), expiresAt: Date.now() + OTP.ttlMs, attempts: 0, verifiedUntil: 0, used: false, accountId: NEEDS_LOGIN.includes(purpose) ? me.customerId : null }
  db.otps.push(o)
  return { ok: true, phone, simCode: o.code }
}
// ตรวจรหัส OTP → คืน token ไปใช้ในขั้นถัดไป (register: knownCustomer = เบอร์นี้มีลูกค้าในระบบแล้ว ไม่ต้องกรอกชื่อ)
export function verifyOtp(phoneRaw, purpose, code) {
  if (remoteCust()) return REMOTE_OTP.includes(purpose) ? callAuth('otp_verify', { ...remoteOtpBody(phoneRaw, purpose), code: String(code ?? '') }) : Promise.resolve({ error: ACCT_BLOCK })
  const me = myAccount()
  const phone = NEEDS_LOGIN.includes(purpose) && purpose !== 'change_phone' ? me?.phone : phoneDigits(phoneRaw)
  const o = db.otps.filter((x) => x.phone === phone && x.purpose === purpose && !x.used).sort((a, b) => b.sentAt - a.sentAt)[0]
  if (!o) return { error: 'ยังไม่ได้ขอรหัส กรุณาขอรหัสก่อน', expired: true }
  if (o.accountId && o.accountId !== customerSession.customerId) return { error: 'ไม่มีสิทธิ์ใช้รหัสนี้' }
  if (Date.now() > o.expiresAt) return { error: 'รหัสหมดอายุ กรุณาขอรหัสใหม่', expired: true }
  if (o.attempts >= OTP.maxTries) return { error: 'กรอกผิดเกินกำหนด กรุณาขอรหัสใหม่', expired: true }
  if (!isOtpCode(code) || !safeEqual(code, o.code)) {
    o.attempts++
    const left = OTP.maxTries - o.attempts
    return left > 0 ? { error: `รหัสไม่ถูกต้อง (เหลือ ${left} ครั้ง)` } : { error: 'กรอกผิดเกินกำหนด กรุณาขอรหัสใหม่', expired: true }
  }
  o.verifiedUntil = Date.now() + OTP.verifiedMs
  return { ok: true, token: o.id, knownCustomer: purpose === 'register' ? !!liveCustomerByPhone(phone) : undefined }
}
// token ที่ยืนยันแล้วและยังไม่หมดเวลา/ยังไม่ถูกใช้ (ผูกกับ purpose, เบอร์ และเจ้าของบัญชี)
function findVerified(token, purpose, phone = null) {
  const o = db.otps.find((x) => x.id === token && x.purpose === purpose && !x.used && x.verifiedUntil > Date.now())
  if (!o) return null
  if (phone != null && o.phone !== phone) return null
  if (o.accountId && o.accountId !== customerSession.customerId) return null
  return o
}
const NEED_OTP = { error: 'กรุณายืนยัน OTP ก่อน (รหัสอาจหมดเวลา)' }
async function makeCredential(pin) {
  const salt = randomHex()
  return { salt, pinHash: await hashPin(pin, salt) }
}
// สมัคร: เบอร์ที่มีลูกค้าอยู่แล้ว (พนักงานสร้างไว้) → ผูกกับลูกค้าเดิม · เบอร์ใหม่ → สร้างลูกค้า (ต้องมีชื่อ)
export async function registerAccount({ token, phone: phoneRaw, name = '', pin, consent = false }) {
  if (remoteCust()) {
    const r = await callAuth('register', { token, phone: phoneDigits(phoneRaw), name, pin, consent })
    if (!r.ok) return { error: r.error }
    enterRemote(r)
    return { ok: true, linked: !!r.linked }
  }
  const phone = phoneDigits(phoneRaw)
  const o = findVerified(token, 'register', phone)
  if (!o) return NEED_OTP
  if (!consent) return { error: 'ต้องยอมรับนโยบายความเป็นส่วนตัวและเงื่อนไขการใช้งานก่อนสมัคร' }
  const weak = weakPin(pin, phone)
  if (weak) return { error: weak }
  if (accountByPhone(phone)) return { error: 'เบอร์นี้สมัครแล้ว กรุณาเข้าสู่ระบบ' }
  let cu = liveCustomerByPhone(phone)
  const linked = !!cu
  if (cu && db.customerAccounts.some((a) => a.customerId === cu.id)) return { error: 'ลูกค้านี้มีบัญชีอยู่แล้ว' }
  if (!cu) {
    const n = String(name).trim().slice(0, 100)
    if (!n) return { error: 'กรอกชื่อ' }
    cu = addCustomer({ name: n, phone, note: 'สมัครเองจากหน้าร้าน' })
    cu.promoOptIn = false
  }
  db.customerAccounts.push({ customerId: cu.id, phone, ...(await makeCredential(pin)), failed: 0, lockedUntil: 0, createdAt: now() })
  o.used = true
  addConsents(cu.id, ACCOUNT_CONSENT_KINDS, 'register')
  customerSession.customerId = cu.id
  return { ok: true, linked }
}
// เข้าสู่ระบบ: เบอร์ + PIN · ผิด 5 ครั้งล็อก 15 นาที (ข้อความผิดทั่วไปไม่บอกว่าเบอร์มีในระบบไหม)
export async function loginPin(phoneRaw, pin) {
  // เบราว์เซอร์นี้ยังเปิดหลังบ้านพนักงานค้างอยู่ → ไม่ใช้เส้นทางลูกค้าบนเซิร์ฟเวอร์ (เดิมจะขึ้น "PIN ไม่ถูกต้อง" ทั้งที่ PIN ถูก)
  if (supabaseEnabled && staffState.staff) return { error: 'เบราว์เซอร์นี้เปิดหลังบ้านพนักงานค้างอยู่ · ออกจากระบบพนักงานก่อน แล้วเข้าบัญชีลูกค้าใหม่' }
  if (remoteCust()) {
    const r = await callAuth('login', { phone: phoneDigits(phoneRaw), pin })
    if (!r.ok) return { error: r.error, ...(r.locked ? { locked: true } : {}) }
    enterRemote(r)
    return { ok: true }
  }
  const phone = phoneDigits(phoneRaw)
  const bad = { error: 'เบอร์โทรหรือ PIN ไม่ถูกต้อง' }
  const a = accountByPhone(phone)
  if (!a || !isPin(pin)) return bad
  if (a.lockedUntil > Date.now()) return { error: `ลองผิดเกินกำหนด ล็อกอีก ${Math.ceil((a.lockedUntil - Date.now()) / 60e3)} นาที หรือใช้ "ลืม PIN"`, locked: true }
  if (!safeEqual(await hashPin(pin, a.salt), a.pinHash)) {
    a.failed++
    if (a.failed >= PIN.maxFails) {
      Object.assign(a, { failed: 0, lockedUntil: Date.now() + PIN.lockMs })
      return { error: `ใส่ PIN ผิดครบ ${PIN.maxFails} ครั้ง ล็อก ${PIN.lockMs / 60e3} นาที หรือใช้ "ลืม PIN"`, locked: true }
    }
    return { error: `เบอร์โทรหรือ PIN ไม่ถูกต้อง (เหลือ ${PIN.maxFails - a.failed} ครั้ง)` }
  }
  a.failed = 0
  customerSession.customerId = a.customerId
  return { ok: true }
}
// ลืม PIN (ยังไม่ล็อกอิน): ยืนยัน OTP แล้วตั้ง PIN ใหม่ ปลดล็อกบัญชี
// แอดมินตั้ง PIN ใหม่ให้ลูกค้า (ต้องเข้าสู่ระบบพนักงานที่มีสิทธิ์จัดการ) · ลูกค้าจะถูกออกจากระบบทุกเครื่อง
export async function adminResetCustomerPin(phoneRaw, pin) {
  const r = await callAuth('admin_reset_pin', { phone: phoneDigits(phoneRaw), pin })
  return r.ok ? { ok: true } : { error: r.error || 'ตั้ง PIN ไม่สำเร็จ' }
}

export async function resetPin({ token, phone: phoneRaw, pin }) {
  if (remoteCust()) {
    const r = await callAuth('reset', { token, phone: phoneDigits(phoneRaw), pin })
    if (r.ok) clearSessionToken()
    return r.ok ? { ok: true } : { error: r.error }
  }
  const phone = phoneDigits(phoneRaw)
  const o = findVerified(token, 'reset', phone)
  const a = accountByPhone(phone)
  if (!o || !a) return NEED_OTP
  const weak = weakPin(pin, phone)
  if (weak) return { error: weak }
  Object.assign(a, await makeCredential(pin), { failed: 0, lockedUntil: 0 })
  o.used = true
  return { ok: true }
}
// เปลี่ยน PIN (ล็อกอินอยู่): ต้องยืนยัน OTP ก่อน
export async function changePin({ token, pin }) {
  if (remoteCust()) return remoteAct('change_pin', { token, pin })
  const a = myAccount()
  const o = findVerified(token, 'change_pin', a?.phone)
  if (!a || !o) return NEED_OTP
  const weak = weakPin(pin, a.phone)
  if (weak) return { error: weak }
  Object.assign(a, await makeCredential(pin), { failed: 0, lockedUntil: 0 })
  o.used = true
  return { ok: true }
}
// เปลี่ยนเบอร์: OTP ส่งไปเบอร์ใหม่
export function changePhone({ token, phone: phoneRaw }) {
  if (remoteCust()) return remoteAct('change_phone', { token, phone: phoneDigits(phoneRaw) }) // Promise ในโหมดออนไลน์
  const phone = phoneDigits(phoneRaw)
  const a = myAccount()
  const cu = myCustomer()
  const o = findVerified(token, 'change_phone', phone)
  if (!a || !cu || !o) return NEED_OTP
  const owner = liveCustomerByPhone(phone)
  if (accountByPhone(phone) || (owner && owner.id !== cu.id)) return { error: 'เบอร์นี้ถูกใช้แล้ว' }
  a.phone = phone
  cu.phone = phone
  o.used = true
  return { ok: true }
}
// ข้อมูลของฉัน (เฉพาะช่องที่ลูกค้าเห็นได้ ไม่รวมหมายเหตุของพนักงาน)
export function myProfile() {
  const c = myCustomer()
  return c ? { id: c.id, name: c.name, phone: c.phone, promoOptIn: !!c.promoOptIn, spins: c.spins || 0, points: customerPoints(c), scanCode: c.scanCode || '' } : null
}
// รหัสสมาชิกสำหรับบาร์โค้ด: ออนไลน์ให้เซิร์ฟเวอร์สร้าง (ensure_scan_code) · โหมดเครื่องเดียวสร้างในเครื่อง
export async function ensureMyScanCode() {
  const c = myCustomer()
  if (!c) return { error: 'กรุณาเข้าสู่ระบบ' }
  if (c.scanCode) return { ok: true }
  if (remoteCust()) return remoteAct('ensure_scan_code')
  c.scanCode = newMemberScanCode()
  return { ok: true }
}
// แก้ได้เฉพาะ ชื่อ / รับข่าว-โปร (เบอร์แก้ผ่าน changePhone ที่ต้องยืนยัน OTP)
export function updateMyProfile({ name, promoOptIn }) {
  if (remoteCust()) return remoteAct('update_profile', { name, promoOptIn }) // Promise ในโหมดออนไลน์
  const c = myCustomer()
  if (!c) return { error: 'กรุณาเข้าสู่ระบบ' }
  const n = String(name ?? c.name).trim()
  if (!n) return { error: 'กรอกชื่อ' }
  c.name = n.slice(0, 100)
  // ลูกค้ากดเปิดรับเองเท่านั้นที่บันทึกเวลายินยอม (ตามกติกาประชาสัมพันธ์)
  const consent = promoConsentPatch(c, !!promoOptIn, now())
  c.promoOptIn = consent.promoOptIn
  if (consent.promoConsentAt) c.promoConsentAt = consent.promoConsentAt
  else delete c.promoConsentAt
  return { ok: true }
}
const reviewOfOrder = (id) => db.reviews.find((r) => r.orderId === id)
// ออร์เดอร์ของฉัน (รวมบิลหน้าร้านที่ผูกสมาชิก) · ไม่รวมประวัติภายใน/ต้นทุน/กำไร
export function myOrders() {
  const id = customerSession.customerId
  if (!id || !myCustomer()) return []
  return db.orders
    .filter((o) => o.customerId === id && o.status !== 'draft')
    .map((o) => publicOrderView(o, { owner: true }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
export function myOrder(orderId) {
  const o = ctxOrder({ orderId })
  return o ? publicOrderView(o, { owner: true }) : null
}
export const myBirthdays = () => (myCustomer() ? birthdayList(customerSession.customerId).map((b) => ({ name: b.name, md: b.md })) : [])
// เขียนรีวิว: เฉพาะออร์เดอร์ของตัวเองที่ส่งมอบแล้ว 1 รีวิวต่อออร์เดอร์ → รอแอดมินอนุมัติ
export function submitReview({ orderId, rating, text }) {
  if (remoteCust()) return remoteAct('submit_review', { orderId, rating, text }) // Promise ในโหมดออนไลน์
  return submitReviewLocal({ orderId, rating, text })
}
// เวอร์ชันในเครื่อง (ข้อมูลตัวอย่าง/โหมดจำลอง) — ไม่เรียกเซิร์ฟเวอร์
export function submitReviewLocal({ orderId, rating, text }) {
  const c = myCustomer()
  const o = db.orders.find((x) => x.id === orderId && x.customerId === c?.id)
  if (!c || !o) return { error: 'ไม่พบออร์เดอร์' }
  if (o.status !== 'delivered') return { error: 'รีวิวได้หลังรับสินค้าแล้ว' }
  if (reviewOfOrder(o.id)) return { error: 'ออร์เดอร์นี้รีวิวแล้ว' }
  const t = String(text ?? '').trim()
  if (!t) return { error: 'กรอกข้อความรีวิว' }
  db.reviews.unshift({ id: uid('rv'), customerId: c.id, orderId: o.id, source: 'customer', status: 'pending', name: c.name.trim().split(/\s+/)[0].slice(0, 60), rating: clampRating(rating), text: t.slice(0, 500), createdAt: now() })
  return { ok: true }
}

export const findCustomerByPhone = (phone) => liveCustomerByPhone(phoneDigits(phone))
// POS: พนักงานสมัครสมาชิกให้ลูกค้าหน้าเคาน์เตอร์ (ชื่อ + เบอร์ ต้องยืนยันว่าลูกค้ารับทราบนโยบาย/เงื่อนไขคะแนน) · เบอร์ซ้ำ = ใช้ลูกค้าเดิม
// ไม่ได้ตั้ง PIN (ลูกค้ายังสมัครเข้าเว็บทีหลังได้ด้วยเบอร์เดิม) · รับข่าว/โปร = ปิดไว้ก่อน
export function quickMember({ name, phone, agreed }) {
  const ph = phoneDigits(phone)
  if (!phoneValid(ph)) return { error: 'กรอกเบอร์โทรให้ถูกต้อง' }
  const old = findCustomerByPhone(ph)
  if (old) return { ok: true, customer: old, existing: true }
  const n = String(name ?? '').trim().slice(0, 100)
  if (!n) return { error: 'กรอกชื่อ' }
  if (!agreed) return { error: 'ต้องยืนยันว่าลูกค้ารับทราบนโยบายความเป็นส่วนตัวและเงื่อนไขคะแนนสะสม' }
  const c = addCustomer({ name: n, phone: ph, note: 'สมัครที่หน้าร้าน (POS)' })
  if (c.error) return c
  c.promoOptIn = false
  addConsents(c.id, ACCOUNT_CONSENT_KINDS, 'pos')
  return { ok: true, customer: c, existing: false }
}

// ---------- ข้อความกฎหมาย + การยินยอม ----------
export const legalDoc = (kind) => db.legal.docs[kind]
// ข้อความฉบับมาตรฐานอยู่ในไฟล์แยก (legalTexts.js) ไม่ฝังในโค้ดหลัก · โหลดเมื่อหน้าที่แสดงข้อความกฎหมายเปิด (LegalText / ManageLegal) · ใส่เฉพาะฉบับที่ยังว่าง (ข้อความที่ร้านบันทึกไว้ไม่ถูกทับ)
const LEGAL_DEFAULT_NAMES = { privacy: 'DEFAULT_PRIVACY', terms: 'DEFAULT_TERMS', cookie: 'DEFAULT_COOKIE' }
export async function legalDefaultText(kind) {
  const name = LEGAL_DEFAULT_NAMES[kind]
  return name ? (await import('../lib/legalTexts.js'))[name] : ''
}
let legalDefaultsLoad = null // โหลดครั้งเดียว เรียกซ้ำได้โดยไม่โหลดซ้ำ
export function loadLegalDefaultTexts() {
  legalDefaultsLoad ||= (async () => {
    const t = await import('../lib/legalTexts.js')
    for (const [k, name] of Object.entries(LEGAL_DEFAULT_NAMES)) {
      const d = db.legal?.docs?.[k]
      if (d && !d.text) d.text = t[name]
    }
  })().catch((e) => { legalDefaultsLoad = null; throw e })
  return legalDefaultsLoad
}
// ค่าที่แทนตัวแปร {ชื่อ} ในข้อความ (ดู LEGAL_VARS ใน legalDefaults.js)
export function legalVars() {
  const c = db.legal.contact
  const l = db.loyalty
  return {
    ชื่อร้าน: db.shop.name, ผู้ควบคุมข้อมูล: c.controller, ที่อยู่: c.address, อีเมลติดต่อ: c.email, เบอร์ติดต่อ: phoneDigits(c.phone) ? formatPhone(c.phone) : '',
    ระยะเก็บบัญชี: c.retentionAccount, ระยะเก็บบัญชีภาษี: c.retentionAccounting, ระยะเก็บแชท: c.retentionChat,
    อัตราสะสม: l.earnPer, มูลค่าคะแนน: l.pointValue, อายุคะแนน: l.pointExpireDays, อายุคูปอง: l.couponExpireDays,
  }
}
// แก้ข้อความ (แอดมิน) · bump = ขึ้นเวอร์ชัน → ลูกค้าที่ล็อกอินอยู่ต้องกดยอมรับใหม่ · ไม่ bump = แก้คำผิดเฉพาะข้อความ
export function saveLegal(kind, { title, text, bump = true }) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const d = db.legal.docs[kind]
  if (!d) return { error: 'ไม่พบเอกสาร' }
  const t = String(text ?? '').trim()
  if (!t) return { error: 'ข้อความต้องไม่ว่าง' }
  const changed = t !== d.text
  Object.assign(d, { title: String(title ?? d.title).trim() || d.title, text: t })
  if (changed && bump) Object.assign(d, { version: d.version + 1, updatedAt: now() })
  else if (changed) d.updatedAt = now()
  return { ok: true, version: d.version }
}
export function saveLegalContact(c) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const n = (v, def) => (Number(v) >= 0 && v !== '' && v != null ? Number(v) : def)
  const cur = db.legal.contact
  Object.assign(cur, {
    controller: String(c.controller ?? '').trim(), address: String(c.address ?? '').trim(), email: String(c.email ?? '').trim(), phone: phoneDigits(c.phone),
    retentionAccount: n(c.retentionAccount, cur.retentionAccount), retentionAccounting: n(c.retentionAccounting, cur.retentionAccounting), retentionChat: n(c.retentionChat, cur.retentionChat),
  })
  return { ok: true }
}
function addConsents(customerId, kinds, via) {
  for (const kind of kinds) {
    const version = db.legal.docs[kind].version
    if (db.consents.some((x) => x.customerId === customerId && x.kind === kind && x.version === version)) continue
    db.consents.push({ id: uid('cs'), customerId, kind, version, detail: null, at: now(), via })
  }
}
// คุกกี้: บันทึกหลักฐานการเลือก (ไม่ระบุตัวตน) · ค่าจริงเก็บใน localStorage ของลูกค้า (lib/consent.js)
export function recordCookieConsent({ analytics = false, marketing = false } = {}) {
  const version = db.legal.docs.cookie.version
  db.consents.push({ id: uid('cs'), customerId: null, kind: 'cookie', version, detail: { analytics: !!analytics, marketing: !!marketing }, at: now(), via: 'banner' })
  return version
}
// เวอร์ชันล่าสุดที่ลูกค้ายอมรับ (0 = ยังไม่เคย)
const consentedVersion = (customerId, kind) => db.consents.filter((x) => x.customerId === customerId && x.kind === kind).reduce((m, x) => Math.max(m, x.version), 0)
// เอกสารที่ลูกค้าต้องยอมรับ (ยังไม่เคย หรือเวอร์ชันใหม่กว่า) · คืน [] = ใช้บัญชีได้
export function needsConsent(customerId = customerSession.customerId) {
  if (!customerId) return []
  return ACCOUNT_CONSENT_KINDS.filter((k) => consentedVersion(customerId, k) < db.legal.docs[k].version)
}
// ลูกค้าที่ล็อกอินอยู่กดยอมรับเวอร์ชันปัจจุบัน
export function acceptConsent(via = 'reconsent') {
  if (remoteCust()) return remoteAct('accept_consent') // Promise ในโหมดออนไลน์
  const id = customerSession.customerId
  if (!id || !myCustomer()) return { error: 'กรุณาเข้าสู่ระบบ' }
  addConsents(id, ACCOUNT_CONSENT_KINDS, via)
  return { ok: true }
}
// สถิติหน้าแอดมิน: บัญชีที่ยอมรับเวอร์ชันปัจจุบัน / ทั้งหมด
export function consentStats(kind) {
  const v = db.legal.docs[kind].version
  if (kind === 'cookie') return { accepted: db.consents.filter((x) => x.kind === 'cookie' && x.version === v).length, total: null }
  return { accepted: db.customerAccounts.filter((a) => consentedVersion(a.customerId, kind) >= v).length, total: db.customerAccounts.length }
}

// ---------- คำขอลบข้อมูล ----------
// ลูกค้าส่งคำขอ (ต้องยืนยัน OTP) → แอดมินอนุมัติ/ปฏิเสธ · อนุมัติ = ลบตัวตน เก็บออร์เดอร์/การชำระแบบนิรนาม
export const myDeletionRequest = () => db.deletionRequests.find((r) => r.customerId === customerSession.customerId && r.status === 'pending') || db.deletionRequests.filter((r) => r.customerId === customerSession.customerId)[0] || null
export function requestDeletion({ token, note = '' }) {
  if (remoteCust()) return remoteAct('request_deletion', { token, note }) // Promise ในโหมดออนไลน์
  const a = myAccount()
  const o = findVerified(token, 'delete', a?.phone)
  if (!a || !o) return NEED_OTP
  if (db.deletionRequests.some((r) => r.customerId === a.customerId && r.status === 'pending')) return { error: 'มีคำขอที่รอตรวจสอบอยู่แล้ว' }
  db.deletionRequests.unshift({ id: uid('dr'), customerId: a.customerId, status: 'pending', customerNote: String(note).trim().slice(0, 300), reason: '', createdAt: now(), decidedAt: null, decidedBy: '' })
  o.used = true
  emitStaffBell('deletion_request', { text: findCustomer(a.customerId)?.name || '' })
  return { ok: true }
}
// สิ่งที่ทำให้ยังอนุมัติลบไม่ได้: ออร์เดอร์ที่ยังไม่จบ / ยอดค้างชำระ
export function deletionBlockers(customerId) {
  const mine = db.orders.filter((o) => o.customerId === customerId && o.status !== 'cancelled')
  const out = []
  const open = mine.filter((o) => o.status !== 'delivered')
  if (open.length) out.push(`มีออร์เดอร์ที่ยังไม่จบ ${open.length} รายการ (${open.map((o) => o.code).join(', ')})`)
  const owing = mine.filter((o) => orderTotals(o).balance > 0)
  if (owing.length) out.push(`มียอดค้างชำระ ${owing.length} ออร์เดอร์ (${owing.map((o) => o.code).join(', ')})`)
  return out
}
export const pendingDeletions = () => db.deletionRequests.filter((r) => r.status === 'pending').length
// ลบตัวตน: ข้อมูลส่วนตัว บัญชี/PIN แชท ใบเสนอ คะแนน/คูปอง รีวิว คิวข้อความ และรายละเอียดส่วนตัวในออร์เดอร์
// เก็บ: ออร์เดอร์ รายการ ยอดเงินและการชำระ (ตัดชื่อ/ที่อยู่/วันเกิด/รูป/สลิป/ข้อความบนเค้ก) ผูกกับ "ลูกค้าที่ลบแล้ว"
function scrubCustomer(id) {
  const cu = findCustomer(id)
  const orderIds = new Set(db.orders.filter((o) => o.customerId === id).map((o) => o.id))
  const addrs = new Set([cu.phone, cu.fbPsid].filter(Boolean))
  cu.places = []
  const chatIds = new Set(db.chats.filter((c) => c.customerId === id).map((c) => c.id))
  const textGroups = new Set(db.optionGroups.filter((g) => g.type === 'text').map((g) => g.id))
  for (const o of db.orders) {
    if (o.customerId !== id) continue
    Object.assign(o, { birthday: null, address: '', chatId: null, placeName: '', mapUrl: '', detail: '' })
    for (const it of o.items) {
      for (const p of it.workPhotos || []) unpublishPhoto(o, it, p)
      it.workPhotos = []
      it.note = ''
      it.images = []
      for (const k of Object.keys(it.selections || {})) if (textGroups.has(k)) delete it.selections[k]
      for (const t of it.tiers || []) for (const k of Object.keys(t.selections || {})) if (textGroups.has(k)) delete t.selections[k]
    }
    for (const p of o.payments) Object.assign(p, { slip: '', note: '' })
    if (o.cancel) o.cancel.refundNote = ''
  }
  dropCustomerLinked(id, orderIds, chatIds, addrs)
  db.customerAccounts = db.customerAccounts.filter((a) => a.customerId !== id)
  // OTP: ลบของเจ้าของบัญชีนี้ + ที่ใช้แล้ว/หมดอายุทั้งหมด (กันเบอร์เก่าตกค้างหลังเปลี่ยนเบอร์)
  db.otps = db.otps.filter((o) => !addrs.has(o.phone) && o.accountId !== id && !o.used && o.expiresAt > Date.now())
  Object.assign(cu, { name: 'ลูกค้าที่ลบแล้ว', phone: '', note: '', fbPsid: '', promoOptIn: false, active: false, deleted: true, deletedAt: now(), ledger: [], spins: 0 })
  delete cu.tax
}
// เอาข้อมูลที่ผูกกับลูกค้าออกจากเครื่อง (แชท ใบเสนอ คูปอง รีวิว คิวข้อความ ลิงก์ กันส่งซ้ำ) · ใช้ทั้งโหมดตัวอย่าง และหลังเซิร์ฟเวอร์ลบแล้ว (การซิงก์ลบซ้ำได้ไม่เป็นไร)
function dropCustomerLinked(id, orderIds, chatIds, addrs) {
  db.orderLinks = db.orderLinks.filter((l) => !orderIds.has(l.orderId)) // ลิงก์ออร์เดอร์ของลูกค้านี้ใช้ไม่ได้อีก
  for (let i = db.chats.length - 1; i >= 0; i--) if (chatIds.has(db.chats[i].id)) db.chats.splice(i, 1)
  for (const k of chatIds) delete db.chatDrafts[k]
  for (let i = db.quotes.length - 1; i >= 0; i--) if (chatIds.has(db.quotes[i].chatId)) db.quotes.splice(i, 1)
  for (let i = db.coupons.length - 1; i >= 0; i--) if (db.coupons[i].customerId === id) db.coupons.splice(i, 1)
  for (let i = db.reviews.length - 1; i >= 0; i--) if (db.reviews[i].customerId === id) db.reviews.splice(i, 1)
  for (let i = db.outbox.length - 1; i >= 0; i--) if (orderIds.has(db.outbox[i].orderId) || addrs.has(db.outbox[i].to)) db.outbox.splice(i, 1)
  db.birthdayGreeted = db.birthdayGreeted.filter((k) => !k.startsWith(`${id}|`))
  db.notifySent = db.notifySent.filter((k) => !k.includes(`|${id}|`))
  if (customerSession.customerId === id) customerSession.customerId = null
}
// ลบที่ฐานข้อมูล (ตั้งโดยชั้นเชื่อม Supabase: RPC punpang_purge_customer + ลบไฟล์ + โหลดแถวที่ถูกแก้กลับมา)
// purge(customerId, textGroupIds) → { ok, orderIds, chatIds } | { error } · ไม่ตั้ง = โหมดตัวอย่าง ลบในเครื่อง
export const deletionServer = { purge: null }
const PURGE_ERRORS = { open_orders: 'มีออร์เดอร์ที่ยังไม่จบ', balance_due: 'มียอดค้างชำระ', no_customer: 'ไม่พบลูกค้านี้' }
// รูปงานที่เผยแพร่แล้วของออร์เดอร์ (แถวจากฐานข้อมูลก่อนลบ): เอาออกจากแกลเลอรี/หน้าสินค้า และลบไฟล์สาธารณะ
export function unpublishOrderPhotos(orders) {
  for (const o of orders) for (const it of o.items || []) for (const p of it.workPhotos || []) unpublishPhoto(o, it, p)
}
export async function approveDeletion(requestId) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const r = db.deletionRequests.find((x) => x.id === requestId)
  if (!r || r.status !== 'pending') return { error: 'คำขอนี้ดำเนินการแล้ว' }
  const blockers = deletionBlockers(r.customerId)
  if (blockers.length) return { error: blockers.join(' · '), blockers }
  if (deletionServer.purge) {
    const textGroups = db.optionGroups.filter((g) => g.type === 'text').map((g) => g.id)
    const cu = findCustomer(r.customerId)
    const addrs = new Set([cu?.phone, cu?.fbPsid].filter(Boolean))
    const res = await deletionServer.purge(r.customerId, textGroups)
    if (res.error) return { error: PURGE_ERRORS[res.error] || `ลบข้อมูลที่ฐานข้อมูลไม่สำเร็จ: ${res.error}` }
    if (r.status !== 'pending') return { ok: true } // ระหว่างรอมีอีกเครื่องดำเนินการแล้ว
    const orderIds = new Set([...(res.orderIds || []), ...db.orders.filter((o) => o.customerId === r.customerId).map((o) => o.id)])
    const chatIds = new Set([...(res.chatIds || []), ...db.chats.filter((c) => c.customerId === r.customerId).map((c) => c.id)])
    dropCustomerLinked(r.customerId, orderIds, chatIds, addrs)
  } else scrubCustomer(r.customerId)
  Object.assign(r, { status: 'approved', decidedAt: now(), decidedBy: session.role })
  return { ok: true }
}
export function rejectDeletion(requestId, reason) {
  if (!can('manage')) return { error: 'เฉพาะแอดมิน' }
  const r = db.deletionRequests.find((x) => x.id === requestId)
  if (!r || r.status !== 'pending') return { error: 'คำขอนี้ดำเนินการแล้ว' }
  if (!String(reason ?? '').trim()) return { error: 'ใส่เหตุผลที่ปฏิเสธ' }
  Object.assign(r, { status: 'rejected', reason: String(reason).trim().slice(0, 300), decidedAt: now(), decidedBy: session.role })
  return { ok: true }
}

// ข้อมูลตัวอย่าง (เรียกท้ายไฟล์ หลังประกาศฟังก์ชันทั้งหมด)
seed()
seedChats()
