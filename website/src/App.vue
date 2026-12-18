<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { gymInfo } from './data/gymInfo.js'
import ScrollLogo3D from './components/ScrollLogo3D.vue'

// Exact unmodified transparent Warriors Gym logo
const logoLoaded = ref(true)
const logoSrc = '/images/warriors-logo-transparent.png'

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
  lastScrollY = window.scrollY || 0
  window.addEventListener('scroll', handleNavScroll, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleNavScroll)
})

const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${gymInfo.coordinates.lng - 0.008}%2C${gymInfo.coordinates.lat - 0.005}%2C${gymInfo.coordinates.lng + 0.008}%2C${gymInfo.coordinates.lat + 0.005}&layer=mapnik&marker=${gymInfo.coordinates.lat}%2C${gymInfo.coordinates.lng}`
</script>

<template>
  <ScrollLogo3D />

  <header class="nav" :class="{ 'nav-hidden': navHidden }">
    <div class="container nav-inner">
      <a href="#top" class="brand" aria-label="Warriors Accueil">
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

      <nav class="nav-links" aria-label="Navigation principale">
        <a href="#apropos">À propos</a>
        <a href="#horaires">Horaires</a>
        <a href="#tarifs">Tarifs</a>
        <a href="#localisation">Localisation</a>
      </nav>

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
        Appeler
      </a>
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
          <strong>{{ gymInfo.rating.score }}</strong><span>/5</span>
          <span class="hero-meta-sep">·</span>
          Ouled Fares, Chlef
        </p>

        <h1 class="hero-title">WARRIORS GYM</h1>

        <p class="hero-subtitle">
          Built for strength, discipline, and real results. Train on your schedule with no compromises.
        </p>

        <div class="hero-actions">
          <a class="btn btn-primary hero-btn" href="#apropos">
            Discover
          </a>
          <a class="btn btn-secondary hero-btn" href="#localisation">
            Location
          </a>
        </div>
      </div>

      <a class="scroll-cue" href="#apropos" aria-label="Scroll down">
        <span class="scroll-mouse">
          <span class="scroll-wheel"></span>
        </span>
      </a>
    </section>

    <section id="apropos" class="section section-alt">
      <div class="container">
        <div class="section-kicker">Identité & Approche</div>
        <h2 class="section-title">Pensé pour l’entraînement sérieux</h2>
        <p class="section-sub">
          Modifiez librement ces blocs dans <code>src/data/gymInfo.js</code> dès que vous aurez confirmé les équipements et les séances avec la salle.
        </p>

        <div class="grid-3">
          <article
            v-for="pillar in gymInfo.pillars"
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
        <div class="section-kicker">Planning Hebdomadaire</div>
        <h2 class="section-title">Horaires d’ouverture</h2>
        <p class="section-sub">
          Horaires issus du listing public MaWilaya — à confirmer avec la salle (notamment les créneaux Hommes / Femmes).
        </p>

        <div class="card">
          <ul class="hours-list">
            <li
              v-for="entry in gymInfo.hours"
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
        <div class="section-kicker">Abonnements</div>
        <h2 class="section-title">Formules & Tarifs</h2>
        <p class="section-sub">
          Emplacements prêts à accueillir les tarifs officiels en DZD récupérés sur Facebook ou auprès du propriétaire.
        </p>

        <div class="grid-3">
          <article
            v-for="plan in gymInfo.plans"
            :key="plan.name"
            class="card plan-card"
            :class="{ featured: plan.featured }"
          >
            <span v-if="plan.featured" class="plan-badge">Populaire</span>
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
        <div class="section-kicker">Nous Trouver</div>
        <h2 class="section-title">Localisation</h2>

        <div class="card">
          <div class="location-meta">
            <div>
              <p style="font-weight: 600">{{ gymInfo.address }}</p>
              <p style="color: var(--muted); font-size: 0.92rem">
                {{ gymInfo.landmark }}
              </p>
            </div>
            <span class="coord-chip">
              {{ gymInfo.coordinates.lat }}, {{ gymInfo.coordinates.lng }}
            </span>
          </div>

          <iframe
            class="map-frame"
            :src="mapEmbedUrl"
            title="Carte Warriors Gym Ouled Fares"
            loading="lazy"
          ></iframe>
        </div>
      </div>
    </section>

    <section class="section" style="padding-top: 0">
      <div class="container">
        <div class="cta-banner">
          <div>
            <h2>Prêt à passer à l’action ?</h2>
            <p>
              Appelez Warriors Gym directement pour connaître les tarifs actuels,
              les créneaux disponibles et démarrer dès aujourd’hui.
            </p>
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
      <span>© {{ new Date().getFullYear() }} {{ gymInfo.name }} — Ouled Fares, Chlef</span>
      <span>Vue 3 • Three.js • Vite • Vercel</span>
    </div>
  </footer>
</template>
