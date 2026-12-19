<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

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
    default: '/images/hero-entrance-1280.webp'
  }
})

const sectionRef = ref(null)
const videoRef = ref(null)
const expandProgress = ref(0)
const isPlaying = ref(false)
const videoMissing = ref(false)
let playObserver = null

const copy = computed(() => {
  if (props.lang === 'fr') {
    return {
      kicker: 'Visite Immersive',
      title: 'Plongez dans l’arène',
      play: 'Lire',
      pause: 'Pause',
      pendingBadge: 'Aperçu façade'
    }
  }
  if (props.lang === 'ar') {
    return {
      kicker: 'جولة مصوّرة',
      title: 'ادخل إلى قلب القاعة',
      play: 'تشغيل',
      pause: 'إيقاف',
      pendingBadge: 'معاينة الواجهة'
    }
  }
  return {
    kicker: 'Inside The Arena',
    title: 'Fly Through Warriors Gym',
    play: 'Play',
    pause: 'Pause',
    pendingBadge: 'Entrance Preview'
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

function tryPlay() {
  const v = videoRef.value
  if (!v || videoMissing.value) return
  v.muted = true
  const p = v.play()
  if (p && typeof p.then === 'function') {
    p.then(() => {
      isPlaying.value = true
    }).catch(() => {
      isPlaying.value = false
    })
  }
}

function togglePlayback() {
  const v = videoRef.value
  if (!v || videoMissing.value) return
  if (v.paused) {
    tryPlay()
  } else {
    v.pause()
    isPlaying.value = false
  }
}

function handleVideoError() {
  videoMissing.value = true
}

const clipRadius = computed(() => {
  const r = 18 + expandProgress.value * 82
  return `circle(${r.toFixed(2)}% at 50% 50%)`
})

const mediaScale = computed(() => {
  return (1.14 - expandProgress.value * 0.14).toFixed(3)
})

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', handleScroll, { passive: true })

  // Explicitly trigger muted playback when scrolling near (fixes stalled autoplay on mobile/Chrome)
  if ('IntersectionObserver' in window && sectionRef.value) {
    playObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            tryPlay()
          } else if (videoRef.value && !videoRef.value.paused) {
            videoRef.value.pause()
          }
        }
      },
      { threshold: 0.1, rootMargin: '200px 0px' }
    )
    playObserver.observe(sectionRef.value)
  } else {
    tryPlay()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', handleScroll)
  if (playObserver) playObserver.disconnect()
})
</script>

<template>
  <section ref="sectionRef" id="tour-video" class="video-pin-section">
    <div class="video-pin-sticky">
      <div class="container video-pin-header reveal">
        <div class="section-kicker">{{ copy.kicker }}</div>
        <h2 class="section-title">{{ copy.title }}</h2>
      </div>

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
          webkit-playsinline
          preload="auto"
          @play="isPlaying = true"
          @pause="isPlaying = false"
          @canplay="tryPlay"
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
      </div>

      <button
        v-if="!videoMissing"
        type="button"
        class="video-ctrl-btn"
        :aria-label="isPlaying ? copy.pause : copy.play"
        @click="togglePlayback"
      >
        <svg v-if="isPlaying" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
        <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5.14v14l11-7-11-7z" />
        </svg>
        <span>{{ isPlaying ? copy.pause : copy.play }}</span>
      </button>

      <div v-if="videoMissing" class="video-pending-pill">
        <span class="pending-dot" aria-hidden="true"></span>
        <span>{{ copy.pendingBadge }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.video-pin-section {
  position: relative;
  z-index: 2;
  min-height: 100vh;
  min-height: 100svh;
  background: var(--obsidian);
  border-bottom: 1px solid var(--slate);
}

@media (min-width: 56em) {
  .video-pin-section {
    min-height: 120vh;
    min-height: 120svh;
  }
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
  background: #070604;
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
  filter: brightness(0.9) contrast(1.06) saturate(1.08);
}

.video-overlay {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, 0.14) 0%, rgba(0, 0, 0, 0.56) 100%);
  pointer-events: none;
}

.video-ctrl-btn {
  position: absolute;
  bottom: max(1.25rem, env(safe-area-inset-bottom));
  inset-inline-end: max(1.25rem, env(safe-area-inset-right));
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.52rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 204, 3, 0.45);
  background: rgba(12, 10, 8, 0.78);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: var(--gold);
  font-family: var(--font-accent);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.2s ease, border-color 0.2s ease;
}

.video-ctrl-btn:hover {
  background: rgba(255, 204, 3, 0.16);
  border-color: var(--gold);
  transform: translateY(-1px);
}

.video-pending-pill {
  position: absolute;
  bottom: 1.5rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  background: rgba(12, 10, 8, 0.82);
  border: 1px solid var(--gold-line);
  font-family: var(--font-accent);
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold);
}

.pending-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--gold);
}
</style>
