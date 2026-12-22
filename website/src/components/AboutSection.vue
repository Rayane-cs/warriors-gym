<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { updateSpotlight, clearSpotlight } from '../composables/useInteractions.js'

const props = defineProps({
  lang: {
    type: String,
    default: 'en'
  },
  about: {
    type: Object,
    required: true
  },
  labels: {
    type: Object,
    required: true
  },
  studentMinPrice: {
    type: Number,
    default: 2200
  }
})

const sectionRef = ref(null)
const isInView = ref(false)
const progress = ref(0)
let observer = null
let rafId = null

function startCounters() {
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (reduced) {
    progress.value = 1
    return
  }

  const duration = 950
  const start = performance.now()
  function tick(now) {
    const t = Math.min(1, (now - start) / duration)
    progress.value = 1 - Math.pow(1 - t, 3)
    if (t < 1) {
      rafId = window.requestAnimationFrame(tick)
    } else {
      progress.value = 1
      rafId = null
    }
  }
  rafId = window.requestAnimationFrame(tick)
}

const studentDisplay = computed(() => Math.round((props.studentMinPrice || 2200) * progress.value).toLocaleString('en-US'))
const distanceDisplay = computed(() => Math.round(1 * progress.value))
const ratingDisplay = computed(() => (4.4 * progress.value).toFixed(1))

const copy = computed(() => {
  if (props.lang === 'fr') {
    return {
      pillCardio: 'CARDIO',
      pillStrength: 'MUSCULATION',
      photoTitle: 'FORCE & CARDIO SOUS UN MÊME TOIT',
      photoSub: 'Développez votre force, votre cardio et votre régularité.',
      photoAlt: 'Salle de musculation et espace turf Warriors Gym à Ouled Fares',
      sessionsKicker: 'CRÉNEAUX SÉPARÉS',
      sessionsTitle: 'SÉANCES HOMMES & FEMMES',
      sessionsBody:
        'Des créneaux dédiés pour que chacun s’entraîne confortablement. Femmes 7j/7, hommes 6j/7 (fermé le vendredi).',
      men: 'HOMMES',
      women: 'FEMMES',
      fullSchedule: 'VOIR LE PLANNING COMPLET',
      studentKicker: 'TARIF ÉTUDIANT',
      studentSub: 'par mois, 8 séances. Apportez votre carte étudiante.',
      seePricing: 'VOIR LES TARIFS',
      locKicker: 'LOCALISATION',
      locSub: 'de l’Université Hassiba Benbouali (UHBC), Ouled Fares.',
      ratingKicker: 'NOTE PUBLIQUE',
      ratingSub: 'Basé sur 9 avis'
    }
  }
  if (props.lang === 'ar') {
    return {
      pillCardio: 'كارديو',
      pillStrength: 'كمال الأجسام',
      photoTitle: 'القوة والكارديو تحت سقف واحد',
      photoSub: 'ابنِ عضلاتك، حسّن لياقتك وحافظ على استمراريتك.',
      photoAlt: 'قاعة التدريب ومضمار العشب في ووريورز جيم أولاد فارس',
      sessionsKicker: 'حصص منفصلة',
      sessionsTitle: 'حصص مخصصة للرجال والنساء',
      sessionsBody:
        'أوقات منفصلة ليتدرب الجميع براحة تامة. النساء 7 أيام في الأسبوع، والرجال 6 أيام (مغلق يوم الجمعة).',
      men: 'رجال',
      women: 'نساء',
      fullSchedule: 'عرض الجدول الكامل',
      studentKicker: 'أسعار الطلبة',
      studentSub: 'شهرياً، 8 حصص. أحضر بطاقة الطالب.',
      seePricing: 'عرض الأسعار',
      locKicker: 'الموقع',
      locSub: 'عن جامعة حسيبة بن بوعلي (UHBC)، أولاد فارس.',
      ratingKicker: 'التقييم العام',
      ratingSub: 'بناءً على 9 تقييمات'
    }
  }
  return {
    pillCardio: 'CARDIO',
    pillStrength: 'MUSCULATION',
    photoTitle: 'STRENGTH & CARDIO UNDER ONE ROOF',
    photoSub: 'Build muscle, improve your cardio and stay consistent.',
    photoAlt: 'Warriors Gym training floor and turf zone in Ouled Fares, Chlef',
    sessionsKicker: 'SEPARATE SESSIONS',
    sessionsTitle: 'MEN’S AND WOMEN’S SESSIONS',
    sessionsBody:
      'Dedicated time slots so everyone trains comfortably. Women train 7 days a week, men 6 (closed on Friday).',
    men: 'MEN',
    women: 'WOMEN',
    fullSchedule: 'SEE FULL SCHEDULE',
    studentKicker: 'STUDENT RATES',
    studentSub: 'per month, 8 sessions. Bring your student card.',
    seePricing: 'SEE PRICING',
    locKicker: 'LOCATION',
    locSub: 'from Hassiba Benbouali University (UHBC), Ouled Fares.',
    ratingKicker: 'PUBLIC RATING',
    ratingSub: 'Based on 9 reviews'
  }
})

// 06:00 → 24:00 (18h track) Sat/Sun/Tue/Wed example pattern bar
const miniSegments = [
  { type: 'men', left: ((7 - 6) / 18) * 100, width: ((11.5 - 7) / 18) * 100, delay: 220 },
  { type: 'women', left: ((12 - 6) / 18) * 100, width: ((16.5 - 12) / 18) * 100, delay: 320 },
  { type: 'men', left: ((16.5 - 6) / 18) * 100, width: ((23.5 - 16.5) / 18) * 100, delay: 420 }
]

onMounted(() => {
  const el = sectionRef.value
  if (!el || !('IntersectionObserver' in window)) {
    isInView.value = true
    startCounters()
    return
  }
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          isInView.value = true
          startCounters()
          observer.disconnect()
          break
        }
      }
    },
    { threshold: 0.14, rootMargin: '0px 0px -24px 0px' }
  )
  observer.observe(el)
})

onBeforeUnmount(() => {
  if (observer) observer.disconnect()
  if (rafId !== null) window.cancelAnimationFrame(rafId)
})
</script>

<template>
  <div ref="sectionRef" class="about-hybrid" :class="{ 'is-in-view': isInView }">
    <!-- Editorial header (from current design) -->
    <div class="about-head">
      <div class="about-head-main">
        <div class="about-kicker">
          <span class="about-kicker-bar" aria-hidden="true"></span>
          <span>{{ about.kicker }}</span>
        </div>
        <h2 class="about-title">{{ about.title }}</h2>
      </div>
      <p class="about-lead">{{ about.subAfter }}</p>
    </div>

    <!-- Row 1: Photo Feature + Separate Sessions Card -->
    <div class="about-bento-top">
      <article
        class="bento-card photo-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <img
          class="photo-bg"
          :src="'/images/about-floor-1024.webp'"
          :srcset="'/images/about-floor-640.webp 640w, /images/about-floor-1024.webp 1024w'"
          sizes="(min-width: 56em) 52vw, 100vw"
          width="1024"
          height="576"
          :alt="copy.photoAlt"
          loading="lazy"
          decoding="async"
        />
        <div class="photo-scrim" aria-hidden="true"></div>

        <div class="photo-content">
          <div class="photo-pills">
            <span class="gold-pill">{{ copy.pillCardio }}</span>
            <span class="gold-pill">{{ copy.pillStrength }}</span>
          </div>
          <h3 class="photo-title">{{ copy.photoTitle }}</h3>
          <p class="photo-sub">{{ copy.photoSub }}</p>
        </div>
      </article>

      <article
        class="bento-card sessions-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="sessions-copy">
          <div class="card-kicker">{{ copy.sessionsKicker }}</div>
          <h3 class="sessions-title">{{ copy.sessionsTitle }}</h3>
          <p class="sessions-body">{{ copy.sessionsBody }}</p>
        </div>

        <div class="sessions-visual">
          <div class="mini-timeline-track" dir="ltr" aria-hidden="true">
            <span
              v-for="seg in miniSegments"
              :key="seg.left"
              class="mini-seg"
              :class="seg.type === 'men' ? 'is-men' : 'is-women'"
              :style="{
                left: `${seg.left}%`,
                width: `${seg.width}%`,
                '--seg-delay': `${seg.delay}ms`
              }"
            ></span>
          </div>

          <div class="mini-axis" dir="ltr" aria-hidden="true">
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>

          <div class="sessions-foot">
            <div class="mini-legend">
              <span><i class="dot-men"></i>{{ copy.men }}</span>
              <span><i class="dot-women"></i>{{ copy.women }}</span>
            </div>
            <a href="#horaires" class="bento-link">{{ copy.fullSchedule }}</a>
          </div>
        </div>
      </article>
    </div>

    <!-- Row 2: 3 Stat Cards (Student Rates, Location, Public Rating) -->
    <div class="about-bento-bottom">
      <article
        class="bento-card stat-card stat-student spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="stat-icon-box" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
            <path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5" />
          </svg>
        </div>

        <div class="card-kicker-muted">{{ copy.studentKicker }}</div>
        <div class="stat-big-num" dir="ltr">{{ studentDisplay }}<span>DA</span></div>
        <p class="stat-desc">{{ copy.studentSub }}</p>
        <a href="#tarifs" class="bento-link stat-link">{{ copy.seePricing }}</a>
      </article>

      <article
        class="bento-card stat-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="stat-icon-box" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        </div>

        <div class="card-kicker-muted">{{ copy.locKicker }}</div>
        <div class="stat-big-num stat-num-chalk" dir="ltr">~{{ distanceDisplay }}<span>km</span></div>
        <p class="stat-desc">{{ copy.locSub }}</p>
      </article>

      <article
        class="bento-card stat-card spotlight-card"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <div class="stat-icon-box" aria-hidden="true">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </div>

        <div class="card-kicker-muted">{{ copy.ratingKicker }}</div>
        <div class="stat-big-num" dir="ltr">{{ ratingDisplay }}<span class="unit-muted">/5</span></div>

        <div class="stars-row" aria-label="4.4 out of 5 stars">
          <svg v-for="n in 4" :key="n" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        </div>

        <p class="stat-desc">{{ copy.ratingSub }}</p>
      </article>
    </div>
  </div>
</template>

<style scoped>
.about-hybrid {
  --men: #5eb3ff;
  --women: #ff8ac0;
  position: relative;
  isolation: isolate;
}

/* Asymmetric Editorial Header */
.about-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
  align-items: end;
  margin-bottom: 1.85rem;
  opacity: 0;
  transform: translate3d(0, 18px, 0);
  transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.about-hybrid.is-in-view .about-head {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.about-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.45rem;
}

.about-kicker-bar {
  width: 22px;
  height: 2px;
  background: var(--gold);
}

.about-title {
  font-family: var(--font-display);
  font-size: clamp(2.55rem, 6vw, 4.25rem);
  font-weight: 400;
  letter-spacing: 0.025em;
  line-height: 0.94;
  color: var(--chalk);
  text-transform: uppercase;
  max-width: 15ch;
}

.about-lead {
  font-size: 0.95rem;
  line-height: 1.58;
  color: var(--muted);
  max-width: 44ch;
}

/* Shared Bento Card Surface */
.bento-card {
  position: relative;
  border-radius: 16px;
  background: linear-gradient(165deg, rgba(22, 19, 15, 0.96) 0%, rgba(16, 14, 11, 0.98) 65%, rgba(11, 10, 8, 1) 100%);
  border: 1px solid rgba(255, 250, 250, 0.09);
  overflow: hidden;
  opacity: 0;
  transform: translate3d(0, 22px, 0);
  transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.65s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.25s ease;
}

.about-hybrid.is-in-view .bento-card {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.bento-card:hover {
  border-color: rgba(255, 204, 3, 0.32);
}

/* Row 1: Photo Feature + Separate Sessions */
.about-bento-top {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
  margin-bottom: 1rem;
}

.photo-card {
  min-height: 280px;
  background: #0c0a08;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 1.4rem;
  transition-delay: 80ms;
}

.photo-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 42%;
  transform: scale(1.01);
  transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
}

.photo-card:hover .photo-bg {
  transform: scale(1.055);
}

.photo-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to top,
    rgba(7, 6, 4, 0.94) 0%,
    rgba(7, 6, 4, 0.68) 42%,
    rgba(7, 6, 4, 0.16) 76%,
    rgba(7, 6, 4, 0.28) 100%
  );
  pointer-events: none;
}

.photo-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.photo-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.gold-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.22rem 0.62rem;
  border-radius: 999px;
  background: var(--gold);
  color: #120f05;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}

.photo-title {
  font-family: var(--font-display);
  font-size: clamp(1.75rem, 3.2vw, 2.35rem);
  font-weight: 400;
  letter-spacing: 0.025em;
  line-height: 1;
  color: var(--chalk);
  text-transform: uppercase;
}

.photo-sub {
  font-size: 0.9rem;
  line-height: 1.45;
  color: #dcd6ca;
  max-width: 44ch;
}

/* Separate Sessions Card */
.sessions-card {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.5rem;
  transition-delay: 150ms;
}

.card-kicker {
  font-family: var(--font-accent);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--gold);
  text-transform: uppercase;
  margin-bottom: 0.3rem;
}

.sessions-title {
  font-family: var(--font-display);
  font-size: clamp(1.8rem, 3.2vw, 2.3rem);
  font-weight: 400;
  letter-spacing: 0.025em;
  line-height: 1;
  color: var(--chalk);
  text-transform: uppercase;
  margin-bottom: 0.55rem;
}

.sessions-body {
  font-size: 0.9rem;
  line-height: 1.52;
  color: var(--muted);
}

.sessions-visual {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.mini-timeline-track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 250, 250, 0.06);
  overflow: hidden;
}

.mini-seg {
  position: absolute;
  top: 0;
  bottom: 0;
  border-radius: 999px;
  transform-origin: left center;
  transform: scaleX(0);
  transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--seg-delay, 250ms);
}

.about-hybrid.is-in-view .mini-seg {
  transform: scaleX(1);
}

.mini-seg.is-men {
  background: var(--men);
}

.mini-seg.is-women {
  background: var(--women);
}

.mini-axis {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-accent);
  font-size: 0.74rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums slashed-zero;
}

.sessions-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  margin-top: 0.35rem;
}

.mini-legend {
  display: inline-flex;
  align-items: center;
  gap: 0.85rem;
  font-family: var(--font-accent);
  font-size: 0.76rem;
  letter-spacing: 0.1em;
  color: var(--chalk);
  text-transform: uppercase;
}

.mini-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.dot-men,
.dot-women {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.dot-men {
  background: var(--men);
}

.dot-women {
  background: var(--women);
}

.bento-link {
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--gold);
  text-transform: uppercase;
  text-decoration: none;
  white-space: nowrap;
  transition: opacity 0.2s ease;
}

.bento-link:hover {
  text-decoration: underline;
  opacity: 0.9;
}

/* Row 2: 3 Stat Cards (mobile: 1 full-width + 2 side-by-side) */
.about-bento-bottom {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
}

.stat-card {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  transition-delay: 220ms;
}

.stat-student {
  grid-column: 1 / -1;
}

.stat-icon-box {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid rgba(255, 204, 3, 0.36);
  background: rgba(255, 204, 3, 0.08);
  color: var(--gold);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.35rem;
}

.card-kicker-muted {
  font-family: var(--font-accent);
  font-size: 0.76rem;
  letter-spacing: 0.12em;
  color: var(--muted);
  text-transform: uppercase;
}

.stat-big-num {
  font-family: var(--font-display);
  font-size: clamp(2.3rem, 4.4vw, 3.35rem);
  line-height: 0.94;
  letter-spacing: 0.02em;
  color: var(--gold);
  font-variant-numeric: tabular-nums slashed-zero;
}

.stat-num-chalk {
  color: var(--chalk);
}

.stat-big-num span {
  font-size: 0.45em;
  color: var(--chalk);
  margin-inline-start: 0.15rem;
  letter-spacing: 0.04em;
}

.stat-big-num .unit-muted {
  color: var(--muted);
}

.stars-row {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  color: var(--gold);
  margin: 0.12rem 0;
}

.stat-desc {
  font-size: 0.84rem;
  line-height: 1.45;
  color: var(--muted);
}

.stat-link {
  margin-top: auto;
  padding-top: 0.4rem;
}

/* Desktop proportions matching Identity - desktop */
@media (min-width: 56em) {
  .about-head {
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 0.85fr);
    gap: 2.25rem;
    margin-bottom: 2.25rem;
  }

  .about-bento-top {
    grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
    gap: 1.15rem;
    margin-bottom: 1.15rem;
  }

  .photo-card {
    min-height: 310px;
    padding: 1.65rem;
  }

  .sessions-card {
    padding: 1.65rem;
  }

  .about-bento-bottom {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.15rem;
  }

  .stat-student {
    grid-column: auto;
  }

  .stat-card {
    padding: 1.45rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .about-head,
  .bento-card,
  .mini-seg {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
</style>
