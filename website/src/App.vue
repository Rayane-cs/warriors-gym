<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { gymInfo } from './data/gymInfo.js'
import { SUPPORTED_LANGS, translations } from './data/translations.js'
import ScrollLogo3D from './components/ScrollLogo3D.vue'

// Exact unmodified transparent Warriors Gym logo
const logoLoaded = ref(true)
const logoSrc = '/images/warriors-logo-transparent.png'

// Multi-language state (English default, persisted in localStorage)
const STORAGE_KEY = 'warriors_lang'
const savedLang = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null
const initialLang = SUPPORTED_LANGS.some((l) => l.code === savedLang) ? savedLang : 'en'
const currentLang = ref(initialLang)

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
  if (!SUPPORTED_LANGS.some((l) => l.code === code)) return
  currentLang.value = code
  langMenuOpen.value = false
  try {
    window.localStorage.setItem(STORAGE_KEY, code)
  } catch {
    // ignore storage errors
  }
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

// Auto-hide floating navbar when scrolling down
const navHidden = ref(false)
let lastScrollY = 0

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
}

onMounted(() => {
  applyDocumentLang(currentLang.value)
  lastScrollY = window.scrollY || 0
  window.addEventListener('scroll', handleNavScroll, { passive: true })
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleNavScroll)
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
})

const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${gymInfo.coordinates.lng - 0.008}%2C${gymInfo.coordinates.lat - 0.005}%2C${gymInfo.coordinates.lng + 0.008}%2C${gymInfo.coordinates.lat + 0.005}&layer=mapnik&marker=${gymInfo.coordinates.lat}%2C${gymInfo.coordinates.lng}`
</script>

<template>
  <ScrollLogo3D />

  <header class="nav" :class="{ 'nav-hidden': navHidden }">
    <div class="container nav-inner">
      <a href="#top" class="brand" :aria-label="t.brandAria">
        <div class="brand-mark">
          <img
            v-if="logoLoaded"
            :src="logoSrc"
            alt="Warriors Logo"
            @error="logoLoaded = false"
          />
          <span v-else class="brand-mark-fallback">W</span>
        </div>
        <span class="brand-wordmark">
          <span class="brand-title">WARRIORS</span>
        </span>
      </a>

      <nav class="nav-links" :aria-label="t.navAria">
        <a href="#apropos">{{ t.nav.about }}</a>
        <a href="#horaires">{{ t.nav.hours }}</a>
        <a href="#tarifs">{{ t.nav.pricing }}</a>
        <a href="#localisation">{{ t.nav.location }}</a>
      </nav>

      <div class="nav-right">
        <a class="btn btn-primary" :href="gymInfo.phoneHref">
          <svg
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
          {{ t.nav.call }}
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
        </div>
      </div>
    </div>
  </header>

  <main id="top" class="page-content">
    <section class="hero">
      <div class="hero-bg" aria-hidden="true"></div>
      <div class="hero-scrim" aria-hidden="true"></div>

      <img
        class="hero-silhouette hero-silhouette-left"
        src="/images/hero-silhouette-left.png"
        alt=""
        aria-hidden="true"
      />
      <img
        class="hero-silhouette hero-silhouette-right"
        src="/images/hero-silhouette-right.png?v=2"
        alt=""
        aria-hidden="true"
      />

      <div class="hero-center">
        <p class="hero-meta">
          {{ t.hero.locationTag }}
        </p>

        <h1 class="hero-title">{{ t.hero.title }}</h1>

        <p class="hero-subtitle">
          {{ t.hero.subtitle }}
        </p>

        <div class="hero-actions">
          <a class="btn btn-primary hero-btn" href="#apropos">
            {{ t.hero.discover }}
          </a>
          <a class="btn btn-secondary hero-btn" href="#localisation">
            {{ t.hero.location }}
          </a>
        </div>
      </div>

      <a class="scroll-cue" href="#apropos" :aria-label="t.hero.scrollAria">
        <span class="scroll-mouse">
          <span class="scroll-wheel"></span>
        </span>
      </a>
    </section>

    <section id="apropos" class="section section-alt">
      <div class="container">
        <div class="section-kicker">{{ t.about.kicker }}</div>
        <h2 class="section-title">{{ t.about.title }}</h2>
        <p class="section-sub">
          {{ t.about.subBefore }}<code>src/data/gymInfo.js</code>{{ t.about.subAfter }}
        </p>

        <div class="grid-3">
          <article
            v-for="pillar in t.about.pillars"
            :key="pillar.index"
            class="card pillar-card"
          >
            <div class="pillar-num">{{ pillar.index }}</div>
            <h3>{{ pillar.title }}</h3>
            <p>{{ pillar.description }}</p>
          </article>
        </div>
      </div>
    </section>

    <section id="horaires" class="section">
      <div class="container">
        <div class="section-kicker">{{ t.hours.kicker }}</div>
        <h2 class="section-title">{{ t.hours.title }}</h2>
        <p class="section-sub">
          {{ t.hours.sub }}
        </p>

        <div class="card">
          <ul class="hours-list">
            <li
              v-for="entry in t.hours.items"
              :key="entry.day"
              class="hours-row"
              :class="{ 'is-friday': entry.highlight }"
            >
              <span class="hours-day">{{ entry.day }}</span>
              <span class="hours-time">{{ entry.time }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section id="tarifs" class="section section-alt">
      <div class="container">
        <div class="section-kicker">{{ t.pricing.kicker }}</div>
        <h2 class="section-title">{{ t.pricing.title }}</h2>
        <p class="section-sub">
          {{ t.pricing.sub }}
        </p>

        <div class="grid-3">
          <article
            v-for="plan in t.pricing.plans"
            :key="plan.name"
            class="card plan-card"
            :class="{ featured: plan.featured }"
          >
            <span v-if="plan.featured" class="plan-badge">{{ t.pricing.popularBadge }}</span>
            <div>
              <h3 class="plan-name">{{ plan.name }}</h3>
              <div class="plan-price">{{ plan.price }}</div>
              <div class="plan-unit">{{ plan.unit }}</div>
            </div>
            <p class="plan-note">{{ plan.note }}</p>
          </article>
        </div>
      </div>
    </section>

    <section id="localisation" class="section">
      <div class="container">
        <div class="section-kicker">{{ t.location.kicker }}</div>
        <h2 class="section-title">{{ t.location.title }}</h2>

        <div class="card">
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
            class="map-frame"
            :src="mapEmbedUrl"
            :title="t.location.mapTitle"
            loading="lazy"
          ></iframe>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top: 0">
      <div class="container">
        <div class="cta-banner">
          <div>
            <h2>{{ t.cta.title }}</h2>
            <p>{{ t.cta.description }}</p>
          </div>
          <a class="btn btn-primary" :href="gymInfo.phoneHref">
            {{ gymInfo.phoneDisplay }}
          </a>
        </div>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <span>© {{ new Date().getFullYear() }} {{ gymInfo.name }} — {{ t.footer.location }}</span>
      <span>Vue 3 • Three.js • Vite • Vercel</span>
    </div>
  </footer>
</template>
