// ตรวจว่า CakeConfigurator ถอด listener ของ matchMedia เมื่อ unmount (กันการสะสม listener ทุกครั้งที่เปิดหน้า)
// รัน: node src/components/cakeConfigurator.listener.test.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const src = readFileSync(fileURLToPath(new URL('./CakeConfigurator.vue', import.meta.url)), 'utf8')
assert.ok(/addEventListener\('change', onMq\)/.test(src), 'ต้องผูก listener ด้วยชื่อฟังก์ชันที่ถอดได้')
assert.ok(/onUnmounted\(\(\) => mq\?\.removeEventListener\('change', onMq\)\)/.test(src), 'ต้องถอด listener ใน onUnmounted')
console.log('✓ CakeConfigurator ถอด listener ของ matchMedia เมื่อ unmount')
