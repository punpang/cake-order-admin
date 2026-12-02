<script setup>
// Meta App Review: English-only demo page (not linked from the menu).
// Flow: 1) show the connected Facebook Page  2) choose a recipient and send a text  3) show the API result
import { ref, computed } from 'vue'
import { db } from '../data/store'
import { getSupabase } from '../lib/supabase'
import { fbSendCall } from '../lib/fbRemote'
import { validText, sendStatus, facebookRecipients } from '../lib/metaReview'

const page = computed(() => db.integrations?.facebook || {})
const recipients = computed(() => facebookRecipients(db.chats))
const psid = ref('')
const text = ref('')
const sending = ref(false)
const result = ref('')

async function send() {
  if (!psid.value || !validText(text.value) || sending.value) return
  sending.value = true
  result.value = ''
  try {
    const client = await getSupabase()
    const r = await fbSendCall(client, psid.value, text.value.trim())
    result.value = sendStatus(r.ok ? { ok: true } : { error: r.error })
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <main class="mx-auto max-w-xl space-y-6 p-4">
    <h1 class="text-xl font-semibold text-stone-900">Messenger Messaging Review</h1>

    <section aria-labelledby="step1" class="space-y-2">
      <h2 id="step1" class="font-semibold text-stone-800">1. Connected Facebook Page</h2>
      <p v-if="page.status === 'connected'" class="text-stone-700">
        Page name: <span class="font-medium">{{ page.accountName }}</span><br />
        Page ID: <span class="font-mono">{{ page.accountId }}</span>
      </p>
      <p v-else class="text-stone-500">No Facebook Page is connected.</p>
    </section>

    <section aria-labelledby="step2" class="space-y-3">
      <h2 id="step2" class="font-semibold text-stone-800">2. Send a message</h2>
      <label class="block text-sm text-stone-700">
        Recipient
        <select v-model="psid" class="input mt-1 w-full" aria-label="Recipient">
          <option value="">Select a conversation</option>
          <option v-for="r in recipients" :key="r.psid" :value="r.psid">{{ r.label }}</option>
        </select>
      </label>
      <label class="block text-sm text-stone-700">
        Message
        <textarea v-model="text" rows="3" maxlength="1000" class="input mt-1 w-full" aria-label="Message" placeholder="Type a message" />
      </label>
      <button type="button" class="btn-primary w-full" :disabled="!psid || !validText(text) || sending" @click="send">
        {{ sending ? 'Sending…' : 'Send' }}
      </button>
      <p v-if="result" role="status" class="text-stone-800">{{ result }}</p>
    </section>
  </main>
</template>
