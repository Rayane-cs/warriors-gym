<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { onMagneticMove, onMagneticLeave } from '../composables/useInteractions.js'

const props = defineProps({
  lang: {
    type: String,
    default: 'en'
  },
  videoSrc: {
    type: String,
    default: '/videos/gym-drone-tour.mp4'
  },
  posterSrc: {
    type: String,
    default: '/images/hero-entrance.jpg'
  }
})

const sectionRef = ref(null)
const videoRef = ref(null)
const expandProgress = ref(0)
const isPlaying = ref(false)
const videoMissing = ref(false)
const modalOpen = ref(false)

const copy = computed(() => {
  if (props.lang === 'fr') {
    return {
      kicker: 'Visite Immersive',
      title: 'Plongez dans l’arène',
      ringText: 'WARRIORS GYM • OULED FARES • VISITE DRONE • ',
      playLabel: 'Lancer la visite vidéo',
      closeLabel: 'Fermer la vidéo',
      pendingBadge: 'Aperçu façade',
      pendingNote: 'Déposez votre vidéo drone dans website/public/videos/gym-drone-tour.mp4 pour l’activer automatiquement.'
    }
  }
  if (props.lang === 'ar') {
    return {
      kicker: 'جولة مصوّرة',
      title: 'ادخل إلى قلب القاعة',
      ringText: 'WARRIORS GYM • OULED FARES • DRONE TOUR • ',
      playLabel: 'تشغيل فيديو الجولة',
      closeLabel: 'إغلاق الفيديو',
      pendingBadge: 'معاينة الواجهة',
      pendingNote: 'ضع فيديو الدرون في website/public/videos/gym-drone-tour.mp4 ليتم تشغيله تلقائياً.'
    }
  }
  return {
    kicker: 'Inside The Arena',
    title: 'Fly Through Warriors Gym',
    ringText: 'WARRIORS GYM • OULED FARES • DRONE TOUR • ',
    playLabel: 'Play drone tour video',
    closeLabel: 'Close video',
    pendingBadge: 'Entrance Preview',
    pendingNote: 'Drop your drone clip at website/public/videos/gym-drone-tour.mp4 to activate autoplay.'
  }
})

function handleScroll() {
  const el = sectionRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const vh = window.innerHeight || 1
  const total = Math.max(1, el.offsetHeight - vh * 0.55)
  const raw = (vh * 0.65 - rect.top) / total
  expandProgress.value = Math.min(1, Math.max(0, raw))
}

function handleVideoError() {
  videoMissing.value = true
}

function openVideo() {
  modalOpen.value = true
  isPlaying.value = true
  document.body.style.overflow = 'hidden'
}

function closeVideo() {
  modalOpen.value = false
  isPlaying.value = false
  document.body.style.overflow = ''
}

function handleKeydown(e) {
  if (e.key === 'Escape' && modalOpen.value) closeVideo()
}

const clipRadius = computed(() => {
  // Smooth Spylt-style circular clip-path reveal expanding from 14% circle to full frame
  const r = 16 + expandProgress.value * 84
  return `circle(${r.toFixed(2)}% at 50% 50%)`
})

const mediaScale = computed(() => {
  return (1.16 - expandProgress.value * 0.16).toFixed(3)
})

const badgeOpacity = computed(() => {
  return Math.max(0, 1 - expandProgress.value * 1.15).toFixed(3)
})

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', handleScroll, { passive: true })
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', handleScroll)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section ref="sectionRef" id="tour-video" class="video-pin-section">
    <div class="video-pin-sticky">
      <div class="container video-pin-header reveal">
        <div class="section-kicker">{{ copy.kicker }}</div>
        <h2 class="section-title">{{ copy.title }}</h2>
      </div>

      <!-- Spylt-inspired expanding circle clip-path stage -->
      <div class="video-box" :style="{ clipPath: clipRadius }">
        <video
          v-if="!videoMissing"
          ref="videoRef"
          class="video-media"
          :style="{ transform: `scale(${mediaScale})` }"
          :src="videoSrc"
          :poster="posterSrc"
          autoplay
          muted
          loop
          playsinline
          preload="metadata"
          @error="handleVideoError"
        ></video>

        <img
          v-else
          class="video-media video-fallback-img"
          :style="{ transform: `scale(${mediaScale})` }"
          :src="posterSrc"
          alt="Warriors Gym Entrance Preview"
          loading="lazy"
          decoding="async"
        />

        <div class="video-overlay" aria-hidden="true"></div>

        <!-- Rotating circular text ring + centered play button -->
        <div class="abs-center-play" :style="{ opacity: badgeOpacity > 0.08 ? 1 : 0.85 }">
          <svg
            class="spin-circle-text"
            viewBox="0 0 200 200"
            aria-hidden="true"
          >
            <defs>
              <path
                id="warriorsCirclePath"
                d="M 100, 100 m -74, 0 a 74,74 0 1,1 148,0 a 74,74 0 1,1 -148,0"
              />
            </defs>
            <text fill="rgba(244, 244, 245, 0.9)" font-size="11.2" font-weight="600" letter-spacing="3.2">
              <textPath href="#warriorsCirclePath">{{ copy.ringText }}</textPath>
            </text>
          </svg>

          <button
            type="button"
            class="play-btn btn-magnetic"
            :aria-label="copy.playLabel"
            @mousemove="onMagneticMove"
            @mouseleave="onMagneticLeave"
            @click="openVideo"
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
          </button>
        </div>

        <div v-if="videoMissing" class="video-pending-pill">
          <span class="pending-dot" aria-hidden="true"></span>
          <span>{{ copy.pendingBadge }}</span>
        </div>
      </div>
    </div>

    <!-- Fullscreen preview modal -->
    <Transition name="modal-fade">
      <div
        v-if="modalOpen"
        class="video-modal"
        role="dialog"
        aria-modal="true"
        :aria-label="copy.title"
        @click.self="closeVideo"
      >
        <button
          type="button"
          class="video-modal-close"
          :aria-label="copy.closeLabel"
          @click="closeVideo"
        >
          ×
        </button>

        <div class="video-modal-frame">
          <video
            v-if="!videoMissing"
            :src="videoSrc"
            :poster="posterSrc"
            controls
            autoplay
            playsinline
          ></video>
          <div v-else class="video-modal-placeholder">
            <img :src="posterSrc" alt="Warriors Gym Entrance Preview" />
            <p>{{ copy.pendingNote }}</p>
          </div>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.video-pin-section {
  position: relative;
  z-index: 2;
  min-height: 120vh;
  min-height: 120svh;
  background: var(--obsidian);
  border-bottom: 1px solid var(--slate);
}

.video-pin-sticky {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100svh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  overflow: hidden;
  background: #070709;
}

.video-pin-header {
  position: relative;
  z-index: 3;
  text-align: center;
  margin-bottom: 1.5rem;
  pointer-events: none;
}

.video-box {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  will-change: clip-path;
  transition: clip-path 0.08s linear;
}

.video-media {
  width: 100%;
  height: 100%;
  max-width: 100%;
  object-fit: cover;
  transform-origin: center center;
  will-change: transform;
  filter: brightness(0.88) contrast(1.06) saturate(1.08);
}

.video-overlay {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0.14) 0%, rgba(0, 0, 0, 0.56) 100%);
  pointer-events: none;
}

/* Spylt-style rotating circle text + centered glass play button */
.abs-center-play {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: clamp(140px, 38vw, 180px);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
  z-index: 4;
  transition: opacity 0.25s ease;
}

.spin-circle-text {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  font-family: var(--font-accent);
  animation: circleTextSpin 14s linear infinite;
  pointer-events: none;
}

@keyframes circleTextSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.play-btn {
  width: clamp(62px, 16vw, 78px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 204, 3, 0.65);
  background: rgba(12, 12, 16, 0.62);
  backdrop-filter: blur(14px) saturate(150%);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  color: var(--gold);
  display: grid;
  place-items: center;
  padding-left: 4px;
  cursor: pointer;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
  transition: background 0.22s ease, color 0.22s ease, border-color 0.22s ease, transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.play-btn:hover {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--obsidian);
}

.play-btn:active {
  transform: scale(0.92);
}

.video-pending-pill {
  position: absolute;
  bottom: max(1.25rem, calc(env(safe-area-inset-bottom) + 0.75rem));
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 2rem);
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  background: rgba(10, 10, 14, 0.72);
  border: 1px solid rgba(255, 204, 3, 0.32);
  backdrop-filter: blur(12px);
  font-family: var(--font-accent);
  font-size: 0.78rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--chalk);
}

.pending-dot {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--gold);
}

/* Fullscreen modal */
.video-modal {
  position: fixed;
  inset: 0;
  z-index: 160;
  display: grid;
  place-items: center;
  padding:
    calc(env(safe-area-inset-top) + 1rem)
    calc(env(safe-area-inset-right) + 1rem)
    calc(env(safe-area-inset-bottom) + 1rem)
    calc(env(safe-area-inset-left) + 1rem);
  background: rgba(0, 0, 0, 0.9);
  backdrop-filter: blur(12px);
}

.video-modal-close {
  position: fixed;
  top: max(1rem, calc(env(safe-area-inset-top) + 0.5rem));
  right: max(1rem, calc(env(safe-area-inset-right) + 0.5rem));
  width: 46px;
  height: 46px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(18, 18, 22, 0.8);
  color: var(--chalk);
  font-size: 1.8rem;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}

.video-modal-close:hover {
  background: var(--gold);
  border-color: var(--gold);
  color: var(--obsidian);
}

.video-modal-frame {
  width: min(1100px, 100%);
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid rgba(255, 204, 3, 0.28);
  background: #000000;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7);
}

.video-modal-frame video,
.video-modal-placeholder img {
  width: 100%;
  max-width: 100%;
  display: block;
  max-height: 78svh;
  object-fit: cover;
}

.video-modal-placeholder {
  position: relative;
}

.video-modal-placeholder p {
  padding: 1rem 1.25rem;
  text-align: center;
  font-size: 0.9rem;
  color: var(--muted);
  background: var(--iron);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.26s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

@media (min-width: 40em) {
  .video-pin-section {
    min-height: 155vh;
    min-height: 155svh;
  }

  .video-modal {
    padding: 1.5rem;
  }

  .video-modal-close {
    top: max(1.375rem, env(safe-area-inset-top));
    right: max(1.625rem, env(safe-area-inset-right));
    width: 48px;
    height: 48px;
  }
}
</style>
