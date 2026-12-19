<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent } from 'vue'
import { gymInfo } from './data/gymInfo.js'
import { SUPPORTED_LANGS, translations } from './data/translations.js'
import {
  useAnimatedCounter,
  updateSpotlight,
  clearSpotlight,
  onMagneticMove,
  onMagneticLeave
} from './composables/useInteractions.js'
import LogoLoader from './components/LogoLoader.vue'
import CustomCursor from './components/CustomCursor.vue'

// Lazy-load below-the-fold sections off the critical hero path
const VideoSection = defineAsyncComponent(() => import('./components/VideoSection.vue'))
const HoursSection = defineAsyncComponent(() => import('./components/HoursSection.vue'))
const SiteFooter = defineAsyncComponent(() => import('./components/SiteFooter.vue'))

// On-demand mount gate so HoursSection chunk fetches only when scrolled near or clicked
const hoursSectionRef = ref(null)
const hoursSectionReady = ref(false)
let hoursObserver = null

// Exact unmodified transparent Warriors Gym logo
const logoLoaded = ref(true)
const logoSrc = '/images/warriors-logo-transparent.png'

// Multi-language state with slide direction tracking (EN default, persisted in localStorage)
const STORAGE_KEY = 'warriors_lang'
const savedLang = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
const initialLang = SUPPORTED_LANGS.some((l) => l.code === savedLang) ? savedLang : 'en'
const currentLang = ref(initialLang)
const slideDir = ref('slide-forward')

const t = computed(() => translations[currentLang.value] || translations.en)
const langMenuOpen = ref(false)
const langMenuRef = ref(null)
const currentLangMeta = computed(
  () => SUPPORTED_LANGS.find((l) => l.code === currentLang.value) || SUPPORTED_LANGS[0]
)

function applyDocumentLang(code) {
  if (typeof document === 'undefined') return
  const meta = SUPPORTED_LANGS.find((l) => l.code === code) || SUPPORTED_LANGS[0]
  document.documentElement.lang = meta.code
  document.documentElement.dir = meta.dir
}

function selectLang(code) {
  if (!SUPPORTED_LANGS.some((l) => l.code === code) || code === currentLang.value) {
    langMenuOpen.value = false
    return
  }
  const prevIdx = SUPPORTED_LANGS.findIndex((l) => l.code === currentLang.value)
  const nextIdx = SUPPORTED_LANGS.findIndex((l) => l.code === code)
  slideDir.value = nextIdx >= prevIdx ? 'slide-forward' : 'slide-backward'
  currentLang.value = code
  langMenuOpen.value = false
  try {
    window.localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // ignore storage errors
  }
  nextTick(() => updateActiveNavIndicator())
}

function handleClickOutside(e) {
  if (langMenuRef.value && !langMenuRef.value.contains(e.target)) {
    langMenuOpen.value = false
  }
}

function handleKeydown(e) {
  if (e.key === 'Escape') langMenuOpen.value = false
}

watch(currentLang, applyDocumentLang, { immediate: true })

// Auto-hide Dynamic Island navbar, scroll progress bar, hero parallax & loader reveal
const navHidden = ref(false)
const pageRevealed = ref(false)
const scrollProgress = ref(0)
const heroScrollY = ref(0)
const activeSection = ref('apropos')
let lastScrollY = 0
let revealObserver = null
let statsObserver = null
let scrollAnimId = null

// Sliding navbar tab indicator
const navLinksRef = ref(null)
const navIndicatorStyle = ref({ width: '0px', transform: 'translateX(0px)', opacity: 0 })

function moveNavIndicator(targetEl) {
  const container = navLinksRef.value
  if (!container || !targetEl) {
    navIndicatorStyle.value = { ...navIndicatorStyle.value, opacity: 0 }
    return
  }
  const cRect = container.getBoundingClientRect()
  const tRect = targetEl.getBoundingClientRect()
  const x = tRect.left - cRect.left
  navIndicatorStyle.value = {
    width: `${tRect.width}px`,
    transform: `translateX(${x}px)`,
    opacity: 1
  }
}

function updateActiveNavIndicator() {
  const container = navLinksRef.value
  if (!container) return
  const activeEl = container.querySelector(`a[href="#${activeSection.value}"]`)
  if (activeEl) moveNavIndicator(activeEl)
}

function handleNavHover(e) {
  moveNavIndicator(e.currentTarget)
}

function handleNavLeave() {
  updateActiveNavIndicator()
}

// Interruptible animated number counters (real public gym data)
const statsRef = ref(null)
const ratingScore = Number(gymInfo.rating.score) || 4.4
const ratingReviews = Number(gymInfo.rating.reviews) || 9
const ratingCounter = useAnimatedCounter(ratingScore, 1050, 1)
const reviewsCounter = useAnimatedCounter(ratingReviews, 900, 0)
const hoursCounter = useAnimatedCounter(15, 950, 0)
const distanceCounter = useAnimatedCounter(1, 800, 0)
let countersStarted = false

function triggerCounters() {
  if (countersStarted) return
  countersStarted = true
  ratingCounter.start(ratingScore)
  reviewsCounter.start(ratingReviews)
  hoursCounter.start(15)
  distanceCounter.start(1)
}

// Expanding cards state (pillars + plans)
const expandedPillar = ref(null)
const expandedPlan = ref(null)

function togglePillar(idxKey) {
  expandedPillar.value = expandedPillar.value === idxKey ? null : idxKey
}

function togglePlan(planKey) {
  expandedPlan.value = expandedPlan.value === planKey ? null : planKey
}

// Drag-and-drop reorderable pillars + animated undo
const pillarOrder = ref([0, 1, 2])
const dragFromIdx = ref(null)
const dragOverIdx = ref(null)

const orderedPillars = computed(() =>
  pillarOrder.value.map((origIdx) => ({
    ...t.value.about.pillars[origIdx],
    origIdx
  }))
)

// Animated sorting for pricing plans + sliding sort indicator
const sortMode = ref('default') // 'default' | 'featured' | 'alpha'
const sortOptions = computed(() => {
  if (currentLang.value === 'fr') {
    return [
      { id: 'default', label: 'Par défaut' },
      { id: 'featured', label: 'Populaire' },
      { id: 'alpha', label: 'A–Z' }
    ]
  }
  if (currentLang.value === 'ar') {
    return [
      { id: 'default', label: 'الافتراضي' },
      { id: 'featured', label: 'الأكثر طلباً' },
      { id: 'alpha', label: 'أ–ي' }
    ]
  }
  return [
    { id: 'default', label: 'Default' },
    { id: 'featured', label: 'Featured' },
    { id: 'alpha', label: 'A–Z' }
  ]
})

const orderedPlans = computed(() => {
  const list = t.value.pricing.plans.map((plan, origIdx) => ({ ...plan, origIdx }))
  if (sortMode.value === 'featured') {
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || a.origIdx - b.origIdx)
  }
  if (sortMode.value === 'alpha') {
    return [...list].sort((a, b) => a.name.localeCompare(b.name))
  }
  return list
})

// Animated undo toast state
const undoToast = ref(null)
let undoTimer = null
const undoBarKey = ref(0)

const uiLabels = computed(() => {
  if (currentLang.value === 'fr') {
    return {
      rating: 'Note publique',
      reviews: 'Avis',
      hoursDay: 'Heures / jour (Sam–Jeu)',
      uhbcDist: 'km de l’UHBC',
      dragHint: 'Glisser pour réorganiser',
      moreDetails: 'Détails',
      lessDetails: 'Réduire',
      undo: 'Annuler',
      pillarsReordered: 'Ordre des piliers modifié',
      plansSorted: 'Tri des formules modifié',
      pillarDetails: [
        'Espace musculation, poids libres et progression structurée.',
        'Large amplitude horaire pour s’entraîner matin, midi ou soir.',
        'Accès rapide depuis le campus Hassiba Benbouali d’Ouled Fares.'
      ],
      planDetails: [
        'Idéal pour tester la salle ou s’entraîner sans engagement long.',
        'Formule recommandée pour suivre un cycle d’entraînement de 12 semaines.',
        'Présentez votre carte d’étudiant UHBC à l’accueil pour le tarif spécial.'
      ]
    }
  }
  if (currentLang.value === 'ar') {
    return {
      rating: 'التقييم العام',
      reviews: 'تقييمات',
      hoursDay: 'ساعة / يوم (السبت–الخميس)',
      uhbcDist: 'كم عن جامعة الشلف',
      dragHint: 'اسحب لإعادة الترتيب',
      moreDetails: 'التفاصيل',
      lessDetails: 'إخفاء',
      undo: 'تراجع',
      pillarsReordered: 'تم تغيير ترتيب الركائز',
      plansSorted: 'تم تغيير ترتيب العروض',
      pillarDetails: [
        'مساحة مخصصة لتمارين القوة والأوزان الحرة والتطور التدريجي.',
        'أوقات فتح واسعة للتدريب في الصباح أو المساء حسب جدولك.',
        'وصول سهل وسريع من جامعة حسيبة بن بوعلي بأولاد فارس.'
      ],
      planDetails: [
        'مناسبة لتجربة القاعة أو التدريب بدون التزام طويل.',
        'الخيار الأنسب لبرنامج تدريبي منظم لمدة 3 أشهر.',
        'أبرز بطاقة الطالب الجامعي عند الاستقبال للاستفادة من السعر الخاص.'
      ]
    }
  }
  return {
    rating: 'Public rating',
    reviews: 'Reviews',
    hoursDay: 'Hours / day (Sat–Thu)',
    uhbcDist: 'km from UHBC',
    dragHint: 'Drag to reorder',
    moreDetails: 'Details',
    lessDetails: 'Less',
    undo: 'Undo',
    pillarsReordered: 'Pillars reordered',
    plansSorted: 'Plans sorted',
    pillarDetails: [
      'Free weights, strength stations, and room for steady progressive overload.',
      'Flexible daily schedule so you can lift before or after classes and work.',
      'Quick access from Hassiba Benbouali University in Ouled Fares.'
    ],
    planDetails: [
      'Great for trying the gym or training without a long commitment.',
      'Recommended choice for a structured 12-week training block.',
      'Bring your UHBC student ID to the front desk for the student rate.'
    ]
  }
})

function showUndo(message, action) {
  if (undoTimer) clearTimeout(undoTimer)
  undoBarKey.value += 1
  undoToast.value = { message, action }
  undoTimer = window.setTimeout(() => {
    undoToast.value = null
  }, 4500)
}

// Click-to-load facade so the heavy Google Maps iframe only loads on demand
const mapLoaded = ref(false)
const mapLoadLabel = computed(() => {
  if (currentLang.value === 'fr') return 'Charger la carte interactive'
  if (currentLang.value === 'ar') return 'تحميل الخريطة التفاعلية'
  return 'Load interactive map'
})
const mapLoadHint = computed(() => {
  if (currentLang.value === 'fr') return 'Cliquez pour afficher Google Maps sans ralentir le chargement initial.'
  if (currentLang.value === 'ar') return 'اضغط لعرض خرائط Google بدون إبطاء تحميل الصفحة.'
  return 'Click to load Google Maps without slowing down the initial page load.'
})

function performUndo() {
  if (!undoToast.value) return
  const { action } = undoToast.value
  if (undoTimer) clearTimeout(undoTimer)
  undoToast.value = null
  action()
}

function setSortMode(nextMode) {
  if (nextMode === sortMode.value) return
  const prev = sortMode.value
  sortMode.value = nextMode
  showUndo(uiLabels.value.plansSorted, () => {
    sortMode.value = prev
  })
}

function onPillarDragStart(posIdx, event) {
  dragFromIdx.value = posIdx
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(posIdx))
  }
}

function onPillarDragOver(posIdx) {
  if (dragFromIdx.value === null || dragFromIdx.value === posIdx) return
  dragOverIdx.value = posIdx
}

function onPillarDrop(posIdx) {
  const from = dragFromIdx.value
  dragFromIdx.value = null
  dragOverIdx.value = null
  if (from === null || from === posIdx) return

  const prevOrder = [...pillarOrder.value]
  const next = [...pillarOrder.value]
  const [moved] = next.splice(from, 1)
  next.splice(posIdx, 0, moved)
  pillarOrder.value = next

  showUndo(uiLabels.value.pillarsReordered, () => {
    pillarOrder.value = prevOrder
  })
}

function onPillarDragEnd() {
  dragFromIdx.value = null
  dragOverIdx.value = null
}

function cancelScrollAnim() {
  if (scrollAnimId !== null) {
    cancelAnimationFrame(scrollAnimId)
    scrollAnimId = null
  }
}

function easeInOutBackSoft(tVal) {
  const c1 = 1.12
  const c2 = c1 * 1.525
  return tVal < 0.5
    ? (Math.pow(2 * tVal, 2) * ((c2 + 1) * 2 * tVal - c2)) / 2
    : (Math.pow(2 * tVal - 2, 2) * ((c2 + 1) * (tVal * 2 - 2) + c2) + 2) / 2
}

function smoothScrollTo(targetY) {
  cancelScrollAnim()
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  const clampedTarget = Math.min(maxScroll, Math.max(0, targetY))
  const startY = window.scrollY || document.documentElement.scrollTop || 0
  const distance = clampedTarget - startY
  if (Math.abs(distance) < 2) return

  const duration = Math.min(1250, Math.max(760, Math.abs(distance) * 0.68))
  const startTime = performance.now()

  function step(now) {
    const elapsed = now - startTime
    const progress = Math.min(1, elapsed / duration)
    const eased = easeInOutBackSoft(progress)
    window.scrollTo(0, startY + distance * eased)
    if (progress < 1) {
      scrollAnimId = requestAnimationFrame(step)
    } else {
      window.scrollTo(0, clampedTarget)
      scrollAnimId = null
    }
  }

  scrollAnimId = requestAnimationFrame(step)
}

function handleAnchorClick(e) {
  const link = e.target.closest('a[href^="#"]')
  if (!link) return
  const hash = link.getAttribute('href')
  if (!hash || hash === '#') return
  const target = document.querySelector(hash)
  if (!target) return

  e.preventDefault()
  e.stopPropagation()
  if (hash === '#horaires') hoursSectionReady.value = true
  const offset = hash === '#top' ? 0 : 20
  const targetY = hash === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY - offset
  smoothScrollTo(targetY)
  if (window.history?.replaceState) {
    window.history.replaceState(null, '', hash)
  }
}

function handleNavScroll() {
  const currentY = window.scrollY || 0
  if (currentY <= 80) {
    navHidden.value = false
  } else if (currentY > lastScrollY + 6) {
    navHidden.value = true
  } else if (currentY < lastScrollY - 6) {
    navHidden.value = false
  }
  lastScrollY = currentY

  const docHeight = document.documentElement.scrollHeight - window.innerHeight
  scrollProgress.value = docHeight > 0 ? Math.min(1, Math.max(0, currentY / docHeight)) : 0
  heroScrollY.value = Math.min(currentY, window.innerHeight)

  const sectionIds = ['localisation', 'tarifs', 'horaires', 'apropos']
  const marker = currentY + 240
  let current = 'apropos'
  for (const id of sectionIds) {
    const el = document.getElementById(id)
    if (el && el.offsetTop <= marker) {
      current = id
      break
    }
  }
  if (activeSection.value !== current) {
    activeSection.value = current
    updateActiveNavIndicator()
  }
}

function setupScrollReveals() {
  const targets = document.querySelectorAll('.reveal')
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'))
    return
  }
  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          revealObserver.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
  )
  targets.forEach((el) => revealObserver.observe(el))
}

function setupStatsObserver() {
  if (!statsRef.value) return
  if (!('IntersectionObserver' in window)) {
    triggerCounters()
    return
  }
  statsObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          triggerCounters()
          statsObserver.disconnect()
          break
        }
      }
    },
    { threshold: 0.25 }
  )
  statsObserver.observe(statsRef.value)
}

onMounted(() => {
  applyDocumentLang(currentLang.value)
  lastScrollY = window.scrollY || 0
  handleNavScroll()
  setupScrollReveals()
  setupStatsObserver()
  if (window.location.hash === '#horaires' || !('IntersectionObserver' in window) || !hoursSectionRef.value) {
    hoursSectionReady.value = true
  } else {
    hoursObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            hoursSectionReady.value = true
            hoursObserver.disconnect()
            hoursObserver = null
            break
          }
        }
      },
      { rootMargin: '260px 0px' }
    )
    hoursObserver.observe(hoursSectionRef.value)
  }
  nextTick(() => updateActiveNavIndicator())
  window.addEventListener('scroll', handleNavScroll, { passive: true })
  window.addEventListener('resize', updateActiveNavIndicator, { passive: true })
  window.addEventListener('wheel', cancelScrollAnim, { passive: true })
  window.addEventListener('touchstart', cancelScrollAnim, { passive: true })
  document.addEventListener('click', handleAnchorClick, true)
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  cancelScrollAnim()
  if (undoTimer) clearTimeout(undoTimer)
  window.removeEventListener('scroll', handleNavScroll)
  window.removeEventListener('resize', updateActiveNavIndicator)
  window.removeEventListener('wheel', cancelScrollAnim)
  window.removeEventListener('touchstart', cancelScrollAnim)
  document.removeEventListener('click', handleAnchorClick, true)
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
  if (revealObserver) revealObserver.disconnect()
  if (statsObserver) statsObserver.disconnect()
  if (hoursObserver) hoursObserver.disconnect()
})

const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${gymInfo.coordinates.lng - 0.008}%2C${gymInfo.coordinates.lat - 0.005}%2C${gymInfo.coordinates.lng + 0.008}%2C${gymInfo.coordinates.lat + 0.005}&layer=mapnik&marker=${gymInfo.coordinates.lat}%2C${gymInfo.coordinates.lng}`
</script>

<template>
  <CustomCursor />
  <LogoLoader @exit-start="pageRevealed = true" />
  <div
    class="scroll-progress"
    :style="{ transform: `scaleX(${scrollProgress})` }"
    aria-hidden="true"
  ></div>

  <header class="nav" :class="{ 'nav-hidden': navHidden, 'page-pending': !pageRevealed, 'page-revealed': pageRevealed }">
    <div class="container nav-inner">
      <a href="#top" class="brand" :aria-label="t.brandAria">
        <div class="brand-mark">
          <img
            v-if="logoLoaded"
            :src="logoSrc"
            alt="Warriors Logo"
            decoding="async"
            @error="logoLoaded = false"
          />
          <span v-else class="brand-mark-fallback">W</span>
        </div>
        <span class="brand-wordmark">
          <span class="brand-title">WARRIORS</span>
        </span>
      </a>

      <nav
        ref="navLinksRef"
        class="nav-links"
        :aria-label="t.navAria"
        @mouseleave="handleNavLeave"
      >
        <span class="nav-indicator" :style="navIndicatorStyle" aria-hidden="true"></span>
        <a
          href="#apropos"
          :class="{ 'is-active': activeSection === 'apropos' }"
          @mouseenter="handleNavHover"
        >{{ t.nav.about }}</a>
        <a
          href="#horaires"
          :class="{ 'is-active': activeSection === 'horaires' }"
          @mouseenter="handleNavHover"
        >{{ t.nav.hours }}</a>
        <a
          href="#tarifs"
          :class="{ 'is-active': activeSection === 'tarifs' }"
          @mouseenter="handleNavHover"
        >{{ t.nav.pricing }}</a>
        <a
          href="#localisation"
          :class="{ 'is-active': activeSection === 'localisation' }"
          @mouseenter="handleNavHover"
        >{{ t.nav.location }}</a>
      </nav>

      <div class="nav-right">
        <a
          class="btn btn-primary btn-magnetic btn-call"
          :href="gymInfo.phoneHref"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg
            class="icon-morph-phone"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          <span>{{ t.nav.call }}</span>
        </a>

        <div ref="langMenuRef" class="lang-dropdown">
          <button
            type="button"
            class="btn lang-trigger"
            :class="{ 'is-open': langMenuOpen }"
            :aria-label="t.langAria"
            :aria-expanded="langMenuOpen"
            aria-haspopup="listbox"
            @click="langMenuOpen = !langMenuOpen"
          >
            <span>{{ currentLangMeta.label }}</span>
            <svg
              class="lang-chevron"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <Transition name="dropdown-pop">
            <div v-if="langMenuOpen" class="lang-menu" role="listbox" :aria-label="t.langAria">
              <button
                v-for="lang in SUPPORTED_LANGS"
                :key="lang.code"
                type="button"
                class="lang-option"
                :class="{ 'is-active': currentLang === lang.code }"
                role="option"
                :aria-selected="currentLang === lang.code"
                @click="selectLang(lang.code)"
              >
                {{ lang.label }}
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </div>
  </header>

  <main id="top" class="page-content" :class="{ 'page-pending': !pageRevealed, 'page-revealed': pageRevealed }">
    <section class="hero">
      <div
        class="hero-bg"
        aria-hidden="true"
        :style="{
          transform: `translate3d(0, ${heroScrollY * 0.14}px, 0) scale(${1 + heroScrollY * 0.00022})`,
          filter: `brightness(${Math.max(0.42, 1.06 - heroScrollY * 0.00075)}) contrast(1.06) saturate(1.12)`
        }"
      >
        <img
          class="hero-bg-inner"
          src="/images/hero-entrance-1280.webp"
          srcset="/images/hero-entrance-800.webp 800w, /images/hero-entrance-1280.webp 1280w, /images/hero-entrance-1920.webp 1344w"
          sizes="100vw"
          width="1344"
          height="756"
          alt="Warriors Gym twilight entrance in Ouled Fares, Chlef"
          loading="eager"
          decoding="async"
          fetchpriority="high"
        />
      </div>
      <div class="hero-scrim" aria-hidden="true"></div>

      <img
        class="hero-silhouette hero-silhouette-left"
        src="/images/hero-silhouette-left.png"
        alt=""
        loading="lazy"
        decoding="async"
        :style="{ transform: `translate3d(${heroScrollY * -0.06}px, ${heroScrollY * 0.08}px, 0)` }"
        aria-hidden="true"
      />
      <img
        class="hero-silhouette hero-silhouette-right"
        src="/images/hero-silhouette-right.png?v=2"
        alt=""
        loading="lazy"
        decoding="async"
        :style="{ transform: `translate3d(${heroScrollY * 0.06}px, ${heroScrollY * 0.08}px, 0)` }"
        aria-hidden="true"
      />

      <Transition :name="slideDir" mode="out-in">
        <div
          :key="currentLang"
          class="hero-center"
          :style="{
            transform: `translate3d(0, ${heroScrollY * 0.18}px, 0)`,
            opacity: Math.max(0, 1 - heroScrollY / 620)
          }"
        >
          <p class="hero-meta">
            {{ t.hero.locationTag }}
          </p>

          <h1 class="hero-title">{{ t.hero.title }}</h1>

          <p class="hero-subtitle">
            {{ t.hero.subtitle }}
          </p>

          <div class="hero-actions">
            <a
              class="btn hero-btn hero-btn-discover hero-btn-swap btn-magnetic"
              href="#tour-video"
              :aria-label="t.hero.discover"
              @mousemove="onMagneticMove"
              @mouseleave="onMagneticLeave"
            >
              <span class="btn-swap-label">
                <svg
                  class="hero-btn-icon"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 5.14v14l11-7-11-7z" />
                </svg>
                <span>{{ t.hero.discover }}</span>
              </span>
              <span class="btn-swap-icon" aria-hidden="true">
                <svg
                  class="hero-btn-icon"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M8 5.14v14l11-7-11-7z" />
                </svg>
              </span>
            </a>
            <a
              class="btn hero-btn hero-btn-location hero-btn-swap btn-magnetic"
              href="#localisation"
              :aria-label="t.hero.location"
              @mousemove="onMagneticMove"
              @mouseleave="onMagneticLeave"
            >
              <span class="btn-swap-label">{{ t.hero.location }}</span>
              <span class="btn-swap-icon" aria-hidden="true">
                <svg
                  class="hero-btn-icon hero-icon-gps"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
                  <circle cx="12" cy="10" r="2.6" />
                </svg>
              </span>
            </a>
          </div>
        </div>
      </Transition>

      <a class="scroll-cue" href="#apropos" :aria-label="t.hero.scrollAria">
        <span class="scroll-mouse">
          <span class="scroll-wheel"></span>
        </span>
      </a>
    </section>

    <section id="apropos" class="section section-alt">
      <div class="container">
        <div class="reveal">
          <div class="section-kicker">{{ t.about.kicker }}</div>
          <h2 class="section-title">{{ t.about.title }}</h2>
          <p class="section-sub">
            {{ t.about.subBefore }}<code>src/data/gymInfo.js</code>{{ t.about.subAfter }}
          </p>
        </div>

        <div ref="statsRef" class="stats-strip stats-counters reveal">
          <div class="stat-item spotlight-card" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
            <div class="stat-value">{{ ratingCounter.display.value }}<span>/5</span></div>
            <div class="stat-label">{{ uiLabels.rating }}</div>
          </div>
          <div class="stat-item spotlight-card" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
            <div class="stat-value">{{ reviewsCounter.display.value }}</div>
            <div class="stat-label">{{ uiLabels.reviews }}</div>
          </div>
          <div class="stat-item spotlight-card" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
            <div class="stat-value">{{ hoursCounter.display.value }}<span>h</span></div>
            <div class="stat-label">{{ uiLabels.hoursDay }}</div>
          </div>
          <div class="stat-item spotlight-card" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
            <div class="stat-value">~{{ distanceCounter.display.value }}<span>km</span></div>
            <div class="stat-label">{{ uiLabels.uhbcDist }}</div>
          </div>
        </div>

        <div class="drag-hint-row">
          <span class="drag-hint-label">⋮⋮ {{ uiLabels.dragHint }}</span>
        </div>

        <TransitionGroup name="card-flip" tag="div" class="grid-3">
          <article
            v-for="(pillar, posIdx) in orderedPillars"
            :key="pillar.origIdx"
            class="card pillar-card spotlight-card expandable-card reveal"
            :class="{
              'is-expanded': expandedPillar === pillar.origIdx,
              'is-dragging': dragFromIdx === posIdx,
              'is-drag-over': dragOverIdx === posIdx
            }"
            draggable="true"
            @dragstart="onPillarDragStart(posIdx, $event)"
            @dragover.prevent="onPillarDragOver(posIdx)"
            @drop.prevent="onPillarDrop(posIdx)"
            @dragend="onPillarDragEnd"
            @mousemove="updateSpotlight"
            @mouseleave="clearSpotlight"
            @click="togglePillar(pillar.origIdx)"
          >
            <div class="card-top-row">
              <div class="pillar-num">{{ pillar.index }}</div>
              <div class="card-controls">
                <span class="drag-grip" aria-hidden="true">⋮⋮</span>
                <span
                  class="icon-morph-plus"
                  :class="{ 'is-open': expandedPillar === pillar.origIdx }"
                  aria-hidden="true"
                >
                  <span></span>
                  <span></span>
                </span>
              </div>
            </div>
            <h3>{{ pillar.title }}</h3>
            <p>{{ pillar.description }}</p>

            <div class="expand-panel" :class="{ 'is-open': expandedPillar === pillar.origIdx }">
              <div class="expand-panel-inner">
                <p class="expand-detail">{{ uiLabels.pillarDetails[pillar.origIdx] }}</p>
              </div>
            </div>
          </article>
        </TransitionGroup>
      </div>
    </section>

    <VideoSection :lang="currentLang" />

    <section id="horaires" ref="hoursSectionRef" class="section hours-section-host">
      <div class="container">
        <HoursSection
          v-if="hoursSectionReady"
          :lang="currentLang"
          :hours="t.hours"
          :phone-href="gymInfo.phoneHref"
        />
        <div v-else class="hours-skeleton" aria-hidden="true"></div>
      </div>
    </section>

    <section id="tarifs" class="section section-alt">
      <div class="container">
        <div class="section-header-flex reveal">
          <div>
            <div class="section-kicker">{{ t.pricing.kicker }}</div>
            <h2 class="section-title">{{ t.pricing.title }}</h2>
            <p class="section-sub" style="margin-bottom: 0">
              {{ t.pricing.sub }}
            </p>
          </div>

          <div class="sort-tabs" role="tablist" aria-label="Sort pricing plans">
            <button
              v-for="opt in sortOptions"
              :key="opt.id"
              type="button"
              role="tab"
              class="sort-pill"
              :class="{ 'is-active': sortMode === opt.id }"
              :aria-selected="sortMode === opt.id"
              @click="setSortMode(opt.id)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <TransitionGroup name="card-flip" tag="div" class="grid-3" style="margin-top: 2rem">
          <article
            v-for="plan in orderedPlans"
            :key="plan.origIdx"
            class="card plan-card spotlight-card expandable-card reveal"
            :class="{
              featured: plan.featured,
              'is-expanded': expandedPlan === plan.origIdx
            }"
            @mousemove="updateSpotlight"
            @mouseleave="clearSpotlight"
            @click="togglePlan(plan.origIdx)"
          >
            <span v-if="plan.featured" class="plan-badge">{{ t.pricing.popularBadge }}</span>
            <div class="card-top-row">
              <div>
                <h3 class="plan-name">{{ plan.name }}</h3>
                <div class="plan-price">{{ plan.price }}</div>
                <div class="plan-unit">{{ plan.unit }}</div>
              </div>
              <span
                class="icon-morph-plus"
                :class="{ 'is-open': expandedPlan === plan.origIdx }"
                aria-hidden="true"
              >
                <span></span>
                <span></span>
              </span>
            </div>
            <p class="plan-note">{{ plan.note }}</p>

            <div class="expand-panel" :class="{ 'is-open': expandedPlan === plan.origIdx }">
              <div class="expand-panel-inner">
                <p class="expand-detail">{{ uiLabels.planDetails[plan.origIdx] }}</p>
              </div>
            </div>
          </article>
        </TransitionGroup>
      </div>
    </section>

    <section id="localisation" class="section">
      <div class="container">
        <div class="reveal">
          <div class="section-kicker">{{ t.location.kicker }}</div>
          <h2 class="section-title">{{ t.location.title }}</h2>
        </div>

        <div class="card spotlight-card reveal" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
          <div class="location-meta">
            <div>
              <p style="font-weight: 600">{{ t.location.address }}</p>
              <p style="color: var(--muted); font-size: 0.92rem">
                {{ t.location.landmark }}
              </p>
            </div>
            <span class="coord-chip">
              {{ gymInfo.coordinates.lat }}, {{ gymInfo.coordinates.lng }}
            </span>
          </div>

          <iframe
            v-if="mapLoaded"
            class="map-frame"
            :src="mapEmbedUrl"
            :title="t.location.mapTitle"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
          ></iframe>
          <button
            v-else
            type="button"
            class="map-frame map-facade"
            :aria-label="mapLoadLabel"
            @click="mapLoaded = true"
          >
            <span class="map-facade-grid" aria-hidden="true"></span>
            <span class="map-facade-pin" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
            </span>
            <span class="map-facade-cta btn btn-primary">{{ mapLoadLabel }}</span>
            <span class="map-facade-hint">{{ mapLoadHint }}</span>
          </button>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top: 0">
      <div class="container">
        <div class="cta-banner spotlight-card reveal" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
          <div>
            <h2>{{ t.cta.title }}</h2>
            <p>{{ t.cta.description }}</p>
          </div>
          <a
            class="btn btn-primary btn-magnetic btn-expand"
            :href="gymInfo.phoneHref"
            @mousemove="onMagneticMove"
            @mouseleave="onMagneticLeave"
          >
            <span>{{ gymInfo.phoneDisplay }}</span>
            <span class="btn-expand-arrow" aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  </main>

  <SiteFooter :lang="currentLang" :gym-info="gymInfo" />

  <!-- Animated Undo Toast -->
  <Transition name="toast-pop">
    <div v-if="undoToast" class="undo-toast" role="status" aria-live="polite">
      <span class="undo-message">{{ undoToast.message }}</span>
      <button type="button" class="undo-btn" @click="performUndo">
        {{ uiLabels.undo }}
      </button>
      <span :key="undoBarKey" class="undo-progress" aria-hidden="true"></span>
    </div>
  </Transition>
</template>
