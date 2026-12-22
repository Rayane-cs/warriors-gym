<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { supabase, isSupabaseConfigured } from './supabase.js'
import { ADMIN_LANGS, DAY_LABELS, adminTranslations } from './adminTranslations.js'
import { DEFAULT_CONTENT } from '../data/defaultContent.js'

const LANG_KEY = 'warriors_lang'
const lang = ref(localStorage.getItem(LANG_KEY) || 'en')
if (!ADMIN_LANGS.includes(lang.value)) lang.value = 'en'

watch(lang, (val) => {
  localStorage.setItem(LANG_KEY, val)
  document.documentElement.lang = val
  document.documentElement.dir = val === 'ar' ? 'rtl' : 'ltr'
}, { immediate: true })

const t = computed(() => adminTranslations[lang.value] || adminTranslations.en)

// Auth state
const authLoading = ref(true)
const session = ref(null)
const aal = ref('aal1')
const viewMode = ref('login') // 'login' | 'reset' | 'mfa-enroll' | 'mfa-verify' | 'dashboard'
const email = ref('')
const password = ref('')
const authBusy = ref(false)
const authError = ref('')
const authMessage = ref('')

// MFA state
const mfaFactorId = ref('')
const mfaQrCode = ref('')
const mfaSecret = ref('')
const mfaCode = ref('')

// Editor state
const activeTab = ref('hours') // 'hours' | 'plans' | 'info' | 'preview'
const contentLoading = ref(false)
const saveBusy = ref(false)
const undoBusy = ref(false)
const statusMessage = ref('')
const statusError = ref('')
const historyList = ref([])
const currentVersion = ref(1)
const lastUpdated = ref('')

function cloneDefault() {
  return JSON.parse(JSON.stringify(DEFAULT_CONTENT))
}

const form = ref(cloneDefault())

async function syncSessionState() {
  if (!supabase) {
    authLoading.value = false
    return
  }
  const { data } = await supabase.auth.getSession()
  session.value = data?.session || null

  if (!session.value) {
    aal.value = 'aal1'
    viewMode.value = 'login'
    authLoading.value = false
    return
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  aal.value = aalData?.currentLevel || 'aal1'

  if (aal.value === 'aal2') {
    viewMode.value = 'dashboard'
    await Promise.all([loadContent(), loadHistory()])
    authLoading.value = false
    return
  }

  const { data: factorsData } = await supabase.auth.mfa.listFactors()
  const verifiedTotp = (factorsData?.totp || []).find((f) => f.status === 'verified')

  if (verifiedTotp) {
    mfaFactorId.value = verifiedTotp.id
    viewMode.value = 'mfa-verify'
  } else {
    viewMode.value = 'mfa-enroll'
  }
  authLoading.value = false
}

async function handleLogin() {
  authError.value = ''
  authMessage.value = ''
  authBusy.value = true
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value
    })
    if (error) {
      authError.value = error.message
      return
    }
    password.value = ''
    await syncSessionState()
  } finally {
    authBusy.value = false
  }
}

async function handlePasswordReset() {
  authError.value = ''
  authMessage.value = ''
  authBusy.value = true
  try {
    await supabase.auth.resetPasswordForEmail(email.value.trim(), {
      redirectTo: `${window.location.origin}/admin`
    })
    authMessage.value = t.value.resetSent
  } finally {
    authBusy.value = false
  }
}

async function startMfaEnroll() {
  authError.value = ''
  authBusy.value = true
  try {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Warriors Gym Owner'
    })
    if (error) {
      authError.value = error.message
      return
    }
    mfaFactorId.value = data.id
    mfaQrCode.value = data.totp.qr_code
    mfaSecret.value = data.totp.secret
  } finally {
    authBusy.value = false
  }
}

async function verifyTotp() {
  authError.value = ''
  authBusy.value = true
  try {
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfaFactorId.value,
      code: mfaCode.value.replace(/\s+/g, '')
    })
    if (error) {
      authError.value = error.message
      return
    }
    mfaCode.value = ''
    mfaQrCode.value = ''
    mfaSecret.value = ''
    await syncSessionState()
  } finally {
    authBusy.value = false
  }
}

async function handleLogout() {
  if (!supabase) return
  await supabase.auth.signOut()
  session.value = null
  aal.value = 'aal1'
  mfaFactorId.value = ''
  mfaQrCode.value = ''
  mfaSecret.value = ''
  mfaCode.value = ''
  statusMessage.value = ''
  statusError.value = ''
  viewMode.value = 'login'
}

async function loadContent() {
  contentLoading.value = true
  statusError.value = ''
  try {
    const res = await fetch('/api/content', { headers: { Accept: 'application/json' }, cache: 'no-store' })
    if (!res.ok) throw new Error('API unavailable')
    const data = await res.json()
    form.value = {
      hours: data.hours,
      plans: data.plans,
      registrationFee: data.registrationFee,
      gymInfo: data.gymInfo
    }
    currentVersion.value = data.version || 1
    lastUpdated.value = data.updatedAt || ''
  } catch {
    form.value = cloneDefault()
    statusError.value = t.value.loadedFallback
  } finally {
    contentLoading.value = false
  }
}

async function loadHistory() {
  if (!session.value?.access_token) return
  try {
    const res = await fetch('/api/content/history', {
      headers: { Authorization: `Bearer ${session.value.access_token}` },
      cache: 'no-store'
    })
    if (!res.ok) return
    const data = await res.json()
    historyList.value = Array.isArray(data.history) ? data.history : []
  } catch {
    historyList.value = []
  }
}

function addSlot(day) {
  if (day.slots.length >= 6) return
  day.slots.push({
    type: day.menClosed ? 'women' : 'men',
    start: '12:00',
    end: '16:00'
  })
}

function removeSlot(day, idx) {
  day.slots.splice(idx, 1)
}

function onMenClosedToggle(day) {
  if (day.menClosed) {
    day.slots = day.slots.filter((s) => s.type !== 'men')
  }
}

function addPlan() {
  if (form.value.plans.length >= 6) return
  const nextSessions = 20
  form.value.plans.push({
    id: `plan-${Date.now().toString(36)}`,
    sessions: nextSessions,
    standard: 4000,
    student: 3500,
    bestValue: false
  })
}

function removePlan(idx) {
  if (form.value.plans.length <= 1) return
  form.value.plans.splice(idx, 1)
}

function setBestValue(selectedIdx) {
  form.value.plans.forEach((p, idx) => {
    p.bestValue = idx === selectedIdx ? !p.bestValue : false
  })
}

function payloadForApi() {
  return {
    hours: form.value.hours.map((d) => ({
      key: d.key,
      menClosed: Boolean(d.menClosed),
      slots: d.slots.map((s) => ({
        type: s.type,
        start: s.start,
        end: s.end
      }))
    })),
    plans: form.value.plans.map((p) => ({
      id: String(p.id).trim(),
      sessions: Number(p.sessions),
      standard: Number(p.standard),
      student: Number(p.student),
      bestValue: Boolean(p.bestValue)
    })),
    registrationFee: Number(form.value.registrationFee),
    gymInfo: {
      address: {
        en: form.value.gymInfo.address.en,
        fr: form.value.gymInfo.address.fr,
        ar: form.value.gymInfo.address.ar
      },
      landmark: {
        en: form.value.gymInfo.landmark.en,
        fr: form.value.gymInfo.landmark.fr,
        ar: form.value.gymInfo.landmark.ar
      },
      phoneDisplay: form.value.gymInfo.phoneDisplay,
      phoneHref: form.value.gymInfo.phoneHref,
      whatsappHref: form.value.gymInfo.whatsappHref,
      mapsUrl: form.value.gymInfo.mapsUrl,
      instagramUrl: form.value.gymInfo.instagramUrl,
      facebookUrl: form.value.gymInfo.facebookUrl,
      youtubeUrl: form.value.gymInfo.youtubeUrl
    }
  }
}

async function handleSave() {
  if (!supabase || aal.value !== 'aal2') return
  statusMessage.value = ''
  statusError.value = ''
  saveBusy.value = true
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) {
      statusError.value = t.value.saveError
      return
    }
    const res = await fetch('/api/content', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      cache: 'no-store',
      body: JSON.stringify(payloadForApi())
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      statusError.value = body.error || t.value.saveError
      return
    }
    form.value = {
      hours: body.hours,
      plans: body.plans,
      registrationFee: body.registrationFee,
      gymInfo: body.gymInfo
    }
    currentVersion.value = body.version || currentVersion.value + 1
    lastUpdated.value = body.updatedAt || ''
    statusMessage.value = t.value.savedOk
    await loadHistory()
  } catch {
    statusError.value = t.value.saveError
  } finally {
    saveBusy.value = false
  }
}

async function handleUndo() {
  if (!supabase || aal.value !== 'aal2' || !historyList.value.length) return
  if (!window.confirm(t.value.undoConfirm)) return
  statusMessage.value = ''
  statusError.value = ''
  undoBusy.value = true
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const res = await fetch('/api/content/undo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      statusError.value = body.error || t.value.saveError
      return
    }
    form.value = {
      hours: body.hours,
      plans: body.plans,
      registrationFee: body.registrationFee,
      gymInfo: body.gymInfo
    }
    currentVersion.value = body.version || currentVersion.value + 1
    lastUpdated.value = body.updatedAt || ''
    statusMessage.value = t.value.undoneOk
    await loadHistory()
  } catch {
    statusError.value = t.value.saveError
  } finally {
    undoBusy.value = false
  }
}

onMounted(() => {
  syncSessionState()
  if (supabase) {
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      session.value = nextSession
    })
  }
})
</script>

<template>
  <div class="admin-shell">
    <header class="admin-header">
      <div class="admin-brand">
        <img src="/images/warriors-logo-transparent.png" alt="Warriors Gym" width="34" height="34" />
        <div>
          <strong>{{ t.brand }}</strong>
          <span>{{ t.subtitle }}</span>
        </div>
      </div>

      <div class="admin-header-actions">
        <div class="lang-switch" role="group" aria-label="Language">
          <button
            v-for="code in ADMIN_LANGS"
            :key="code"
            type="button"
            :class="{ active: lang === code }"
            @click="lang = code"
          >
            {{ code.toUpperCase() }}
          </button>
        </div>
        <a class="btn-ghost" href="/">{{ t.backToSite }}</a>
        <button v-if="session" type="button" class="btn-ghost" @click="handleLogout">
          {{ t.logout }}
        </button>
      </div>
    </header>

    <main class="admin-main">
      <!-- Missing config -->
      <section v-if="!isSupabaseConfigured" class="admin-card auth-card">
        <h1>{{ t.configMissingTitle }}</h1>
        <p class="muted">{{ t.configMissingBody }}</p>
      </section>

      <!-- Loading -->
      <section v-else-if="authLoading" class="admin-card auth-card">
        <p class="muted">…</p>
      </section>

      <!-- Login -->
      <section v-else-if="viewMode === 'login'" class="admin-card auth-card">
        <h1>{{ t.loginTitle }}</h1>
        <p class="muted">{{ t.loginSub }}</p>
        <form @submit.prevent="handleLogin" class="stack">
          <label class="field">
            <span>{{ t.email }}</span>
            <input v-model="email" type="email" autocomplete="email" required />
          </label>
          <label class="field">
            <span>{{ t.password }}</span>
            <input v-model="password" type="password" autocomplete="current-password" required />
          </label>
          <p v-if="authError" class="alert alert-error">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">
            {{ authBusy ? t.signingIn : t.signIn }}
          </button>
          <button type="button" class="link-btn" @click="viewMode = 'reset'; authError = ''; authMessage = ''">
            {{ t.forgotPassword }}
          </button>
        </form>
      </section>

      <!-- Password reset -->
      <section v-else-if="viewMode === 'reset'" class="admin-card auth-card">
        <h1>{{ t.resetTitle }}</h1>
        <p class="muted">{{ t.resetSub }}</p>
        <form @submit.prevent="handlePasswordReset" class="stack">
          <label class="field">
            <span>{{ t.email }}</span>
            <input v-model="email" type="email" autocomplete="email" required />
          </label>
          <p v-if="authMessage" class="alert alert-ok">{{ authMessage }}</p>
          <p v-if="authError" class="alert alert-error">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">{{ t.sendReset }}</button>
          <button type="button" class="link-btn" @click="viewMode = 'login'; authError = ''; authMessage = ''">
            {{ t.backToLogin }}
          </button>
        </form>
      </section>

      <!-- MFA Enroll -->
      <section v-else-if="viewMode === 'mfa-enroll'" class="admin-card auth-card">
        <h1>{{ t.mfaEnrollTitle }}</h1>
        <p class="muted">{{ t.mfaEnrollSub }}</p>
        <div v-if="!mfaQrCode" class="stack">
          <p v-if="authError" class="alert alert-error">{{ authError }}</p>
          <button type="button" class="btn-gold" :disabled="authBusy" @click="startMfaEnroll">
            {{ t.enrollStart }}
          </button>
        </div>
        <form v-else @submit.prevent="verifyTotp" class="stack">
          <div class="qr-box">
            <img :src="mfaQrCode" alt="TOTP QR Code" />
          </div>
          <p class="secret-box">
            <span class="muted">{{ t.mfaManualKey }}:</span>
            <code>{{ mfaSecret }}</code>
          </p>
          <label class="field">
            <span>{{ t.mfaCode }}</span>
            <input v-model="mfaCode" type="text" inputmode="numeric" maxlength="8" autocomplete="one-time-code" required />
          </label>
          <p v-if="authError" class="alert alert-error">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">
            {{ authBusy ? t.verifying : t.verifyCode }}
          </button>
        </form>
      </section>

      <!-- MFA Challenge -->
      <section v-else-if="viewMode === 'mfa-verify'" class="admin-card auth-card">
        <h1>{{ t.mfaVerifyTitle }}</h1>
        <p class="muted">{{ t.mfaVerifySub }}</p>
        <form @submit.prevent="verifyTotp" class="stack">
          <label class="field">
            <span>{{ t.mfaCode }}</span>
            <input v-model="mfaCode" type="text" inputmode="numeric" maxlength="8" autocomplete="one-time-code" required />
          </label>
          <p v-if="authError" class="alert alert-error">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">
            {{ authBusy ? t.verifying : t.verifyCode }}
          </button>
        </form>
      </section>

      <!-- Dashboard -->
      <section v-else-if="viewMode === 'dashboard'" class="dash">
        <div class="dash-meta">
          <span class="badge-aal2">● {{ t.aal2Badge }}</span>
          <span class="meta-pill">{{ t.version }} #{{ currentVersion }}</span>
          <span class="meta-pill">{{ t.historyCount }}: {{ historyList.length }}</span>
        </div>

        <p v-if="statusMessage" class="alert alert-ok">{{ statusMessage }}</p>
        <p v-if="statusError" class="alert alert-error">{{ statusError }}</p>

        <nav class="tab-bar" role="tablist">
          <button
            v-for="key in ['hours', 'plans', 'info', 'preview']"
            :key="key"
            type="button"
            role="tab"
            :class="{ active: activeTab === key }"
            @click="activeTab = key"
          >
            {{ t.tabs[key] }}
          </button>
        </nav>

        <!-- HOURS TAB -->
        <div v-show="activeTab === 'hours'" class="stack">
          <div v-for="day in form.hours" :key="day.key" class="admin-card day-card">
            <div class="day-head">
              <h2>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</h2>
              <label class="toggle">
                <input type="checkbox" v-model="day.menClosed" @change="onMenClosedToggle(day)" />
                <span>{{ t.menClosed }}</span>
              </label>
            </div>

            <div class="slots-list">
              <div v-for="(slot, idx) in day.slots" :key="idx" class="slot-row">
                <select v-model="slot.type" :aria-label="t.type">
                  <option value="men" :disabled="day.menClosed">{{ t.men }}</option>
                  <option value="women">{{ t.women }}</option>
                </select>
                <input v-model="slot.start" type="time" :aria-label="t.start" required />
                <span class="sep">–</span>
                <input v-model="slot.end" type="time" :aria-label="t.end" required />
                <button type="button" class="btn-danger-sm" @click="removeSlot(day, idx)">
                  ×
                </button>
              </div>
            </div>

            <button v-if="day.slots.length < 6" type="button" class="btn-outline-sm" @click="addSlot(day)">
              {{ t.addSlot }}
            </button>
          </div>
        </div>

        <!-- PLANS TAB -->
        <div v-show="activeTab === 'plans'" class="stack">
          <div class="admin-card">
            <label class="field">
              <span>{{ t.registrationFee }}</span>
              <input v-model.number="form.registrationFee" type="number" min="0" max="100000" step="50" required />
            </label>
          </div>

          <div v-for="(plan, idx) in form.plans" :key="plan.id" class="admin-card plan-card">
            <div class="day-head">
              <h2>{{ plan.sessions }} {{ t.sessionsPerMonth }}</h2>
              <button
                v-if="form.plans.length > 1"
                type="button"
                class="btn-danger-sm"
                @click="removePlan(idx)"
              >
                {{ t.remove }}
              </button>
            </div>

            <div class="grid-3">
              <label class="field">
                <span>{{ t.sessionsPerMonth }}</span>
                <input v-model.number="plan.sessions" type="number" min="1" max="100" required />
              </label>
              <label class="field">
                <span>{{ t.standardPrice }}</span>
                <input v-model.number="plan.standard" type="number" min="1" max="100000" step="50" required />
              </label>
              <label class="field">
                <span>{{ t.studentPrice }}</span>
                <input v-model.number="plan.student" type="number" min="1" max="100000" step="50" required />
              </label>
            </div>

            <div class="plan-foot">
              <label class="toggle">
                <input type="checkbox" :checked="plan.bestValue" @change="setBestValue(idx)" />
                <span>{{ t.bestValue }}</span>
              </label>
              <span class="muted tabular">
                {{ t.savings }}: {{ Math.max(0, (plan.standard || 0) - (plan.student || 0)) }} DA ·
                ≈ {{ Math.round((plan.student || 0) / Math.max(1, plan.sessions || 1)) }} DA {{ t.perSession }}
              </span>
            </div>
          </div>

          <button v-if="form.plans.length < 6" type="button" class="btn-outline" @click="addPlan">
            {{ t.addPlan }}
          </button>
        </div>

        <!-- GYM INFO TAB -->
        <div v-show="activeTab === 'info'" class="stack">
          <div class="admin-card stack">
            <h2>{{ t.addressTitle }}</h2>
            <label class="field">
              <span>{{ t.langEn }}</span>
              <input v-model="form.gymInfo.address.en" type="text" maxlength="240" required />
            </label>
            <label class="field">
              <span>{{ t.langFr }}</span>
              <input v-model="form.gymInfo.address.fr" type="text" maxlength="240" required />
            </label>
            <label class="field">
              <span>{{ t.langAr }}</span>
              <input v-model="form.gymInfo.address.ar" type="text" dir="rtl" maxlength="240" required />
            </label>
          </div>

          <div class="admin-card stack">
            <h2>{{ t.landmarkTitle }}</h2>
            <label class="field">
              <span>{{ t.langEn }}</span>
              <input v-model="form.gymInfo.landmark.en" type="text" maxlength="240" required />
            </label>
            <label class="field">
              <span>{{ t.langFr }}</span>
              <input v-model="form.gymInfo.landmark.fr" type="text" maxlength="240" required />
            </label>
            <label class="field">
              <span>{{ t.langAr }}</span>
              <input v-model="form.gymInfo.landmark.ar" type="text" dir="rtl" maxlength="240" required />
            </label>
          </div>

          <div class="admin-card stack">
            <label class="field">
              <span>{{ t.phoneDisplay }}</span>
              <input v-model="form.gymInfo.phoneDisplay" type="tel" maxlength="30" required />
            </label>
            <label class="field">
              <span>{{ t.phoneHref }}</span>
              <input v-model="form.gymInfo.phoneHref" type="text" maxlength="25" placeholder="tel:+213559383787" required />
            </label>
            <label class="field">
              <span>{{ t.whatsappHref }}</span>
              <input v-model="form.gymInfo.whatsappHref" type="url" maxlength="500" :placeholder="t.optionalHttps" />
            </label>
            <label class="field">
              <span>{{ t.mapsUrl }}</span>
              <input v-model="form.gymInfo.mapsUrl" type="url" maxlength="500" :placeholder="t.optionalHttps" />
            </label>
            <label class="field">
              <span>{{ t.instagramUrl }}</span>
              <input v-model="form.gymInfo.instagramUrl" type="url" maxlength="500" :placeholder="t.optionalHttps" />
            </label>
            <label class="field">
              <span>{{ t.facebookUrl }}</span>
              <input v-model="form.gymInfo.facebookUrl" type="url" maxlength="500" :placeholder="t.optionalHttps" />
            </label>
            <label class="field">
              <span>{{ t.youtubeUrl }}</span>
              <input v-model="form.gymInfo.youtubeUrl" type="url" maxlength="500" :placeholder="t.optionalHttps" />
            </label>
          </div>
        </div>

        <!-- PREVIEW TAB -->
        <div v-show="activeTab === 'preview'" class="stack">
          <div class="admin-card stack">
            <h2>{{ t.previewTitle }}</h2>
            <p class="muted">{{ t.previewNote }}</p>

            <div class="preview-block">
              <h3>{{ t.tabs.hours }}</h3>
              <div v-for="day in form.hours" :key="day.key" class="preview-row">
                <strong>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</strong>
                <span class="tabular">
                  <template v-for="(s, i) in day.slots" :key="i">
                    <span :class="s.type === 'men' ? 'tag-men' : 'tag-women'">
                      {{ s.type === 'men' ? t.men : t.women }} {{ s.start }}–{{ s.end }}
                    </span>
                  </template>
                  <span v-if="day.menClosed" class="tag-closed">{{ t.menClosed }}</span>
                </span>
              </div>
            </div>

            <div class="preview-block">
              <h3>{{ t.tabs.plans }} (+ {{ form.registrationFee }} DA)</h3>
              <div v-for="plan in form.plans" :key="plan.id" class="preview-row">
                <strong>{{ plan.sessions }} {{ t.sessionsPerMonth }} {{ plan.bestValue ? '★' : '' }}</strong>
                <span class="tabular">{{ plan.standard }} DA / {{ t.studentPrice }}: {{ plan.student }} DA</span>
              </div>
            </div>

            <div class="preview-block">
              <h3>{{ t.tabs.info }}</h3>
              <p><strong>{{ t.phoneDisplay }}:</strong> {{ form.gymInfo.phoneDisplay }}</p>
              <p><strong>{{ t.addressTitle }}:</strong> {{ form.gymInfo.address[lang] }}</p>
              <p><strong>{{ t.landmarkTitle }}:</strong> {{ form.gymInfo.landmark[lang] }}</p>
            </div>
          </div>
        </div>

        <!-- Sticky bottom action bar -->
        <div class="action-bar">
          <button
            type="button"
            class="btn-outline"
            :disabled="undoBusy || !historyList.length"
            @click="handleUndo"
          >
            {{ undoBusy ? t.undoing : t.undo }}
          </button>
          <button
            type="button"
            class="btn-gold"
            :disabled="saveBusy"
            @click="handleSave"
          >
            {{ saveBusy ? t.saving : t.save }}
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100svh;
  background: var(--obsidian);
  color: var(--chalk);
  padding-bottom: calc(5.5rem + env(safe-area-inset-bottom));
}

.admin-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  background: rgba(18, 16, 13, 0.92);
  border-bottom: 1px solid var(--slate);
  position: sticky;
  top: 0;
  z-index: 20;
  backdrop-filter: blur(12px);
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.admin-brand strong {
  display: block;
  font-family: var(--font-display);
  font-size: 1.25rem;
  letter-spacing: 0.05em;
  line-height: 1;
}

.admin-brand span {
  font-size: 0.75rem;
  color: var(--muted);
}

.admin-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.lang-switch {
  display: inline-flex;
  border: 1px solid var(--slate);
  border-radius: 999px;
  overflow: hidden;
}

.lang-switch button {
  background: transparent;
  color: var(--muted);
  border: 0;
  padding: 0.35rem 0.65rem;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.lang-switch button.active {
  background: var(--gold);
  color: var(--obsidian);
}

.admin-main {
  width: min(56rem, 100%);
  margin: 0 auto;
  padding: 1.25rem 1rem;
}

.admin-card {
  background: var(--iron-elevated);
  border: 1px solid var(--slate);
  border-radius: 14px;
  padding: 1.15rem;
}

.auth-card {
  max-width: 28rem;
  margin: 2rem auto;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

h1 {
  font-family: var(--font-display);
  font-size: 2rem;
  letter-spacing: 0.04em;
  line-height: 1;
}

h2 {
  font-family: var(--font-accent);
  font-size: 1.1rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

h3 {
  font-size: 0.85rem;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.muted {
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.45;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field span {
  font-size: 0.78rem;
  color: var(--muted);
  font-weight: 600;
}

input,
select {
  width: 100%;
  background: var(--obsidian);
  color: var(--chalk);
  border: 1px solid var(--slate);
  border-radius: 10px;
  padding: 0.65rem 0.75rem;
  font-size: 0.95rem;
}

input:focus,
select:focus {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
  border-color: var(--gold);
}

.dash {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.dash-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.badge-aal2 {
  background: rgba(79, 192, 141, 0.14);
  color: #5ce0a0;
  border: 1px solid rgba(79, 192, 141, 0.4);
  border-radius: 999px;
  padding: 0.25rem 0.65rem;
  font-size: 0.72rem;
  font-weight: 700;
}

.meta-pill {
  background: var(--iron);
  border: 1px solid var(--slate);
  border-radius: 999px;
  padding: 0.25rem 0.65rem;
  font-size: 0.75rem;
  color: var(--muted);
}

.tab-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.4rem;
  background: var(--iron);
  border: 1px solid var(--slate);
  border-radius: 12px;
  padding: 0.3rem;
}

.tab-bar button {
  background: transparent;
  color: var(--muted);
  border: 0;
  border-radius: 9px;
  padding: 0.55rem 0.25rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.tab-bar button.active {
  background: var(--gold);
  color: var(--obsidian);
}

.day-card,
.plan-card {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.day-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.82rem;
  color: var(--muted);
  cursor: pointer;
}

.toggle input {
  width: auto;
  accent-color: var(--gold);
}

.slots-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.slot-row {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr) auto minmax(0, 1fr) auto;
  gap: 0.45rem;
  align-items: center;
}

.sep {
  color: var(--muted);
}

.grid-3 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.7rem;
}

@media (min-width: 38em) {
  .grid-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.plan-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.tabular {
  font-variant-numeric: tabular-nums slashed-zero;
}

.qr-box {
  background: #fffafa;
  border-radius: 12px;
  padding: 0.75rem;
  width: fit-content;
  margin: 0 auto;
}

.qr-box img {
  display: block;
  width: 180px;
  height: 180px;
}

.secret-box {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  text-align: center;
  word-break: break-all;
}

.preview-block {
  border-top: 1px solid var(--slate);
  padding-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.88rem;
}

.tag-men,
.tag-women,
.tag-closed {
  display: inline-block;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.76rem;
  margin-inline-start: 0.3rem;
}

.tag-men {
  background: rgba(94, 179, 255, 0.15);
  color: #5eb3ff;
}

.tag-women {
  background: rgba(255, 138, 192, 0.15);
  color: #ff8ac0;
}

.tag-closed {
  background: rgba(224, 90, 101, 0.15);
  color: #ff8e97;
}

.alert {
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  font-size: 0.86rem;
}

.alert-ok {
  background: rgba(79, 192, 141, 0.14);
  border: 1px solid rgba(79, 192, 141, 0.4);
  color: #8cebbd;
}

.alert-error {
  background: rgba(224, 90, 101, 0.14);
  border: 1px solid rgba(224, 90, 101, 0.4);
  color: #ff9ba3;
}

.btn-gold {
  background: var(--gold);
  color: var(--obsidian);
  border: 0;
  border-radius: 10px;
  padding: 0.7rem 1.2rem;
  font-weight: 800;
  font-size: 0.9rem;
  cursor: pointer;
}

.btn-gold:disabled,
.btn-outline:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-outline,
.btn-outline-sm,
.btn-ghost,
.btn-danger-sm,
.link-btn {
  border-radius: 10px;
  cursor: pointer;
  font-weight: 600;
}

.btn-outline {
  background: transparent;
  color: var(--chalk);
  border: 1px solid var(--slate);
  padding: 0.65rem 1rem;
}

.btn-outline-sm {
  align-self: flex-start;
  background: transparent;
  color: var(--gold);
  border: 1px solid var(--gold-line);
  padding: 0.4rem 0.75rem;
  font-size: 0.8rem;
}

.btn-ghost {
  background: transparent;
  color: var(--chalk);
  border: 1px solid var(--slate);
  padding: 0.38rem 0.7rem;
  font-size: 0.78rem;
  text-decoration: none;
}

.btn-danger-sm {
  background: rgba(224, 90, 101, 0.15);
  color: #ff9ba3;
  border: 1px solid rgba(224, 90, 101, 0.35);
  padding: 0.4rem 0.65rem;
  font-size: 0.82rem;
}

.link-btn {
  background: transparent;
  border: 0;
  color: var(--gold);
  font-size: 0.86rem;
  text-decoration: underline;
  align-self: center;
}

.action-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.8rem 1rem calc(0.8rem + env(safe-area-inset-bottom));
  background: rgba(18, 16, 13, 0.96);
  border-top: 1px solid var(--slate);
  backdrop-filter: blur(12px);
  z-index: 30;
}
</style>
