// ตรวจโครงหน้าขาย POS หลัง redesign: ค้นหากับเรียงอยู่แถวเดียวกัน หมวดแยกแถว การ์ดราคาอยู่แนวเดียวกัน และลอจิกเดิมยังอยู่ · รัน: node src/views/posSellLayout.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./Pos.vue', import.meta.url)), 'utf8')
const script = src.slice(src.indexOf('<script setup>'), src.indexOf('</script>'))
const tpl = src.slice(src.indexOf('<template>'))

let fail = 0
const t = (name, fn) => {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (e) {
    fail++
    console.log(`FAIL ${name}: ${e.message}`)
  }
}

t('ปุ่มเรียงขายดีอยู่แถวเดียวกับช่องค้นหา ไม่อยู่ในแถวหมวด', () => {
  const toolbar = tpl.slice(tpl.indexOf('<!-- ค้นหาและเรียงอยู่แถวเดียวกัน'), tpl.indexOf('<div class="min-h-0 flex-1 overflow-y-auto px-2 pt-3 pb-24'))
  assert.match(toolbar, /type="search" class="input h-12 bg-white pl-10"/)
  assert.match(toolbar, /:aria-pressed="sortBest" @click="sortBest = !sortBest"/)
  const catRow = toolbar.slice(toolbar.indexOf('v-for="c in categories"') - 200)
  assert.doesNotMatch(catRow, /sortBest = !sortBest/)
})

t('แถวหมวดมีเฉพาะปุ่มทั้งหมดและหมวด (button.chip ลำดับเดิม)', () => {
  const start = tpl.indexOf('<!-- ค้นหาและเรียงอยู่แถวเดียวกัน')
  const row = tpl.slice(start, tpl.indexOf('<div class="min-h-0 flex-1 overflow-y-auto px-2 pt-3 pb-24', start))
  const chips = row.match(/<button[^>]*class="chip[^"]*"/g) || []
  assert.equal(chips.length, 2, 'แถวหมวดต้องมี chip สองชนิดเท่านั้น: ทั้งหมด และหมวดแบบวนซ้ำ')
})

t('การ์ดสินค้าดันราคาไปชิดล่างด้วย mt-auto และกรอบรูปยังเป็น 1:1', () => {
  assert.match(tpl, /<span class="mt-auto flex items-end justify-between gap-1 pt-2">/)
  assert.match(tpl, /<span class="mb-2 block aspect-square w-full overflow-hidden rounded-2xl"/)
})

t('ลอจิกการเรียงและการกรองหมวดยังเหมือนเดิม', () => {
  assert.match(script, /const sortBest = ref\(/)
  assert.match(tpl, /@click="cat = c"/)
  assert.match(tpl, /@click="cat = ''"/)
})

t('การเพิ่มสินค้าและการชำระยังผูกกับฟังก์ชันเดิม', () => {
  assert.match(tpl, /@click="add\(x\)"/)
  assert.match(tpl, /@click="openPay"/)
})

t('ปุ่มจำนวนและลบในตะกร้ามีขนาด 44px (h-11 w-11)', () => {
  const start = tpl.indexOf('<span class="flex h-11 items-center rounded-xl border border-stone-200">')
  assert.ok(start > 0, 'ต้องมีกล่องจำนวนในตะกร้าขนาด 44px')
  const block = tpl.slice(start, start + 1400)
  assert.match(block, /class="h-full w-11 text-stone-600" aria-label="ลด"/)
  assert.match(block, /class="h-full w-11 text-stone-600" aria-label="เพิ่ม"/)
  assert.match(block, /class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-danger/)
})

t('พักบิล: มีปุ่มพักบิลในตะกร้า และส่วนบิลที่พักไว้ในแท็บบิลของกะ', () => {
  assert.match(tpl, /aria-label="พักบิล" @click="parkBill"/)
  assert.match(tpl, /aria-label="บิลที่พักไว้"/)
  assert.match(tpl, /:aria-label="`เรียกบิล \$\{o\.code\} กลับมาขาย`" @click="resumeParked\(o\)"/)
  assert.match(script, /parkPosBill, resumeParkedPosBill/)
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
