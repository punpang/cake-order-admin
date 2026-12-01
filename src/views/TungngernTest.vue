<script setup>
// หน้าถุงเงิน: ดูการรับยอดจากแอปถุงเงินที่ส่งเข้ามา (ข้อความ รายการรับยอด แอปที่ส่ง ชื่อแอป) รีเฟรชอัตโนมัติ · เฉพาะพนักงานที่มีสิทธิ์ POS (ดูนโยบาย RLS)
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { supabaseEnabled, getSupabase } from '../lib/supabase'
import { dateTime } from '../lib/format'
import ManageShell from '../components/ManageShell.vue'
import { quietly } from '../lib/loading'

const rows = ref([])
const inbox = ref([])
const openId = ref(null)
const tab = ref('messages')
const TABS = [
  { v: 'messages', l: 'ข้อความ' },
  { v: 'transfers', l: 'รับยอด' },
  { v: 'apps', l: 'แอปที่ส่งเข้ามา' },
  { v: 'names', l: 'ชื่อแอป' },
]
const recentInbox = computed(() => inbox.value.slice(0, 50))
const toggle = (id) => { openId.value = openId.value === id ? null : id }
const names = ref([])
const newName = ref('')
const nameErr = ref('')
const err = ref('')
const loadedAt = ref('')
let timer = null

// เพิ่ม/ลบชื่อแอปที่รับ (ชื่อที่แสดงบนโทรศัพท์) · รายการหลายชื่อได้
async function addName() {
  nameErr.value = ''
  const n = newName.value.trim()
  if (!n) return
  if (names.value.some((x) => x.name.toLowerCase() === n.toLowerCase())) { nameErr.value = 'มีชื่อนี้อยู่แล้ว'; return }
  try {
    const c = await getSupabase()
    const r = await c.from('tungngern_app_names').insert({ name: n })
    if (r.error) { nameErr.value = 'เพิ่มไม่สำเร็จ: ' + r.error.message; return }
    newName.value = ''
    await load()
  } catch {
    nameErr.value = 'เพิ่มไม่สำเร็จ'
  }
}
async function removeName(n) {
  nameErr.value = ''
  try {
    const c = await getSupabase()
    const r = await c.from('tungngern_app_names').delete().eq('name', n)
    if (r.error) { nameErr.value = 'ลบไม่สำเร็จ: ' + r.error.message; return }
    await load()
  } catch {
    nameErr.value = 'ลบไม่สำเร็จ'
  }
}

// ปิดบังตัวเลขยาว 6 หลักขึ้นไป (เลขบัญชี/อ้างอิง) ก่อนแสดงผล
const masked = (t) => String(t ?? '').replace(/\d{6,}/g, '••••••')

// สรุปตามแอป: จำนวนครั้ง, ครั้งล่าสุด, จำนวนที่บันทึกได้, เหตุผลล่าสุด
const byApp = computed(() => {
  const m = new Map()
  for (const r of inbox.value) {
    const key = r.app || '(ไม่ระบุ)'
    if (!m.has(key)) m.set(key, { app: key, name: r.app_name || '', count: 0, stored: 0, last: r.received_at, reason: r.reason })
    const x = m.get(key)
    x.count += 1
    if (r.stored) x.stored += 1
  }
  return [...m.values()].sort((a, b) => (a.last < b.last ? 1 : -1))
})

async function load() {
  if (!supabaseEnabled) { err.value = 'โหมดจำลอง: ไม่ได้เชื่อม Supabase'; return }
  try {
    const c = await getSupabase()
    const [t, i, n] = await Promise.all([
      c.from('tungngern_transfers').select('id, ref, amount, received_at, app, text, created_at').order('created_at', { ascending: false }).limit(20),
      c.from('tungngern_inbox').select('id, received_at, app, app_name, event, title, text, stored, reason').order('received_at', { ascending: false }).limit(500),
      c.from('tungngern_app_names').select('name').order('name'),
    ])
    if (t.error || i.error || n.error) { err.value = 'อ่านข้อมูลไม่ได้: ' + (t.error?.message || i.error?.message || n.error?.message); return }
    rows.value = t.data || []
    inbox.value = i.data || []
    names.value = n.data || []
    err.value = ''
    loadedAt.value = dateTime(new Date().toISOString())
  } catch {
    err.value = 'อ่านข้อมูลไม่ได้'
  }
}

const count = computed(() => rows.value.length)

onMounted(() => { load(); timer = setInterval(() => quietly(load), 5000) })
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <ManageShell narrow :toolbar="false" title="ถุงเงิน" subtitle="ทดสอบการรับยอด · รีเฟรชทุก 5 วินาที">
    <div class="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200" :role="err ? 'alert' : 'status'">
      <span class="h-2.5 w-2.5 shrink-0 rounded-full" :class="err ? 'bg-danger-700' : 'bg-success-700'" aria-hidden="true" />
      <p class="min-w-0 flex-1 text-sm text-stone-700">{{ err || (count ? `รับยอดแล้ว ${count} รายการล่าสุด` : 'ยังไม่มีรายการรับยอดเข้ามา') }}</p>
      <span v-if="loadedAt && !err" class="shrink-0 text-xs text-stone-400">ตรวจล่าสุด {{ loadedAt }}</span>
    </div>

    <div class="mt-4 flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="ส่วนของหน้าถุงเงิน">
      <button
        v-for="t in TABS"
        :key="t.v"
        type="button"
        role="tab"
        class="chip shrink-0"
        :class="tab === t.v ? 'chip-on' : 'chip-off'"
        :aria-selected="tab === t.v"
        @click="tab = t.v"
      >{{ t.l }}</button>
    </div>

    <section v-if="tab === 'messages'" class="mt-4" aria-label="ข้อความที่ส่งเข้ามาล่าสุด">
      <p class="mb-2 text-xs text-stone-500">กดแถวเพื่อดูรายละเอียด · แสดง 50 รายการล่าสุด</p>
      <p v-if="!recentInbox.length" class="rounded-2xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200">ยังไม่มีข้อความ</p>
      <ul v-else class="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
        <li v-for="r in recentInbox" :key="r.id">
          <button type="button" class="flex min-h-14 w-full items-center gap-3 p-3 text-left hover:bg-stone-50" :aria-expanded="openId === r.id" @click="toggle(r.id)">
            <span class="w-14 shrink-0 text-xs tabular-nums text-stone-500">{{ dateTime(r.received_at) }}</span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-stone-900">{{ r.app_name || r.app || '-' }}</span>
              <span class="block truncate text-xs text-stone-500">{{ masked(r.text) }}</span>
            </span>
            <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="r.stored ? 'bg-success-50 text-success-700' : 'bg-stone-100 text-stone-600'">{{ r.stored ? 'บันทึกแล้ว' : 'ไม่บันทึก' }}</span>
          </button>
          <dl v-if="openId === r.id" class="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 border-t border-stone-100 bg-stone-50 p-3 text-sm">
            <dt class="text-stone-500">เวลารับ</dt><dd>{{ dateTime(r.received_at) }}</dd>
            <dt class="text-stone-500">ชื่อแอป</dt><dd>{{ r.app_name || '-' }}</dd>
            <dt class="text-stone-500">รหัสแอป</dt><dd class="break-all">{{ r.app || '-' }}</dd>
            <dt class="text-stone-500">เหตุการณ์</dt><dd class="break-all">{{ r.event || '-' }}</dd>
            <dt class="text-stone-500">หัวข้อ</dt><dd class="break-words">{{ masked(r.title) || '-' }}</dd>
            <dt class="text-stone-500">สถานะ</dt><dd>{{ r.stored ? 'บันทึกเป็นยอดรับแล้ว' : 'ไม่บันทึก' }}</dd>
            <dt class="text-stone-500">เหตุผล</dt><dd>{{ r.reason || '-' }}</dd>
            <dt class="text-stone-500">ข้อความ</dt><dd class="break-words whitespace-pre-wrap">{{ masked(r.text) || '-' }}</dd>
          </dl>
        </li>
      </ul>
    </section>

    <section v-if="tab === 'transfers'" class="mt-4" aria-label="รายการรับยอดล่าสุด">
      <p v-if="!rows.length" class="rounded-2xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200">ยังไม่มีรายการรับยอด</p>
      <ul v-else class="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
        <li v-for="r in rows" :key="r.id" class="p-3">
          <div class="flex items-center justify-between gap-2">
            <span class="font-semibold text-stone-800">{{ masked(r.ref) || '-' }}</span>
            <span class="text-xs tabular-nums text-stone-500">{{ dateTime(r.received_at) }}</span>
          </div>
          <div class="mt-1 text-xs text-stone-500">แอป: {{ r.app || '-' }}</div>
          <div class="mt-1 break-words text-sm text-stone-700">{{ masked(r.text) }}</div>
        </li>
      </ul>
    </section>

    <section v-if="tab === 'apps'" class="mt-4" aria-label="แอปที่ส่งเข้ามา">
      <p v-if="!byApp.length" class="rounded-2xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200">ยังไม่มีคำขอเข้ามา</p>
      <ul v-else class="space-y-2">
        <li v-for="a in byApp" :key="a.app" class="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <div class="font-medium text-stone-900">{{ a.name || '-' }}</div>
          <div class="break-all text-xs text-stone-500">{{ a.app }}</div>
          <dl class="mt-2 grid grid-cols-3 gap-2 text-sm">
            <div class="rounded-xl bg-stone-50 p-2"><dt class="text-xs text-stone-500">ครั้ง</dt><dd class="font-semibold tabular-nums">{{ a.count }}</dd></div>
            <div class="rounded-xl bg-stone-50 p-2"><dt class="text-xs text-stone-500">บันทึกได้</dt><dd class="font-semibold tabular-nums">{{ a.stored }}</dd></div>
            <div class="rounded-xl bg-stone-50 p-2"><dt class="text-xs text-stone-500">ล่าสุด</dt><dd class="text-xs">{{ dateTime(a.last) }}</dd></div>
          </dl>
          <p v-if="a.reason" class="mt-2 text-xs text-stone-500">เหตุผลล่าสุด: {{ a.reason }}</p>
        </li>
      </ul>
    </section>

    <section v-if="tab === 'names'" class="mt-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200" aria-label="ชื่อแอปที่รับ">
      <h2 class="text-sm font-semibold text-stone-800">ชื่อแอปที่รับ (ถุงเงิน)</h2>
      <p class="mt-1 text-xs text-stone-500">ใช้ชื่อที่แสดงบนโทรศัพท์ (ไม่สนตัวพิมพ์) เพิ่มได้หลายชื่อ</p>
      <ul class="mt-3 flex flex-wrap gap-2">
        <li v-for="x in names" :key="x.name" class="flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm text-brand-800">
          {{ x.name }}
          <button type="button" class="flex h-7 w-7 items-center justify-center rounded-full text-brand-700 hover:bg-brand-100" :aria-label="'ลบ ' + x.name" @click="removeName(x.name)">×</button>
        </li>
      </ul>
      <form class="mt-3 flex gap-2" @submit.prevent="addName">
        <input v-model="newName" type="text" maxlength="100" placeholder="ชื่อแอป เช่น ถุงเงิน" class="input h-11 flex-1" aria-label="ชื่อแอปใหม่" />
        <button type="submit" class="btn-primary h-11" :disabled="!newName.trim()">เพิ่ม</button>
      </form>
      <p v-if="nameErr" class="mt-2 text-sm text-danger-700" role="alert">{{ nameErr }}</p>
    </section>
  </ManageShell>
</template>
