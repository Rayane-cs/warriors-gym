<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { updateSpotlight, clearSpotlight } from '../composables/useInteractions.js'

const props = defineProps({
  lang: {
    type: String,
    default: 'en'
  },
  phoneHref: {
    type: String,
    default: 'tel:+213559383787'
  },
  whatsappHref: {
    type: String,
    default: ''
  },
  plans: {
    type: Array,
    default: null
  },
  registrationFee: {
    type: Number,
    default: 500
  }
})

const PLANS = [
  {
    id: '8',
    sessions: 8,
    standard: 2500,
    student: 2200,
    save: '300',
    perSession: 275,
    bestValue: false
  },
  {
    id: '12',
    sessions: 12,
    standard: 3000,
    student: 2600,
    save: '400',
    perSession: 217,
    bestValue: false
  },
  {
    id: '16',
    sessions: 16,
    standard: 3500,
    student: 3000,
    save: '500',
    perSession: 188,
    bestValue: true
  }
]

const sectionRef = ref(null)
const isInView = ref(false)
// Progress 0 → 1 for eased counting numbers on big prices & session counts
const countProgress = ref(0)
let viewObserver = null
let countRafId = null

function startCountAnimation() {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (prefersReduced) {
    countProgress.value = 1
    return
  }

  const duration = 950
  const start = performance.now()

  function tick(now) {
    const t = Math.min(1, (now - start) / duration)
    // Cubic ease-out for crisp deceleration onto exact figures
    countProgress.value = 1 - Math.pow(1 - t, 3)
    if (t < 1) {
      countRafId = window.requestAnimationFrame(tick)
    } else {
      countProgress.value = 1
      countRafId = null
    }
  }

  countRafId = window.requestAnimationFrame(tick)
}

function formatNum(value) {
  return Math.round(value).toLocaleString('en-US')
}

const activePlans = computed(() => {
  const source = Array.isArray(props.plans) && props.plans.length ? props.plans : PLANS
  return source.map((plan) => {
    const standard = Number(plan.standard) || 0
    const student = Number(plan.student) || 0
    const sessions = Number(plan.sessions) || 1
    const save = Math.max(0, standard - student)
    return {
      id: plan.id || String(sessions),
      sessions,
      standard,
      student,
      save: String(save),
      perSession: Math.round(student / sessions),
      bestValue: Boolean(plan.bestValue)
    }
  })
})

const feeText = computed(() => formatNum(props.registrationFee ?? 500))

const animatedPlans = computed(() => {
  const p = countProgress.value
  return activePlans.value.map((plan) => ({
    ...plan,
    sessionsDisplay: Math.round(plan.sessions * p),
    standardDisplay: `${formatNum(plan.standard * p)} DA`,
    studentDisplay: formatNum(plan.student * p),
    perSessionDisplay: formatNum(plan.perSession * p)
  }))
})

const copy = computed(() => {
  if (props.lang === 'fr') {
    return {
      kicker: 'ABONNEMENTS',
      title: 'FORMULES & TARIFS',
      sub: 'Choisissez votre nombre de séances par mois. Les étudiants bénéficient d’un tarif réduit sur présentation de leur carte étudiante.',
      studentOffer: 'OFFRE ÉTUDIANT',
      sessionsLabel: 'SÉANCES\nPAR MOIS',
      standard: 'STANDARD',
      student: 'ÉTUDIANT',
      savePrefix: 'ÉCO',
      perSessionSuffix: 'DA / séance',
      bestValue: 'MEILLEUR CHOIX',
      regFee: `+ ${feeText.value} DA de frais d’inscription`,
      regFeeMobile: `+ ${feeText.value} DA de frais d’inscription par formule`,
      bannerTitle: 'ÉTUDIANT ? APPORTEZ VOTRE CARTE',
      bannerBody:
        'Une carte étudiante valide est requise lors de l’inscription. Présentez-la à l’accueil pour bénéficier du tarif étudiant ; sans elle, le tarif standard s’applique.',
      steps: [
        'Choisissez une formule',
        'Apportez votre carte étudiante',
        'Inscrivez-vous à l’accueil'
      ],
      pricesNote: 'Tous les prix sont en DZD.',
      whatsappCta: 'DISCUTER SUR WHATSAPP',
      callCta: 'APPELER'
    }
  }
  if (props.lang === 'ar') {
    return {
      kicker: 'الاشتراكات',
      title: 'العروض والأسعار',
      sub: 'اختر عدد الحصص التي تتدرب فيها شهرياً. يحصل الطلبة على سعر مخفّض عند إحضار بطاقة الطالب.',
      studentOffer: 'عرض الطلبة',
      sessionsLabel: 'حصة\nشهرياً',
      standard: 'عادي',
      student: 'طالب',
      savePrefix: 'وفر',
      perSessionSuffix: 'دج / حصة',
      bestValue: 'أفضل قيمة',
      regFee: `+ ${feeText.value} دج حقوق التسجيل`,
      regFeeMobile: `+ ${feeText.value} دج حقوق التسجيل لكل عرض`,
      bannerTitle: 'طالب؟ أحضر بطاقة الطالب',
      bannerBody:
        'يُشترط تقديم بطاقة طالب سارية المفعول عند التسجيل في الاستقبال للاستفادة من سعر الطلبة، وإلا يُطبَّق السعر العادي.',
      steps: [
        'اختر العرض المناسب',
        'أحضر بطاقة الطالب',
        'سجّل مباشرة في الاستقبال'
      ],
      pricesNote: 'جميع الأسعار بالدينار الجزائري (DZD).',
      whatsappCta: 'تواصل عبر واتساب',
      callCta: 'اتصل الآن'
    }
  }
  return {
    kicker: 'MEMBERSHIPS',
    title: 'PLANS & PRICING',
    sub: 'Choose how many sessions you train per month. Students get a reduced rate: just bring your student card.',
    studentOffer: 'STUDENT OFFER',
    sessionsLabel: 'SESSIONS\nPER MONTH',
    standard: 'STANDARD',
    student: 'STUDENT',
    savePrefix: 'SAVE',
    perSessionSuffix: 'DA / session',
    bestValue: 'BEST VALUE',
    regFee: `+ ${feeText.value} DA registration fee`,
    regFeeMobile: `+ ${feeText.value} DA registration fee on each plan`,
    bannerTitle: 'STUDENT? BRING YOUR STUDENT CARD',
    bannerBody:
      'A valid student card is required when you subscribe. Show it at the front desk to get student prices; without it, standard prices apply.',
    steps: [
      'Choose a plan',
      'Bring your student card',
      'Subscribe at the front desk'
    ],
    pricesNote: 'All prices in DZD.',
    whatsappCta: 'CHAT ON WHATSAPP',
    callCta: 'CALL NOW'
  }
})

const contactHref = computed(() => props.whatsappHref || props.phoneHref)
const isExternalContact = computed(() => Boolean(props.whatsappHref))

onMounted(() => {
  const el = sectionRef.value
  if (!el || !('IntersectionObserver' in window)) {
    isInView.value = true
    startCountAnimation()
    return
  }
  viewObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          isInView.value = true
          startCountAnimation()
          viewObserver.disconnect()
          break
        }
      }
    },
    { threshold: 0.14, rootMargin: '0px 0px -30px 0px' }
  )
  viewObserver.observe(el)
})

onBeforeUnmount(() => {
  if (viewObserver) viewObserver.disconnect()
  if (countRafId !== null) window.cancelAnimationFrame(countRafId)
})
</script>

<template>
  <div ref="sectionRef" class="pricing-redesign" :class="{ 'is-in-view': isInView }">
    <div class="pricing-head">
      <div class="pricing-head-copy">
        <div class="pricing-kicker">{{ copy.kicker }}</div>
        <h2 class="pricing-title">{{ copy.title }}</h2>
        <p class="pricing-sub">{{ copy.sub }}</p>
      </div>

      <span class="student-offer-pill">
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5" />
        </svg>
        <span>{{ copy.studentOffer }}</span>
      </span>
    </div>

    <!-- Responsive Plan Cards (no Subscribe buttons; badge sits unclipped above border) -->
    <div class="pricing-grid">
      <article
        v-for="(plan, idx) in animatedPlans"
        :key="plan.id"
        class="pricing-card"
        :class="{ 'is-best': plan.bestValue }"
        :style="{ '--card-delay': `${idx * 85}ms` }"
        @mousemove="updateSpotlight"
        @mouseleave="clearSpotlight"
      >
        <span v-if="plan.bestValue" class="best-value-badge">{{ copy.bestValue }}</span>

        <div class="pricing-card-surface spotlight-card">
          <div class="plan-sessions-row">
            <span class="plan-sessions-num">{{ plan.sessionsDisplay }}</span>
            <span class="plan-sessions-label">{{ copy.sessionsLabel }}</span>
          </div>

          <div class="plan-standard-row">
            <span class="plan-standard-label">{{ copy.standard }}</span>
            <span class="plan-standard-price" dir="ltr">{{ plan.standardDisplay }}</span>
          </div>

          <div class="plan-student-box">
            <div class="student-box-top">
              <span class="student-box-label">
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
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5" />
                </svg>
                <span>{{ copy.student }}</span>
              </span>
              <span class="save-badge" dir="ltr">{{ copy.savePrefix }} {{ plan.save }} DA</span>
            </div>

            <div class="student-box-bottom">
              <div class="student-price" dir="ltr">
                <span class="student-price-num">{{ plan.studentDisplay }}</span>
                <span class="student-price-cur">DA</span>
              </div>
              <div class="student-sub-lines">
                <span class="mobile-standard-inline" dir="ltr">{{ copy.standard }} {{ plan.standardDisplay }}</span>
                <span class="student-per-session" dir="ltr">≈ {{ plan.perSessionDisplay }} {{ copy.perSessionSuffix }}</span>
              </div>
            </div>
          </div>

          <p class="plan-reg-fee">{{ copy.regFee }}</p>
        </div>
      </article>
    </div>

    <p class="mobile-reg-note">{{ copy.regFeeMobile }}</p>

    <!-- Student Card Info Banner -->
    <div
      class="student-banner spotlight-card"
      @mousemove="updateSpotlight"
      @mouseleave="clearSpotlight"
    >
      <div class="banner-intro">
        <div class="banner-icon-box" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <circle cx="8" cy="12" r="2" />
            <path d="M13 10h5" />
            <path d="M13 14h4" />
          </svg>
        </div>

        <div class="banner-copy">
          <h3 class="banner-title">{{ copy.bannerTitle }}</h3>
          <p class="banner-body">{{ copy.bannerBody }}</p>
        </div>
      </div>

      <ol class="banner-steps">
        <li v-for="(step, idx) in copy.steps" :key="step">
          <span class="step-num">{{ idx + 1 }}</span>
          <span>{{ step }}</span>
        </li>
      </ol>
    </div>

    <!-- Bottom Footer Row -->
    <div class="pricing-footer-row">
      <p class="prices-note">{{ copy.pricesNote }}</p>
      <div class="pricing-footer-actions">
        <a
          :href="contactHref"
          :target="isExternalContact ? '_blank' : undefined"
          :rel="isExternalContact ? 'noopener noreferrer' : undefined"
          class="pricing-action-link"
        >
          {{ isExternalContact ? copy.whatsappCta : copy.callCta }}
        </a>
        <a :href="phoneHref" class="pricing-mobile-call-btn">
          {{ copy.callCta }}
        </a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pricing-redesign {
  position: relative;
  isolation: isolate;
}

.pricing-head {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.85rem;
  opacity: 0;
  transform: translate3d(0, 18px, 0);
  transition: opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}

.pricing-redesign.is-in-view .pricing-head {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.pricing-kicker {
  font-family: var(--font-accent);
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.28rem;
}

.pricing-title {
  font-family: var(--font-display);
  font-size: clamp(2.5rem, 6vw, 4.1rem);
  font-weight: 400;
  letter-spacing: 0.03em;
  line-height: 0.95;
  color: var(--chalk);
  text-transform: uppercase;
}

.pricing-sub {
  margin-top: 0.6rem;
  max-width: 48ch;
  font-size: 0.94rem;
  line-height: 1.5;
  color: var(--muted);
}

.student-offer-pill {
  display: none;
  align-items: center;
  gap: 0.5rem;
  align-self: flex-end;
  padding: 0.48rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 204, 3, 0.45);
  background: rgba(255, 204, 3, 0.08);
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: var(--gold);
  text-transform: uppercase;
  white-space: nowrap;
}

/* Mobile-first compact horizontal cards */
.pricing-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.05rem;
  padding-top: 0.5rem;
}

/* Outer wrapper has overflow: visible so BEST VALUE badge is never clipped */
.pricing-card {
  position: relative;
  overflow: visible;
  opacity: 0;
  transform: translate3d(0, 22px, 0);
  transition: opacity 0.62s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.62s cubic-bezier(0.22, 1, 0.36, 1);
  transition-delay: var(--card-delay, 0ms);
}

.pricing-redesign.is-in-view .pricing-card {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

/* Inner surface owns rounded border + clipped spotlight glow */
.pricing-card-surface {
  position: relative;
  height: 100%;
  display: grid;
  grid-template-columns: 5.1rem minmax(0, 1fr);
  gap: 0.9rem;
  align-items: center;
  border-radius: 14px;
  background: linear-gradient(165deg, rgba(22, 19, 15, 0.96) 0%, rgba(16, 14, 11, 0.98) 65%, rgba(11, 10, 8, 1) 100%);
  border: 1px solid rgba(255, 250, 250, 0.09);
  padding: 1.05rem 1.05rem;
  overflow: hidden;
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.pricing-card.is-best .pricing-card-surface {
  border-color: rgba(255, 204, 3, 0.72);
  box-shadow: 0 0 32px rgba(255, 204, 3, 0.14);
}

.pricing-card:hover .pricing-card-surface {
  border-color: rgba(255, 204, 3, 0.42);
}

.pricing-card.is-best:hover .pricing-card-surface {
  border-color: var(--gold);
}

.best-value-badge {
  position: absolute;
  top: -12px;
  inset-inline-end: 1.15rem;
  z-index: 4;
  padding: 0.24rem 0.72rem;
  border-radius: 999px;
  background: var(--gold);
  color: #120f05;
  font-family: var(--font-accent);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  line-height: 1.2;
  text-transform: uppercase;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(255, 204, 3, 0.3);
  opacity: 0;
  transform: scale(0.85) translateY(6px);
  transition: opacity 0.45s ease 0.38s,
    transform 0.52s cubic-bezier(0.34, 1.56, 0.64, 1) 0.38s;
}

.pricing-redesign.is-in-view .best-value-badge {
  opacity: 1;
  transform: scale(1) translateY(0);
}

.plan-sessions-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.25rem;
}

.plan-sessions-num {
  font-family: var(--font-display);
  font-size: 3.1rem;
  line-height: 0.88;
  color: var(--chalk);
  font-variant-numeric: tabular-nums;
}

.plan-sessions-label {
  font-family: var(--font-accent);
  font-size: 0.74rem;
  line-height: 1.15;
  letter-spacing: 0.08em;
  color: var(--muted);
  text-transform: uppercase;
  white-space: pre-line;
}

.plan-standard-row {
  display: none;
}

.plan-student-box {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.student-box-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.45rem;
}

.student-box-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: var(--font-accent);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--gold);
  text-transform: uppercase;
}

.save-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.16rem 0.56rem;
  border-radius: 999px;
  background: var(--gold);
  color: #120f05;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
  opacity: 0;
  transform: scale(0.88);
  transition: opacity 0.4s ease 0.35s,
    transform 0.48s cubic-bezier(0.34, 1.56, 0.64, 1) 0.35s;
}

.pricing-redesign.is-in-view .save-badge {
  opacity: 1;
  transform: scale(1);
}

.student-box-bottom {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
}

.student-price {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  font-family: var(--font-display);
  color: var(--gold);
  font-variant-numeric: tabular-nums slashed-zero;
}

.student-price-num {
  font-size: 2.35rem;
  line-height: 0.94;
  letter-spacing: 0.02em;
}

.student-price-cur {
  font-size: 1.15rem;
  letter-spacing: 0.04em;
}

.student-sub-lines {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.8rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums slashed-zero;
}

.plan-reg-fee {
  display: none;
}

.mobile-reg-note {
  margin-top: 0.75rem;
  font-size: 0.82rem;
  color: var(--muted);
}

/* Student Card Banner */
.student-banner {
  margin-top: 1.3rem;
  border-radius: 14px;
  border: 1px solid rgba(255, 204, 3, 0.34);
  background: linear-gradient(165deg, rgba(28, 23, 12, 0.92), rgba(16, 14, 10, 0.98));
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  opacity: 0;
  transform: translate3d(0, 18px, 0);
  transition: opacity 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.22s,
    transform 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.22s;
}

.pricing-redesign.is-in-view .student-banner {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.banner-intro {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.banner-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: var(--gold);
  color: #120f05;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.banner-title {
  font-family: var(--font-display);
  font-size: 1.55rem;
  font-weight: 400;
  letter-spacing: 0.03em;
  line-height: 1.05;
  color: var(--chalk);
  text-transform: uppercase;
}

.banner-body {
  margin-top: 0.35rem;
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--muted);
  max-width: 54ch;
}

.banner-steps {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.62rem;
}

.banner-steps li {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--chalk);
}

.step-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--gold);
  color: #120f05;
  font-family: var(--font-accent);
  font-size: 0.82rem;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Footer row */
.pricing-footer-row {
  margin-top: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  align-items: stretch;
}

.prices-note {
  font-size: 0.82rem;
  color: var(--muted);
}

.pricing-footer-actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.pricing-action-link {
  display: none;
  align-items: center;
  justify-content: center;
  font-family: var(--font-accent);
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--gold);
  text-transform: uppercase;
  text-decoration: none;
}

.pricing-action-link:hover {
  text-decoration: underline;
}

.pricing-mobile-call-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.82rem 1.4rem;
  border-radius: 999px;
  background: var(--gold);
  color: #120f05;
  font-family: var(--font-accent);
  font-size: 0.92rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  text-decoration: none;
  box-shadow: 0 8px 24px rgba(255, 204, 3, 0.24);
}

/* Desktop layout matching reference mockup */
@media (min-width: 52em) {
  .pricing-head {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
  }

  .student-offer-pill {
    display: inline-flex;
  }

  .pricing-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem;
    align-items: stretch;
  }

  .pricing-card-surface {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 1.15rem;
    padding: 1.7rem 1.45rem 1.5rem;
  }

  .plan-sessions-row {
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    text-align: start;
    gap: 0.75rem;
  }

  .plan-sessions-num {
    font-size: 4rem;
  }

  .plan-sessions-label {
    font-size: 0.8rem;
  }

  .plan-standard-row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding-top: 0.95rem;
    border-top: 1px solid rgba(255, 250, 250, 0.08);
  }

  .plan-standard-label {
    font-family: var(--font-accent);
    font-size: 0.8rem;
    letter-spacing: 0.12em;
    color: var(--muted);
    text-transform: uppercase;
  }

  .plan-standard-price {
    font-family: var(--font-display);
    font-size: 1.65rem;
    letter-spacing: 0.02em;
    color: var(--chalk);
    font-variant-numeric: tabular-nums slashed-zero;
  }

  .plan-student-box {
    border-radius: 12px;
    border: 1px solid rgba(255, 204, 3, 0.36);
    background: rgba(255, 204, 3, 0.055);
    padding: 0.9rem 1rem;
    gap: 0.55rem;
  }

  .student-box-bottom {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .student-price-num {
    font-size: 2.55rem;
  }

  .mobile-standard-inline {
    display: none;
  }

  .plan-reg-fee {
    display: block;
    font-size: 0.82rem;
    color: var(--muted);
    margin-top: auto;
  }

  .mobile-reg-note,
  .pricing-mobile-call-btn {
    display: none;
  }

  .pricing-action-link {
    display: inline-flex;
  }

  .student-banner {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    padding: 1.45rem 1.8rem;
    gap: 2rem;
  }

  .banner-intro {
    flex-direction: row;
    align-items: center;
    gap: 1.1rem;
  }

  .banner-steps {
    min-width: 16rem;
    flex-shrink: 0;
  }

  .pricing-footer-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .pricing-footer-actions {
    flex-direction: row;
    align-items: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pricing-head,
  .pricing-card,
  .best-value-badge,
  .save-badge,
  .student-banner {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
</style>
