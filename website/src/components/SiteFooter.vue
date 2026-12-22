<script setup>
import { onMagneticMove, onMagneticLeave } from '../composables/useInteractions.js'

defineProps({
  lang: {
    type: String,
    default: 'en'
  },
  gymInfo: {
    type: Object,
    required: true
  }
})
</script>

<template>
  <footer class="spylt-footer">
    <div class="spylt-footer-glow" aria-hidden="true"></div>

    <div class="container spylt-footer-inner">
      <!-- Giant centered display slogan -->
      <div class="spylt-hashtag reveal">
        <span>#WARRIORSGYM</span>
      </div>

      <!-- Centered circular social & contact buttons -->
      <div class="spylt-socials reveal" aria-label="Warriors Gym links">
        <a
          v-if="gymInfo.links?.instagram"
          class="social-circle btn-magnetic"
          :href="gymInfo.links.instagram"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
          </svg>
        </a>

        <a
          v-if="gymInfo.links?.facebook"
          class="social-circle btn-magnetic"
          :href="gymInfo.links.facebook"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Facebook"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
          </svg>
        </a>

        <a
          class="social-circle btn-magnetic"
          :href="gymInfo.links?.youtube || 'https://www.youtube.com/watch?v=z-18H6qlFbY'"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="YouTube"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
          </svg>
        </a>

        <a
          class="social-circle btn-magnetic"
          href="#localisation"
          aria-label="Location"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" />
            <circle cx="12" cy="10" r="2.6" />
          </svg>
        </a>

        <a
          class="social-circle btn-magnetic"
          :href="gymInfo.phoneHref"
          aria-label="Call Warriors Gym"
          @mousemove="onMagneticMove"
          @mouseleave="onMagneticLeave"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
        </a>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.spylt-footer {
  position: relative;
  z-index: 2;
  background: var(--obsidian);
  border-top: 1px solid var(--slate);
  overflow: hidden;
  padding: 3.25rem 0 calc(2.75rem + env(safe-area-inset-bottom));
}

.spylt-footer-glow {
  position: absolute;
  left: 50%;
  top: -4.5rem;
  width: min(42.5rem, 125vw);
  aspect-ratio: 17 / 9;
  transform: translateX(-50%);
  background: radial-gradient(circle, rgba(255, 204, 3, 0.14) 0%, transparent 68%);
  pointer-events: none;
}

.spylt-footer-inner {
  position: relative;
  z-index: 1;
}

.spylt-hashtag {
  text-align: center;
  margin-bottom: 1.75rem;
}

.spylt-hashtag span {
  display: inline-block;
  max-width: 100%;
  white-space: nowrap;
  font-family: var(--font-display);
  font-size: clamp(2.45rem, 12.2vw, 9.6rem);
  font-weight: 400;
  line-height: 0.92;
  letter-spacing: 0.03em;
  color: var(--chalk);
  text-transform: uppercase;
  transition: color 0.25s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}

.spylt-hashtag span:hover {
  color: var(--gold);
  transform: scale(1.02);
}

.spylt-socials {
  display: flex;
  flex-wrap: nowrap;
  justify-content: center;
  align-items: center;
  gap: clamp(0.5rem, 2.5vw, 1rem);
  width: 100%;
}

.social-circle {
  flex: 0 0 auto;
  width: clamp(42px, 11.5vw, 58px);
  height: clamp(42px, 11.5vw, 58px);
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--chalk);
  border: 1.5px solid rgba(255, 250, 250, 0.2);
  background: rgba(255, 250, 250, 0.03);
  transition: background 0.22s ease, border-color 0.22s ease, color 0.22s ease, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.social-circle:hover {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--obsidian);
}

.social-circle:active {
  transform: scale(0.92);
}

@media (min-width: 37.5em) {
  .spylt-footer {
    padding: 5.5rem 0 calc(4.5rem + env(safe-area-inset-bottom));
  }

  .spylt-footer-glow {
    top: -11rem;
  }

  .spylt-hashtag {
    margin-bottom: 2.25rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spylt-hashtag span,
  .social-circle {
    transition: none;
  }
}
</style>
