<script setup>
import { ref } from 'vue'
import { gymInfo } from './data/gymInfo.js'
import ScrollLogo3D from './components/ScrollLogo3D.vue'

// Exact unmodified Warriors Gym logo saved in website/public/images/warriors-logo.png
const logoLoaded = ref(true)
const logoSrc = '/images/warriors-logo.png'

const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${gymInfo.coordinates.lng - 0.008}%2C${gymInfo.coordinates.lat - 0.005}%2C${gymInfo.coordinates.lng + 0.008}%2C${gymInfo.coordinates.lat + 0.005}&layer=mapnik&marker=${gymInfo.coordinates.lat}%2C${gymInfo.coordinates.lng}`
</script>

<template>
  <ScrollLogo3D />

  <header class="nav">
    <div class="container nav-inner">
      <a href="#top" class="brand" aria-label="Warriors Gym Accueil">
        <div class="brand-mark">
          <img
            v-if="logoLoaded"
            :src="logoSrc"
            alt="Warriors Gym Logo"
            @error="logoLoaded = false"
          />
          <span v-else class="brand-mark-fallback">W</span>
        </div>
        <span class="brand-wordmark">WARRIORS <span>GYM</span></span>
      </a>

      <nav class="nav-links" aria-label="Navigation principale">
        <a href="#apropos">À propos</a>
        <a href="#horaires">Horaires</a>
        <a href="#tarifs">Tarifs</a>
        <a href="#localisation">Localisation</a>
      </nav>

      <a class="btn btn-primary" :href="gymInfo.phoneHref">
        Appeler
      </a>
    </div>
  </header>

  <main id="top" class="page-content">
    <section class="hero">
      <div class="container">
        <div class="hero-grid">
          <div>
            <span class="hero-eyebrow">
              <span class="hero-dot" aria-hidden="true"></span>
              {{ gymInfo.tagline }}
            </span>

            <h1>Forgez votre force à <em>Warriors Gym</em></h1>

            <p class="hero-copy">
              {{ gymInfo.category }} à Ouled Fares ({{ gymInfo.landmark }}).
              Une atmosphère brute, disciplinée et des horaires étendus pour vous
              entraîner sans compromis.
            </p>

            <div class="hero-actions">
              <a class="btn btn-primary" :href="gymInfo.phoneHref">
                {{ gymInfo.phoneDisplay }}
              </a>
              <a class="btn btn-secondary" href="#localisation">
                Voir sur la carte
              </a>
            </div>
          </div>

          <aside class="hero-panel" aria-label="Résumé rapide">
            <div class="hero-panel-label">Note Locale</div>
            <div class="hero-panel-rating">
              {{ gymInfo.rating.score }}<span>/5</span>
            </div>
            <p class="hero-panel-meta">
              Basé sur {{ gymInfo.rating.reviews }} avis locaux vérifiés publiquement
            </p>
            <div class="hero-panel-divider"></div>
            <div class="hero-panel-row">
              <span>Sam – Jeu</span>
              <strong>08:00 – 23:00</strong>
            </div>
            <div class="hero-panel-row">
              <span>Vendredi</span>
              <strong>14:00 – 17:00</strong>
            </div>
            <div class="hero-panel-row">
              <span>Repère</span>
              <strong>~1 km UHBC</strong>
            </div>
          </aside>
        </div>

        <div class="stats-strip">
          <div class="stat-item">
            <div class="stat-value">08:00 – 23:00</div>
            <div class="stat-label">Amplitude Samedi à Jeudi</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">14:00 – 17:00</div>
            <div class="stat-label">Créneau du Vendredi</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">{{ gymInfo.rating.score }} / 5</div>
            <div class="stat-label">{{ gymInfo.rating.reviews }} avis locaux</div>
          </div>
          <div class="stat-item">
            <div class="stat-value">02000</div>
            <div class="stat-label">Ouled Fares, Chlef</div>
          </div>
        </div>
      </div>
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
