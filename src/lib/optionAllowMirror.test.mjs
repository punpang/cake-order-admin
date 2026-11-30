// ทดสอบการซิงก์ฝั่งตรงข้ามของกติกา allow · รัน: node src/lib/optionAllowMirror.test.mjs
import assert from 'node:assert/strict'
import { mirrorAllowUpdates, excludedBy, includeOwnIn } from './optionAllow.js'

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

// กลุ่มเจ้าของ = side (ขอบข้างเค้ก) · กลุ่มอื่น = center (กลางเค้ก)
const groups = () => [
  { id: 'side', name: 'ขอบข้างเค้ก', options: [{ id: 'wc', name: 'ไวท์ช็อค' }, { id: 'dk', name: 'ดาร์กช็อค' }] },
  { id: 'center', name: 'กลางเค้ก', options: [{ id: 'wcn', name: 'ไวท์ช็อก' }, { id: 'straw', name: 'สตรอว์เบอร์รี' }] },
]

t('ฝั่งตรงข้ามไม่จำกัด → ไม่เพิ่มอะไรให้', () => {
  const g = groups()
  const x = { id: 'cake', allow: { side: ['wc'] } }
  const r = mirrorAllowUpdates(g, 'center', x)
  assert.deepEqual(r.updates, [])
  assert.equal(r.error, '')
})

t('ฝั่งตรงข้ามจำกัดอยู่แล้ว และ X ใช้ร่วมได้ → เติม X ในรายการฝั่งตรงข้าม', () => {
  const g = groups()
  g[1].options[0].allow = { side: ['dk'] } // ไวท์ช็อก (center) จำกัดให้ใช้ได้เฉพาะ ดาร์กช็อค
  const own = { id: 'wc', allow: { center: ['wcn'] } } // X (ไวท์ช็อค) ใช้ร่วมกับไวท์ช็อก
  const r = mirrorAllowUpdates(g, 'side', own)
  assert.deepEqual(r.updates, [
    { groupId: 'center', optionId: 'wcn', allow: { side: ['dk', 'wc'] } },
    { groupId: 'center', optionId: 'straw', allow: { side: ['dk'] } },
  ])
  assert.equal(r.error, '')
})

t('X ไม่ใช้ร่วมกับตัวเลือกที่จำกัดอยู่ → เอา X ออกจากรายการฝั่งตรงข้าม', () => {
  const g = groups()
  g[1].options[1].allow = { side: ['wc', 'dk'] } // สตรอว์เบอร์รีจำกัดให้ใช้กับทั้งสอง
  const own = { id: 'wc', allow: { center: ['wcn'] } } // X ใช้ร่วมได้เฉพาะไวท์ช็อก
  const r = mirrorAllowUpdates(g, 'side', own)
  assert.deepEqual(r.updates, [{ groupId: 'center', optionId: 'straw', allow: { side: ['dk'] } }])
})

t('ฝั่งตรงข้ามจำกัดแล้วไม่มี X และ X ไม่ใช้ร่วม → ไม่เปลี่ยนแปลง', () => {
  const g = groups()
  g[1].options[1].allow = { side: ['dk'] }
  const own = { id: 'wc', allow: { center: ['wcn'] } }
  assert.deepEqual(mirrorAllowUpdates(g, 'side', own).updates, [])
})

t('การเอาออกทำให้ฝั่งตรงข้ามไม่เหลือตัวเลือก → คืน error และไม่มีการอัปเดต', () => {
  const g = groups()
  g[1].options[1].allow = { side: ['wc'] } // สตรอว์เบอร์รีใช้ได้เฉพาะกับไวท์ช็อค
  const own = { id: 'wc', allow: { center: ['wcn'] } } // X ไม่ใช้ร่วมกับสตรอว์เบอร์รี
  const r = mirrorAllowUpdates(g, 'side', own)
  assert.deepEqual(r.updates, [])
  assert.match(r.error, /สตรอว์เบอร์รี/)
})

t('ตัวเลือกใหม่ที่ยังไม่มี id ไม่ซิงก์', () => {
  const r = mirrorAllowUpdates(groups(), 'side', { allow: { center: ['wcn'] } })
  assert.deepEqual(r, { updates: [], error: '' })
})

t('excludedBy: ตัวเลือกผู้สมัครไม่จำกัดกลุ่มของเจ้าของ → ไม่ถูกปิด', () => {
  assert.equal(excludedBy(groups(), 'side', 'wc', 'center', 'wcn'), false)
})

t('excludedBy: ผู้สมัครจำกัดแล้วรวมเจ้าของ → ไม่ถูกปิด', () => {
  const g = groups()
  g[1].options[0].allow = { side: ['wc', 'dk'] }
  assert.equal(excludedBy(g, 'side', 'wc', 'center', 'wcn'), false)
})

t('excludedBy: ผู้สมัครจำกัดแล้วไม่รวมเจ้าของ → ถูกปิด', () => {
  const g = groups()
  g[1].options[0].allow = { side: ['dk'] }
  assert.equal(excludedBy(g, 'side', 'wc', 'center', 'wcn'), true)
})

t('excludedBy: ไม่มี id ของตัวเลือกที่แก้ (ตัวเลือกใหม่) → ไม่ถูกปิด', () => {
  const g = groups()
  g[1].options[0].allow = { side: ['dk'] }
  assert.equal(excludedBy(g, 'side', undefined, 'center', 'wcn'), false)
})

t('เจ้าของปิดตัวเลือกที่ไม่จำกัด → สร้างการจำกัดให้ใช้ได้ทุกตัวยกเว้นเจ้าของ', () => {
  const g = groups()
  const own = { id: 'wc', allow: { center: ['wcn'] } } // wc ใช้ร่วมได้เฉพาะ wcn
  const r = mirrorAllowUpdates(g, 'side', own)
  assert.deepEqual(r.updates, [{ groupId: 'center', optionId: 'straw', allow: { side: ['dk'] } }])
  assert.equal(r.error, '')
})

t('ไม่สร้างการจำกัดเมื่อตัวเลือกไม่ได้อยู่ในกลุ่มเจ้าของ', () => {
  const g = groups()
  const own = { id: 'cake', allow: { center: ['wcn'] } }
  assert.deepEqual(mirrorAllowUpdates(g, 'side', own).updates, [])
})

t('includeOwnIn: เพิ่มเจ้าของในรายการที่จำกัดไว้', () => {
  const g = groups()
  g[0].options.push({ id: 'mc' }) // ให้กลุ่มเจ้าของมีตัวเลือกมากกว่า 2 เพื่อไม่ให้ครบทุกตัว
  g[1].options[0].allow = { side: ['dk'] }
  assert.deepEqual(includeOwnIn(g, 'side', 'wc', 'center', 'wcn'), { side: ['dk', 'wc'] })
})

t('includeOwnIn: ครบทุกตัวเลือกของกลุ่มเจ้าของ = ลบข้อจำกัด', () => {
  const g = groups()
  g[1].options[0].allow = { side: ['dk'] }
  g[0].options = [{ id: 'wc' }, { id: 'dk' }]
  assert.deepEqual(includeOwnIn(g, 'side', 'wc', 'center', 'wcn'), {})
})

if (fail) {
  console.log(`✗ ไม่ผ่าน ${fail} รายการ`)
  process.exit(1)
}
console.log('✓ ผ่านทั้งหมด')
