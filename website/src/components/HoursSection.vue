<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { updateSpotlight, clearSpotlight } from '../composables/useInteractions.js'

const props = defineProps({
  lang: {
    type: String,
    default: 'en'
  },
  hours: {
    type: Object,
    required: true
  },
  phoneHref: {
    type: String,
    default: 'tel:+213559383787'
  },
  schedule: {
    type: Array,
    default: null
  }
})

// Track range: 06:00 → 24:00 (18 hours)
const TRACK_START = 6
const TRACK_END = 24
const TRACK_SPAN = TRACK_END - TRACK_START
const TICKS = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00']

// JS Date.getDay(): 0 = Sun, 1 = Mon, 2 = Tue, 3 = Wed, 4 = Thu, 5 = Fri, 6 = Sat
const JS_DAY_TO_INDEX = { 6: 0, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 }

// Exact Men / Women / Closed schedule (Saturday index 0 .. Friday index 6)
const SCHEDULE = [
  {
    key: 'sat',
    en: 'Saturday',
    fr: 'Samedi',
    ar: 'السبت',
    slots: [
      { type: 'men', start: 7, end: 11.5, label: '07:00–11:30', slotKey: 'morning' },
      { type: 'women', start: 12, end: 16.5, label: '12:00–16:30', slotKey: 'midday' },
      { type: 'men', start: 16.5, end: 23.5, label: '16:30–23:30', slotKey: 'evening' }
    ]
  },
  {
    key: 'sun',
    en: 'Sunday',
    fr: 'Dimanche',
    ar: 'الأحد',
    slots: [
      { type: 'men', start: 7, end: 11.5, label: '07:00–11:30', slotKey: 'morning' },
      { type: 'women', start: 12, end: 16.5, label: '12:00–16:30', slotKey: 'midday' },
      { type: 'men', start: 16.5, end: 23.5, label: '16:30–23:30', slotKey: 'evening' }
    ]
  },
  {
    key: 'mon',
    en: 'Monday',
    fr: 'Lundi',
    ar: 'الاثنين',
    slots: [
      { type: 'women', start: 8, end: 12, label: '08:00–12:00', slotKey: 'morning' },
      { type: 'men', start: 12, end: 23.5, label: '12:00–23:30', slotKey: 'allDay' }
    ]
  },
  {
    key: 'tue',
    en: 'Tuesday',
    fr: 'Mardi',
    ar: 'الثلاثاء',
    slots: [
      { type: 'men', start: 7, end: 11.5, label: '07:00–11:30', slotKey: 'morning' },
      { type: 'women', start: 12, end: 16.5, label: '12:00–16:30', slotKey: 'midday' },
      { type: 'men', start: 16.5, end: 23.5, label: '16:30–23:30', slotKey: 'evening' }
    ]
  },
  {
    key: 'wed',
    en: 'Wednesday',
    fr: 'Mercredi',
    ar: 'الأربعاء',
    slots: [
      { type: 'men', start: 7, end: 11.5, label: '07:00–11:30', slotKey: 'morning' },
      { type: 'women', start: 12, end: 16.5, label: '12:00–16:30', slotKey: 'midday' },
      { type: 'men', start: 16.5, end: 23.5, label: '16:30–23:30', slotKey: 'evening' }
    ]
  },
  {
    key: 'thu',
    en: 'Thursday',
    fr: 'Jeudi',
    ar: 'الخميس',
    slots: [
      { type: 'women', start: 8, end: 12, label: '08:00–12:00', slotKey: 'morning' },
      { type: 'men', start: 12, end: 23.5, label: '12:00–23:30', slotKey: 'allDay' }
    ]
  },
  {
    key: 'fri',
    en: 'Friday',
    fr: 'Vendredi',
    ar: 'الجمعة',
    menClosed: true,
    slots: [
      { type: 'women', start: 14, end: 17, label: '14:00–17:00', slotKey: 'afternoon' }
    ]
  }
]

const DAY_META = Object.fromEntries(SCHEDULE.map((d) => [d.key, { en: d.en, fr: d.fr, ar: d.ar }]))

function hhmmToDec(value) {
  if (typeof value === 'number') return value
  const [h, m] = String(value || '0:0').split(':').map(Number)
  return (h || 0) + (m || 0) / 60
}

function inferSlotKey(startDec, endDec) {
  if (endDec - startDec >= 8) return 'allDay'
  if (startDec < 11) return 'morning'
  if (startDec < 14) return 'midday'
  if (startDec < 16.5) return 'afternoon'
  return 'evening'
}

const activeSchedule = computed(() => {
  if (!Array.isArray(props.schedule) || props.schedule.length !== 7) return SCHEDULE
  return props.schedule.map((day) => {
    const meta = DAY_META[day.key] || { en: day.key, fr: day.key, ar: day.key }
    const slots = (Array.isArray(day.slots) ? day.slots : []).map((s) => {
      const start = hhmmToDec(s.start)
      const end = hhmmToDec(s.end)
      const startLabel = typeof s.start === 'string' ? s.start : `${String(Math.floor(start)).padStart(2, '0')}:00`
      const endLabel = typeof s.end === 'string' ? s.end : `${String(Math.floor(end)).padStart(2, '0')}:00`
      return {
        type: s.type,
        start,
        end,
        label: `${startLabel}–${endLabel}`,
        slotKey: inferSlotKey(start, end)
      }
    })
    return {
      key: day.key,
      en: meta.en,
      fr: meta.fr,
      ar: meta.ar,
      menClosed: Boolean(day.menClosed),
      slots
    }
  })
})

const sectionRef = ref(null)
const isInView = ref(false)
const mobileFilter = ref('men')
const nowTick = ref(Date.now())
let viewObserver = null
let clockTimer = null

const copy = computed(() => {
  if (props.lang === 'fr') {
    return {
      kicker: 'PLANNING HEBDOMADAIRE',
      title: 'HORAIRES D’OUVERTURE',
      openNow: 'OUVERT',
      closedNow: 'FERMÉ',
      currentStatus: 'STATUT ACTUEL',
      nowTraining: 'EN SÉANCE',
      rightNow: 'EN CE MOMENT',
      until: 'Jusqu’à',
      nextPrefix: 'Suivant :',
      fromPrefix: 'dès',
      menLabel: 'HOMMES',
      womenLabel: 'FEMMES',
      closedLabel: 'FERMÉ',
      menClosed: 'HOMMES FERMÉ',
      menSession: 'Séance Hommes',
      womenSession: 'Séance Femmes',
      closedSession: 'Salle fermée',
      patternsTitle: '3 RYTHMES À RETENIR',
      p1Days: 'SAM · DIM · MAR · MER',
      p2Days: 'LUN · JEU',
      p3Days: 'VENDREDI',
      today: 'AUJOURD’HUI',
      locationTag: 'UTC+1 · OULED FARES, CHLEF',
      timelineTitle: 'CHRONOLOGIE HEBDOMADAIRE',
      callNow: 'APPELER',
      downloadPoster: 'TÉLÉCHARGER L’AFFICHE',
      specialNote: 'Horaires susceptibles d’évoluer (Ramadan, jours fériés) — confirmez directement avec la salle.',
      slots: {
        morning: 'MATIN',
        midday: 'MIDI',
        afternoon: 'APRÈS-MIDI',
        evening: 'SOIR',
        allDay: 'JOURNÉE'
      }
    }
  }
  if (props.lang === 'ar') {
    return {
      kicker: 'الجدول الأسبوعي',
      title: 'أوقات العمل',
      openNow: 'مفتوح الآن',
      closedNow: 'مغلق الآن',
      currentStatus: 'الحالة الحالية',
      nowTraining: 'يتدرب الآن',
      rightNow: 'حالياً',
      until: 'حتى',
      nextPrefix: 'التالي:',
      fromPrefix: 'من',
      menLabel: 'رجال',
      womenLabel: 'نساء',
      closedLabel: 'مغلق',
      menClosed: 'مغلق للرجال',
      menSession: 'حصة الرجال',
      womenSession: 'حصة النساء',
      closedSession: 'القاعة مغلقة',
      patternsTitle: '3 أنماط أسبوعية',
      p1Days: 'السبت · الأحد · الثلاثاء · الأربعاء',
      p2Days: 'الاثنين · الخميس',
      p3Days: 'الجمعة',
      today: 'اليوم',
      locationTag: 'UTC+1 · أولاد فارس، الشلف',
      timelineTitle: 'الجدول الزمني الأسبوعي',
      callNow: 'اتصل الآن',
      downloadPoster: 'تحميل الملصق',
      specialNote: 'تتغير الأوقات في رمضان والعطل الرسمية — يرجى التأكيد مباشرة مع القاعة.',
      slots: {
        morning: 'صباحاً',
        midday: 'ظهراً',
        afternoon: 'مساءً',
        evening: 'ليلاً',
        allDay: 'طوال اليوم'
      }
    }
  }
  return {
    kicker: 'WEEKLY SCHEDULE',
    title: 'OPENING HOURS',
    openNow: 'OPEN NOW',
    closedNow: 'CLOSED',
    currentStatus: 'CURRENT STATUS',
    nowTraining: 'NOW TRAINING',
    rightNow: 'RIGHT NOW',
    until: 'Until',
    nextPrefix: 'Next:',
    fromPrefix: 'from',
    menLabel: 'MEN',
    womenLabel: 'WOMEN',
    closedLabel: 'CLOSED',
    menClosed: 'MEN CLOSED',
    menSession: "Men's session",
    womenSession: "Women's session",
    closedSession: 'Gym closed',
    patternsTitle: '3 PATTERNS TO REMEMBER',
    p1Days: 'SAT · SUN · TUE · WED',
    p2Days: 'MON · THU',
    p3Days: 'FRIDAY',
    today: 'TODAY',
    locationTag: 'UTC+1 · OULED FARES, CHLEF',
    timelineTitle: 'WEEKLY TIMELINE',
    callNow: 'CALL NOW',
    downloadPoster: 'DOWNLOAD POSTER',
    specialNote: 'Special hours may apply during Ramadan & holidays — confirm directly with the gym.',
    slots: {
      morning: 'MORNING',
      midday: 'MIDDAY',
      afternoon: 'AFTERNOON',
      evening: 'EVENING',
      allDay: 'ALL DAY'
    }
  }
})

function formatDecimalHour(val) {
  const h = Math.floor(val) % 24
  const m = Math.round((val - Math.floor(val)) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function pctFromHour(h) {
  return ((h - TRACK_START) / TRACK_SPAN) * 100
}

// Accurate Algiers (UTC+1, no DST) time derivation
const algiersNow = computed(() => {
  const _ = nowTick.value
  const now = new Date()
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Algiers',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now)
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]))
    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
    const jsDay = weekdayMap[map.weekday] ?? now.getUTCDay()
    const hour = Number(map.hour) % 24
    const minute = Number(map.minute)
    return {
      dayIndex: JS_DAY_TO_INDEX[jsDay] ?? 0,
      decimalHour: hour + minute / 60,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  } catch {
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000
    const dz = new Date(utcMs + 3600000)
    const hour = dz.getHours()
    const minute = dz.getMinutes()
    return {
      dayIndex: JS_DAY_TO_INDEX[dz.getDay()] ?? 0,
      decimalHour: hour + minute / 60,
      timeStr: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
    }
  }
})

const liveStatus = computed(() => {
  const dayIdx = algiersNow.value.dayIndex
  const h = algiersNow.value.decimalHour
  const today = activeSchedule.value[dayIdx]

  const currentSlot = today.slots.find((s) => h >= s.start && h < s.end) || null
  let nextSlot = null
  let nextIsTomorrow = false

  if (currentSlot) {
    nextSlot = today.slots.find((s) => s.start >= currentSlot.end) || null
  } else {
    nextSlot = today.slots.find((s) => s.start > h) || null
  }

  if (!nextSlot) {
    const tomorrow = activeSchedule.value[(dayIdx + 1) % 7]
    nextSlot = tomorrow.slots[0]
    nextIsTomorrow = true
  }

  return {
    isOpen: Boolean(currentSlot),
    currentSlot,
    nextSlot,
    nextIsTomorrow,
    type: currentSlot ? currentSlot.type : 'closed'
  }
})

const nowMarkerPercent = computed(() => {
  const h = algiersNow.value.decimalHour
  if (h < TRACK_START || h > TRACK_END) return null
  return pctFromHour(h)
})

const dayRows = computed(() => {
  return activeSchedule.value.map((day, idx) => {
    const primaryName = props.lang === 'fr' ? day.fr : props.lang === 'ar' ? day.ar : day.en
    const secondaryName = props.lang === 'ar' ? day.en : day.ar
    const filteredSlots = day.slots.filter((s) => s.type === mobileFilter.value)

    return {
      ...day,
      idx,
      primaryName,
      secondaryName,
      isToday: idx === algiersNow.value.dayIndex,
      delayMs: idx * 65,
      bars: day.slots.map((s, sIdx) => ({
        ...s,
        left: pctFromHour(s.start),
        width: pctFromHour(s.end) - pctFromHour(s.start),
        segDelay: idx * 60 + sIdx * 70
      })),
      filteredSlots
    }
  })
})

function formatRangeSpaced(start, end) {
  return `${formatDecimalHour(start)} – ${formatDecimalHour(end)}`
}

// Generates a crisp downloadable PNG schedule poster directly via HTML5 Canvas
function downloadPoster() {
  const w = 1200
  const h = 1500
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Obsidian background
  ctx.fillStyle = '#070604'
  ctx.fillRect(0, 0, w, h)

  // Subtle gold radial glow
  const glow = ctx.createRadialGradient(w * 0.5, 160, 40, w * 0.5, 160, 620)
  glow.addColorStop(0, 'rgba(255, 204, 3, 0.14)')
  glow.addColorStop(1, 'rgba(255, 204, 3, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Border frame
  ctx.strokeStyle = 'rgba(255, 204, 3, 0.45)'
  ctx.lineWidth = 3
  ctx.strokeRect(48, 48, w - 96, h - 96)

  // Header
  ctx.fillStyle = '#ffcc03'
  ctx.font = '700 28px Oswald, sans-serif'
  ctx.fillText('WARRIORS GYM · OULED FARES, CHLEF', 96, 130)

  ctx.fillStyle = '#fffafa'
  ctx.font = '700 84px "Bebas Neue", Oswald, sans-serif'
  ctx.fillText('OPENING HOURS', 96, 224)

  // Legend
  const legend = [
    { color: '#5eb3ff', text: 'MEN' },
    { color: '#ff8ac0', text: 'WOMEN' },
    { color: '#e05a65', text: 'CLOSED' }
  ]
  let lx = 96
  ctx.font = '700 24px Inter, sans-serif'
  for (const item of legend) {
    ctx.fillStyle = item.color
    ctx.beginPath()
    ctx.arc(lx + 8, 282, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fffafa'
    ctx.fillText(item.text, lx + 26, 290)
    lx += 160
  }

  // Rows
  let ry = 360
  const rowH = 128
  for (const day of activeSchedule.value) {
    ctx.fillStyle = '#12100d'
    ctx.fillRect(96, ry, w - 192, rowH - 18)
    ctx.strokeStyle = 'rgba(255, 250, 250,0.08)'
    ctx.lineWidth = 2
    ctx.strokeRect(96, ry, w - 192, rowH - 18)

    ctx.fillStyle = '#fffafa'
    ctx.font = '700 30px Oswald, sans-serif'
    ctx.fillText(day.en.toUpperCase(), 126, ry + 52)
    ctx.fillStyle = '#b5afa2'
    ctx.font = '500 24px Cairo, Inter, sans-serif'
    ctx.fillText(day.ar, 126, ry + 86)

    const trackX = 360
    const trackW = w - 486
    const trackY = ry + 32
    const trackH = 48

    ctx.fillStyle = '#0a0806'
    ctx.fillRect(trackX, trackY, trackW, trackH)

    if (day.menClosed) {
      ctx.fillStyle = 'rgba(224, 90, 101, 0.28)'
      ctx.fillRect(trackX, trackY, trackW, trackH)
      ctx.fillStyle = '#ff7b86'
      ctx.font = '700 20px Inter, sans-serif'
      ctx.fillText('MEN CLOSED', trackX + 20, trackY + 31)
    }

    for (const s of day.slots) {
      const bx = trackX + (pctFromHour(s.start) / 100) * trackW
      const bw = ((pctFromHour(s.end) - pctFromHour(s.start)) / 100) * trackW
      ctx.fillStyle = s.type === 'men' ? '#5eb3ff' : '#ff8ac0'
      ctx.beginPath()
      ctx.roundRect(bx, trackY + 4, bw, trackH - 8, 20)
      ctx.fill()

      ctx.fillStyle = s.type === 'men' ? '#08111d' : '#1d0812'
      ctx.font = '700 20px Inter, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(s.label, bx + bw / 2, trackY + 31)
      ctx.textAlign = 'left'
    }

    ry += rowH
  }

  // Footer
  ctx.fillStyle = '#b5afa2'
  ctx.font = '500 24px Inter, sans-serif'
  ctx.fillText('Phone: +213 559 38 37 87  ·  UTC+1 (Algeria)', 96, h - 108)
  ctx.fillStyle = '#ffcc03'
  ctx.textAlign = 'right'
  ctx.fillText('@warriors_gym.dz', w - 96, h - 108)

  const link = document.createElement('a')
  link.download = 'warriors-gym-opening-hours.png'
  link.href = canvas.toDataURL('image/png')
  link.click()
}

onMounted(() => {
  const el = sectionRef.value
  if (!el || !('IntersectionObserver' in window)) {
    isInView.value = true
  } else {
    viewObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            isInView.value = true
            viewObserver.disconnect()
            break
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    )
    viewObserver.observe(el)
  }

  clockTimer = window.setInterval(() => {
    nowTick.value = Date.now()
  }, 30000)
})

onBeforeUnmount(() => {
  if (viewObserver) viewObserver.disconnect()
  if (clockTimer) window.clearInterval(clockTimer)
})
</script>

<template>
  <div ref="sectionRef" class="hours-redesign" :class="{ 'is-in-view': isInView }">
    <div class="hours-header">
      <div class="hours-kicker">{{ copy.kicker }}</div>
      <h2 class="hours-title">{{ copy.title }}</h2>
    </div>

    <!-- Mobile Live Banner + Men/Women Toggle -->
    <div class="mobile-only-controls">
      <div class="mobile-status-box">
        <div class="mobile-status-kicker">{{ copy.rightNow }}</div>
        <div class="mobile-status-text">
          <span v-if="liveStatus.type === 'men'" class="session-accent-men">{{ copy.menSession }}</span>
          <span v-else-if="liveStatus.type === 'women'" class="session-accent-women">{{ copy.womenSession }}</span>
          <span v-else class="session-accent-closed">{{ copy.closedSession }}</span>
          <span v-if="liveStatus.isOpen" class="mobile-status-until">
            · {{ copy.until.toLowerCase() }} <strong dir="ltr">{{ formatDecimalHour(liveStatus.currentSlot.end) }}</strong>
          </span>
          <span v-else-if="liveStatus.nextSlot" class="mobile-status-until">
            · {{ copy.nextPrefix.toLowerCase() }} <strong dir="ltr">{{ formatDecimalHour(liveStatus.nextSlot.start) }}</strong>
          </span>
        </div>
      </div>

      <div class="mobile-gender-toggle" role="tablist" aria-label="Filter schedule by session">
        <span
          class="toggle-indicator"
          :class="mobileFilter === 'women' ? 'is-women' : 'is-men'"
          aria-hidden="true"
        ></span>
        <button
          type="button"
          role="tab"
          class="toggle-btn"
          :class="{ 'is-active': mobileFilter === 'men' }"
          :aria-selected="mobileFilter === 'men'"
          @click="mobileFilter = 'men'"
        >
          {{ copy.menLabel }}
        </button>
        <button
          type="button"
          role="tab"
          class="toggle-btn"
          :class="{ 'is-active': mobileFilter === 'women' }"
          :aria-selected="mobileFilter === 'women'"
          @click="mobileFilter = 'women'"
        >
          {{ copy.womenLabel }}
        </button>
      </div>

      <div class="legend-dots">
        <span class="legend-item"><i class="dot-men"></i>{{ copy.menLabel }}</span>
        <span class="legend-item"><i class="dot-women"></i>{{ copy.womenLabel }}</span>
        <span class="legend-item"><i class="dot-closed"></i>{{ copy.closedLabel }}</span>
      </div>
    </div>

    <!-- Mobile Day Cards -->
    <Transition name="mobile-switch" mode="out-in">
      <div :key="mobileFilter" class="mobile-day-list">
        <article
          v-for="day in dayRows"
          :key="day.key"
          class="mobile-day-card"
          :class="{ 'is-today': day.isToday }"
        >
          <div class="mobile-day-head">
            <span class="mobile-day-primary">{{ day.primaryName }}</span>
            <span class="mobile-day-secondary">{{ day.secondaryName }}</span>
          </div>

          <div v-if="day.filteredSlots.length" class="mobile-slots-grid">
            <div
              v-for="slot in day.filteredSlots"
              :key="`${day.key}-${slot.slotKey}`"
              class="mobile-slot-pill"
              :class="slot.type === 'men' ? 'is-men' : 'is-women'"
            >
              <span class="mobile-slot-kicker">{{ copy.slots[slot.slotKey] }}</span>
              <span class="mobile-slot-time" dir="ltr">{{ formatRangeSpaced(slot.start, slot.end) }}</span>
            </div>
          </div>

          <div v-else class="mobile-closed-bar">
            <span>{{ copy.menClosed }}</span>
          </div>
        </article>
      </div>
    </Transition>

    <!-- Desktop Bento Grid -->
    <div class="hours-bento">
      <!-- Left Status Card (styled after reference card with live session data) -->
      <article
        class="hours-status-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="status-top">
          <span
            class="status-pill"
            :class="{ 'is-open': liveStatus.isOpen, 'is-closed': !liveStatus.isOpen }"
          >
            <span class="status-dot" aria-hidden="true"></span>
            <span>{{ liveStatus.isOpen ? copy.openNow : copy.closedNow }}</span>
          </span>

          <span class="status-meta-label">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <span>{{ copy.currentStatus }}</span>
          </span>
        </div>

        <div class="status-hero">
          <div class="status-time-big" dir="ltr">
            {{
              liveStatus.isOpen
                ? formatRangeSpaced(liveStatus.currentSlot.start, liveStatus.currentSlot.end)
                : formatRangeSpaced(liveStatus.nextSlot.start, liveStatus.nextSlot.end)
            }}
          </div>

          <p class="status-meta-lines">
            <span>
              {{ copy.nowTraining }} ·
              <strong
                :class="
                  liveStatus.type === 'men'
                    ? 'text-men'
                    : liveStatus.type === 'women'
                      ? 'text-women'
                      : 'text-closed'
                "
              >
                {{
                  liveStatus.type === 'men'
                    ? copy.menLabel
                    : liveStatus.type === 'women'
                      ? copy.womenLabel
                      : copy.closedLabel
                }}
              </strong>
            </span>
            <span v-if="liveStatus.nextSlot" class="status-next-gold">
              {{ copy.nextPrefix }}
              <strong>
                {{ liveStatus.nextSlot.type === 'men' ? copy.menLabel : copy.womenLabel }}
              </strong>
              · <span dir="ltr">{{ formatDecimalHour(liveStatus.nextSlot.start) }}</span>
            </span>
          </p>
        </div>

        <div class="status-footer">
          <div class="status-divider-row">
            <span class="status-local-clock">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              <span dir="ltr">{{ algiersNow.timeStr }}</span>
            </span>
            <span class="status-days-meta">7 DAYS / WEEK</span>
          </div>

          <div class="status-location-chip">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{{ copy.locationTag }}</span>
            <span class="chip-live-dot" aria-hidden="true"></span>
          </div>
        </div>
      </article>

      <!-- Right Weekly Timeline Card -->
      <article
        class="hours-timeline-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="timeline-head">
          <h3 class="timeline-title">{{ copy.timelineTitle }}</h3>
          <div class="legend-dots">
            <span class="legend-item"><i class="dot-men"></i>{{ copy.menLabel }}</span>
            <span class="legend-item"><i class="dot-women"></i>{{ copy.womenLabel }}</span>
            <span class="legend-item"><i class="dot-closed"></i>{{ copy.closedLabel }}</span>
          </div>
        </div>

        <div class="timeline-axis" aria-hidden="true">
          <div class="axis-spacer"></div>
          <div class="axis-ticks" dir="ltr">
            <span v-for="tick in TICKS" :key="tick">{{ tick }}</span>
          </div>
        </div>

        <ul class="timeline-rows">
          <li
            v-for="day in dayRows"
            :key="day.key"
            class="timeline-row"
            :class="{ 'is-today': day.isToday }"
          >
            <div class="row-day-cell">
              <span class="row-day-primary">{{ day.primaryName }}</span>
              <div class="row-day-sub">
                <span class="row-day-secondary">{{ day.secondaryName }}</span>
                <span v-if="day.isToday" class="today-badge">{{ copy.today }}</span>
              </div>
            </div>

            <div class="row-track" dir="ltr">
              <div v-if="day.menClosed" class="closed-stripe-band">
                <span class="closed-stripe-label">{{ copy.menClosed }}</span>
              </div>

              <div
                v-for="bar in day.bars"
                :key="`${day.key}-${bar.start}`"
                class="seg-bar"
                :class="bar.type === 'men' ? 'is-men' : 'is-women'"
                :style="{
                  left: `${bar.left}%`,
                  width: `${bar.width}%`,
                  '--seg-delay': `${bar.segDelay}ms`
                }"
              >
                <span class="seg-bar-label">{{ bar.label }}</span>
              </div>

              <span
                v-if="day.isToday && nowMarkerPercent !== null"
                class="row-now-marker"
                :style="{ left: `${nowMarkerPercent}%` }"
                :title="algiersNow.timeStr"
                aria-hidden="true"
              ></span>
            </div>
          </li>
        </ul>
      </article>
    </div>

    <!-- Bottom Footer Row -->
    <div class="hours-actions-row">
      <p class="hours-special-note">{{ copy.specialNote }}</p>
      <div class="hours-cta-group">
        <a :href="phoneHref" class="hours-btn hours-btn-gold">
          {{ copy.callNow }}
        </a>
        <button type="button" class="hours-btn hours-btn-outline" @click="downloadPoster">
          {{ copy.downloadPoster }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hours-redesign {
  --men: #5eb3ff;
  --men-bg: rgba(94, 179, 255, 0.14);
  --men-border: rgba(94, 179, 255, 0.42);
  --men-ink: #08111d;
  --women: #ff8ac0;
  --women-bg: rgba(255, 138, 192, 0.14);
  --women-border: rgba(255, 138, 192, 0.42);
  --women-ink: #1d0812;
  --closed: #e05a65;
  position: relative;
  isolation: isolate;
}

.hours-header {
  margin-bottom: 1.5rem;
  opacity: 0;
  transform: translate3d(0, 18px, 0);
  transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.hours-redesign.is-in-view .hours-header {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.hours-kicker {
  font-family: var(--font-accent);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.3rem;
}

.hours-title {
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 6vw, 4.1rem);
  font-weight: 400;
  letter-spacing: 0.03em;
  line-height: 0.95;
  color: var(--chalk);
  text-transform: uppercase;
}

/* Shared legend dots */
.legend-dots {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  color: var(--chalk);
  text-transform: uppercase;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  white-space: nowrap;
}

.dot-men,
.dot-women,
.dot-closed {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dot-men {
  background: var(--men);
}

.dot-women {
  background: var(--women);
}

.dot-closed {
  background: var(--closed);
}

/* --- MOBILE-FIRST CONTROLS & CARDS (< 56em) --- */
.mobile-only-controls {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  margin-bottom: 1rem;
}

.mobile-status-box {
  border-radius: 12px;
  border: 1px solid rgba(255, 204, 3, 0.42);
  background: linear-gradient(160deg, rgba(25, 22, 18, 0.96), rgba(14, 12, 9, 0.98));
  padding: 0.95rem 1.05rem;
  box-shadow: 0 0 24px rgba(255, 204, 3, 0.08);
}

.mobile-status-kicker {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.14em;
  color: var(--gold);
  text-transform: uppercase;
  margin-bottom: 0.25rem;
}

.mobile-status-text {
  font-size: 1rem;
  font-weight: 700;
  color: var(--chalk);
  font-variant-numeric: tabular-nums slashed-zero;
}

.session-accent-men {
  color: var(--men);
}

.session-accent-women {
  color: var(--women);
}

.session-accent-closed {
  color: var(--closed);
}

.mobile-status-until {
  font-weight: 600;
  color: #e6dfd2;
}

/* Sliding segmented toggle */
.mobile-gender-toggle {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  border-radius: 999px;
  background: var(--iron);
  border: 1px solid rgba(255, 250, 250, 0.09);
}

.toggle-indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  width: calc(50% - 4px);
  border-radius: 999px;
  transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.3s ease;
  pointer-events: none;
}

.toggle-indicator.is-men {
  inset-inline-start: 4px;
  transform: translateX(0);
  background: var(--men);
}

.toggle-indicator.is-women {
  inset-inline-start: 4px;
  transform: translateX(100%);
  background: var(--women);
}

:dir(rtl) .toggle-indicator.is-women {
  transform: translateX(-100%);
}

.toggle-btn {
  position: relative;
  z-index: 1;
  border: none;
  background: transparent;
  padding: 0.68rem 0.9rem;
  border-radius: 999px;
  font-family: var(--font-accent);
  font-size: 0.88rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--muted);
  cursor: pointer;
  transition: color 0.25s ease;
  text-transform: uppercase;
}

.toggle-btn.is-active {
  color: #0b0d12;
}

.mobile-day-list {
  display: flex;
  flex-direction: column;
  gap: 0.72rem;
}

.mobile-day-card {
  border-radius: 14px;
  background: var(--iron);
  border: 1px solid rgba(255, 250, 250, 0.08);
  padding: 0.92rem 1rem;
}

.mobile-day-card.is-today {
  border-color: rgba(255, 204, 3, 0.68);
  box-shadow: 0 0 24px rgba(255, 204, 3, 0.12);
}

.mobile-day-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.68rem;
}

.mobile-day-primary {
  font-family: var(--font-body);
  font-size: 1rem;
  font-weight: 700;
  color: var(--chalk);
}

.mobile-day-secondary {
  font-size: 0.86rem;
  color: var(--muted);
}

.mobile-slots-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(135px, 1fr));
  gap: 0.6rem;
}

.mobile-slot-pill {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  padding: 0.65rem 0.78rem;
  border-radius: 10px;
}

.mobile-slot-pill.is-men {
  background: var(--men-bg);
  border: 1px solid var(--men-border);
}

.mobile-slot-pill.is-women {
  background: var(--women-bg);
  border: 1px solid var(--women-border);
}

.mobile-slot-kicker {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  color: var(--muted);
  text-transform: uppercase;
}

.mobile-slot-time {
  font-family: var(--font-body);
  font-size: 0.98rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums slashed-zero;
}

.mobile-slot-pill.is-men .mobile-slot-time {
  color: var(--men);
}

.mobile-slot-pill.is-women .mobile-slot-time {
  color: var(--women);
}

.mobile-closed-bar {
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(224, 90, 101, 0.35);
  background: repeating-linear-gradient(
    -55deg,
    rgba(224, 90, 101, 0.22),
    rgba(224, 90, 101, 0.22) 8px,
    rgba(25, 16, 17, 0.85) 8px,
    rgba(25, 16, 17, 0.85) 16px
  );
  font-family: var(--font-accent);
  font-size: 0.84rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: #ff8e97;
  text-transform: uppercase;
}

.mobile-switch-enter-active,
.mobile-switch-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.mobile-switch-enter-from {
  opacity: 0;
  transform: translate3d(0, 6px, 0);
}

.mobile-switch-leave-to {
  opacity: 0;
  transform: translate3d(0, -6px, 0);
}

/* --- DESKTOP BENTO (hidden below 56em) --- */
.hours-bento {
  display: none;
}

.hours-status-card,
.hours-timeline-card {
  position: relative;
  background: linear-gradient(165deg, rgba(22, 19, 15, 0.96) 0%, rgba(16, 14, 11, 0.98) 60%, rgba(11, 10, 8, 1) 100%);
  border-radius: 16px;
  padding: 1.7rem;
  overflow: hidden;
  opacity: 0;
  transform: translate3d(0, 22px, 0);
  transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.hours-status-card {
  border: 1px solid rgba(255, 204, 3, 0.36);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.5), 0 0 32px rgba(255, 204, 3, 0.05);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 2rem;
  transition-delay: 60ms;
}

.hours-timeline-card {
  border: 1px solid rgba(255, 250, 250, 0.09);
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.46);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  transition-delay: 140ms;
}

.hours-redesign.is-in-view .hours-status-card,
.hours-redesign.is-in-view .hours-timeline-card {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

/* Status Card internals */
.status-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.34rem 0.78rem;
  border-radius: 999px;
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
}

.status-pill.is-open {
  background: rgba(255, 204, 3, 0.14);
  border: 1px solid rgba(255, 204, 3, 0.5);
  color: var(--gold);
}

.status-pill.is-closed {
  background: rgba(224, 90, 101, 0.12);
  border: 1px solid rgba(224, 90, 101, 0.38);
  color: #ff8e97;
}

.status-dot {
  position: relative;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.status-pill.is-open .status-dot::after {
  content: '';
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  border: 1.5px solid var(--gold);
  opacity: 0;
  animation: statusPulse 2.2s ease-out infinite;
}

@keyframes statusPulse {
  0% {
    transform: scale(0.7);
    opacity: 0.85;
  }
  100% {
    transform: scale(1.9);
    opacity: 0;
  }
}

.status-meta-label {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.12em;
  color: var(--muted);
  text-transform: uppercase;
  white-space: nowrap;
}

.status-hero {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.status-time-big {
  font-family: var(--font-display);
  font-size: clamp(3rem, 4.4vw, 4.25rem);
  line-height: 0.94;
  letter-spacing: 0.025em;
  color: var(--chalk);
  font-variant-numeric: tabular-nums slashed-zero;
  white-space: nowrap;
}

.status-meta-lines {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.94rem;
  line-height: 1.45;
  color: var(--muted);
  font-variant-numeric: tabular-nums slashed-zero;
}

.status-next-gold {
  color: var(--gold);
  opacity: 0.92;
}

.status-next-gold strong {
  color: var(--gold);
}

.text-men {
  color: var(--men);
}

.text-women {
  color: var(--women);
}

.text-closed {
  color: var(--closed);
}

.status-footer {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.status-divider-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(255, 250, 250, 0.08);
}

.status-local-clock {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  font-family: var(--font-accent);
  font-size: 0.84rem;
  letter-spacing: 0.06em;
  color: var(--muted);
  font-variant-numeric: tabular-nums slashed-zero;
}

.status-days-meta {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.14em;
  color: var(--muted);
  text-transform: uppercase;
}

.status-location-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  align-self: flex-start;
  padding: 0.52rem 0.9rem;
  border-radius: 10px;
  background: rgba(255, 250, 250, 0.03);
  border: 1px solid rgba(255, 250, 250, 0.1);
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.11em;
  color: #d6cfc2;
  text-transform: uppercase;
}

.status-location-chip svg {
  color: var(--gold);
  flex-shrink: 0;
}

.chip-live-dot {
  position: absolute;
  top: -3px;
  inset-inline-end: -3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 0 0 8px rgba(255, 204, 3, 0.85);
}

/* Timeline Card internals */
.timeline-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
}

.timeline-title {
  font-family: var(--font-accent);
  font-size: 0.94rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--chalk);
  text-transform: uppercase;
}

.timeline-axis {
  display: grid;
  grid-template-columns: 8.6rem minmax(0, 1fr);
  gap: 0.85rem;
  padding: 0 0.72rem;
}

.axis-ticks {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-accent);
  font-size: 0.8rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums slashed-zero;
}

.timeline-rows {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.56rem;
}

.timeline-row {
  display: grid;
  grid-template-columns: 8.6rem minmax(0, 1fr);
  gap: 0.85rem;
  align-items: center;
  padding: 0.62rem 0.72rem;
  border-radius: 11px;
  background: rgba(255, 250, 250, 0.02);
  border: 1px solid rgba(255, 250, 250, 0.06);
  transition: border-color 0.25s ease, background 0.25s ease;
}

.timeline-row:hover {
  border-color: rgba(255, 250, 250, 0.14);
}

.timeline-row.is-today {
  border-color: rgba(255, 204, 3, 0.68);
  background: rgba(255, 204, 3, 0.045);
  box-shadow: 0 0 22px rgba(255, 204, 3, 0.12);
}

.row-day-cell {
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
  min-width: 0;
}

.row-day-primary {
  font-family: var(--font-accent);
  font-size: 0.9rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--chalk);
  text-transform: uppercase;
  line-height: 1.1;
}

.row-day-sub {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.row-day-secondary {
  font-size: 0.8rem;
  color: var(--muted);
  line-height: 1.1;
}

.today-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.42rem;
  border-radius: 999px;
  background: rgba(255, 204, 3, 0.16);
  border: 1px solid rgba(255, 204, 3, 0.52);
  font-family: var(--font-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold);
  line-height: 1.25;
  text-transform: uppercase;
}

.row-track {
  position: relative;
  height: 36px;
  border-radius: 999px;
  background: rgba(6, 5, 4, 0.9);
  overflow: hidden;
}

.closed-stripe-band {
  position: absolute;
  inset: 2px 0;
  border-radius: 999px;
  border: 1px solid rgba(224, 90, 101, 0.3);
  background: repeating-linear-gradient(
    -55deg,
    rgba(224, 90, 101, 0.28),
    rgba(224, 90, 101, 0.28) 7px,
    rgba(24, 15, 16, 0.9) 7px,
    rgba(24, 15, 16, 0.9) 14px
  );
  display: flex;
  align-items: center;
  padding-inline-start: 0.85rem;
}

.closed-stripe-label {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #ff8e97;
  text-transform: uppercase;
  white-space: nowrap;
}

.seg-bar {
  position: absolute;
  top: 3px;
  bottom: 3px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.35rem;
  overflow: hidden;
  transform-origin: left center;
  transform: scaleX(0);
  transition: transform 0.68s cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: calc(160ms + var(--seg-delay, 0ms));
}

.hours-redesign.is-in-view .seg-bar {
  transform: scaleX(1);
}

.seg-bar.is-men {
  background: var(--men);
  color: var(--men-ink);
  box-shadow: 0 2px 14px rgba(94, 179, 255, 0.25);
}

.seg-bar.is-women {
  background: var(--women);
  color: var(--women-ink);
  box-shadow: 0 2px 14px rgba(255, 138, 192, 0.25);
}

.seg-bar-label {
  font-family: var(--font-body);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
  font-variant-numeric: tabular-nums slashed-zero;
  opacity: 0;
  transition: opacity 0.3s ease;
  transition-delay: calc(440ms + var(--seg-delay, 0ms));
}

.hours-redesign.is-in-view .seg-bar-label {
  opacity: 1;
}

.row-now-marker {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: var(--chalk);
  box-shadow: 0 0 10px rgba(245, 242, 235, 0.9);
  pointer-events: none;
  z-index: 3;
  opacity: 0;
  transition: opacity 0.35s ease 0.7s;
}

.hours-redesign.is-in-view .row-now-marker {
  opacity: 1;
}

/* Bottom Actions Row */
.hours-actions-row {
  margin-top: 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  align-items: flex-start;
  justify-content: space-between;
}

.hours-special-note {
  font-size: 0.84rem;
  color: var(--muted);
  max-width: 52ch;
}

.hours-cta-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem;
}

.hours-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.72rem 1.35rem;
  border-radius: 999px;
  font-family: var(--font-accent);
  font-size: 0.86rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;
}

.hours-btn:hover {
  transform: translateY(-2px);
}

.hours-btn-gold {
  background: var(--gold);
  color: #120f05;
  border: 1px solid var(--gold);
  box-shadow: 0 8px 24px rgba(255, 204, 3, 0.24);
}

.hours-btn-gold:hover {
  background: var(--gold-hover);
}

.hours-btn-outline {
  background: transparent;
  color: var(--chalk);
  border: 1px solid rgba(255, 250, 250, 0.28);
}

.hours-btn-outline:hover {
  border-color: var(--gold);
  color: var(--gold);
}

/* Switch to Desktop Bento at 56em */
@media (min-width: 56em) {
  .mobile-only-controls,
  .mobile-day-list {
    display: none;
  }

  .hours-bento {
    display: grid;
    grid-template-columns: minmax(0, 0.76fr) minmax(0, 1.54fr);
    gap: 1.35rem;
    align-items: stretch;
  }

  .hours-actions-row {
    flex-direction: row;
    align-items: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hours-header,
  .hours-status-card,
  .hours-timeline-card,
  .seg-bar,
  .seg-bar-label,
  .p-seg,
  .row-now-marker {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }

  .status-pill.is-open .status-dot::after {
    animation: none;
  }
}
</style>
