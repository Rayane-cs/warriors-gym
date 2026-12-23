&lt;script setup&gt;
import { ref, computed, onMounted, onBeforeUnmount, watch } from &#39;vue&#39;
import { supabase, isSupabaseConfigured } from &#39;./supabase.js&#39;
import { encryptWritePayload } from &#39;./payloadCrypto.js&#39;
import { ADMIN_LANGS, DAY_LABELS, adminTranslations } from &#39;./adminTranslations.js&#39;
import { DEFAULT_CONTENT } from &#39;../data/defaultContent.js&#39;

const LANG_KEY = &#39;warriors_lang&#39;
const TOUR_KEY = &#39;warriors_admin_tour_done&#39;

const lang = ref(localStorage.getItem(LANG_KEY) || &#39;en&#39;)
if (!ADMIN_LANGS.includes(lang.value)) lang.value = &#39;en&#39;

watch(
  lang,
  (val) =&gt; {
    localStorage.setItem(LANG_KEY, val)
    document.documentElement.lang = val
    document.documentElement.dir = val === &#39;ar&#39; ? &#39;rtl&#39; : &#39;ltr&#39;
  },
  { immediate: true }
)

const t = computed(() =&gt; adminTranslations[lang.value] || adminTranslations.en)

// Auth state (untouched login / 2FA / security rules)
const authLoading = ref(true)
const session = ref(null)
const aal = ref(&#39;aal1&#39;)
const viewMode = ref(&#39;login&#39;) // &#39;login&#39; | &#39;reset&#39; | &#39;mfa-enroll&#39; | &#39;mfa-verify&#39; | &#39;dashboard&#39;
const email = ref(&#39;&#39;)
const password = ref(&#39;&#39;)
const authBusy = ref(false)
const authError = ref(&#39;&#39;)
const authMessage = ref(&#39;&#39;)

// MFA state
const mfaFactorId = ref(&#39;&#39;)
const mfaQrCode = ref(&#39;&#39;)
const mfaSecret = ref(&#39;&#39;)
const mfaCode = ref(&#39;&#39;)

// Editor state
const activeTab = ref(&#39;hours&#39;) // &#39;hours&#39; | &#39;plans&#39; | &#39;info&#39; | &#39;preview&#39;
const contentLoading = ref(false)
const saveBusy = ref(false)
const saveJustSucceeded = ref(false)
const undoBusy = ref(false)
const historyList = ref([])
const lastUpdated = ref(&#39;&#39;)
const isOnline = ref(typeof navigator !== &#39;undefined&#39; ? navigator.onLine : true)

// Help &amp; first-visit tour state
const helpOpen = ref(false)
const tourOpen = ref(false)
const tourStep = ref(0)

// Confirm modal state
const confirmDialog = ref(null) // { title, body, danger?, onConfirm }

// Toast stack
const toasts = ref([])
let toastSeq = 0

function pushToast({ type = &#39;info&#39;, message, retryable = false, duration = 4500 }) {
  const id = ++toastSeq
  toasts.value.push({ id, type, message, retryable })
  if (duration &gt; 0) {
    window.setTimeout(() =&gt; dismissToast(id), duration)
  }
  return id
}

function dismissToast(id) {
  toasts.value = toasts.value.filter((item) =&gt; item.id !== id)
}

function cloneObj(obj) {
  return JSON.parse(JSON.stringify(obj))
}

// Track womenClosed purely on the frontend (never sent to backend API)
function hydrateForm(raw) {
  const hours = (raw.hours || []).map((day) =&gt; {
    const slots = (day.slots || []).map((s) =&gt; ({
      type: s.type,
      start: s.start,
      end: s.end
    }))
    const hasWomen = slots.some((s) =&gt; s.type === &#39;women&#39;)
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
    hours: (source.hours || []).map((d) =&gt; ({
      key: d.key,
      menClosed: Boolean(d.menClosed),
      slots: (d.slots || []).map((s) =&gt; ({
        type: s.type,
        start: s.start,
        end: s.end
      }))
    })),
    plans: (source.plans || []).map((p) =&gt; ({
      id: String(p.id).trim(),
      sessions: Number(p.sessions),
      standard: Number(p.standard),
      student: Number(p.student),
      bestValue: Boolean(p.bestValue)
    })),
    registrationFee: Number(source.registrationFee),
    gymInfo: {
      address: {
        en: source.gymInfo?.address?.en ?? &#39;&#39;,
        fr: source.gymInfo?.address?.fr ?? &#39;&#39;,
        ar: source.gymInfo?.address?.ar ?? &#39;&#39;
      },
      landmark: {
        en: source.gymInfo?.landmark?.en ?? &#39;&#39;,
        fr: source.gymInfo?.landmark?.fr ?? &#39;&#39;,
        ar: source.gymInfo?.landmark?.ar ?? &#39;&#39;
      },
      phoneDisplay: source.gymInfo?.phoneDisplay ?? &#39;&#39;,
      phoneHref: source.gymInfo?.phoneHref ?? &#39;&#39;,
      whatsappHref: source.gymInfo?.whatsappHref ?? &#39;&#39;,
      mapsUrl: source.gymInfo?.mapsUrl ?? &#39;&#39;,
      instagramUrl: source.gymInfo?.instagramUrl ?? &#39;&#39;,
      facebookUrl: source.gymInfo?.facebookUrl ?? &#39;&#39;,
      youtubeUrl: source.gymInfo?.youtubeUrl ?? &#39;&#39;
    }
  }
}

const hasUnsavedChanges = computed(() =&gt; {
  return JSON.stringify(payloadForApi()) !== lastSavedSnapshot.value
})

const formattedLastSaved = computed(() =&gt; {
  if (!lastUpdated.value) return t.value.neverSaved
  const dt = new Date(lastUpdated.value)
  if (Number.isNaN(dt.getTime())) return t.value.neverSaved
  const locale = lang.value === &#39;fr&#39; ? &#39;fr-FR&#39; : lang.value === &#39;ar&#39; ? &#39;ar-DZ&#39; : &#39;en-GB&#39;
  try {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: &#39;medium&#39;,
      timeStyle: &#39;short&#39;
    }).format(dt)
  } catch {
    return dt.toLocaleString()
  }
})

// ---------- Validation (inline next to fields) ----------
function toMinutes(value) {
  if (typeof value !== &#39;string&#39; || !/^\d{2}:\d{2}$/.test(value)) return null
  const [h, m] = value.split(&#39;:&#39;).map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return null
  return h * 60 + m
}

const slotErrors = computed(() =&gt; {
  const map = {}
  for (const day of form.value.hours) {
    const parsed = day.slots.map((s, idx) =&gt; ({
      idx,
      start: toMinutes(s.start),
      end: toMinutes(s.end)
    }))
    map[day.key] = day.slots.map((_, idx) =&gt; {
      const curr = parsed[idx]
      if (curr.start === null || curr.end === null) {
        return t.value.validation.missingTime
      }
      if (curr.end &lt;= curr.start) {
        return t.value.validation.endBeforeStart
      }
      const overlaps = parsed.some(
        (other) =&gt;
          other.idx !== idx &amp;&amp;
          other.start !== null &amp;&amp;
          other.end !== null &amp;&amp;
          other.end &gt; other.start &amp;&amp;
          curr.start &lt; other.end &amp;&amp;
          curr.end &gt; other.start
      )
      if (overlaps) return t.value.validation.overlap
      return &#39;&#39;
    })
  }
  return map
})

const feeError = computed(() =&gt; {
  const raw = form.value.registrationFee
  if (raw === &#39;&#39; || raw === null || raw === undefined || Number.isNaN(Number(raw)) || Number(raw) &lt; 0) {
    return t.value.validation.invalidFee
  }
  return &#39;&#39;
})

const planErrors = computed(() =&gt; {
  return form.value.plans.map((p) =&gt; {
    const errs = { sessions: &#39;&#39;, standard: &#39;&#39;, student: &#39;&#39; }
    const s = Number(p.sessions)
    if (p.sessions === &#39;&#39; || p.sessions === null || !Number.isInteger(s) || s &lt; 1 || s &gt; 100) {
      errs.sessions = t.value.validation.invalidSessions
    }
    const std = Number(p.standard)
    if (p.standard === &#39;&#39; || p.standard === null || Number.isNaN(std) || std &lt;= 0) {
      errs.standard = t.value.validation.invalidPrice
    }
    const stu = Number(p.student)
    if (p.student === &#39;&#39; || p.student === null || Number.isNaN(stu) || stu &lt;= 0) {
      errs.student = t.value.validation.invalidPrice
    } else if (!Number.isNaN(std) &amp;&amp; std &gt; 0 &amp;&amp; stu &gt; std) {
      errs.student = t.value.validation.studentHigher
    }
    return errs
  })
})

const hasValidationErrors = computed(() =&gt; {
  if (feeError.value) return true
  if (Object.values(slotErrors.value).some((list) =&gt; list.some(Boolean))) return true
  if (planErrors.value.some((e) =&gt; e.sessions || e.standard || e.student)) return true
  return false
})

// ---------- Preview Diff (old → new) ----------
function formatDaySummary(dayObj) {
  if (!dayObj) return &#39;—&#39;
  const parts = (dayObj.slots || []).map(
    (s) =&gt; `${s.type === &#39;men&#39; ? t.value.men : t.value.women} ${s.start}–${s.end}`
  )
  if (dayObj.menClosed) parts.push(`${t.value.men}: ${t.value.closedLabel}`)
  if (!dayObj.slots.some((s) =&gt; s.type === &#39;women&#39;)) parts.push(`${t.value.women}: ${t.value.closedLabel}`)
  return parts.length ? parts.join(&#39; · &#39;) : t.value.closedLabel
}

const previewDiffs = computed(() =&gt; {
  const prev = lastSavedData.value
  const curr = payloadForApi()
  const items = []

  // Hours
  for (const currDay of curr.hours) {
    const prevDay = (prev.hours || []).find((d) =&gt; d.key === currDay.key)
    if (JSON.stringify(prevDay) !== JSON.stringify(currDay)) {
      items.push({
        id: `hour-${currDay.key}`,
        label: DAY_LABELS[currDay.key]?.[lang.value] || currDay.key,
        oldVal: formatDaySummary(prevDay),
        newVal: formatDaySummary(currDay)
      })
    }
  }

  // Registration fee
  if (prev.registrationFee !== curr.registrationFee) {
    items.push({
      id: &#39;reg-fee&#39;,
      label: t.value.registrationFeeLabel,
      oldVal: `${prev.registrationFee} DA`,
      newVal: `${curr.registrationFee} DA`
    })
  }

  // Plans
  const maxPlans = Math.max((prev.plans || []).length, curr.plans.length)
  for (let i = 0; i &lt; maxPlans; i++) {
    const pOld = (prev.plans || [])[i]
    const pNew = curr.plans[i]
    if (JSON.stringify(pOld) !== JSON.stringify(pNew)) {
      const fmt = (p) =&gt;
        p
          ? `${p.sessions} ${t.value.sessionsPerMonth} · ${t.value.standardPrice}: ${p.standard} DA · ${t.value.studentPrice}: ${p.student} DA${p.bestValue ? &#39; ★&#39; : &#39;&#39;}`
          : &#39;—&#39;
      items.push({
        id: `plan-${i}`,
        label: `${t.value.tabs.plans} #${i + 1}`,
        oldVal: fmt(pOld),
        newVal: fmt(pNew)
      })
    }
  }

  // Gym Info
  for (const l of ADMIN_LANGS) {
    if (prev.gymInfo?.address?.[l] !== curr.gymInfo.address[l]) {
      items.push({
        id: `addr-${l}`,
        label: `${t.value.addressTitle} (${l.toUpperCase()})`,
        oldVal: prev.gymInfo?.address?.[l] || &#39;—&#39;,
        newVal: curr.gymInfo.address[l] || &#39;—&#39;
      })
    }
    if (prev.gymInfo?.landmark?.[l] !== curr.gymInfo.landmark[l]) {
      items.push({
        id: `land-${l}`,
        label: `${t.value.landmarkTitle} (${l.toUpperCase()})`,
        oldVal: prev.gymInfo?.landmark?.[l] || &#39;—&#39;,
        newVal: curr.gymInfo.landmark[l] || &#39;—&#39;
      })
    }
  }
  const scalarFields = [
    [&#39;phoneDisplay&#39;, t.value.phoneDisplay],
    [&#39;phoneHref&#39;, t.value.phoneHref],
    [&#39;whatsappHref&#39;, t.value.whatsappHref],
    [&#39;mapsUrl&#39;, t.value.mapsUrl],
    [&#39;instagramUrl&#39;, t.value.instagramUrl],
    [&#39;facebookUrl&#39;, t.value.facebookUrl],
    [&#39;youtubeUrl&#39;, t.value.youtubeUrl]
  ]
  for (const [key, label] of scalarFields) {
    if ((prev.gymInfo?.[key] || &#39;&#39;) !== (curr.gymInfo[key] || &#39;&#39;)) {
      items.push({
        id: `info-${key}`,
        label,
        oldVal: prev.gymInfo?.[key] || &#39;—&#39;,
        newVal: curr.gymInfo[key] || &#39;—&#39;
      })
    }
  }

  return items
})

// ---------- Auth flows ----------
async function syncSessionState() {
  if (!supabase) {
    authLoading.value = false
    return
  }
  const { data } = await supabase.auth.getSession()
  session.value = data?.session || null

  if (!session.value) {
    aal.value = &#39;aal1&#39;
    viewMode.value = &#39;login&#39;
    authLoading.value = false
    return
  }

  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  aal.value = aalData?.currentLevel || &#39;aal1&#39;

  if (aal.value === &#39;aal2&#39;) {
    viewMode.value = &#39;dashboard&#39;
    await Promise.all([loadContent(), loadHistory()])
    authLoading.value = false
    if (!localStorage.getItem(TOUR_KEY)) {
      tourStep.value = 0
      tourOpen.value = true
    }
    return
  }

  const { data: factorsData } = await supabase.auth.mfa.listFactors()
  const verifiedTotp = (factorsData?.totp || []).find((f) =&gt; f.status === &#39;verified&#39;)

  if (verifiedTotp) {
    mfaFactorId.value = verifiedTotp.id
    viewMode.value = &#39;mfa-verify&#39;
  } else {
    viewMode.value = &#39;mfa-enroll&#39;
  }
  authLoading.value = false
}

async function handleLogin() {
  authError.value = &#39;&#39;
  authMessage.value = &#39;&#39;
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
    password.value = &#39;&#39;
    await syncSessionState()
  } finally {
    authBusy.value = false
  }
}

async function handlePasswordReset() {
  authError.value = &#39;&#39;
  authMessage.value = &#39;&#39;
  authBusy.value = true
  try {
    const res = await fetch(&#39;/api/auth/forgot-password&#39;, {
      method: &#39;POST&#39;,
      headers: { &#39;Content-Type&#39;: &#39;application/json&#39; },
      cache: &#39;no-store&#39;,
      body: JSON.stringify({ email: email.value.trim() })
    })
    const body = await res.json().catch(() =&gt; ({}))
    if (res.status === 429) {
      authError.value = body.error || t.value.toasts.failed
      return
    }
    authMessage.value = t.value.resetSent
  } catch {
    authError.value = t.value.toasts.failed
  } finally {
    authBusy.value = false
  }
}

async function startMfaEnroll() {
  authError.value = &#39;&#39;
  authBusy.value = true
  try {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: &#39;totp&#39;,
      friendlyName: &#39;Warriors Gym Owner&#39;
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
  authError.value = &#39;&#39;
  authBusy.value = true
  try {
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: mfaFactorId.value,
      code: mfaCode.value.replace(/\s+/g, &#39;&#39;)
    })
    if (error) {
      authError.value = error.message
      return
    }
    mfaCode.value = &#39;&#39;
    mfaQrCode.value = &#39;&#39;
    mfaSecret.value = &#39;&#39;
    await syncSessionState()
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
      onConfirm: () =&gt; {
        window.location.href = &#39;/&#39;
      }
    }
    return
  }
  window.location.href = &#39;/&#39;
}

async function performLogout() {
  if (!supabase) return
  await supabase.auth.signOut()
  session.value = null
  aal.value = &#39;aal1&#39;
  mfaFactorId.value = &#39;&#39;
  mfaQrCode.value = &#39;&#39;
  mfaSecret.value = &#39;&#39;
  mfaCode.value = &#39;&#39;
  helpOpen.value = false
  tourOpen.value = false
  viewMode.value = &#39;login&#39;
}

// ---------- Data load / save / undo ----------
async function loadContent() {
  contentLoading.value = true
  try {
    const res = await fetch(&#39;/api/content&#39;, { headers: { Accept: &#39;application/json&#39; }, cache: &#39;no-store&#39; })
    if (!res.ok) throw new Error(&#39;API unavailable&#39;)
    const data = await res.json()
    form.value = hydrateForm(data)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = data.updatedAt || &#39;&#39;
  } catch {
    form.value = hydrateForm(DEFAULT_CONTENT)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    pushToast({ type: &#39;error&#39;, message: t.value.toasts.loadedFallback, duration: 6000 })
  } finally {
    contentLoading.value = false
  }
}

async function loadHistory() {
  if (!session.value?.access_token) return
  try {
    const res = await fetch(&#39;/api/content/history&#39;, {
      headers: { Authorization: `Bearer ${session.value.access_token}` },
      cache: &#39;no-store&#39;
    })
    if (res.status === 401) {
      pushToast({ type: &#39;error&#39;, message: t.value.toasts.sessionExpired, duration: 0 })
      return
    }
    if (!res.ok) return
    const data = await res.json()
    historyList.value = Array.isArray(data.history) ? data.history : []
  } catch {
    historyList.value = []
  }
}

async function handleSave() {
  if (!supabase || aal.value !== &#39;aal2&#39;) return
  if (!isOnline.value) {
    pushToast({ type: &#39;error&#39;, message: t.value.toasts.offline, retryable: true, duration: 6000 })
    return
  }
  if (hasValidationErrors.value) {
    pushToast({ type: &#39;error&#39;, message: t.value.validation.fixErrorsBeforeSave, duration: 5000 })
    return
  }

  saveBusy.value = true
  saveJustSucceeded.value = false
  const savingId = pushToast({ type: &#39;info&#39;, message: t.value.toasts.saving, duration: 0 })

  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    if (!token) {
      dismissToast(savingId)
      pushToast({ type: &#39;error&#39;, message: t.value.toasts.sessionExpired, duration: 0 })
      return
    }
    const encryptedBody = await encryptWritePayload(payloadForApi())
    const res = await fetch(&#39;/api/content&#39;, {
      method: &#39;PUT&#39;,
      headers: {
        &#39;Content-Type&#39;: &#39;application/json&#39;,
        Authorization: `Bearer ${token}`
      },
      cache: &#39;no-store&#39;,
      body: JSON.stringify(encryptedBody)
    })
    dismissToast(savingId)

    if (res.status === 401) {
      pushToast({ type: &#39;error&#39;, message: t.value.toasts.sessionExpired, duration: 0 })
      return
    }

    const body = await res.json().catch(() =&gt; ({}))
    if (!res.ok) {
      const detail = Array.isArray(body.fields) &amp;&amp; body.fields.length
        ? body.fields.map((f) =&gt; `${f.field}: ${f.message}`).join(&#39; · &#39;)
        : body.error || t.value.toasts.failed
      pushToast({ type: &#39;error&#39;, message: detail, retryable: true, duration: 8000 })
      return
    }

    form.value = hydrateForm(body)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = body.updatedAt || new Date().toISOString()

    saveJustSucceeded.value = true
    window.setTimeout(() =&gt; {
      saveJustSucceeded.value = false
    }, 2200)

    pushToast({ type: &#39;ok&#39;, message: t.value.toasts.saved, duration: 6500 })
    await loadHistory()
  } catch {
    dismissToast(savingId)
    pushToast({ type: &#39;error&#39;, message: t.value.toasts.failed, retryable: true, duration: 8000 })
  } finally {
    saveBusy.value = false
  }
}

function requestUndo() {
  if (!supabase || aal.value !== &#39;aal2&#39; || !historyList.value.length) return
  confirmDialog.value = {
    title: t.value.confirmations.undoTitle,
    body: t.value.confirmations.undoBody,
    danger: false,
    onConfirm: performUndo
  }
}

async function performUndo() {
  if (!isOnline.value) {
    pushToast({ type: &#39;error&#39;, message: t.value.toasts.offline, duration: 6000 })
    return
  }
  undoBusy.value = true
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const token = sessionData?.session?.access_token
    const encryptedBody = await encryptWritePayload({ action: &#39;undo&#39;, ts: Date.now() })
    const res = await fetch(&#39;/api/content/undo&#39;, {
      method: &#39;POST&#39;,
      headers: {
        &#39;Content-Type&#39;: &#39;application/json&#39;,
        Authorization: `Bearer ${token}`
      },
      cache: &#39;no-store&#39;,
      body: JSON.stringify(encryptedBody)
    })
    if (res.status === 401) {
      pushToast({ type: &#39;error&#39;, message: t.value.toasts.sessionExpired, duration: 0 })
      return
    }
    const body = await res.json().catch(() =&gt; ({}))
    if (!res.ok) {
      pushToast({ type: &#39;error&#39;, message: body.error || t.value.toasts.failed, duration: 6000 })
      return
    }
    form.value = hydrateForm(body)
    const clean = payloadForApi(form.value)
    lastSavedData.value = clean
    lastSavedSnapshot.value = JSON.stringify(clean)
    lastUpdated.value = body.updatedAt || new Date().toISOString()
    pushToast({ type: &#39;ok&#39;, message: t.value.toasts.undone, duration: 6500 })
    await loadHistory()
  } catch {
    pushToast({ type: &#39;error&#39;, message: t.value.toasts.failed, duration: 6000 })
  } finally {
    undoBusy.value = false
  }
}

// ---------- Editors &amp; Confirmations ----------
function addSlot(day) {
  if (day.slots.length &gt;= 6) return
  const defaultType = day.menClosed ? &#39;women&#39; : day.womenClosed ? &#39;men&#39; : &#39;men&#39;
  day.slots.push({
    type: defaultType,
    start: &#39;12:00&#39;,
    end: &#39;16:00&#39;
  })
}

function requestRemoveSlot(day, idx) {
  confirmDialog.value = {
    title: t.value.confirmations.removeSlotTitle,
    body: t.value.confirmations.removeSlotBody,
    danger: true,
    onConfirm: () =&gt; {
      day.slots.splice(idx, 1)
    }
  }
}

function onMenClosedToggle(day) {
  if (day.menClosed) {
    day.slots = day.slots.filter((s) =&gt; s.type !== &#39;men&#39;)
  }
}

function onWomenClosedToggle(day) {
  if (day.womenClosed) {
    day.slots = day.slots.filter((s) =&gt; s.type !== &#39;women&#39;)
  }
}

function addPlan() {
  if (form.value.plans.length &gt;= 6) return
  form.value.plans.push({
    id: `plan-${Date.now().toString(36)}`,
    sessions: 20,
    standard: 4000,
    student: 3500,
    bestValue: false
  })
}

function requestRemovePlan(idx) {
  if (form.value.plans.length &lt;= 1) return
  confirmDialog.value = {
    title: t.value.confirmations.removePlanTitle,
    body: t.value.confirmations.removePlanBody,
    danger: true,
    onConfirm: () =&gt; {
      form.value.plans.splice(idx, 1)
    }
  }
}

function setBestValue(selectedIdx) {
  form.value.plans.forEach((p, idx) =&gt; {
    p.bestValue = idx === selectedIdx ? !p.bestValue : false
  })
}

function confirmAccept() {
  const action = confirmDialog.value?.onConfirm
  confirmDialog.value = null
  if (typeof action === &#39;function&#39;) action()
}

function confirmCancel() {
  confirmDialog.value = null
}

// ---------- Tour ----------
const tourSteps = computed(() =&gt; t.value.tour.steps || [])
const currentTourStep = computed(() =&gt; tourSteps.value[tourStep.value] || null)

function finishTour() {
  tourOpen.value = false
  localStorage.setItem(TOUR_KEY, &#39;1&#39;)
}

function replayTour() {
  helpOpen.value = false
  tourStep.value = 0
  tourOpen.value = true
}

function nextTourStep() {
  if (tourStep.value &lt; tourSteps.value.length - 1) {
    tourStep.value += 1
    const target = tourSteps.value[tourStep.value]?.target
    if ([&#39;hours&#39;, &#39;plans&#39;, &#39;info&#39;, &#39;preview&#39;].includes(target)) activeTab.value = target
  } else {
    finishTour()
  }
}

function prevTourStep() {
  if (tourStep.value &gt; 0) {
    tourStep.value -= 1
    const target = tourSteps.value[tourStep.value]?.target
    if ([&#39;hours&#39;, &#39;plans&#39;, &#39;info&#39;, &#39;preview&#39;].includes(target)) activeTab.value = target
  }
}

// ---------- Window listeners ----------
function handleBeforeUnload(event) {
  if (viewMode.value === &#39;dashboard&#39; &amp;&amp; hasUnsavedChanges.value) {
    event.preventDefault()
    event.returnValue = &#39;&#39;
  }
}

function handleOnline() {
  isOnline.value = true
}

function handleOffline() {
  isOnline.value = false
  pushToast({ type: &#39;error&#39;, message: t.value.toasts.offline, duration: 6000 })
}

function handleKeydown(event) {
  if (event.key === &#39;Escape&#39;) {
    if (confirmDialog.value) confirmDialog.value = null
    else if (helpOpen.value) helpOpen.value = false
    else if (tourOpen.value) finishTour()
  }
}

onMounted(() =&gt; {
  syncSessionState()
  window.addEventListener(&#39;beforeunload&#39;, handleBeforeUnload)
  window.addEventListener(&#39;online&#39;, handleOnline)
  window.addEventListener(&#39;offline&#39;, handleOffline)
  window.addEventListener(&#39;keydown&#39;, handleKeydown)
  if (supabase) {
    supabase.auth.onAuthStateChange((_event, nextSession) =&gt; {
      session.value = nextSession
    })
  }
})

onBeforeUnmount(() =&gt; {
  window.removeEventListener(&#39;beforeunload&#39;, handleBeforeUnload)
  window.removeEventListener(&#39;online&#39;, handleOnline)
  window.removeEventListener(&#39;offline&#39;, handleOffline)
  window.removeEventListener(&#39;keydown&#39;, handleKeydown)
})
&lt;/script&gt;

&lt;template&gt;
  &lt;div class=&quot;admin-shell&quot;&gt;
    &lt;header class=&quot;admin-header&quot;&gt;
      &lt;div class=&quot;admin-brand&quot;&gt;
        &lt;img src=&quot;/images/warriors-logo-transparent.png&quot; alt=&quot;Warriors Gym&quot; width=&quot;34&quot; height=&quot;34&quot; /&gt;
        &lt;div&gt;
          &lt;strong&gt;{{ t.brand }}&lt;/strong&gt;
          &lt;span&gt;{{ t.subtitle }}&lt;/span&gt;
        &lt;/div&gt;
      &lt;/div&gt;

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
        <button
          v-if="viewMode === 'dashboard'"
          type="button"
          class="btn-ghost"
          @click="helpOpen = true"
        >
          {{ t.helpBtn }}
        </button>
        <button type="button" class="btn-ghost" @click="requestBackToSite">
          {{ t.backToSite }}
        </button>
        <button v-if="session" type="button" class="btn-ghost" @click="requestLogout">
          {{ t.logout }}
        </button>
      </div>
    </header>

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
        <form class="stack" @submit.prevent="handleLogin">
          <label class="field">
            <span>{{ t.email }}</span>
            <input v-model="email" type="email" autocomplete="email" required />
          </label>
          <label class="field">
            <span>{{ t.password }}</span>
            <input v-model="password" type="password" autocomplete="current-password" required />
          </label>
          <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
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
        <form class="stack" @submit.prevent="handlePasswordReset">
          <label class="field">
            <span>{{ t.email }}</span>
            <input v-model="email" type="email" autocomplete="email" required />
          </label>
          <p v-if="authMessage" class="alert alert-ok">{{ authMessage }}</p>
          <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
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
          <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
          <button type="button" class="btn-gold" :disabled="authBusy" @click="startMfaEnroll">
            {{ t.enrollStart }}
          </button>
        </div>
        <form v-else class="stack" @submit.prevent="verifyTotp">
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
          <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">
            {{ authBusy ? t.verifying : t.verifyCode }}
          </button>
        </form>
      </section>

      <!-- MFA Challenge -->
      <section v-else-if="viewMode === 'mfa-verify'" class="admin-card auth-card">
        <h1>{{ t.mfaVerifyTitle }}</h1>
        <p class="muted">{{ t.mfaVerifySub }}</p>
        <form class="stack" @submit.prevent="verifyTotp">
          <label class="field">
            <span>{{ t.mfaCode }}</span>
            <input v-model="mfaCode" type="text" inputmode="numeric" maxlength="8" autocomplete="one-time-code" required />
          </label>
          <p v-if="authError" class="alert alert-error" role="alert">{{ authError }}</p>
          <button type="submit" class="btn-gold" :disabled="authBusy">
            {{ authBusy ? t.verifying : t.verifyCode }}
          </button>
        </form>
      </section>

      <!-- Dashboard -->
      <section v-else-if="viewMode === 'dashboard'" class="dash">
        <div class="dash-meta">
          <span class="badge-aal2">● {{ t.aal2Badge }}</span>
          <span class="meta-pill">{{ t.lastSavedPrefix }}: {{ formattedLastSaved }}</span>
          <Transition name="fade">
            <span v-if="hasUnsavedChanges" class="badge-unsaved">● {{ t.unsavedBadge }}</span>
          </Transition>
        </div>

        <nav class="tab-bar" role="tablist" aria-label="Dashboard sections">
          <button
            v-for="key in ['hours', 'plans', 'info', 'preview']"
            :key="key"
            type="button"
            role="tab"
            :aria-selected="activeTab === key"
            :class="{
              active: activeTab === key,
              'tour-ring': tourOpen && currentTourStep?.target === key
            }"
            @click="activeTab = key"
          >
            {{ t.tabs[key] }}
          </button>
        </nav>

        <Transition name="tab-panel" mode="out-in">
          <!-- HOURS TAB -->
          <div v-if="activeTab === 'hours'" key="hours" class="stack">
            <div v-for="day in form.hours" :key="day.key" class="admin-card day-card">
              <div class="day-head">
                <h2>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</h2>
                <div class="toggle-group">
                  <label class="toggle">
                    <input v-model="day.menClosed" type="checkbox" @change="onMenClosedToggle(day)" />
                    <span>{{ t.menClosed }}</span>
                  </label>
                  <label class="toggle">
                    <input v-model="day.womenClosed" type="checkbox" @change="onWomenClosedToggle(day)" />
                    <span>{{ t.womenClosed }}</span>
                  </label>
                </div>
              </div>
              <p class="field-hint">{{ t.hints.closedDay }}</p>

              <TransitionGroup name="row" tag="div" class="slots-list">
                <div
                  v-for="(slot, idx) in day.slots"
                  :key="`${day.key}-${idx}`"
                  class="slot-wrap"
                >
                  <div class="slot-row" :class="{ 'has-error': slotErrors[day.key]?.[idx] }">
                    <select v-model="slot.type" :aria-label="t.type">
                      <option value="men" :disabled="day.menClosed">{{ t.men }}</option>
                      <option value="women" :disabled="day.womenClosed">{{ t.women }}</option>
                    </select>
                    <input v-model="slot.start" type="time" :aria-label="t.start" required />
                    <span class="sep" aria-hidden="true">–</span>
                    <input v-model="slot.end" type="time" :aria-label="t.end" required />
                    <button
                      type="button"
                      class="btn-danger-sm"
                      :aria-label="t.removeSlotAria"
                      @click="requestRemoveSlot(day, idx)"
                    >
                      ×
                    </button>
                  </div>
                  <p v-if="slotErrors[day.key]?.[idx]" class="field-error" role="alert">
                    {{ slotErrors[day.key][idx] }}
                  </p>
                </div>
              </TransitionGroup>

              <button
                v-if="day.slots.length < 6 && !(day.menClosed && day.womenClosed)"
                type="button"
                class="btn-outline-sm"
                @click="addSlot(day)"
              >
                {{ t.addSlot }}
              </button>
            </div>
          </div>

          <!-- PLANS TAB -->
          <div v-else-if="activeTab === 'plans'" key="plans" class="stack">
            <div class="admin-card">
              <label class="field">
                <span>{{ t.registrationFee }}</span>
                <input
                  v-model.number="form.registrationFee"
                  type="number"
                  min="0"
                  max="100000"
                  step="50"
                  :class="{ 'input-error': feeError }"
                  required
                />
                <span class="field-hint">{{ t.hints.registrationFee }}</span>
                <span v-if="feeError" class="field-error" role="alert">{{ feeError }}</span>
              </label>
            </div>

            <TransitionGroup name="row" tag="div" class="stack">
              <div v-for="(plan, idx) in form.plans" :key="plan.id" class="admin-card plan-card">
                <div class="day-head">
                  <h2>{{ plan.sessions || 0 }} {{ t.sessionsPerMonth }}</h2>
                  <button
                    v-if="form.plans.length > 1"
                    type="button"
                    class="btn-danger-sm"
                    @click="requestRemovePlan(idx)"
                  >
                    {{ t.remove }}
                  </button>
                </div>

                <div class="grid-3">
                  <label class="field">
                    <span>{{ t.sessionsPerMonth }}</span>
                    <input
                      v-model.number="plan.sessions"
                      type="number"
                      min="1"
                      max="100"
                      :class="{ 'input-error': planErrors[idx]?.sessions }"
                      required
                    />
                    <span v-if="planErrors[idx]?.sessions" class="field-error" role="alert">
                      {{ planErrors[idx].sessions }}
                    </span>
                  </label>
                  <label class="field">
                    <span>{{ t.standardPrice }}</span>
                    <input
                      v-model.number="plan.standard"
                      type="number"
                      min="1"
                      max="100000"
                      step="50"
                      :class="{ 'input-error': planErrors[idx]?.standard }"
                      required
                    />
                    <span v-if="planErrors[idx]?.standard" class="field-error" role="alert">
                      {{ planErrors[idx].standard }}
                    </span>
                  </label>
                  <label class="field">
                    <span>{{ t.studentPrice }}</span>
                    <input
                      v-model.number="plan.student"
                      type="number"
                      min="1"
                      max="100000"
                      step="50"
                      :class="{ 'input-error': planErrors[idx]?.student }"
                      required
                    />
                    <span v-if="planErrors[idx]?.student" class="field-error" role="alert">
                      {{ planErrors[idx].student }}
                    </span>
                  </label>
                </div>
                <p class="field-hint">{{ t.hints.studentPrice }}</p>

                <div class="plan-foot">
                  <label class="toggle">
                    <input type="checkbox" :checked="plan.bestValue" @change="setBestValue(idx)" />
                    <span>{{ t.bestValue }}</span>
                  </label>
                  <span class="muted tabular">
                    {{ t.studentSavings }}: {{ Math.max(0, (Number(plan.standard) || 0) - (Number(plan.student) || 0)) }} DA ·
                    {{ t.studentPerSession }}: ≈ {{ Math.round((Number(plan.student) || 0) / Math.max(1, Number(plan.sessions) || 1)) }} DA
                  </span>
                </div>
              </div>
            </TransitionGroup>

            <button v-if="form.plans.length < 6" type="button" class="btn-outline" @click="addPlan">
              {{ t.addPlan }}
            </button>
          </div>

          <!-- GYM INFO TAB -->
          <div v-else-if="activeTab === 'info'" key="info" class="stack">
            <div class="admin-card stack">
              <h2>{{ t.addressTitle }}</h2>
              <p class="field-hint">{{ t.hints.translatable }}</p>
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
              <p class="field-hint">{{ t.hints.translatable }}</p>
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
                <span class="field-hint">{{ t.hints.phoneHref }}</span>
              </label>
              <label class="field">
                <span>{{ t.whatsappHref }}</span>
                <input v-model="form.gymInfo.whatsappHref" type="url" maxlength="500" :placeholder="t.optionalHttps" />
                <span class="field-hint">{{ t.hints.httpsOptional }}</span>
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
          <div v-else key="preview" class="stack">
            <div class="admin-card stack">
              <h2>{{ t.previewTitle }}</h2>
              <p class="muted">{{ t.previewNote }}</p>

              <div v-if="previewDiffs.length" class="diff-box">
                <div v-for="diff in previewDiffs" :key="diff.id" class="diff-row">
                  <strong>{{ diff.label }}</strong>
                  <div class="diff-vals tabular">
                    <span class="diff-old">{{ diff.oldVal }}</span>
                    <span class="diff-arrow" aria-hidden="true">→</span>
                    <span class="diff-new">{{ diff.newVal }}</span>
                  </div>
                </div>
              </div>
              <p v-else class="alert alert-ok">{{ t.noChangesPreview }}</p>

              <div class="preview-block">
                <h3>{{ t.tabs.hours }}</h3>
                <div v-for="day in form.hours" :key="day.key" class="preview-row">
                  <strong>{{ DAY_LABELS[day.key]?.[lang] || day.key }}</strong>
                  <span class="tabular preview-tags">
                    <span
                      v-for="(s, i) in day.slots"
                      :key="i"
                      :class="s.type === 'men' ? 'tag-men' : 'tag-women'"
                    >
                      {{ s.type === 'men' ? t.men : t.women }} {{ s.start }}–{{ s.end }}
                    </span>
                    <span v-if="day.menClosed" class="tag-closed">{{ t.men }}: {{ t.closedLabel }}</span>
                    <span v-if="day.womenClosed" class="tag-closed">{{ t.women }}: {{ t.closedLabel }}</span>
                  </span>
                </div>
              </div>

              <div class="preview-block">
                <h3>{{ t.tabs.plans }}</h3>
                <p class="preview-fee tabular">
                  <strong>{{ t.registrationFeeLabel }}:</strong> {{ form.registrationFee }} DA
                </p>
                <div v-for="plan in form.plans" :key="plan.id" class="preview-row">
                  <strong>{{ plan.sessions }} {{ t.sessionsPerMonth }} {{ plan.bestValue ? '★' : '' }}</strong>
                  <span class="tabular">
                    {{ t.standardPrice }}: {{ plan.standard }} DA · {{ t.studentPrice }}: {{ plan.student }} DA
                  </span>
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
        </Transition>

        <!-- Sticky bottom action bar -->
        <div class="action-bar">
          <button
            type="button"
            class="btn-outline"
            :class="{ 'tour-ring': tourOpen && currentTourStep?.target === 'undo' }"
            :disabled="undoBusy || !historyList.length"
            @click="requestUndo"
          >
            {{ undoBusy ? t.undoing : t.undo }}
          </button>
          <button
            type="button"
            class="btn-gold"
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
      </section>
    </main>

    <!-- Confirmation Dialog -->
    <Transition name="modal">
      <div
        v-if="confirmDialog"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="confirmDialog.title"
        @click.self="confirmCancel"
      >
        <div class="modal-card">
          <h2>{{ confirmDialog.title }}</h2>
          <p class="muted">{{ confirmDialog.body }}</p>
          <div class="modal-actions">
            <button type="button" class="btn-outline" @click="confirmCancel">{{ t.cancel }}</button>
            <button
              type="button"
              :class="confirmDialog.danger ? 'btn-danger-solid' : 'btn-gold'"
              @click="confirmAccept"
            >
              {{ t.confirm }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Help Panel -->
    <Transition name="modal">
      <div
        v-if="helpOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        :aria-label="t.help.title"
        @click.self="helpOpen = false"
      >
        <div class="modal-card help-card">
          <div class="day-head">
            <h2>{{ t.help.title }}</h2>
            <button type="button" class="btn-ghost" @click="helpOpen = false">{{ t.close }}</button>
          </div>
          <div class="help-list">
            <article v-for="(item, i) in t.help.items" :key="i" class="help-item">
              <h3>{{ item.q }}</h3>
              <p class="muted">{{ item.a }}</p>
            </article>
          </div>
          <button type="button" class="btn-gold" @click="replayTour">{{ t.help.replayTour }}</button>
        </div>
      </div>
    </Transition>

    <!-- First-Visit Quick Tour Card -->
    <Transition name="tour">
      <aside
        v-if="tourOpen && currentTourStep && viewMode === 'dashboard'"
        class="tour-card"
        role="dialog"
        aria-label="Quick tour"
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
          <button type="button" class="btn-ghost" :disabled="tourStep === 0" @click="prevTourStep">
            {{ t.back }}
          </button>
          <button type="button" class="btn-gold" @click="nextTourStep">
            {{ tourStep === tourSteps.length - 1 ? t.done : t.next }}
          </button>
        </div>
      </aside>
    </Transition>
  &lt;/div&gt;
&lt;/template&gt;

&lt;style scoped&gt;
.admin-shell {
  min-height: 100svh;
  background: var(--obsidian);
  color: var(--chalk);
  padding-bottom: calc(5.75rem + env(safe-area-inset-bottom));
}

.admin-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.85rem 1rem;
  background: rgba(18, 16, 13, 0.94);
  border-bottom: 1px solid var(--slate);
  position: sticky;
  top: 0;
  z-index: 20;
  backdrop-filter: blur(12px);
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.admin-brand strong {
  display: block;
  font-family: var(--font-display);
  font-size: 1.2rem;
  letter-spacing: 0.05em;
  line-height: 1;
}

.admin-brand span {
  font-size: 0.74rem;
  color: var(--muted);
}

.admin-header-actions {
  display: flex;
  align-items: center;
  gap: 0.45rem;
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
  padding: 0.35rem 0.6rem;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 180ms ease, color 180ms ease;
}

.lang-switch button.active {
  background: var(--gold);
  color: var(--obsidian);
}

/* Toast region */
.toast-region {
  position: fixed;
  top: 4.5rem;
  inset-inline: 0.75rem;
  z-index: 50;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  pointer-events: none;
}

.toast-item {
  pointer-events: auto;
  width: min(30rem, 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  font-size: 0.85rem;
  border: 1px solid var(--slate);
  background: var(--iron-elevated);
  color: var(--chalk);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
}

.toast-ok {
  border-color: rgba(79, 192, 141, 0.55);
  background: #102018;
  color: #a9f2cf;
}

.toast-error {
  border-color: rgba(224, 90, 101, 0.55);
  background: #231215;
  color: #ffb1b8;
}

.toast-info {
  border-color: var(--gold-line);
  background: #1d190e;
  color: var(--chalk);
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
  border-radius: 7px;
  padding: 0.28rem 0.6rem;
  font-size: 0.76rem;
  font-weight: 700;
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

.admin-main {
  width: min(56rem, 100%);
  margin: 0 auto;
  padding: 1.15rem 0.85rem;
}

.admin-card {
  background: var(--iron-elevated);
  border: 1px solid var(--slate);
  border-radius: 14px;
  padding: 1rem;
  transition: border-color 180ms ease;
}

.auth-card {
  max-width: 28rem;
  margin: 1.75rem auto;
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
  font-size: 1.05rem;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

h3 {
  font-size: 0.84rem;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

.muted {
  color: var(--muted);
  font-size: 0.88rem;
  line-height: 1.45;
}

.field-hint {
  color: var(--muted);
  font-size: 0.78rem;
  line-height: 1.4;
}

.field-error {
  color: #ff9ba3;
  font-size: 0.78rem;
  font-weight: 600;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field &gt; span:first-child {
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
  padding: 0.62rem 0.7rem;
  font-size: 0.92rem;
  transition: border-color 180ms ease;
}

input:focus,
select:focus,
button:focus-visible,
a:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.input-error,
.slot-row.has-error input,
.slot-row.has-error select {
  border-color: #e05a65;
}

.dash {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.dash-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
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

.badge-unsaved {
  background: rgba(255, 204, 3, 0.14);
  color: var(--gold);
  border: 1px solid var(--gold-line);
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
  font-size: 0.74rem;
  color: var(--muted);
}

.tab-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.35rem;
  background: var(--iron);
  border: 1px solid var(--slate);
  border-radius: 12px;
  padding: 0.28rem;
}

.tab-bar button {
  background: transparent;
  color: var(--muted);
  border: 0;
  border-radius: 9px;
  padding: 0.55rem 0.2rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: background 180ms ease, color 180ms ease;
}

.tab-bar button.active {
  background: var(--gold);
  color: var(--obsidian);
}

.tour-ring {
  box-shadow: 0 0 0 2px var(--gold), 0 0 18px rgba(255, 204, 3, 0.38);
}

.day-card,
.plan-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.day-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.toggle-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.8rem;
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
  gap: 0.6rem;
}

.slot-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
}

.slot-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto minmax(0, 1fr) auto;
  gap: 0.35rem;
  align-items: center;
}

.sep {
  color: var(--muted);
}

.grid-3 {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.65rem;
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

.diff-box {
  background: rgba(255, 204, 3, 0.06);
  border: 1px solid var(--gold-line);
  border-radius: 12px;
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.diff-row {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.85rem;
}

.diff-vals {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.diff-old {
  color: #ff9ba3;
  text-decoration: line-through;
}

.diff-arrow {
  color: var(--gold);
  font-weight: 700;
}

.diff-new {
  color: #8cebbd;
  font-weight: 600;
}

.preview-block {
  border-top: 1px solid var(--slate);
  padding-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.preview-fee {
  font-size: 0.9rem;
  color: var(--gold);
}

.preview-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.86rem;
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
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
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
  font-size: 0.85rem;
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  background: var(--gold);
  color: var(--obsidian);
  border: 0;
  border-radius: 10px;
  padding: 0.68rem 1.15rem;
  font-weight: 800;
  font-size: 0.88rem;
  cursor: pointer;
  transition: background 180ms ease, transform 150ms ease, opacity 150ms ease;
}

.btn-gold.is-saved {
  background: #4fc08d;
  color: #070604;
}

.btn-gold:disabled,
.btn-outline:disabled,
.btn-ghost:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.btn-spinner {
  width: 0.9rem;
  height: 0.9rem;
  border: 2px solid rgba(7, 6, 4, 0.25);
  border-top-color: #070604;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.btn-outline,
.btn-outline-sm,
.btn-ghost,
.btn-danger-sm,
.btn-danger-solid,
.link-btn {
  border-radius: 10px;
  cursor: pointer;
  font-weight: 600;
  transition: background 180ms ease, border-color 180ms ease, color 180ms ease;
}

.btn-outline {
  background: transparent;
  color: var(--chalk);
  border: 1px solid var(--slate);
  padding: 0.65rem 1rem;
  font-size: 0.86rem;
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
  padding: 0.36rem 0.65rem;
  font-size: 0.76rem;
}

.btn-danger-sm {
  background: rgba(224, 90, 101, 0.15);
  color: #ff9ba3;
  border: 1px solid rgba(224, 90, 101, 0.35);
  padding: 0.4rem 0.6rem;
  font-size: 0.82rem;
}

.btn-danger-solid {
  background: #e05a65;
  color: #fffafa;
  border: 0;
  padding: 0.65rem 1rem;
  font-size: 0.88rem;
}

.link-btn {
  background: transparent;
  border: 0;
  color: var(--gold);
  font-size: 0.84rem;
  text-decoration: underline;
  align-self: center;
}

.action-bar {
  position: fixed;
  inset-inline: 0;
  bottom: 0;
  display: flex;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.75rem 0.85rem calc(0.75rem + env(safe-area-inset-bottom));
  background: rgba(18, 16, 13, 0.96);
  border-top: 1px solid var(--slate);
  backdrop-filter: blur(12px);
  z-index: 30;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(7, 6, 4, 0.76);
  display: grid;
  place-items: center;
  padding: 1rem;
  z-index: 60;
}

.modal-card {
  width: min(26rem, 100%);
  background: var(--iron-elevated);
  border: 1px solid var(--slate);
  border-radius: 16px;
  padding: 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.help-card {
  width: min(32rem, 100%);
  max-height: 85svh;
  overflow-y: auto;
}

.help-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.help-item {
  border-top: 1px solid var(--slate);
  padding-top: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

/* First-visit tour card */
.tour-card {
  position: fixed;
  inset-inline: 0.85rem;
  bottom: calc(4.85rem + env(safe-area-inset-bottom));
  max-width: 24rem;
  margin-inline: auto;
  background: #1d190e;
  border: 1px solid var(--gold);
  border-radius: 14px;
  padding: 0.95rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
  z-index: 45;
}

.tour-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tour-step {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.tour-actions {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

/* Subtle 150-250ms Vue transitions */
.tab-panel-enter-active,
.tab-panel-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.tab-panel-enter-from,
.tab-panel-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.row-enter-active,
.row-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.modal-enter-active,
.modal-leave-active {
  transition: opacity 180ms ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.tour-enter-active,
.tour-leave-active {
  transition: opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.tour-enter-from,
.tour-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 180ms ease;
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
  .btn-gold,
  .btn-outline,
  .btn-ghost,
  .lang-switch button,
  .tab-bar button,
  input,
  select {
    transition: none !important;
  }

  .btn-spinner {
    animation: none !important;
  }
}
&lt;/style&gt;
