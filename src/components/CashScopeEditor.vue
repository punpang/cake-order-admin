<script setup>
// ขอบเขตการใช้บริการเกี่ยวกับเงินของบริการหนึ่ง: เลือกประเภทเค้ก และ/หรือตัวเลือกย่อย · ไม่เลือกเลย = ทุกเค้ก
import { computed } from 'vue'
import { db } from '../data/store'
import { scopeOf } from '../lib/cashService'

const props = defineProps({
  modelValue: { type: Object, default: undefined }, // { types: [], options: [] }
})
const emit = defineEmits(['update:modelValue'])

const scope = computed(() => scopeOf(props.modelValue))
const types = computed(() => (db.optionGroups.find((g) => g.key === 'type')?.options || []).filter((o) => o.active !== false))
// ตัวเลือกย่อย = ตัวเลือกของกลุ่มอื่นทั้งหมด (จัดตามชื่อกลุ่ม) · ไม่รวมกลุ่มประเภท
const groups = computed(() => db.optionGroups
  .filter((g) => g.key !== 'type' && g.active !== false)
  .map((g) => ({ id: g.id, name: g.name, options: (g.options || []).filter((o) => o.active !== false) }))
  .filter((g) => g.options.length))

function toggle(field, id) {
  const cur = new Set(scope.value[field])
  if (cur.has(id)) cur.delete(id)
  else cur.add(id)
  emit('update:modelValue', { ...scope.value, [field]: [...cur] })
}
const has = (field, id) => scope.value[field].includes(id)
const isAll = computed(() => !scope.value.types.length && !scope.value.options.length)
</script>

<template>
  <div class="mt-2 space-y-2 text-sm">
    <div class="text-xs text-stone-500">
      ใช้กับเค้ก: <b class="font-semibold text-stone-700">{{ isAll ? 'ทุกเค้ก' : 'เฉพาะที่เลือก' }}</b>
      <span class="text-stone-400">(ไม่เลือกอะไรเลย = ทุกเค้ก)</span>
    </div>
    <div v-if="types.length">
      <div class="mb-1 text-xs font-medium text-stone-600">ประเภทเค้ก</div>
      <div class="flex flex-wrap gap-1.5">
        <button v-for="t in types" :key="t.id" type="button" class="chip" :class="has('types', t.id) ? 'chip-on' : 'chip-off'" :aria-pressed="has('types', t.id)" @click="toggle('types', t.id)">{{ t.name }}</button>
      </div>
    </div>
    <div v-for="g in groups" :key="g.id">
      <div class="mb-1 text-xs font-medium text-stone-600">{{ g.name }}</div>
      <div class="flex flex-wrap gap-1.5">
        <button v-for="o in g.options" :key="o.id" type="button" class="chip" :class="has('options', o.id) ? 'chip-on' : 'chip-off'" :aria-pressed="has('options', o.id)" @click="toggle('options', o.id)">{{ o.name }}</button>
      </div>
    </div>
  </div>
</template>
