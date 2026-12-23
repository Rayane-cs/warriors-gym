<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { supabase, isSupabaseConfigured } from './supabase.js'
import { encryptWritePayload } from './payloadCrypto.js'
import { ADMIN_LANGS, DAY_LABELS, adminTranslations } from './adminTranslations.js'
import { DEFAULT_CONTENT } from '../data/defaultContent.js'

const LANG_KEY = 'warriors_lang'
const TOUR_KEY = 'warriors_admin_tour_done'

const PHONE_DISPLAY_RE = /^\+?[0-9][0-9\s\-().]{5,29}$/
const PHONE_HREF_RE = /^tel:\+?[0-9]{6,20}$/
const CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/
const TAB_KEYS = ['hours', 'plans', 'info', 'preview']

const lang = ref(localStorage.getItem(LANG_KEY) || 'en')
if (!ADMIN_LANGS.includes(lang.value)) lang.value = 'en'

watch(
  lang,
  (val) => {
    localStorage.setItem(LANG_KEY, val)
    document.documentElement.lang = val
    document.documentElement.dir = val === 'ar' ? 'rtl' : 'ltr'
  },
  { immediate: true }
)

const t = computed(() => adminTranslations[lang.value] || adminTranslations.en)
const isRtl = computed(() => lang.value === 'ar')
const diffArrow = computed(() => (isRtl.value ? '←' : '→'))

// Auth state (login / 2FA / security rules preserved)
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
const saveJustSucceeded = ref(false)
const undoBusy = ref(false)
const historyList = ref([])
const lastUpdated = ref('')
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

// Help & first-visit tour state
const helpOpen = ref(false)
const tourOpen = ref(false)
const tourStep = ref(0)

// Confirm modal state
const confirmDialog = ref(null) // { title, body, danger?, onConfirm }

// Focus management refs
const tabBtnRefs = ref({})
const confirmModalRef = ref(null)
const helpModalRef = ref(null)
let lastFocusedBeforeModal = null

// Stable client-side IDs for hour slots
let slotUidSeq = 0
function nextSlotUid() {
  return `slot-${++slotUidSeq}`
}

// Toast stack
const toasts = ref([])
let toastSeq = 0

function pushToast({ type = 'info', message, retryable = false, duration = 4500 }) {
  const id = ++toastSeq
  toasts.value.push({ id, type, message, retryable })
  if (duration > 0) {
    window.setTimeout(() => dismissToast(id), duration)
  }
  return id
}

function dismissToast(id) {
  toasts.value = toasts.value.filter((item) => item.id !== id)
}

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function hydrateForm(raw) {
  const hours = (raw.hours || []).map((day) => {
    const slots = (day.slots || []).map((s) => ({
      _uid: nextSlotUid(),
      type: s.type,
      start: s.start,
      end: s.end
    }))
    const hasWomen = slots.some((s) => s.type === 'women')
    return {
      key: day.key,
      menClosed: Boolean(day.menClosed),
      womenClosed: !hasWomen,
      slots
    }
  })
  return {
    hours,
    plans: cloneObj(raw.plans || []),
    registrationFee: raw.registrationFee ?? 0,
    gymInfo: cloneObj(raw.gymInfo || {})
  }
}

const form = ref(hydrateForm(DEFAULT_CONTENT))
const lastSavedSnapshot = ref(JSON.stringify(payloadForApi(form.value)))
const lastSavedData = ref(payloadForApi(form.value))

function payloadForApi(source = form.value) {
  return {
    hours: (source.hours || []).map((d) => ({
      key: d.key,
      menClosed: Boolean(d.menClosed),
      slots: (d.slots || []).map((s) => ({
        type: s.type,
        start: s.start,
        end: s.end
      }))
    })),
    plans: (source.plans || []).map((p) => ({
      id: String(p.id).trim(),
      sessions: Number(p.sessions),
      standard: Number(p.standard),
      student: Number(p.student),
      bestValue: Boolean(p.bestValue)
    })),
    registrationFee: Number(source.registrationFee),
    gymInfo: {
      address: {
        en: source.gymInfo?.address?.en ?? '',
        fr: source.gymInfo?.address?.fr ?? '',
        ar: source.gymInfo?.address?.ar ?? ''
      },
      landmark: {
        en: source.gymInfo?.landmark?.en ?? '',
        fr: source.gymInfo?.landmark?.fr ?? '',
        ar: source.gymInfo?.landmark?.ar ?? ''
      },
      phoneDisplay: source.gymInfo?.phoneDisplay ?? '',
      phoneHref: source.gymInfo?.phoneHref ?? '',
      whatsappHref: source.gymInfo?.whatsappHref ?? '',
      mapsUrl: source.gymInfo?.mapsUrl ?? '',
      instagramUrl: source.gymInfo?.instagramUrl ?? '',
      facebookUrl: source.gymInfo?.facebookUrl ?? '',
      youtubeUrl: source.gymInfo?.youtubeUrl ?? ''
    }
  }
}

const hasUnsavedChanges = computed(() => {
  return JSON.stringify(payloadForApi()) !== lastSavedSnapshot.value
})

const formattedLastSaved = computed(() => {
  if (!lastUpdated.value) return t.value.neverSaved
  const dt = new Date(lastUpdated.value)
  if (Number.isNaN(dt.getTime())) return t.value.neverSaved
  const locale = lang.value === 'fr' ? 'fr-FR' : lang.value === 'ar' ? 'ar-DZ' : 'en-GB'
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(dt)
  } catch {
    return dt.toLocaleString()
  }
})

// ---------- Validation (inline next to fields, mirroring backend/validation.py) ----------
function toMinutes(value) {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}$/.test(value)) return null
  const [h, m] = value.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

function checkText(value, maxLen, allowEmpty = false) {
  const str = typeof value === 'string' ? value : ''
  if (CONTROL_CHAR_RE.test(str)) return t.value.validation.controlChars
  const cleaned = str.trim()
  if (!allowEmpty && !cleaned) return t.value.validation.requiredField
  if (cleaned.length > maxLen) {
    return t.value.validation.maxLength.replace('{max}', String(maxLen))
  }
  return ''
}

function checkHttpsUrl(value) {
  const baseErr = checkText(value, 500, true)
  if (baseErr) return baseErr
  const cleaned = (value || '').trim()
  if (!cleaned) return ''
  try {
    const parsed = new URL(cleaned)
    if (parsed.protocol !== 'https:' || !parsed.hostname || !parsed.hostname.includes('.')) {
      return t.value.validation.invalidHttpsUrl
    }
  } catch {
    return t.value.validation.invalidHttpsUrl
  }
  return ''
}

const slotErrors = computed(() => {
  const map = {}
  for (const day of form.value.hours) {
    const parsed = day.slots.map((s, idx) => ({
      idx,
      start: toMinutes(s.start),
      end: toMinutes(s.end)
    }))
    map[day.key] = day.slots.map((_, idx) => {
      const curr = parsed[idx]
      if (curr.start === null || curr.end === null) {
        return t.value.validation.missingTime
      }
      if (curr.end <= curr.start) {
        return t.value.validation.endBeforeStart
      }
      const overlaps = parsed.some(
        (other) =>
          other.idx !== idx &&
          other.start !== null &&
          other.end !== null &&
          other.end > other.start &&
          curr.start < other.end &&
          curr.end > other.start
      )
      if (overlaps) return t.value.validation.overlap
      return ''
    })
  }
  return map
})

const feeError = computed(() => {
  const raw = form.value.registrationFee
  const n = Number(raw)
  if (raw === '' || raw === null || raw === undefined || Number.isNaN(n) || !Number.isInteger(n) || n < 0) {
    return t.value.validation.invalidFee
  }
  if (n > 100000) return t.value.validation.invalidFeeMax
  return ''
})

const planErrors = computed(() => {
  return form.value.plans.map((p) => {
    const errs = { sessions: '', standard: '', student: '' }
    const s = Number(p.sessions)
    if (p.sessions === '' || p.sessions === null || !Number.isInteger(s) || s < 1 || s > 100) {
      errs.sessions = t.value.validation.invalidSessions
    }
    const std = Number(p.standard)
    if (p.standard === '' || p.standard === null || Number.isNaN(std) || !Number.isInteger(std) || std <= 0) {
      errs.standard = t.value.validation.invalidPrice
    } else if (std > 100000) {
      errs.standard = t.value.validation.invalidPriceMax
    }
    const stu = Number(p.student)
    if (p.student === '' || p.student === null || Number.isNaN(stu) || !Number.isInteger(stu) || stu <= 0) {
      errs.student = t.value.validation.invalidPrice
    } else if (stu > 100000) {
      errs.student = t.value.validation.invalidPriceMax
    } else if (!Number.isNaN(std) && std > 0 && stu > std) {
      errs.student = t.value.validation.studentHigher
    }
    return errs
  })
})

const infoErrors = computed(() => {
  const info = form.value.gymInfo || {}
  const address = {
    en: checkText(info.address?.en, 240),
    fr: checkText(info.address?.fr, 240),
    ar: checkText(info.address?.ar, 240)
  }
  const landmark = {
    en: checkText(info.landmark?.en, 240),
    fr: checkText(info.landmark?.fr, 240),
    ar: checkText(info.landmark?.ar, 240)
  }

  let phoneDisplay = checkText(info.phoneDisplay, 30)
  if (!phoneDisplay && !PHONE_DISPLAY_RE.test((info.phoneDisplay || '').trim())) {
    phoneDisplay = t.value.validation.invalidPhoneDisplay
  }

  let phoneHref = checkText(info.phoneHref, 25)
  if (!phoneHref && !PHONE_HREF_RE.test((info.phoneHref || '').trim())) {
    phoneHref = t.value.validation.invalidPhoneHref
  }

  return {
    address,
    landmark,
    phoneDisplay,
    phoneHref,
    whatsappHref: checkHttpsUrl(info.whatsappHref),
    mapsUrl: checkHttpsUrl(info.mapsUrl),
    instagramUrl: checkHttpsUrl(info.instagramUrl),
    facebookUrl: checkHttpsUrl(info.facebookUrl),
    youtubeUrl: checkHttpsUrl(info.youtubeUrl)
  }
})

const hasHoursErrors = computed(() =>
  Object.values(slotErrors.value).some((list) => list.some(Boolean))
)

const hasPlansErrors = computed(
  () => Boolean(feeError.value) || planErrors.value.some((e) => e.sessions || e.standard || e.student)
)

const hasInfoErrors = computed(() => {
  const e = infoErrors.value
  return Boolean(
    e.address.en ||
      e.address.fr ||
      e.address.ar ||
      e.landmark.en ||
      e.landmark.fr ||
      e.landmark.ar ||
      e.phoneDisplay ||
      e.phoneHref ||
      e.whatsappHref ||
      e.mapsUrl ||
      e.instagramUrl ||
      e.facebookUrl ||
      e.youtubeUrl
  )
})

const hasValidationErrors = computed(
  () => hasHoursErrors.value || hasPlansErrors.value || hasInfoErrors.value
)

// ---------- Preview Diff (old → new) ----------
function formatDaySummary(dayObj) {
  if (!dayObj) return '—'
  const parts = (dayObj.slots || []).map(
    (s) => `${s.type === 'men' ? t.value.men : t.value.women} ${s.start}–${s.end}`
  )
  if (dayObj.menClosed) parts.push(`${t.value.men}: ${t.value.closedLabel}`)
  if (!dayObj.slots.some((s) => s.type === 'women')) parts.push(`${t.value.women}: ${t.value.closedLabel}`)
  return parts.length ? parts.join(' · ') : t.value.closedLabel
}

const previewDiffs = computed(() => {
  const prev = lastSavedData.value
  const curr = payloadForApi()
  const items = []

  for (const currDay of curr.hours) {
    const prevDay = (prev.hours || []).find((d) => d.key === currDay.key)
    if (JSON.stringify(prevDay) !== JSON.stringify(currDay)) {
      items.push({
        id: `hour-${currDay.key}`,
        label: DAY_LABELS[currDay.key]?.[lang.value] || currDay.key,
        oldVal: formatDaySummary(prevDay),
        newVal: formatDaySummary(currDay)
      })
    }
  }

  if (prev.registrationFee !== curr.registrationFee) {
    items.push({
      id: 'reg-fee',
      label: t.value.registrationFeeLabel,
      oldVal: `${prev.registrationFee} DA`,
      newVal: `${curr.registrationFee} DA`
    })
  }

  const maxPlans = Math.max((prev.plans || []).length, curr.plans.length)
  for (let i = 0; i < maxPlans; i++) {
    const pOld = (prev.plans || [])[i]
    const pNew = curr.plans[i]
    if (JSON.stringify(pOld) !== JSON.stringify(pNew)) {
      const fmt = (p) =>
        p
          ? `${p.sessions} ${t.value.sessionsPerMonth} · ${t.value.standardPrice}: ${p.standard} DA · ${t.value.studentPrice}: ${p.student} DA${p.bestValue ? ' ★' : ''}`
          : '—'
      items.push({
        id: `plan-${i}`,
        label: `${t.value.planSingular} #${i + 1}`,
        oldVal: fmt(pOld),
        newVal: fmt(pNew)
      })
    }
  }

  for (const l of ADMIN_LANGS) {
    if (prev.gymInfo?.address?.[l] !== curr.gymInfo.address[l]) {
      items.push({
        id: `addr-${l}`,
        label: `${t.value.addressTitle} (${l.toUpperCase()})`,
        oldVal: prev.gymInfo?.address?.[l] || '—',
        newVal: curr.gymInfo.address[l] || '—'
      })
    }
    if (prev.gymInfo?.landmark?.[l] !== curr.gymInfo.landmark[l]) {
      items.push({
        id: `land-${l}`,
        label: `${t.value.landmarkTitle} (${l.toUpperCase()})`,
        oldVal: prev.gymInfo?.landmark?.[l] || '—',
        newVal: curr.gymInfo.landmark[l] || '—'
      })
    }
  }

  const scalarFields = [
    ['phoneDisplay', t.value.phoneDisplay],
    ['phoneHref', t.value.phoneHref],
    ['whatsappHref', t.value.whatsappHref],
    ['mapsUrl', t.value.mapsUrl],
    ['instagramUrl', t.value.instagramUrl],
    ['facebookUrl', t.value.facebookUrl],
    ['youtubeUrl', t.value.youtubeUrl]
  ]
  for (const [key, label] of scalarFields) {
    if ((prev.gymInfo?.[key] || '') !== (curr.gymInfo[key] || '')) {
      items.push({
        id: `info-${key}`,
        label,
        oldVal: prev.gymInfo?.[key] || '—',
        newVal: curr.gymInfo[key] || '—'
      })
    }
  }

  return items
})

const infoPreviewRows = computed(() => [
  { key: 'phoneDisplay', label: t.value.phoneDisplay, val: form.value.gymInfo.phoneDisplay },
  { key: 'phoneHref', label: t.value.phoneHref, val: form.value.gymInfo.phoneHref },
  { key: 'address', label: `${t.value.addressTitle} (${lang.value.toUpperCase()})`, val: form.value.gymInfo.address?.[lang.value] },
  { key: 'landmark', label: `${t.value.landmarkTitle} (${lang.value.toUpperCase()})`, val: form.value.gymInfo.landmark?.[lang.value] },
  { key: 'whatsappHref', label: t.value.whatsappHref, val: form.value.gymInfo.whatsappHref },
  { key: 'mapsUrl', label: t.value.mapsUrl, val: form.value.gymInfo.mapsUrl },
  { key: 'instagramUrl', label: t.value.instagramUrl, val: form.value.gymInfo.instagramUrl },
  { key: 'facebookUrl', label: t.value.facebookUrl, val: form.value.gymInfo.facebookUrl },
  { key: 'youtubeUrl', label: t.value.youtubeUrl, val: form.value.gymInfo.youtubeUrl }
])

function tabErrorFlag(key) {
  if (key === 'hours') return hasHoursErrors.value
  if (key === 'plans') return hasPlansErrors.value
  if (key === 'info') return hasInfoErrors.value
  return false
}

// ---------- Keyboard tablist navigation (roving tabindex) ----------
function setTabBtnRef(key, el) {
  if (el) tabBtnRefs.value[key] = el
}

function handleTabKeydown(event, idx) {
  let nextIdx = -1
  const dir = isRtl.value ? -1 : 1
  if (event.key === 'ArrowRight') nextIdx = (idx + dir + TAB_KEYS.length) % TAB_KEYS.length
  else if (event.key === 'ArrowLeft') nextIdx = (idx - dir + TAB_KEYS.length) % TAB_KEYS.length
  else if (event.key === 'ArrowDown') nextIdx = (idx + 1) % TAB_KEYS.length
  else if (event.key === 'ArrowUp') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length
  else if (event.key === 'Home') nextIdx = 0
  else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1
  if (nextIdx >= 0) {
    event.preventDefault()
    const nextKey = TAB_KEYS[nextIdx]
    activeTab.value = nextKey
    nextTick(() => tabBtnRefs.value[nextKey]?.focus())
  }
}

// ---------- Modal focus trap & restoration ----------
function getFocusable(container) {
  if (!container) return []
  return Array.from(
    container.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null)
}

function trapModalTab(event, container) {
  if (event.key !== 'Tab' || !container) return
  const focusable = getFocusable(container)
  if (!focusable.length) {
    event.preventDefault()
    return
  }
  const first = focusable[0]
  const last = focusable[focusable.length - 1]
  if (event.shiftKey) {
    if (document.activeElement === first || !container.contains(document.activeElement)) {
      event.preventDefault()
      last.focus()
    }
  } else if (document.activeElement === last || !container.contains(document.activeElement)) {
    event.preventDefault()
    first.focus()
  }
}

watch(confirmDialog, async (val, oldVal) => {
  if (val && !oldVal) {
    lastFocusedBeforeModal = document.activeElement
    await nextTick()
    const focusable = getFocusable(confirmModalRef.value)
    if (focusable.length) focusable[0].focus()
  } else if (!val && oldVal && !helpOpen.value) {
    const prev = lastFocusedBeforeModal
    lastFocusedBeforeModal = null
    if (prev && typeof prev.focus === 'function') prev.focus()
  }
})

watch(helpOpen, async (val, oldVal) => {
  if (val && !oldVal) {
    lastFocusedBeforeModal = document.activeElement
    await nextTick()
    const focusable = getFocusable(helpModalRef.value)
    if (focusable.length) focusable[0].focus()
  } else if (!val && oldVal && !confirmDialog.value) {
    const prev = lastFocusedBeforeModal
    lastFocusedBeforeModal = null
    if (prev && typeof prev.focus === 'function') prev.focus()
  }
})

function mapAuthError(err, context = 'login') {
  console.error('[admin:auth]', context, err)
  if (!isOnline.value) return t.value.toasts.offline
  const status = err?.status || 0
  const msg = String(err?.message || '').toLowerCase()
  if (status === 429 || msg.includes('rate limit') || msg.includes('too many')) {
    return t.value.errors.tooManyAttempts
  }
  if (context === 'login' && (status === 400 || msg.includes('invalid login') || msg.includes('credentials'))) {
    return t.value.errors.invalidCredentials
  }
  if (context === 'mfa-verify') return t.value.errors.invalidMfaCode
  if (context === 'mfa-enroll') return t.value.errors.mfaSetupFailed
  if (status === 401 || msg.includes('expired')) return t.value.toasts.sessionExpired
  return t.value.errors.unexpected
}

function mapApiError(status, context, details) {
  console.error('[admin:api]', context, { status, details })
  if (!isOnline.value) return t.value.toasts.offline
  if (status === 429) return t.value.errors.tooManyAttempts
  if (status === 403) return t.value.errors.accessDenied
  if (status === 422) return t.value.validation.fixErrorsBeforeSave
  if (status === 401) return t.value.toasts.sessionExpired
  return t.value.errors.unexpected
}

// ---------- Auth flows ----------
async function handleSessionExpired() {
  pushToast({ type: 'error', message: t.value.toasts.sessionExpired, duration: 0 })
  if (supabase) {
    await supabase.auth.signOut().catch(() => {})
  }
  session.value = null
  aal.value = 'aal1'
  mfaFactorId.value = ''
  mfaQrCode.value = ''
  mfaSecret.value = ''
  mfaCode.value = ''
  helpOpen.value = false
  tourOpen.value = false
  confirmDialog.value = null
  viewMode.value = 'login'
}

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
    authLoading.value = false
    await Promise.all([loadContent(), loadHistory()])
    if (!localStorage.getItem(TOUR_KEY) && viewMode.value === 'dashboard') {
      tourStep.value = 0
      tourOpen.value = true
    }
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
      authError.value = mapAuthError(error, 'login')
      return
    }
    password.value = ''
    await syncSessionState()
  } catch (err) {
    authError.value = mapAuthError(err, 'login')
  } finally {
    authBusy.value = false
  }
}

async function handlePasswordReset() {
  authError.value = ''
  authMessage.value = ''
  authBusy.value = true
  try {
    const r = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ email: email.value.trim() })
    })
    if (r.status === 429) {
      const d = await r.json().catch(() => ({}))
      console.error('[admin:api] forgot-password', { status: r.status, details: d })
      authError.value = t.value.resetRateLimited
      return
    }
    if (!r.ok) {
      const d = await r.json().catch(() => ({}))
      authError.value = mapApiError(r.status, 'forgot-password', d)
      return
    }
    authMessage.value = t.value.resetSent
  } catch (err) {
    console.error('[admin:api] forgot-password', err)
    authError.value = t.value.toasts.offline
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
      authError.value = mapAuthError(error, 'mfa-enroll')
      return
    }
    mfaFactorId.value = data.id
    mfaQrCode.value = data.totp.qr_code
    mfaSecret.value = data.totp.secret
  } catch (err) {
    authError.value = mapAuthError(err, 'mfa-enroll')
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
      authError.value = mapAuthError(error, 'mfa-verify')
      return
    }
    mfaCode.value = ''
    mfaQrCode.value = ''
    mfaSecret.value = ''
    await syncSessionState()
  } catch (err) {
    authError.value = mapAuthError(err, 'mfa-verify')
  } finally {
    authBusy.value = false
  }
}

function requestLogout() {
  if (hasUnsavedChanges.value) {
    confirmDialog.value = {
      title: t.value.confirmations.logoutTitle,
      body: t.value.confirmations.logoutBody,
      danger: true,
      onConfirm: performLogout
    }
    return
  }
  performLogout()
}

function requestBackToSite() {
  if (hasUnsavedChanges.value) {
    confirmDialog.value = {
      title: t.value.confirmations.leaveTitle,
      body: t.value.confirmations.leaveBody,
      danger: true,
      onConfirm: () => {
        window.location.href = '/'
      }
    }
    return
  }
  window.location.href = '/'
}

async function performLogout() {
  if (!supabase) return
  await supabase.auth.signOut()
  session.value = null
  aal.value = 'aal1'
  mfaFactorId.value = ''
  mfaQrCode.value = ''
  mfaSecret.value = ''
  mfaCode.value = ''
  helpOpen.value = false
  tourOpen.value = false
  viewMode.value = 'login'
}

// ---------- Data load / save / undo ----------
async function loadContent() {
  contentLoading.value = true
  try {
    const res = await fetch(`/api/content?t=${Date.now()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
    if (!res.ok) throw new Error('API unavailable')
    const data = await res.json()
    form.value = hydrateForm(data)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = data.updatedAt || ''
  } catch (err) {
    console.error('[admin:api] loadContent', err)
    form.value = hydrateForm(DEFAULT_CONTENT)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    pushToast({ type: 'error', message: t.value.toasts.loadedFallback, duration: 6000 })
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
    if (res.status === 401) {
      await handleSessionExpired()
      return
    }
    if (!res.ok) return
    const data = await res.json()
    historyList.value = Array.isArray(data.history) ? data.history : []
  } catch (err) {
    console.error('[admin:api] loadHistory', err)
    historyList.value = []
  }
}

async function handleSave() {
  if (!supabase || aal.value !== 'aal2') return
  if (!isOnline.value) {
    pushToast({ type: 'error', message: t.value.toasts.offline, retryable: true, duration: 6000 })
    return
  }
  if (hasValidationErrors.value) {
    pushToast({ type: 'error', message: t.value.validation.fixErrorsBeforeSave, duration: 5000 })
    return
  }

  saveBusy.value = true
  saveJustSucceeded.value = false
  const savingId = pushToast({ type: 'info', message: t.value.toasts.saving, duration: 0 })

  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) {
      dismissToast(savingId)
      await handleSessionExpired()
      return
    }
    const res = await fetch('/api/content', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      cache: 'no-store',
      body: JSON.stringify(await encryptWritePayload(payloadForApi()))
    })
    dismissToast(savingId)

    if (res.status === 401) {
      await handleSessionExpired()
      return
    }

    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      pushToast({
        type: 'error',
        message: mapApiError(res.status, 'save', body),
        retryable: true,
        duration: 8000
      })
      return
    }

    form.value = hydrateForm(body)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = body.updatedAt || new Date().toISOString()

    saveJustSucceeded.value = true
    window.setTimeout(() => {
      saveJustSucceeded.value = false
    }, 2200)

    pushToast({ type: 'ok', message: t.value.toasts.saved, duration: 6500 })
    await loadHistory()
  } catch (err) {
    console.error('[admin:api] save', err)
    dismissToast(savingId)
    pushToast({ type: 'error', message: t.value.toasts.failed, retryable: true, duration: 8000 })
  } finally {
    saveBusy.value = false
  }
}

function requestUndo() {
  if (!supabase || aal.value !== 'aal2' || !historyList.value.length) return
  confirmDialog.value = {
    title: t.value.confirmations.undoTitle,
    body: t.value.confirmations.undoBody,
    danger: false,
    onConfirm: performUndo
  }
}

async function performUndo() {
  if (!isOnline.value) {
    pushToast({ type: 'error', message: t.value.toasts.offline, duration: 6000 })
    return
  }
  undoBusy.value = true
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) {
      await handleSessionExpired()
      return
    }
    const res = await fetch('/api/content/undo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(await encryptWritePayload({ action: 'undo', ts: Date.now() })),
      cache: 'no-store'
    })
    if (res.status === 401) {
      await handleSessionExpired()
      return
    }
    const body = await res.json().catch(() => ({}))
    if (!res.ok) {
      pushToast({ type: 'error', message: mapApiError(res.status, 'undo', body), duration: 6000 })
      return
    }
    form.value = hydrateForm(body)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = body.updatedAt || new Date().toISOString()
    pushToast({ type: 'ok', message: t.value.toasts.undone, duration: 6500 })
    await loadHistory()
  } catch (err) {
    console.error('[admin:api] undo', err)
    pushToast({ type: 'error', message: t.value.toasts.failed, duration: 6000 })
  } finally {
    undoBusy.value = false
  }
}

// ---------- Editors & Confirmations ----------
function addSlot(day) {
  if (day.slots.length >= 6) return
  const defaultType = day.menClosed ? 'women' : day.womenClosed ? 'men' : 'men'
  day.slots.push({
    _uid: nextSlotUid(),
    type: defaultType,
    start: '12:00',
    end: '16:00'
  })
}

function requestRemoveSlot(day, idx) {
  confirmDialog.value = {
    title: t.value.confirmations.removeSlotTitle,
    body: t.value.confirmations.removeSlotBody,
    danger: true,
    onConfirm: () => {
      day.slots.splice(idx, 1)
    }
  }
}

function onMenClosedToggle(day) {
  if (day.menClosed) {
    day.slots = day.slots.filter((s) => s.type !== 'men')
  }
}

function onWomenClosedToggle(day) {
  if (day.womenClosed) {
    day.slots = day.slots.filter((s) => s.type !== 'women')
  }
}

function addPlan() {
  if (form.value.plans.length >= 6) return
  form.value.plans.push({
    id: `plan-${Date.now().toString(36)}`,
    sessions: 20,
    standard: 4000,
    student: 3500,
    bestValue: false
  })
}

function requestRemovePlan(idx) {
  if (form.value.plans.length <= 1) return
  confirmDialog.value = {
    title: t.value.confirmations.removePlanTitle,
    body: t.value.confirmations.removePlanBody,
    danger: true,
    onConfirm: () => {
      form.value.plans.splice(idx, 1)
    }
  }
}

function setBestValue(selectedIdx) {
  form.value.plans.forEach((p, idx) => {
    p.bestValue = idx === selectedIdx ? !p.bestValue : false
  })
}

function confirmAccept() {
  const action = confirmDialog.value?.onConfirm
  confirmDialog.value = null
  if (typeof action === 'function') action()
}

function confirmCancel() {
  confirmDialog.value = null
}

// ---------- Tour ----------
const tourSteps = computed(() => t.value.tour.steps || [])
const currentTourStep = computed(() => tourSteps.value[tourStep.value] || null)

function finishTour() {
  tourOpen.value = false
  localStorage.setItem(TOUR_KEY, '1')
}

function replayTour() {
  helpOpen.value = false
  tourStep.value = 0
  activeTab.value = 'hours'
  tourOpen.value = true
}

function nextTourStep() {
  if (tourStep.value < tourSteps.value.length - 1) {
    tourStep.value += 1
    const target = tourSteps.value[tourStep.value]?.target
    if (TAB_KEYS.includes(target)) activeTab.value = target
  } else {
    finishTour()
  }
}

function prevTourStep() {
  if (tourStep.value > 0) {
    tourStep.value -= 1
    const target = tourSteps.value[tourStep.value]?.target
    if (TAB_KEYS.includes(target)) activeTab.value = target
  }
}

// ---------- Window listeners ----------
function handleBeforeUnload(event) {
  if (viewMode.value === 'dashboard' && hasUnsavedChanges.value) {
    event.preventDefault()
    event.returnValue = ''
  }
}

function handleOnline() {
  isOnline.value = true
}

function handleOffline() {
  isOnline.value = false
  pushToast({ type: 'error', message: t.value.toasts.offline, duration: 6000 })
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    if (confirmDialog.value) confirmDialog.value = null
    else if (helpOpen.value) helpOpen.value = false
    else if (tourOpen.value) finishTour()
  }
}

onMounted(() => {
  syncSessionState()
  window.addEventListener('beforeunload', handleBeforeUnload)
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  window.addEventListener('keydown', handleKeydown)
  if (supabase) {
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      session.value = nextSession
    })
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div class="console-root" :class="{ 'is-dashboard': isSupabaseConfigured && !authLoading && viewMode === 'dashboard' }">
    <!-- Accessible toast stack -->
    <div class="toast-region" aria-live="polite" aria-atomic="true">
      <TransitionGroup name="toast">
        <div
          v-for="item in toasts"
          :key="item.id"
          class="toast-item"
          :class="`toast-${item.type}`"
          role="status"
        >
          <span class="toast-bar" aria-hidden="true"></span>
          <span class="toast-msg">{{ item.message }}</span>
          <div class="toast-actions">
            <button
              v-if="item.retryable"
              type="button"
              class="toast-btn"
              @click="dismissToast(item.id); handleSave()"
            >
              {{ t.retry }}
            </button>
            <button
              type="button"
              class="toast-close"
              :aria-label="t.close"
              @click="dismissToast(item.id)"
            >
              ×
            </button>
          </div>
        </div>
      </TransitionGroup>
    </div>

    <!-- ==================== AUTH / CONFIG / LOADING SHELL ==================== -->
    <template v-if="!isSupabaseConfigured || authLoading || viewMode !== 'dashboard'">
      <header class="auth-topbar">
        <div class="brand-lockup">
          <img src="/images/warriors-logo-transparent.png" alt="Warriors Gym" width="32" height="32" />
          <div class="brand-text">
            <strong>{{ t.brand }}</strong>
            <span>{{ t.subtitle }}</span>
          </div>
        </div>

        <div class="topbar-controls">
          <div class="lang-switch" role="group" :aria-label="t.languageAria">
            <button
              v-for="code in ADMIN_LANGS"
              :key="code"
              type="button"
              :aria-pressed="lang === code"
              :class="{ active: lang === code }"
              @click="lang = code"
            >
              {{ code.toUpperCase() }}
            </button>
          </div>
          <button type="button" class="btn-rail" @click="requestBackToSite">
            {{ t.backToSite }}
          </button>
          <button v-if="session" type="button" class="btn-rail" @click="requestLogout">
            {{ t.logout }}
          </button>
        </div>
      </header>

      <main class="auth-stage">
        <div class="auth-monolith">
          <aside class="auth-brand-panel" aria-hidden="true">
            <div class="monolith-accent"></div>
            <img src="/images/warriors-logo-transparent.png" alt="" width="56" height="56" class="monolith-logo" />
            <div class="monolith-wordmark">{{ t.brand }}</div>
            <p class="monolith-sub">{{ t.subtitle }}</p>
            <div class="monolith-rule"></div>
            <p class="monolith-note">{{ t.loginSub }}</p>
          </aside>

          <div class="auth-form-panel">
            <!-- Missing config -->
            <section v-if="!isSupabaseConfigured" class="stack">
              <h1>{{ t.configMissingTitle }}</h1>
              <p class="muted">{{ t.configMissingBody }}</p>
            </section>

            <!-- Loading -->
            <section v-else-if="authLoading" class="loading-box" role="status" aria-live="polite">
              <span class="loader-square" aria-hidden="true"></span>
              <span class="muted">{{ t.loadingContent }}</span>
            </section>

            <!-- Login -->
            <section v-else-if="viewMode === 'login'" class="stack">
              <div>
                <p class="kicker">{{ t.subtitle }}</p>
                <h1>{{ t.loginTitle }}</h1>
              </div>
              <p class="muted auth-mobile-sub">{{ t.loginSub }}</p>
              <form class="stack" @submit.prevent="handleLogin">
                <label class="field">
                  <span>{{ t.email }}</span>
                  <input v-model="email" name="email" type="email" autocomplete="email" required />
                </label>
                <label class="field">
                  <span>{{ t.password }}</span>
                  <input v-model="password" name="password" type="password" autocomplete="current-password" required />
                </label>
                <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
                <button type="submit" class="btn-primary btn-full" :disabled="authBusy">
                  <span v-if="authBusy" class="btn-spinner" aria-hidden="true"></span>
                  <span>{{ authBusy ? t.signingIn : t.signIn }}</span>
                </button>
                <button type="button" class="link-btn" @click="viewMode = 'reset'; authError = ''; authMessage = ''">
                  {{ t.forgotPassword }}
                </button>
              </form>
            </section>

            <!-- Password reset -->
            <section v-else-if="viewMode === 'reset'" class="stack">
              <div>
                <p class="kicker">{{ t.subtitle }}</p>
                <h1>{{ t.resetTitle }}</h1>
              </div>
              <p class="muted">{{ t.resetSub }}</p>
              <form class="stack" @submit.prevent="handlePasswordReset">
                <label class="field">
                  <span>{{ t.email }}</span>
                  <input v-model="email" name="email" type="email" autocomplete="email" required />
                </label>
                <p v-if="authMessage" class="alert alert-ok" role="status">{{ authMessage }}</p>
                <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
                <button type="submit" class="btn-primary btn-full" :disabled="authBusy">
                  <span v-if="authBusy" class="btn-spinner" aria-hidden="true"></span>
                  <span>{{ authBusy ? t.sendingReset : t.sendReset }}</span>
                </button>
                <button type="button" class="link-btn" @click="viewMode = 'login'; authError = ''; authMessage = ''">
                  {{ t.backToLogin }}
                </button>
              </form>
            </section>

            <!-- MFA Enroll -->
            <section v-else-if="viewMode === 'mfa-enroll'" class="stack">
              <div>
                <p class="kicker">2FA</p>
                <h1>{{ t.mfaEnrollTitle }}</h1>
              </div>
              <p class="muted">{{ t.mfaEnrollSub }}</p>
              <div v-if="!mfaQrCode" class="stack">
                <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
                <button type="button" class="btn-primary btn-full" :disabled="authBusy" @click="startMfaEnroll">
                  <span v-if="authBusy" class="btn-spinner" aria-hidden="true"></span>
                  <span>{{ t.enrollStart }}</span>
                </button>
              </div>
              <form v-else class="stack" @submit.prevent="verifyTotp">
                <div class="qr-box">
                  <img :src="mfaQrCode" alt="TOTP QR Code" />
                </div>
                <p class="secret-box">
                  <span class="field-hint">{{ t.mfaManualKey }}</span>
                  <code>{{ mfaSecret }}</code>
                </p>
                <label class="field">
                  <span>{{ t.mfaCode }}</span>
                  <input
                    v-model="mfaCode"
                    type="text"
                    inputmode="numeric"
                    maxlength="8"
                    autocomplete="one-time-code"
                    class="code-input tabular"
                    required
                  />
                </label>
                <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
                <button type="submit" class="btn-primary btn-full" :disabled="authBusy">
                  <span v-if="authBusy" class="btn-spinner" aria-hidden="true"></span>
                  <span>{{ authBusy ? t.verifying : t.verifyCode }}</span>
                </button>
              </form>
            </section>

            <!-- MFA Verify -->
            <section v-else-if="viewMode === 'mfa-verify'" class="stack">
              <div>
                <p class="kicker">2FA</p>
                <h1>{{ t.mfaVerifyTitle }}</h1>
              </div>
              <p class="muted">{{ t.mfaVerifySub }}</p>
              <form class="stack" @submit.prevent="verifyTotp">
                <label class="field">
                  <span>{{ t.mfaCode }}</span>
                  <input
                    v-model="mfaCode"
                    type="text"
                    inputmode="numeric"
                    maxlength="8"
                    autocomplete="one-time-code"
                    class="code-input tabular"
                    required
                  />
                </label>
                <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
                <button type="submit" class="btn-primary btn-full" :disabled="authBusy">
                  <span v-if="authBusy" class="btn-spinner" aria-hidden="true"></span>
                  <span>{{ authBusy ? t.verifying : t.verifyCode }}</span>
                </button>
              </form>
            </section>
          </div>
        </div>
      </main>
    </template>

    <!-- ==================== DASHBOARD CONSOLE SHELL ==================== -->
    <template v-else>
      <!-- Left Rail (desktop) / Top Header (mobile) -->
      <aside class="console-rail">
        <div class="rail-brand">
          <div class="brand-lockup">
            <img src="/images/warriors-logo-transparent.png" alt="Warriors Gym" width="32" height="32" />
            <div class="brand-text">
              <strong>{{ t.brand }}</strong>
              <span>{{ t.subtitle }}</span>
            </div>
          </div>

          <div class="mobile-header-actions">
            <div class="lang-switch" role="group" :aria-label="t.languageAria">
              <button
                v-for="code in ADMIN_LANGS"
                :key="code"
                type="button"
                :aria-pressed="lang === code"
                :class="{ active: lang === code }"
                @click="lang = code"
              >
                {{ code.toUpperCase() }}
              </button>
            </div>
            <button type="button" class="btn-rail-icon" @click="helpOpen = true" :aria-label="t.helpBtn">?</button>
            <button type="button" class="btn-rail-icon" @click="requestBackToSite" :aria-label="t.backToSite">↗</button>
            <button type="button" class="btn-rail-icon" @click="requestLogout" :aria-label="t.logout">⏻</button>
          </div>
        </div>

        <nav class="rail-nav" role="tablist" :aria-label="t.dashboardNavAria">
          <button
            v-for="(key, idx) in TAB_KEYS"
            :id="`tab-${key}`"
            :key="key"
            :ref="(el) => setTabBtnRef(key, el)"
            type="button"
            role="tab"
            :aria-selected="activeTab === key"
            :aria-controls="`panel-${key}`"
            :tabindex="activeTab === key ? 0 : -1"
            class="rail-tab"
            :class="{
              active: activeTab === key,
              'has-err': tabErrorFlag(key),
              'tour-ring': tourOpen && currentTourStep?.target === key
            }"
            @click="activeTab = key"
            @keydown="handleTabKeydown($event, idx)"
          >
            <span class="rail-tab-label">{{ t.tabs[key] }}</span>
            <span v-if="tabErrorFlag(key)" class="rail-dot-err" aria-hidden="true"></span>
            <span v-else-if="key === 'preview' && previewDiffs.length" class="rail-count tabular">
              {{ previewDiffs.length }}
            </span>
            <span v-else-if="key === 'plans'" class="rail-meta tabular">{{ form.plans.length }}</span>
          </button>
        </nav>

        <div class="rail-footer">
          <div class="badge-aal2">● {{ t.aal2Badge }}</div>
          <div class="lang-switch" role="group" :aria-label="t.languageAria">
            <button
              v-for="code in ADMIN_LANGS"
              :key="code"
              type="button"
              :aria-pressed="lang === code"
              :class="{ active: lang === code }"
              @click="lang = code"
            >
              {{ code.toUpperCase() }}
            </button>
          </div>
          <div class="rail-utility">
            <button type="button" class="btn-rail" @click="helpOpen = true">{{ t.helpBtn }}</button>
            <button type="button" class="btn-rail" @click="requestBackToSite">{{ t.backToSite }}</button>
            <button type="button" class="btn-rail btn-rail-muted" @click="requestLogout">{{ t.logout }}</button>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <div class="console-workspace">
        <!-- Contextual Top Bar (desktop Save/Undo + status; mobile shows status only) -->
        <header class="workspace-bar">
          <div class="workspace-bar-left">
            <h1 class="workspace-title">{{ t.tabs[activeTab] }}</h1>
            <div class="workspace-meta">
              <span class="meta-text">{{ t.lastSavedPrefix }}: <strong class="tabular">{{ formattedLastSaved }}</strong></span>
              <Transition name="fade">
                <span v-if="hasUnsavedChanges" class="badge-unsaved">● {{ t.unsavedBadge }}</span>
              </Transition>
            </div>
          </div>

          <div class="workspace-bar-actions desktop-actions">
            <span v-if="!historyList.length" class="no-history-note">{{ t.noHistory }}</span>
            <button
              type="button"
              class="btn-secondary"
              :class="{ 'tour-ring': tourOpen && currentTourStep?.target === 'undo' }"
              :disabled="undoBusy || !historyList.length"
              @click="requestUndo"
            >
              {{ undoBusy ? t.undoing : t.undo }}
            </button>
            <button
              type="button"
              class="btn-primary"
              :class="{
                'is-saved': saveJustSucceeded,
                'tour-ring': tourOpen && currentTourStep?.target === 'save'
              }"
              :disabled="saveBusy || hasValidationErrors || !isOnline"
              @click="handleSave"
            >
              <span v-if="saveBusy" class="btn-spinner" aria-hidden="true"></span>
              <span>{{ saveBusy ? t.saving : saveJustSucceeded ? t.savedBtn : t.save }}</span>
            </button>
          </div>
        </header>

        <main class="workspace-content">
          <!-- Loading state while fetching initial content -->
          <div v-if="contentLoading" class="loading-box panel-loading" role="status" aria-live="polite">
            <span class="loader-square" aria-hidden="true"></span>
            <span class="muted">{{ t.loadingContent }}</span>
          </div>

          <Transition v-else name="tab-panel" mode="out-in">
            <!-- HOURS TAB: 7-Day Card Grid -->
            <div
              v-if="activeTab === 'hours'"
              id="panel-hours"
              key="hours"
              role="tabpanel"
              aria-labelledby="tab-hours"
              class="stack-lg"
            >
              <p class="hours-hint">{{ t.hints.closedDay }}</p>

              <div class="hours-grid">
                <article
                  v-for="day in form.hours"
                  :key="day.key"
                  class="day-card"
                  :class="{ 'is-closed': day.menClosed && day.womenClosed }"
                >
                  <div class="day-card-head">
                    <h2>
                      <span class="day-code">{{ day.key.toUpperCase() }}</span>
                      <span class="day-sep" aria-hidden="true">·</span>
                      <span>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</span>
                    </h2>

                    <div class="day-groups">
                      <label class="group-toggle-row is-men" :class="{ 'is-dimmed': day.menClosed }">
                        <span class="group-toggle-meta">
                          <span class="group-dot" aria-hidden="true"></span>
                          <span class="group-toggle-name">{{ t.men }}</span>
                          <span v-if="!day.menClosed" class="group-count tabular">
                            {{ day.slots.filter((s) => s.type === 'men').length }}
                          </span>
                          <span v-else class="group-closed-badge">{{ t.menClosed }}</span>
                        </span>
                        <span class="switch-control">
                          <input
                            v-model="day.menClosed"
                            type="checkbox"
                            class="switch-input"
                            :aria-label="t.menClosed"
                            @change="onMenClosedToggle(day)"
                          />
                          <span class="switch-track" aria-hidden="true"></span>
                        </span>
                      </label>

                      <label class="group-toggle-row is-women" :class="{ 'is-dimmed': day.womenClosed }">
                        <span class="group-toggle-meta">
                          <span class="group-dot" aria-hidden="true"></span>
                          <span class="group-toggle-name">{{ t.women }}</span>
                          <span v-if="!day.womenClosed" class="group-count tabular">
                            {{ day.slots.filter((s) => s.type === 'women').length }}
                          </span>
                          <span v-else class="group-closed-badge">{{ t.womenClosed }}</span>
                        </span>
                        <span class="switch-control">
                          <input
                            v-model="day.womenClosed"
                            type="checkbox"
                            class="switch-input"
                            :aria-label="t.womenClosed"
                            @change="onWomenClosedToggle(day)"
                          />
                          <span class="switch-track" aria-hidden="true"></span>
                        </span>
                      </label>
                    </div>
                  </div>

                  <div class="day-card-body">
                    <div v-if="day.menClosed && day.womenClosed" class="closed-day-banner">
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="9" />
                        <line x1="5.7" y1="5.7" x2="18.3" y2="18.3" />
                      </svg>
                      <span>{{ t.closedAllDay }}</span>
                    </div>

                    <div v-else-if="!day.slots.length" class="empty-day">
                      {{ t.closedAllDay }}
                    </div>

                    <TransitionGroup v-else name="row" tag="div" class="slots-stack">
                      <div v-for="(slot, idx) in day.slots" :key="slot._uid" class="slot-wrap">
                        <div
                          class="slot-row"
                          :class="[
                            slot.type === 'men' ? 'is-men' : 'is-women',
                            { 'has-error': slotErrors[day.key]?.[idx] }
                          ]"
                        >
                          <div class="slot-tag-wrap" :class="slot.type === 'men' ? 'is-men' : 'is-women'">
                            <span class="slot-tag-label" aria-hidden="true">
                              {{ slot.type === 'men' ? t.men : t.women }}
                            </span>
                            <select
                              v-model="slot.type"
                              :aria-label="t.type"
                              class="slot-tag-select"
                            >
                              <option value="men" :disabled="day.menClosed">{{ t.men }}</option>
                              <option value="women" :disabled="day.womenClosed">{{ t.women }}</option>
                            </select>
                          </div>

                          <div class="slot-time-range">
                            <input
                              v-model="slot.start"
                              type="time"
                              class="slot-time-input tabular"
                              :aria-label="t.start"
                              :aria-invalid="Boolean(slotErrors[day.key]?.[idx])"
                              required
                            />
                            <span class="sep" aria-hidden="true">–</span>
                            <input
                              v-model="slot.end"
                              type="time"
                              class="slot-time-input tabular"
                              :aria-label="t.end"
                              :aria-invalid="Boolean(slotErrors[day.key]?.[idx])"
                              required
                            />
                          </div>

                          <button
                            type="button"
                            class="slot-remove-btn"
                            :aria-label="t.removeSlotAria"
                            @click="requestRemoveSlot(day, idx)"
                          >
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                              <line x1="6" y1="6" x2="18" y2="18" />
                              <line x1="18" y1="6" x2="6" y2="18" />
                            </svg>
                          </button>
                        </div>
                        <p v-if="slotErrors[day.key]?.[idx]" class="field-error" role="alert">
                          {{ slotErrors[day.key][idx] }}
                        </p>
                      </div>
                    </TransitionGroup>
                  </div>

                  <div
                    v-if="day.slots.length < 6 && !(day.menClosed && day.womenClosed)"
                    class="day-card-foot"
                  >
                    <button
                      type="button"
                      class="btn-add-ghost"
                      @click="addSlot(day)"
                    >
                      {{ t.addSlot }}
                    </button>
                  </div>
                </article>
              </div>
            </div>

            <!-- PLANS TAB: Fee Strip + Athletic Pricing Plates -->
            <div
              v-else-if="activeTab === 'plans'"
              id="panel-plans"
              key="plans"
              role="tabpanel"
              aria-labelledby="tab-plans"
              class="stack-lg"
            >
              <div class="fee-strip">
                <div class="fee-strip-info">
                  <h2>{{ t.registrationFee }}</h2>
                  <p class="field-hint">{{ t.hints.registrationFee }}</p>
                </div>
                <div class="fee-strip-input">
                  <div class="input-unit-wrap">
                    <input
                      id="registration-fee"
                      v-model.number="form.registrationFee"
                      type="number"
                      min="0"
                      max="100000"
                      step="50"
                      class="tabular"
                      :class="{ 'input-error': feeError }"
                      :aria-label="t.registrationFee"
                      :aria-invalid="Boolean(feeError)"
                      :aria-describedby="feeError ? 'registration-fee-error' : undefined"
                      required
                    />
                    <span class="unit-tag" aria-hidden="true">DA</span>
                  </div>
                  <p v-if="feeError" id="registration-fee-error" class="field-error" role="alert">
                    {{ feeError }}
                  </p>
                </div>
              </div>

              <TransitionGroup name="row" tag="div" class="plans-grid">
                <article
                  v-for="(plan, idx) in form.plans"
                  :key="plan.id"
                  class="plan-plate"
                  :class="{ 'is-best': plan.bestValue }"
                >
                  <div class="plate-head">
                    <div>
                      <span class="plate-kicker">{{ t.planSingular }} #{{ idx + 1 }}</span>
                      <h2>{{ plan.sessions || 0 }} {{ t.sessionsPerMonth }}</h2>
                    </div>
                    <button
                      v-if="form.plans.length > 1"
                      type="button"
                      class="btn-danger-sm"
                      @click="requestRemovePlan(idx)"
                    >
                      {{ t.remove }}
                    </button>
                  </div>

                  <div class="stack">
                    <label class="field">
                      <span>{{ t.sessionsPerMonth }}</span>
                      <input
                        v-model.number="plan.sessions"
                        type="number"
                        min="1"
                        max="100"
                        class="tabular"
                        :class="{ 'input-error': planErrors[idx]?.sessions }"
                        :aria-invalid="Boolean(planErrors[idx]?.sessions)"
                        required
                      />
                      <span v-if="planErrors[idx]?.sessions" class="field-error" role="alert">
                        {{ planErrors[idx].sessions }}
                      </span>
                    </label>

                    <label class="field">
                      <span>{{ t.standardPrice }}</span>
                      <div class="input-unit-wrap">
                        <input
                          v-model.number="plan.standard"
                          type="number"
                          min="1"
                          max="100000"
                          step="50"
                          class="tabular"
                          :class="{ 'input-error': planErrors[idx]?.standard }"
                          :aria-invalid="Boolean(planErrors[idx]?.standard)"
                          required
                        />
                        <span class="unit-tag" aria-hidden="true">DA</span>
                      </div>
                      <span v-if="planErrors[idx]?.standard" class="field-error" role="alert">
                        {{ planErrors[idx].standard }}
                      </span>
                    </label>

                    <label class="field">
                      <span>{{ t.studentPrice }}</span>
                      <div class="input-unit-wrap">
                        <input
                          v-model.number="plan.student"
                          type="number"
                          min="1"
                          max="100000"
                          step="50"
                          class="tabular"
                          :class="{ 'input-error': planErrors[idx]?.student }"
                          :aria-invalid="Boolean(planErrors[idx]?.student)"
                          required
                        />
                        <span class="unit-tag" aria-hidden="true">DA</span>
                      </div>
                      <span v-if="planErrors[idx]?.student" class="field-error" role="alert">
                        {{ planErrors[idx].student }}
                      </span>
                    </label>
                  </div>

                  <p class="field-hint">{{ t.hints.studentPrice }}</p>

                  <div class="plate-foot">
                    <label class="switch-label">
                      <input type="checkbox" class="switch-input" :checked="plan.bestValue" @change="setBestValue(idx)" />
                      <span class="switch-track" aria-hidden="true"></span>
                      <span>{{ t.bestValue }}</span>
                    </label>
                    <div class="plate-metrics tabular">
                      <span>{{ t.studentSavings }}: <strong>{{ Math.max(0, (Number(plan.standard) || 0) - (Number(plan.student) || 0)) }} DA</strong></span>
                      <span>{{ t.studentPerSession }}: <strong>≈ {{ Math.round((Number(plan.student) || 0) / Math.max(1, Number(plan.sessions) || 1)) }} DA</strong></span>
                    </div>
                  </div>
                </article>
              </TransitionGroup>

              <button v-if="form.plans.length < 6" type="button" class="btn-add" @click="addPlan">
                {{ t.addPlan }}
              </button>
            </div>

            <!-- GYM INFO TAB: Validated Form -->
            <form
              v-else-if="activeTab === 'info'"
              id="panel-info"
              key="info"
              role="tabpanel"
              aria-labelledby="tab-info"
              class="stack-lg"
              novalidate
              @submit.prevent="handleSave"
            >
              <div class="info-grid">
                <section class="panel-block stack">
                  <div class="block-head">
                    <h2>{{ t.addressTitle }}</h2>
                    <p class="field-hint">{{ t.hints.translatable }}</p>
                  </div>

                  <label v-for="code in ADMIN_LANGS" :key="`addr-${code}`" class="field">
                    <span class="lang-field-label">
                      <em class="lang-tag">{{ code.toUpperCase() }}</em>
                      {{ code === 'en' ? t.langEn : code === 'fr' ? t.langFr : t.langAr }}
                    </span>
                    <input
                      v-model="form.gymInfo.address[code]"
                      type="text"
                      :dir="code === 'ar' ? 'rtl' : 'ltr'"
                      maxlength="240"
                      :class="{ 'input-error': infoErrors.address[code] }"
                      :aria-invalid="Boolean(infoErrors.address[code])"
                      :aria-describedby="infoErrors.address[code] ? `err-addr-${code}` : undefined"
                      required
                    />
                    <span v-if="infoErrors.address[code]" :id="`err-addr-${code}`" class="field-error" role="alert">
                      {{ infoErrors.address[code] }}
                    </span>
                  </label>
                </section>

                <section class="panel-block stack">
                  <div class="block-head">
                    <h2>{{ t.landmarkTitle }}</h2>
                    <p class="field-hint">{{ t.hints.translatable }}</p>
                  </div>

                  <label v-for="code in ADMIN_LANGS" :key="`land-${code}`" class="field">
                    <span class="lang-field-label">
                      <em class="lang-tag">{{ code.toUpperCase() }}</em>
                      {{ code === 'en' ? t.langEn : code === 'fr' ? t.langFr : t.langAr }}
                    </span>
                    <input
                      v-model="form.gymInfo.landmark[code]"
                      type="text"
                      :dir="code === 'ar' ? 'rtl' : 'ltr'"
                      maxlength="240"
                      :class="{ 'input-error': infoErrors.landmark[code] }"
                      :aria-invalid="Boolean(infoErrors.landmark[code])"
                      :aria-describedby="infoErrors.landmark[code] ? `err-land-${code}` : undefined"
                      required
                    />
                    <span v-if="infoErrors.landmark[code]" :id="`err-land-${code}`" class="field-error" role="alert">
                      {{ infoErrors.landmark[code] }}
                    </span>
                  </label>
                </section>
              </div>

              <section class="panel-block stack">
                <div class="block-head">
                  <h2>{{ t.contactLinksTitle }}</h2>
                  <p class="field-hint">{{ t.hints.httpsOptional }}</p>
                </div>

                <div class="info-grid">
                  <label class="field">
                    <span>{{ t.phoneDisplay }}</span>
                    <input
                      v-model="form.gymInfo.phoneDisplay"
                      type="tel"
                      maxlength="30"
                      :class="{ 'input-error': infoErrors.phoneDisplay }"
                      :aria-invalid="Boolean(infoErrors.phoneDisplay)"
                      :aria-describedby="infoErrors.phoneDisplay ? 'err-phone-display' : undefined"
                      required
                    />
                    <span v-if="infoErrors.phoneDisplay" id="err-phone-display" class="field-error" role="alert">
                      {{ infoErrors.phoneDisplay }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.phoneHref }}</span>
                    <input
                      v-model="form.gymInfo.phoneHref"
                      type="text"
                      maxlength="25"
                      placeholder="tel:+213559383787"
                      :class="{ 'input-error': infoErrors.phoneHref }"
                      :aria-invalid="Boolean(infoErrors.phoneHref)"
                      :aria-describedby="infoErrors.phoneHref ? 'err-phone-href' : 'hint-phone-href'"
                      required
                    />
                    <span id="hint-phone-href" class="field-hint">{{ t.hints.phoneHref }}</span>
                    <span v-if="infoErrors.phoneHref" id="err-phone-href" class="field-error" role="alert">
                      {{ infoErrors.phoneHref }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.whatsappHref }}</span>
                    <input
                      v-model="form.gymInfo.whatsappHref"
                      type="url"
                      maxlength="500"
                      :placeholder="t.optionalHttps"
                      :class="{ 'input-error': infoErrors.whatsappHref }"
                      :aria-invalid="Boolean(infoErrors.whatsappHref)"
                      :aria-describedby="infoErrors.whatsappHref ? 'err-whatsapp' : undefined"
                    />
                    <span v-if="infoErrors.whatsappHref" id="err-whatsapp" class="field-error" role="alert">
                      {{ infoErrors.whatsappHref }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.mapsUrl }}</span>
                    <input
                      v-model="form.gymInfo.mapsUrl"
                      type="url"
                      maxlength="500"
                      :placeholder="t.optionalHttps"
                      :class="{ 'input-error': infoErrors.mapsUrl }"
                      :aria-invalid="Boolean(infoErrors.mapsUrl)"
                      :aria-describedby="infoErrors.mapsUrl ? 'err-maps' : undefined"
                    />
                    <span v-if="infoErrors.mapsUrl" id="err-maps" class="field-error" role="alert">
                      {{ infoErrors.mapsUrl }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.instagramUrl }}</span>
                    <input
                      v-model="form.gymInfo.instagramUrl"
                      type="url"
                      maxlength="500"
                      :placeholder="t.optionalHttps"
                      :class="{ 'input-error': infoErrors.instagramUrl }"
                      :aria-invalid="Boolean(infoErrors.instagramUrl)"
                      :aria-describedby="infoErrors.instagramUrl ? 'err-instagram' : undefined"
                    />
                    <span v-if="infoErrors.instagramUrl" id="err-instagram" class="field-error" role="alert">
                      {{ infoErrors.instagramUrl }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.facebookUrl }}</span>
                    <input
                      v-model="form.gymInfo.facebookUrl"
                      type="url"
                      maxlength="500"
                      :placeholder="t.optionalHttps"
                      :class="{ 'input-error': infoErrors.facebookUrl }"
                      :aria-invalid="Boolean(infoErrors.facebookUrl)"
                      :aria-describedby="infoErrors.facebookUrl ? 'err-facebook' : undefined"
                    />
                    <span v-if="infoErrors.facebookUrl" id="err-facebook" class="field-error" role="alert">
                      {{ infoErrors.facebookUrl }}
                    </span>
                  </label>

                  <label class="field">
                    <span>{{ t.youtubeUrl }}</span>
                    <input
                      v-model="form.gymInfo.youtubeUrl"
                      type="url"
                      maxlength="500"
                      :placeholder="t.optionalHttps"
                      :class="{ 'input-error': infoErrors.youtubeUrl }"
                      :aria-invalid="Boolean(infoErrors.youtubeUrl)"
                      :aria-describedby="infoErrors.youtubeUrl ? 'err-youtube' : undefined"
                    />
                    <span v-if="infoErrors.youtubeUrl" id="err-youtube" class="field-error" role="alert">
                      {{ infoErrors.youtubeUrl }}
                    </span>
                  </label>
                </div>
              </section>
            </form>

            <!-- PREVIEW TAB: Release Review Sheet -->
            <div
              v-else
              id="panel-preview"
              key="preview"
              role="tabpanel"
              aria-labelledby="tab-preview"
              class="stack-lg"
            >
              <section class="panel-block stack">
                <div class="block-head">
                  <h2>{{ t.previewTitle }}</h2>
                  <p class="muted">{{ t.previewNote }}</p>
                </div>

                <div v-if="previewDiffs.length" class="diff-table">
                  <div v-for="diff in previewDiffs" :key="diff.id" class="diff-row">
                    <span class="diff-field">{{ diff.label }}</span>
                    <span class="diff-old tabular">{{ diff.oldVal }}</span>
                    <span class="diff-arrow" aria-hidden="true">{{ diffArrow }}</span>
                    <span class="diff-new tabular">{{ diff.newVal }}</span>
                  </div>
                </div>
                <p v-else class="alert alert-ok" role="status">{{ t.noChangesPreview }}</p>
              </section>

              <section class="panel-block stack">
                <h3>{{ t.tabs.hours }}</h3>
                <div class="preview-list">
                  <div v-for="day in form.hours" :key="day.key" class="preview-row">
                    <strong>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</strong>
                    <span class="tabular preview-tags">
                      <span
                        v-for="s in day.slots"
                        :key="s._uid"
                        :class="s.type === 'men' ? 'tag-men' : 'tag-women'"
                      >
                        {{ s.type === 'men' ? t.men : t.women }} {{ s.start }}–{{ s.end }}
                      </span>
                      <span v-if="day.menClosed" class="tag-closed">{{ t.men }}: {{ t.closedLabel }}</span>
                      <span v-if="day.womenClosed" class="tag-closed">{{ t.women }}: {{ t.closedLabel }}</span>
                    </span>
                  </div>
                </div>
              </section>

              <section class="panel-block stack">
                <h3>{{ t.tabs.plans }}</h3>
                <p class="preview-fee tabular">
                  <strong>{{ t.registrationFeeLabel }}:</strong> {{ form.registrationFee }} DA
                </p>
                <div class="preview-list">
                  <div v-for="plan in form.plans" :key="plan.id" class="preview-row">
                    <strong>{{ plan.sessions }} {{ t.sessionsPerMonth }} {{ plan.bestValue ? '★' : '' }}</strong>
                    <span class="tabular">
                      {{ t.standardPrice }}: {{ plan.standard }} DA · {{ t.studentPrice }}: {{ plan.student }} DA
                    </span>
                  </div>
                </div>
              </section>

              <section class="panel-block stack">
                <h3>{{ t.tabs.info }}</h3>
                <div class="preview-list">
                  <div v-for="row in infoPreviewRows" :key="row.key" class="preview-row">
                    <strong>{{ row.label }}</strong>
                    <span class="preview-val">{{ row.val || '—' }}</span>
                  </div>
                </div>
              </section>
            </div>
          </Transition>
        </main>

        <!-- Mobile Bottom Action Dock -->
        <div class="mobile-action-dock">
          <div class="dock-left">
            <button
              type="button"
              class="btn-secondary"
              :class="{ 'tour-ring': tourOpen && currentTourStep?.target === 'undo' }"
              :disabled="undoBusy || !historyList.length"
              @click="requestUndo"
            >
              {{ undoBusy ? t.undoing : t.undo }}
            </button>
            <span v-if="!historyList.length" class="dock-note">{{ t.noHistory }}</span>
          </div>
          <button
            type="button"
            class="btn-primary"
            :class="{
              'is-saved': saveJustSucceeded,
              'tour-ring': tourOpen && currentTourStep?.target === 'save'
            }"
            :disabled="saveBusy || hasValidationErrors || !isOnline"
            @click="handleSave"
          >
            <span v-if="saveBusy" class="btn-spinner" aria-hidden="true"></span>
            <span>{{ saveBusy ? t.saving : saveJustSucceeded ? t.savedBtn : t.save }}</span>
          </button>
        </div>
      </div>
    </template>

    <!-- ==================== CONFIRMATION DIALOG ==================== -->
    <Transition name="modal">
      <div
        v-if="confirmDialog"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="confirmDialog.title"
        @click.self="confirmCancel"
        @keydown="trapModalTab($event, confirmModalRef)"
      >
        <div ref="confirmModalRef" class="modal-card">
          <div class="modal-accent" :class="{ 'is-danger': confirmDialog.danger }"></div>
          <h2>{{ confirmDialog.title }}</h2>
          <p class="muted">{{ confirmDialog.body }}</p>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" @click="confirmCancel">{{ t.cancel }}</button>
            <button
              type="button"
              :class="confirmDialog.danger ? 'btn-danger-solid' : 'btn-primary'"
              @click="confirmAccept"
            >
              {{ t.confirm }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ==================== HELP MODAL ==================== -->
    <Transition name="modal">
      <div
        v-if="helpOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="t.help.title"
        @click.self="helpOpen = false"
        @keydown="trapModalTab($event, helpModalRef)"
      >
        <div ref="helpModalRef" class="modal-card help-card">
          <div class="modal-accent"></div>
          <div class="plate-head">
            <h2>{{ t.help.title }}</h2>
            <button type="button" class="btn-secondary btn-compact" @click="helpOpen = false">{{ t.close }}</button>
          </div>
          <div class="help-list">
            <article v-for="(item, i) in t.help.items" :key="i" class="help-item">
              <h3>{{ item.q }}</h3>
              <p class="muted">{{ item.a }}</p>
            </article>
          </div>
          <button type="button" class="btn-primary btn-full" @click="replayTour">{{ t.help.replayTour }}</button>
        </div>
      </div>
    </Transition>

    <!-- ==================== FIRST-VISIT QUICK TOUR CARD ==================== -->
    <Transition name="tour">
      <aside
        v-if="tourOpen && currentTourStep && viewMode === 'dashboard'"
        class="tour-card"
        role="dialog"
        :aria-label="t.quickTourAria"
      >
        <div class="tour-head">
          <span class="tour-step">
            {{ t.tour.stepOf.replace('{current}', tourStep + 1).replace('{total}', tourSteps.length) }}
          </span>
          <button type="button" class="link-btn" @click="finishTour">{{ t.skip }}</button>
        </div>
        <h3>{{ currentTourStep.title }}</h3>
        <p class="muted">{{ currentTourStep.body }}</p>
        <div class="tour-actions">
          <button type="button" class="btn-secondary btn-compact" :disabled="tourStep === 0" @click="prevTourStep">
            {{ t.back }}
          </button>
          <button type="button" class="btn-primary btn-compact" @click="nextTourStep">
            {{ tourStep === tourSteps.length - 1 ? t.done : t.next }}
          </button>
        </div>
      </aside>
    </Transition>
  </div>
</template>

<style scoped>
/* ===== Warriors Gym Athletic Command Console Tokens ===== */
.console-root {
  --surface-rail: #0c0a08;
  --surface-panel: linear-gradient(165deg, rgba(22, 19, 15, 0.96) 0%, rgba(16, 14, 11, 0.98) 65%, rgba(11, 10, 8, 1) 100%);
  --surface-panel-gold: linear-gradient(165deg, rgba(28, 23, 12, 0.92), rgba(16, 14, 10, 0.98));
  --surface-input: #1b1813;
  --hairline: rgba(255, 250, 250, 0.09);
  --hairline-strong: rgba(255, 250, 250, 0.16);
  --ok: #4fc08d;
  --ok-text: #8cebbd;
  --danger: #e05a65;
  --danger-text: #ff9ba3;
  --men: #5eb3ff;
  --women: #ff8ac0;
  --radius-crisp: 14px;
  --radius-input: 8px;
  --gold-top-line: linear-gradient(90deg, transparent, rgba(255, 204, 3, 0.7), transparent);

  min-height: 100svh;
  background: var(--obsidian);
  color: var(--chalk);
  display: flex;
  flex-direction: column;
}

/* ===== Shared Brand Lockup & Typography ===== */
.brand-lockup {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.brand-text strong {
  display: block;
  font-family: var(--font-display);
  font-size: 1.25rem;
  letter-spacing: 0.06em;
  line-height: 0.95;
  color: var(--chalk);
}

.brand-text span {
  display: block;
  font-family: var(--font-accent);
  font-size: 0.68rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--muted);
  margin-top: 0.12rem;
}

h1 {
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 3vw, 2.5rem);
  letter-spacing: 0.04em;
  line-height: 0.95;
  text-transform: uppercase;
}

h2 {
  font-family: var(--font-accent);
  font-size: 0.96rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--chalk);
}

h3 {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold);
}

.kicker {
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.25rem;
}

.muted {
  color: var(--muted);
  font-size: 0.87rem;
  line-height: 1.5;
}

.field-hint {
  color: var(--muted);
  font-size: 0.76rem;
  line-height: 1.4;
}

.field-error {
  color: var(--danger-text);
  font-size: 0.76rem;
  font-weight: 600;
}

.tabular {
  font-variant-numeric: tabular-nums slashed-zero;
}

/* ===== Language Switcher ===== */
.lang-switch {
  display: inline-flex;
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-crisp);
  overflow: hidden;
  background: var(--obsidian);
}

.lang-switch button {
  background: transparent;
  color: var(--muted);
  border: 0;
  border-inline-end: 1px solid var(--hairline);
  padding: 0.34rem 0.56rem;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  font-weight: 600;
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;
}

.lang-switch button:last-child {
  border-inline-end: 0;
}

.lang-switch button.active {
  background: var(--gold);
  color: var(--obsidian);
}

/* ===== Buttons ===== */
button {
  font-family: var(--font-body);
}

button:focus-visible,
input:focus-visible,
select:focus-visible,
a:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.btn-primary,
.btn-secondary,
.btn-add,
.btn-danger-sm,
.btn-danger-icon,
.btn-danger-solid,
.btn-rail,
.btn-rail-icon,
.link-btn {
  border-radius: var(--radius-crisp);
  cursor: pointer;
  transition: background 150ms ease, border-color 150ms ease, color 150ms ease, opacity 150ms ease;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  background: var(--gold);
  color: var(--obsidian);
  border: 1px solid var(--gold);
  padding: 0.62rem 1.15rem;
  font-family: var(--font-accent);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.btn-primary.is-saved {
  background: var(--ok);
  border-color: var(--ok);
  color: var(--obsidian);
}

.btn-full {
  width: 100%;
}

.btn-compact {
  padding: 0.42rem 0.78rem;
  font-size: 0.76rem;
}

.btn-secondary {
  background: transparent;
  color: var(--chalk);
  border: 1px solid var(--hairline-strong);
  padding: 0.62rem 1rem;
  font-family: var(--font-accent);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.btn-secondary:hover:not(:disabled) {
  border-color: var(--gold-line);
  color: var(--gold);
}

.btn-primary:disabled,
.btn-secondary:disabled,
.btn-rail:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.btn-add {
  align-self: flex-start;
  background: rgba(255, 204, 3, 0.04);
  color: var(--gold);
  border: 1px dashed var(--gold-line);
  padding: 0.52rem 0.95rem;
  font-family: var(--font-accent);
  font-size: 0.78rem;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.btn-add-full {
  width: 100%;
  align-self: stretch;
  text-align: center;
  margin-top: auto;
  padding: 0.62rem 1rem;
}

.btn-add:hover {
  background: rgba(255, 204, 3, 0.1);
  border-style: solid;
}

.btn-rail {
  background: transparent;
  border: 1px solid var(--hairline);
  color: var(--chalk);
  padding: 0.36rem 0.65rem;
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}

.btn-rail:hover {
  border-color: var(--gold-line);
  color: var(--gold);
}

.btn-rail-muted {
  color: var(--muted);
}

.btn-rail-icon {
  background: transparent;
  border: 1px solid var(--hairline-strong);
  color: var(--chalk);
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 700;
}

.btn-danger-sm {
  background: rgba(224, 90, 101, 0.12);
  color: var(--danger-text);
  border: 1px solid rgba(224, 90, 101, 0.4);
  padding: 0.34rem 0.62rem;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.btn-danger-icon {
  background: transparent;
  color: var(--danger-text);
  border: 1px solid transparent;
  width: 1.9rem;
  height: 1.9rem;
  font-size: 1.15rem;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-danger-icon:hover {
  background: rgba(224, 90, 101, 0.16);
  border-color: rgba(224, 90, 101, 0.35);
}

.btn-danger-sm:hover {
  background: rgba(224, 90, 101, 0.24);
}

.btn-danger-solid {
  background: var(--danger);
  color: var(--chalk);
  border: 1px solid var(--danger);
  padding: 0.62rem 1rem;
  font-family: var(--font-accent);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
}

.link-btn {
  background: transparent;
  border: 0;
  color: var(--gold);
  font-size: 0.82rem;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
  align-self: center;
}

.btn-spinner {
  width: 0.85rem;
  height: 0.85rem;
  border: 2px solid rgba(7, 6, 4, 0.25);
  border-top-color: var(--obsidian);
  border-radius: 50%;
  animation: spin 0.65s linear infinite;
}

.loader-square {
  width: 1rem;
  height: 1rem;
  border: 2px solid var(--hairline-strong);
  border-top-color: var(--gold);
  border-radius: 2px;
  animation: spin 0.75s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ===== Forms & Inputs ===== */
.stack {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.stack-lg {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
}

.field > span:first-child {
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}

.lang-field-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.lang-tag {
  font-style: normal;
  font-family: var(--font-accent);
  font-size: 0.64rem;
  letter-spacing: 0.08em;
  padding: 0.08rem 0.32rem;
  background: var(--obsidian);
  border: 1px solid var(--hairline-strong);
  color: var(--gold);
  border-radius: 2px;
}

input,
select {
  width: 100%;
  color-scheme: dark;
  background: var(--surface-input);
  color: var(--chalk);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-input);
  padding: 0.6rem 0.75rem;
  font-size: 0.88rem;
  transition: border-color 150ms ease, background 150ms ease, box-shadow 150ms ease;
}

select {
  appearance: none;
  -webkit-appearance: none;
  padding-inline-end: 2rem;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='none' stroke='%23ffcc03' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round' d='M1 1.5L6 6.5L11 1.5'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 0.65rem center;
  cursor: pointer;
}

:dir(rtl) select {
  background-position: left 0.65rem center;
}

.time-input {
  padding: 0.48rem 0.55rem;
  font-size: 0.84rem;
  background: #1a1712;
}

.time-input::-webkit-calendar-picker-indicator {
  cursor: pointer;
  filter: invert(84%) sepia(67%) saturate(1352%) hue-rotate(356deg) brightness(102%) contrast(102%);
  opacity: 0.9;
}

.time-input::-webkit-calendar-picker-indicator:hover {
  opacity: 1;
}

input:hover,
select:hover {
  border-color: #554c3d;
}

input:focus,
select:focus {
  border-color: var(--gold);
  background-color: #100e0b;
  box-shadow: 0 0 0 2px rgba(255, 204, 3, 0.14);
}

.group-select {
  padding: 0.46rem 0.6rem;
  padding-inline-end: 1.65rem;
  font-family: var(--font-accent);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.group-select.is-men {
  background-color: rgba(94, 179, 255, 0.13);
  border-color: rgba(94, 179, 255, 0.42);
  color: var(--men);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='7' viewBox='0 0 12 8'%3E%3Cpath fill='none' stroke='%235eb3ff' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' d='M1 1.5L6 6.5L11 1.5'/%3E%3C/svg%3E");
}

.group-select.is-women {
  background-color: rgba(255, 138, 192, 0.13);
  border-color: rgba(255, 138, 192, 0.42);
  color: var(--women);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='7' viewBox='0 0 12 8'%3E%3Cpath fill='none' stroke='%23ff8ac0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' d='M1 1.5L6 6.5L11 1.5'/%3E%3C/svg%3E");
}

.group-select option {
  background: var(--surface-panel);
  color: var(--chalk);
}

.code-input {
  font-size: 1.25rem;
  letter-spacing: 0.25em;
  text-align: center;
}

.input-error,
.slot-row.has-error input,
.slot-row.has-error select {
  border-color: var(--danger);
}

.input-unit-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.input-unit-wrap input {
  padding-inline-end: 2.6rem;
}

.unit-tag {
  position: absolute;
  inset-inline-end: 0.7rem;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  color: var(--gold);
  pointer-events: none;
}

/* Custom pill toggle switches */
.switch-label {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.77rem;
  color: var(--muted);
  cursor: pointer;
  user-select: none;
}

.switch-input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
  pointer-events: none;
}

.switch-track {
  position: relative;
  width: 2.05rem;
  height: 1.15rem;
  flex-shrink: 0;
  border-radius: 999px;
  background: #23201a;
  border: 1px solid #3c362c;
  transition: background 160ms ease, border-color 160ms ease;
}

.switch-track::after {
  content: '';
  position: absolute;
  top: 2px;
  inset-inline-start: 2px;
  width: 0.78rem;
  height: 0.78rem;
  border-radius: 50%;
  background: #9a9386;
  transition: transform 160ms ease, background 160ms ease;
}

.switch-input:checked + .switch-track {
  background: var(--gold);
  border-color: var(--gold);
}

.switch-input:checked + .switch-track::after {
  transform: translateX(0.88rem);
  background: var(--obsidian);
}

:dir(rtl) .switch-input:checked + .switch-track::after {
  transform: translateX(-0.88rem);
}

.switch-input:focus-visible + .switch-track {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.switch-input:checked ~ span:last-child {
  color: var(--chalk);
}

.alert {
  padding: 0.62rem 0.85rem;
  border-radius: var(--radius-crisp);
  font-size: 0.84rem;
  border-inline-start: 3px solid transparent;
}

.alert-ok {
  background: rgba(79, 192, 141, 0.1);
  border: 1px solid rgba(79, 192, 141, 0.35);
  border-inline-start-color: var(--ok);
  color: var(--ok-text);
}

.alert-error {
  background: rgba(224, 90, 101, 0.1);
  border: 1px solid rgba(224, 90, 101, 0.35);
  border-inline-start-color: var(--danger);
  color: var(--danger-text);
}

.loading-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 2rem 1rem;
}

.panel-loading {
  border: 1px solid var(--hairline);
  background: var(--surface-panel);
  border-radius: var(--radius-crisp);
}

/* ===== Auth Shell & Split Monolith ===== */
.auth-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  background: var(--surface-rail);
  border-bottom: 1px solid var(--hairline);
}

.topbar-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.auth-stage {
  flex: 1;
  display: grid;
  place-items: center;
  padding: 1.25rem 0.85rem 2.5rem;
}

.auth-monolith {
  width: min(56rem, 100%);
  display: grid;
  grid-template-columns: 1fr;
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-crisp);
  background: var(--surface-panel);
  overflow: hidden;
}

.auth-brand-panel {
  display: none;
  position: relative;
  background: var(--obsidian);
  border-inline-end: 1px solid var(--hairline);
  padding: 2.5rem 2rem;
  flex-direction: column;
  justify-content: center;
  gap: 0.75rem;
}

.monolith-accent {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 4px;
  background: var(--gold);
}

.monolith-logo {
  display: block;
}

.monolith-wordmark {
  font-family: var(--font-display);
  font-size: 3rem;
  letter-spacing: 0.05em;
  line-height: 0.92;
  color: var(--chalk);
}

.monolith-sub {
  font-family: var(--font-accent);
  font-size: 0.85rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--gold);
}

.monolith-rule {
  width: 3rem;
  height: 2px;
  background: var(--gold-line);
  margin: 0.5rem 0;
}

.monolith-note {
  font-size: 0.84rem;
  line-height: 1.55;
  color: var(--muted);
  max-width: 24ch;
}

.auth-form-panel {
  padding: 1.5rem 1.25rem;
}

.auth-mobile-sub {
  display: block;
}

.qr-box {
  background: var(--chalk);
  padding: 0.65rem;
  width: fit-content;
  margin: 0 auto;
  border-radius: var(--radius-crisp);
}

.qr-box img {
  display: block;
  width: 176px;
  height: 176px;
}

.secret-box {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  text-align: center;
  padding: 0.55rem 0.75rem;
  background: var(--obsidian);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-crisp);
  word-break: break-all;
}

.secret-box code {
  color: var(--gold);
  font-size: 0.92rem;
}

/* ===== Dashboard Console Shell ===== */
.console-rail {
  background: var(--surface-rail);
  border-bottom: 1px solid var(--hairline);
  position: sticky;
  top: 0;
  z-index: 30;
}

.rail-brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.85rem;
  border-bottom: 1px solid var(--hairline);
}

.mobile-header-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.rail-nav {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
}

.rail-tab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  background: transparent;
  color: var(--muted);
  border: 0;
  border-bottom: 2px solid transparent;
  padding: 0.68rem 0.25rem;
  font-family: var(--font-accent);
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 150ms ease, background 150ms ease, border-color 150ms ease;
}

.rail-tab:hover {
  color: var(--chalk);
}

.rail-tab.active {
  color: var(--gold);
  background: rgba(255, 204, 3, 0.06);
  border-bottom-color: var(--gold);
}

.rail-count {
  background: var(--gold);
  color: var(--obsidian);
  font-size: 0.64rem;
  font-weight: 700;
  padding: 0.06rem 0.36rem;
  border-radius: 2px;
  line-height: 1.25;
}

.rail-meta {
  display: none;
  font-size: 0.7rem;
  color: var(--muted);
}

.rail-dot-err {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--danger);
  flex-shrink: 0;
}

.rail-footer {
  display: none;
}

.badge-aal2 {
  font-family: var(--font-accent);
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  color: var(--ok-text);
  border: 1px solid rgba(79, 192, 141, 0.35);
  background: rgba(79, 192, 141, 0.08);
  padding: 0.28rem 0.55rem;
  border-radius: var(--radius-crisp);
  text-align: center;
}

.badge-unsaved {
  font-family: var(--font-accent);
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold);
  border: 1px solid var(--gold-line);
  background: rgba(255, 204, 3, 0.1);
  padding: 0.18rem 0.5rem;
  border-radius: 2px;
}

.console-workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding-bottom: calc(5.2rem + env(safe-area-inset-bottom));
}

.workspace-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 1rem 0.9rem 0.85rem;
  border-bottom: 1px solid var(--hairline);
  background: var(--obsidian);
}

.workspace-title {
  font-size: 1.85rem;
}

.workspace-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-top: 0.25rem;
}

.meta-text {
  font-size: 0.76rem;
  color: var(--muted);
}

.meta-text strong {
  color: var(--chalk);
  font-weight: 600;
}

.desktop-actions {
  display: none;
  align-items: center;
  gap: 0.55rem;
}

.no-history-note {
  font-size: 0.74rem;
  color: var(--muted);
}

.workspace-content {
  width: 100%;
  max-width: 96rem;
  margin-inline: auto;
  padding: 1rem 0.9rem 1.75rem;
}

/* Mobile Action Dock */
.mobile-action-dock {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  z-index: 35;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.7rem 0.85rem calc(0.7rem + env(safe-area-inset-bottom));
  background: rgba(14, 12, 9, 0.96);
  border-top: 1px solid var(--hairline-strong);
  backdrop-filter: blur(10px);
}

.dock-left {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.dock-note {
  font-size: 0.66rem;
  color: var(--muted);
}

.tour-ring {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

/* ===== HOURS: 7-Day Card Grid ===== */
.hours-hint {
  font-size: 0.78rem;
  color: var(--muted);
  padding: 0.55rem 0.85rem;
  background: var(--surface-panel);
  border: 1px solid var(--hairline);
  border-inline-start: 3px solid var(--gold);
  border-radius: var(--radius-crisp);
}

.hours-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  align-items: start;
}

.day-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--surface-panel);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-crisp);
  overflow: hidden;
  transition: border-color 180ms ease, opacity 180ms ease;
}

.day-card::before {
  content: '';
  position: absolute;
  inset-inline: 0;
  top: 0;
  height: 2px;
  background: var(--gold-top-line);
  transition: background 180ms ease;
}

.day-card.is-closed {
  opacity: 0.72;
  border-color: rgba(255, 250, 250, 0.06);
}

.day-card.is-closed::before {
  background: var(--hairline-strong);
}

.day-card-head {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.day-card-head h2 {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
  font-family: var(--font-display);
  font-size: 1.4rem;
  letter-spacing: 0.05em;
  line-height: 1;
  color: var(--chalk);
}

.day-code {
  color: var(--gold);
}

.day-card.is-closed .day-code {
  color: var(--muted);
}

.day-sep {
  color: var(--muted);
  font-size: 1rem;
}

.day-groups {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-input);
  background: rgba(7, 6, 4, 0.52);
  overflow: hidden;
}

.group-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.42rem 0.6rem;
  cursor: pointer;
  user-select: none;
  transition: background 150ms ease, opacity 150ms ease;
}

.group-toggle-row + .group-toggle-row {
  border-top: 1px solid var(--hairline);
}

.group-toggle-row:hover {
  background: rgba(255, 250, 250, 0.03);
}

.group-toggle-row.is-dimmed {
  opacity: 0.58;
}

.group-toggle-meta {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
}

.group-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  transition: opacity 150ms ease;
}

.group-toggle-row.is-men .group-dot {
  background: #5eb3ff;
  box-shadow: 0 0 8px rgba(94, 179, 255, 0.45);
}

.group-toggle-row.is-women .group-dot {
  background: #ff8ac0;
  box-shadow: 0 0 8px rgba(255, 138, 192, 0.45);
}

.group-toggle-row.is-dimmed .group-dot {
  box-shadow: none;
}

.group-toggle-name {
  font-family: var(--font-accent);
  font-size: 0.74rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--chalk);
}

.group-toggle-row.is-dimmed .group-toggle-name {
  color: var(--muted);
  text-decoration: line-through;
}

.group-count {
  font-size: 0.68rem;
  line-height: 1;
  padding: 0.16rem 0.42rem;
  border-radius: 999px;
  background: rgba(255, 250, 250, 0.06);
  color: var(--muted);
}

.group-closed-badge {
  font-size: 0.66rem;
  line-height: 1;
  padding: 0.16rem 0.42rem;
  border-radius: 999px;
  background: rgba(255, 204, 3, 0.1);
  color: var(--muted);
  white-space: nowrap;
}

.switch-control {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}

.day-card-body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.closed-day-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.62rem 0.8rem;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-input);
  background: rgba(7, 6, 4, 0.45);
  font-family: var(--font-accent);
  font-size: 0.74rem;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  color: var(--muted);
}

.empty-day {
  padding: 0.62rem 0.8rem;
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-input);
  font-family: var(--font-accent);
  font-size: 0.74rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
  text-align: center;
}

.slots-stack {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.slot-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.slot-row {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0.5rem;
  align-items: center;
  padding: 0.34rem 0.42rem 0.34rem 0.48rem;
  padding-inline-start: 0.5rem;
  padding-inline-end: 0.34rem;
  background: rgba(7, 6, 4, 0.68);
  border: 1px solid var(--hairline);
  border-inline-start: 3px solid var(--hairline-strong);
  border-radius: var(--radius-input);
  transition: border-color 150ms ease, background 150ms ease;
}

.slot-row.is-men {
  border-inline-start-color: #5eb3ff;
}

.slot-row.is-women {
  border-inline-start-color: #ff8ac0;
}

.slot-row:hover,
.slot-row:focus-within {
  background: rgba(14, 12, 9, 0.9);
  border-color: var(--hairline-strong);
}

.slot-row.is-men:hover,
.slot-row.is-men:focus-within {
  border-inline-start-color: #5eb3ff;
}

.slot-row.is-women:hover,
.slot-row.is-women:focus-within {
  border-inline-start-color: #ff8ac0;
}

.slot-row.has-error,
.slot-row.has-error:hover,
.slot-row.has-error:focus-within {
  border-color: var(--danger);
  border-inline-start-color: var(--danger);
}

.slot-tag-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  padding: 0.22rem 0.56rem;
  font-family: var(--font-accent);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  line-height: 1.1;
  white-space: nowrap;
  flex-shrink: 0;
  transition: filter 140ms ease;
}

.slot-tag-wrap.is-men {
  background: rgba(94, 179, 255, 0.14);
  color: #5eb3ff;
}

.slot-tag-wrap.is-women {
  background: rgba(255, 138, 192, 0.14);
  color: #ff8ac0;
}

.slot-tag-wrap:hover {
  filter: brightness(1.15);
}

.slot-tag-wrap:focus-within {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.slot-tag-select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  appearance: none;
  border: 0;
  padding: 0;
  margin: 0;
  background: transparent;
}

.slot-tag-select option {
  background: #14120e;
  color: var(--chalk);
}

.slot-time-range {
  display: flex;
  align-items: center;
  gap: 0.24rem;
  min-width: 0;
}

.slot-time-input {
  width: 100%;
  min-width: 0;
  max-width: 6.1rem;
  padding: 0.24rem 0.34rem;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  color: var(--chalk);
  font-family: var(--font-body);
  font-size: 0.84rem;
  font-weight: 500;
  line-height: 1.2;
  transition: border-color 140ms ease, background 140ms ease;
}

.slot-time-input:hover {
  background: rgba(255, 250, 250, 0.04);
  border-color: var(--hairline);
}

.slot-time-input:focus {
  outline: none;
  background: rgba(255, 250, 250, 0.05);
  border-color: var(--gold);
}

.slot-time-input::-webkit-calendar-picker-indicator {
  cursor: pointer;
  filter: invert(84%) sepia(56%) saturate(1352%) hue-rotate(356deg) brightness(102%) contrast(104%);
  opacity: 0.6;
  transition: opacity 140ms ease;
}

.slot-time-input:hover::-webkit-calendar-picker-indicator,
.slot-time-input:focus::-webkit-calendar-picker-indicator {
  opacity: 1;
}

.sep {
  color: var(--muted);
  font-size: 0.82rem;
  flex-shrink: 0;
}

.slot-remove-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.65rem;
  height: 1.65rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 140ms ease, color 140ms ease, background 140ms ease, border-color 140ms ease;
}

.slot-row:hover .slot-remove-btn,
.slot-row:focus-within .slot-remove-btn {
  opacity: 1;
  pointer-events: auto;
}

.slot-remove-btn:hover,
.slot-remove-btn:focus-visible {
  color: #ff6b6b;
  background: rgba(229, 72, 77, 0.14);
  border-color: rgba(229, 72, 77, 0.35);
  outline: none;
}

@media (hover: none) {
  .slot-remove-btn {
    opacity: 0.68;
    pointer-events: auto;
  }
}

.day-card-foot {
  padding-top: 0.55rem;
  border-top: 1px solid var(--hairline);
}

.btn-add-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 0.42rem 0.65rem;
  border: 1px solid transparent;
  border-radius: var(--radius-input);
  background: transparent;
  color: var(--muted);
  font-family: var(--font-accent);
  font-size: 0.74rem;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 150ms ease, background 150ms ease, border-color 150ms ease;
}

.btn-add-ghost:hover,
.btn-add-ghost:focus-visible {
  color: var(--gold);
  background: rgba(255, 204, 3, 0.07);
  border-color: rgba(255, 204, 3, 0.24);
  outline: none;
}

/* ===== PLANS: Fee Strip + Pricing Plates ===== */
.fee-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1rem;
  background: var(--surface-panel);
  border: 1px solid var(--hairline);
  border-inline-start: 3px solid var(--gold);
  border-radius: var(--radius-crisp);
}

.fee-strip-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.fee-strip-input {
  width: min(14rem, 100%);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.plans-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.9rem;
}

.plan-plate {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1.05rem;
  background: var(--surface-panel);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-crisp);
  overflow: hidden;
}

.plan-plate::before {
  content: '';
  position: absolute;
  inset-inline: 0;
  top: 0;
  height: 2px;
  background: var(--hairline-strong);
}

.plan-plate.is-best {
  background: var(--surface-panel-gold);
  border-color: rgba(255, 204, 3, 0.72);
  box-shadow: 0 0 32px rgba(255, 204, 3, 0.14);
}

.plan-plate.is-best::before {
  height: 3px;
  background: var(--gold-top-line);
}

.plate-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.plate-kicker {
  display: block;
  font-family: var(--font-accent);
  font-size: 0.66rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.15rem;
}

.plate-foot {
  margin-top: auto;
  padding-top: 0.75rem;
  border-top: 1px solid var(--hairline);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.plate-metrics {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.35rem 0.75rem;
  font-size: 0.76rem;
  color: var(--muted);
}

.plate-metrics strong {
  color: var(--chalk);
}

/* ===== GYM INFO & PREVIEW PANELS ===== */
.info-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.9rem;
}

.panel-block {
  padding: 1rem;
  background: var(--surface-panel);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-crisp);
}

.block-head {
  padding-bottom: 0.6rem;
  border-bottom: 1px solid var(--hairline);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.diff-table {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--gold-line);
  border-radius: var(--radius-crisp);
  background: rgba(255, 204, 3, 0.04);
}

.diff-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.25rem 0.75rem;
  padding: 0.65rem 0.85rem;
  border-bottom: 1px solid var(--hairline);
  font-size: 0.84rem;
}

.diff-row:last-child {
  border-bottom: 0;
}

.diff-field {
  font-family: var(--font-accent);
  font-size: 0.76rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--gold);
}

.diff-old {
  color: var(--danger-text);
  text-decoration: line-through;
  word-break: break-word;
}

.diff-arrow {
  color: var(--gold);
  font-weight: 700;
}

.diff-new {
  color: var(--ok-text);
  font-weight: 600;
  word-break: break-word;
}

.preview-list {
  display: flex;
  flex-direction: column;
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.35rem 0.8rem;
  padding: 0.5rem 0;
  border-bottom: 1px solid var(--hairline);
  font-size: 0.85rem;
}

.preview-row:last-child {
  border-bottom: 0;
}

.preview-val {
  color: var(--muted);
  word-break: break-all;
}

.preview-fee {
  font-size: 0.9rem;
  color: var(--gold);
}

.preview-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}

.tag-men,
.tag-women,
.tag-closed {
  display: inline-block;
  padding: 0.14rem 0.48rem;
  border-radius: 2px;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  letter-spacing: 0.04em;
}

.tag-men {
  background: rgba(94, 179, 255, 0.14);
  border-inline-start: 2px solid var(--men);
  color: var(--men);
}

.tag-women {
  background: rgba(255, 138, 192, 0.14);
  border-inline-start: 2px solid var(--women);
  color: var(--women);
}

.tag-closed {
  background: rgba(224, 90, 101, 0.14);
  border-inline-start: 2px solid var(--danger);
  color: #ff8e97;
}

/* ===== TOASTS ===== */
.toast-region {
  position: fixed;
  top: 0.85rem;
  inset-inline: 0.85rem;
  z-index: 70;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.45rem;
  pointer-events: none;
}

.toast-item {
  pointer-events: auto;
  position: relative;
  width: min(26rem, 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.72rem 0.85rem 0.72rem 1rem;
  border-radius: var(--radius-crisp);
  font-size: 0.84rem;
  border: 1px solid var(--hairline-strong);
  background: var(--surface-panel);
  color: var(--chalk);
}

.toast-bar {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 3px;
  background: var(--gold);
}

.toast-ok {
  background: #0f1d16;
  border-color: rgba(79, 192, 141, 0.45);
  color: #a9f2cf;
}

.toast-ok .toast-bar {
  background: var(--ok);
}

.toast-error {
  background: #1f1013;
  border-color: rgba(224, 90, 101, 0.45);
  color: #ffb1b8;
}

.toast-error .toast-bar {
  background: var(--danger);
}

.toast-info {
  background: #19160d;
  border-color: var(--gold-line);
}

.toast-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.toast-btn {
  background: var(--gold);
  color: var(--obsidian);
  border: 0;
  border-radius: 2px;
  padding: 0.28rem 0.58rem;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
}

.toast-close {
  background: transparent;
  border: 0;
  color: inherit;
  font-size: 1.15rem;
  line-height: 1;
  cursor: pointer;
  padding: 0.1rem 0.25rem;
}

/* ===== MODALS ===== */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(7, 6, 4, 0.8);
  display: grid;
  place-items: center;
  padding: 1rem;
  z-index: 60;
}

.modal-card {
  position: relative;
  width: min(26rem, 100%);
  background: var(--surface-panel);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-crisp);
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  overflow: hidden;
}

.modal-accent {
  position: absolute;
  inset-inline: 0;
  top: 0;
  height: 3px;
  background: var(--gold);
}

.modal-accent.is-danger {
  background: var(--danger);
}

.help-card {
  width: min(32rem, 100%);
  max-height: 85svh;
  overflow-y: auto;
}

.help-list {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.help-item {
  border-top: 1px solid var(--hairline);
  padding-top: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.55rem;
}

/* ===== FIRST-VISIT TOUR CARD ===== */
.tour-card {
  position: fixed;
  inset-inline: 0.85rem;
  bottom: calc(4.9rem + env(safe-area-inset-bottom));
  max-width: 22rem;
  margin-inline: auto;
  background: #17140c;
  border: 1px solid var(--gold);
  border-top: 3px solid var(--gold);
  border-radius: var(--radius-crisp);
  padding: 0.95rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  z-index: 45;
}

.tour-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tour-step {
  font-family: var(--font-accent);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.tour-actions {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.3rem;
}

/* ===== Responsive Breakpoints ===== */
@media (min-width: 38em) {
  .plans-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .info-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .diff-row {
    grid-template-columns: minmax(9rem, 1.2fr) minmax(0, 1.5fr) auto minmax(0, 1.5fr);
    align-items: baseline;
  }
}

@media (min-width: 48em) {
  .auth-monolith {
    grid-template-columns: minmax(17rem, 0.9fr) 1.1fr;
  }

  .auth-brand-panel {
    display: flex;
  }

  .auth-form-panel {
    padding: 2.25rem 2rem;
  }

  .auth-mobile-sub {
    display: none;
  }

  .hours-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 60em) {
  .console-root.is-dashboard {
    flex-direction: row;
    align-items: stretch;
  }

  .console-rail {
    width: 14.5rem;
    flex-shrink: 0;
    height: 100svh;
    position: sticky;
    top: 0;
    display: flex;
    flex-direction: column;
    border-bottom: 0;
    border-inline-end: 1px solid var(--hairline);
  }

  .rail-brand {
    padding: 1.15rem 1rem;
  }

  .mobile-header-actions {
    display: none;
  }

  .rail-nav {
    display: flex;
    flex-direction: column;
    padding: 0.75rem 0;
    flex: 1;
  }

  .rail-tab {
    justify-content: space-between;
    border-bottom: 0;
    border-inline-start: 3px solid transparent;
    padding: 0.78rem 1rem;
    font-size: 0.82rem;
  }

  .rail-tab.active {
    border-inline-start-color: var(--gold);
    background: linear-gradient(90deg, rgba(255, 204, 3, 0.14), transparent);
  }

  :dir(rtl) .rail-tab.active {
    background: linear-gradient(270deg, rgba(255, 204, 3, 0.14), transparent);
  }

  .rail-meta {
    display: inline;
  }

  .rail-footer {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.9rem 1rem 1.1rem;
    border-top: 1px solid var(--hairline);
  }

  .rail-footer .lang-switch {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
  }

  .rail-utility {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
  }

  .rail-utility .btn-rail:last-child {
    grid-column: 1 / -1;
  }

  .console-workspace {
    padding-bottom: 0;
  }

  .workspace-bar {
    position: sticky;
    top: 0;
    z-index: 25;
    padding: 1.1rem 1.65rem;
    background: rgba(7, 6, 4, 0.94);
    backdrop-filter: blur(10px);
  }

  .desktop-actions {
    display: flex;
  }

  .workspace-content {
    padding: 1.35rem 1.65rem 2.5rem;
  }

  .mobile-action-dock {
    display: none;
  }

  .plans-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tour-card {
    inset-inline-start: auto;
    inset-inline-end: 1.5rem;
    bottom: 1.5rem;
    margin-inline: 0;
  }
}

@media (min-width: 78em) {
  .hours-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* ===== Subtle Vue Transitions ===== */
.tab-panel-enter-active,
.tab-panel-leave-active {
  transition: opacity 150ms ease, transform 160ms ease;
}

.tab-panel-enter-from,
.tab-panel-leave-to {
  opacity: 0;
  transform: translateY(5px);
}

.row-enter-active,
.row-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}

.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 180ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 150ms ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.tour-enter-active,
.tour-leave-active {
  transition: opacity 180ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.tour-enter-from,
.tour-leave-to {
  opacity: 0;
  transform: translateY(10px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 150ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .tab-panel-enter-active,
  .tab-panel-leave-active,
  .row-enter-active,
  .row-leave-active,
  .toast-enter-active,
  .toast-leave-active,
  .modal-enter-active,
  .modal-leave-active,
  .tour-enter-active,
  .tour-leave-active,
  .fade-enter-active,
  .fade-leave-active,
  button,
  input,
  select {
    transition: none !important;
  }

  .btn-spinner,
  .loader-square {
    animation: none !important;
  }
}
</style>
