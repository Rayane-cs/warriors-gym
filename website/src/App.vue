<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, defineAsyncComponent } from 'vue'
import { gymInfo as staticGymInfo } from './data/gymInfo.js'
import { DEFAULT_CONTENT } from './data/defaultContent.js'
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
import AboutSection from './components/AboutSection.vue'

// Lazy-load below-the-fold sections off the critical hero path
const VideoSection = defineAsyncComponent(() => import('./components/VideoSection.vue'))
const HoursSection = defineAsyncComponent(() => import('./components/HoursSection.vue'))
const PricingSection = defineAsyncComponent(() => import('./components/PricingSection.vue'))
const SiteFooter = defineAsyncComponent(() => import('./components/SiteFooter.vue'))

// On-demand mount gates so below-the-fold chunks fetch only when scrolled near or clicked
const hoursSectionRef = ref(null)
const hoursSectionReady = ref(false)
const pricingSectionRef = ref(null)
const pricingSectionReady = ref(false)
let hoursObserver = null
let pricingObserver = null

// Live content from /api/content with silent fallback to gymInfo.js / DEFAULT_CONTENT
const liveContent = ref(DEFAULT_CONTENT)

const gymInfo = computed(() => {
  const info = liveContent.value?.gymInfo || DEFAULT_CONTENT.gymInfo
  const lang = currentLang.value || 'en'
  const pickLang = (val, fallback) =>
    val && typeof val === 'object' ? val[lang] || val.en || val.fr || fallback : val || fallback
  return {
    ...staticGymInfo,
    address: pickLang(info.address, staticGymInfo.address),
    landmark: pickLang(info.landmark, staticGymInfo.landmark),
    phoneDisplay: info.phoneDisplay || staticGymInfo.phoneDisplay,
    phoneHref: info.phoneHref || staticGymInfo.phoneHref,
    whatsappHref: info.whatsappHref ?? staticGymInfo.whatsappHref,
    links: {
      ...staticGymInfo.links,
      maps: info.mapsUrl ?? staticGymInfo.links.maps,
      instagram: info.instagramUrl ?? staticGymInfo.links.instagram,
      facebook: info.facebookUrl ?? staticGymInfo.links.facebook,
      youtube: info.youtubeUrl || 'https://www.youtube.com/watch?v=z-18H6qlFbY'
    }
  }
})

const studentMinPrice = computed(() => {
  const list = liveContent.value?.plans
  if (!Array.isArray(list) || !list.length) return 2200
  return Math.min(...list.map((p) => Number(p.student) || Infinity))
})

const CONTENT_POLL_MS = 10_000
let contentPollTimer = null
let contentFetchInFlight = false
const loadedVersion = ref(null)
const loadedUpdatedAt = ref(null)
const updateAvailable = ref(false)
const updateModalText = computed(() => {
  if (currentLang.value === 'fr') return { title: 'Mise à jour disponible', body: 'De nouvelles informations ont été publiées. Veuillez actualiser la page.', cta: 'Actualiser la page' }
  if (currentLang.value === 'ar') return { title: 'تحديث جديد متاح', body: 'تم نشر معلومات جديدة. يرجى تحديث الصفحة لعرض أحدث نسخة.', cta: 'تحديث الصفحة' }
  return { title: 'Update available', body: 'New updates have been published. Please refresh the page to continue.', cta: 'Refresh page' }
})
function refreshPage() { window.location.reload() }
async function fetchLiveContent() {
  if (contentFetchInFlight || updateAvailable.value) return
  contentFetchInFlight = true
  try {
    const res = await fetch('/api/content', { headers: { Accept: 'application/json' }, cache: 'no-store' })
    if (!res.ok) return
    const data = await res.json()
    if (data && Array.isArray(data.hours) && data.hours.length === 7 && Array.isArray(data.plans) && data.gymInfo) {
      const nv = data.version ?? null, nu = data.updatedAt ?? null
      if (loadedVersion.value === null && loadedUpdatedAt.value === null) {
        loadedVersion.value = nv; loadedUpdatedAt.value = nu; liveContent.value = data; return
      }
      if (nv !== loadedVersion.value || nu !== loadedUpdatedAt.value) {
        updateAvailable.value = true; stopContentPolling(); document.body.style.overflow = 'hidden'; document.body.classList.add('wg-update-lock')
      }
    }
  } catch {} finally { contentFetchInFlight = false }
}
function handleVisibilityChange() {
  if (updateAvailable.value) return
  if (document.visibilityState === 'visible') { fetchLiveContent(); startContentPolling() } else stopContentPolling()
}
function handleWindowFocus() { if (!updateAvailable.value) fetchLiveContent() }
function startContentPolling() {
  stopContentPolling()
  if (updateAvailable.value || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return
  contentPollTimer = window.setInterval(() => { if (document.visibilityState === 'visible') fetchLiveContent() }, CONTENT_POLL_MS)
}
function stopContentPolling() { if (contentPollTimer !== null) { clearInterval(contentPollTimer); contentPollTimer = null } }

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


function handleAntiInspectKey(e) {
  const k = (e.key || '').toUpperCase()
  if (
    k === 'F12' ||
    (e.ctrlKey && e.shiftKey && (k === 'I' || k === 'J' || k === 'C')) ||
    (e.metaKey && e.altKey && (k === 'I' || k === 'J' || k === 'C')) ||
    (e.ctrlKey && k === 'U')
  ) {
    e.preventDefault()
    e.stopPropagation()
  }
}
function handleAntiContext(e) {
  e.preventDefault()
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
const ratingScore = Number(staticGymInfo.rating.score) || 4.4
const ratingReviews = Number(staticGymInfo.rating.reviews) || 9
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
const openMapsLabel = computed(() => {
  if (currentLang.value === 'fr') return 'Ouvrir dans Google Maps'
  if (currentLang.value === 'ar') return 'فتح في خرائط Google'
  return 'Open in Google Maps'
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
  if (hash === '#tarifs') pricingSectionReady.value = true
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
  fetchLiveContent()
  startContentPolling()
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
      { rootMargin: '1200px 0px' }
    )
    hoursObserver.observe(hoursSectionRef.value)
  }
  if (window.location.hash === '#tarifs' || !('IntersectionObserver' in window) || !pricingSectionRef.value) {
    pricingSectionReady.value = true
  } else {
    pricingObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            pricingSectionReady.value = true
            pricingObserver.disconnect()
            pricingObserver = null
            break
          }
        }
      },
      { rootMargin: '1200px 0px' }
    )
    pricingObserver.observe(pricingSectionRef.value)
  }
  // Idle-prefetch Hours & Pricing chunks right after hero paint so scrolling hits zero wait
  const warmBelowFold = () => {
    import('./components/HoursSection.vue').catch(() => {})
    import('./components/PricingSection.vue').catch(() => {})
  }
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warmBelowFold, { timeout: 1200 })
  } else {
    window.setTimeout(warmBelowFold, 350)
  }
  nextTick(() => updateActiveNavIndicator())
  window.addEventListener('scroll', handleNavScroll, { passive: true })
  window.addEventListener('resize', updateActiveNavIndicator, { passive: true })
  window.addEventListener('wheel', cancelScrollAnim, { passive: true })
  window.addEventListener('touchstart', cancelScrollAnim, { passive: true })
  window.addEventListener('focus', handleWindowFocus)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  document.addEventListener('click', handleAnchorClick, true)
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
  document.addEventListener('keydown', handleAntiInspectKey, true)
  document.addEventListener('contextmenu', handleAntiContext)
})

onBeforeUnmount(() => {
  cancelScrollAnim()
  stopContentPolling()
  if (undoTimer) clearTimeout(undoTimer)
  window.removeEventListener('scroll', handleNavScroll)
  window.removeEventListener('resize', updateActiveNavIndicator)
  window.removeEventListener('wheel', cancelScrollAnim)
  window.removeEventListener('touchstart', cancelScrollAnim)
  window.removeEventListener('focus', handleWindowFocus)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  document.removeEventListener('click', handleAnchorClick, true)
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
  document.removeEventListener('keydown', handleAntiInspectKey, true)
  document.removeEventListener('contextmenu', handleAntiContext)
  if (revealObserver) revealObserver.disconnect()
  if (statsObserver) statsObserver.disconnect()
  if (hoursObserver) hoursObserver.disconnect()
  if (pricingObserver) pricingObserver.disconnect()
})

const mapEmbedUrl = `https://maps.google.com/maps?q=${staticGymInfo.coordinates.lat},${staticGymInfo.coordinates.lng}&z=16&output=embed`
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
        <AboutSection
          :lang="currentLang"
          :about="t.about"
          :labels="uiLabels"
          :student-min-price="studentMinPrice"
        />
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
          :schedule="liveContent.hours"
        />
        <div v-else class="hours-skeleton" aria-hidden="true"></div>
      </div>
    </section>

    <section id="tarifs" ref="pricingSectionRef" class="section section-alt">
      <div class="container">
        <PricingSection
          v-if="pricingSectionReady"
          :lang="currentLang"
          :phone-href="gymInfo.phoneHref"
          :whatsapp-href="gymInfo.whatsappHref"
          :plans="liveContent.plans"
          :registration-fee="liveContent.registrationFee"
        />
        <div v-else class="hours-skeleton" aria-hidden="true"></div>
      </div>
    </section>

    <section id="localisation" class="section">
      <div class="container">
        <div class="reveal">
          <div class="section-kicker">{{ t.location.kicker }}</div>
          <h2 class="section-title">{{ t.location.title }}</h2>
        </div>

        <div class="card spotlight-card reveal" @mousemove="updateSpotlight" @mouseleave="clearSpotlight">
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

          <div class="map-actions">
            <span class="map-address">{{ gymInfo.address }}</span>
            <a
              v-if="gymInfo.links?.maps"
              class="btn btn-outline map-open-btn"
              :href="gymInfo.links.maps"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{{ openMapsLabel }}</span>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            </a>
          </div>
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

  <div v-if="updateAvailable" role="alertdialog" aria-modal="true" aria-labelledby="wg-ut" style="position:fixed;inset:0;z-index:99999;background:rgba(7,6,4,.84);backdrop-filter:blur(8px);display:grid;place-items:center;padding:1rem;cursor:default;pointer-events:auto"><div style="width:min(24rem,100%);background:#171511;border:1px solid rgba(255,204,3,.5);border-radius:16px;padding:1.4rem 1.25rem;display:flex;flex-direction:column;gap:.85rem;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.65);color:#f5f2ea"><h2 id="wg-ut" style="margin:0;font-family:var(--font-display,sans-serif);font-size:1.5rem;letter-spacing:.04em;color:#ffcc03">{{ updateModalText.title }}</h2><p style="margin:0;font-size:.92rem;line-height:1.5;color:#c9c4b8">{{ updateModalText.body }}</p><button type="button" class="btn btn-primary" style="width:100%;justify-content:center;padding:.75rem 1rem;font-weight:800;cursor:pointer" @click="refreshPage">{{ updateModalText.cta }}</button></div></div>
</template>

<style>
body.wg-update-lock, body.wg-update-lock * { cursor: auto !important; }
body.wg-update-lock button { cursor: pointer !important; }
body.wg-update-lock .custom-cursor, body.wg-update-lock .cursor-dot, body.wg-update-lock .cursor-ring, body.wg-update-lock [class*="cursor"] { opacity: 0 !important; pointer-events: none !important; }
</style>
