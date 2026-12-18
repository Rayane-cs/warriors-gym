<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const emit = defineEmits(['exit-start'])

const visible = ref(true)
const phase = ref('loading') // 'loading' | 'exiting'

let minTimer = null
let maxTimer = null
let removeTimer = null
let isMinDone = false
let isPageLoaded = false

function lockScroll() {
  document.documentElement.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
}

function unlockScroll() {
  document.documentElement.style.overflow = ''
  document.body.style.overflow = ''
}

function startExit() {
  if (phase.value !== 'loading') return
  phase.value = 'exiting'
  emit('exit-start')
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  unlockScroll()

  removeTimer = window.setTimeout(() => {
    visible.value = false
  }, 880)
}

function tryDismiss() {
  if (isMinDone && isPageLoaded) {
    startExit()
  }
}

function handleLoad() {
  isPageLoaded = true
  tryDismiss()
}

onMounted(() => {
  if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual'
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  lockScroll()

  if (document.readyState === 'complete') {
    isPageLoaded = true
  } else {
    window.addEventListener('load', handleLoad, { once: true })
  }

  minTimer = window.setTimeout(() => {
    isMinDone = true
    tryDismiss()
  }, 1500)

  // Safety cap so slow external resources never trap the user on the loader
  maxTimer = window.setTimeout(() => {
    startExit()
  }, 3000)
})

onBeforeUnmount(() => {
  unlockScroll()
  window.removeEventListener('load', handleLoad)
  if (minTimer) window.clearTimeout(minTimer)
  if (maxTimer) window.clearTimeout(maxTimer)
  if (removeTimer) window.clearTimeout(removeTimer)
})
</script>

<template>
  <div
    v-if="visible"
    class="logo-loader"
    :class="`is-${phase}`"
    role="status"
    aria-label="Chargement de Warriors Gym"
  >
    <div class="loader-backdrop" aria-hidden="true"></div>

    <div class="loader-center">
      <span class="loader-circle" aria-hidden="true"></span>

      <div class="loader-mark">
        <img
          src="/images/warriors-logo-transparent.png"
          alt="Warriors Gym"
          decoding="sync"
          fetchpriority="high"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.logo-loader {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  pointer-events: auto;
}

.logo-loader.is-exiting {
  pointer-events: none;
}

.loader-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, #101013 0%, #000000 70%);
  opacity: 1;
  transition: opacity 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}

.logo-loader.is-exiting .loader-backdrop {
  opacity: 0;
}

.loader-center {
  position: relative;
  width: 176px;
  height: 176px;
  display: grid;
  place-items: center;
  perspective: 700px;
}

.loader-circle {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(255, 204, 3, 0.22);
  border-top-color: #ffcc03;
  box-shadow: 0 0 28px rgba(255, 204, 3, 0.14);
  animation: loaderCircleSpin 1.6s linear infinite;
  opacity: 1;
  transform: scale(1);
  transition: opacity 0.45s ease, transform 0.65s cubic-bezier(0.4, 0, 0.2, 1);
}

.logo-loader.is-exiting .loader-circle {
  animation: loaderCircleZoomOut 0.8s cubic-bezier(0.55, 0.05, 0.85, 0.35) forwards;
}

.loader-mark {
  position: relative;
  z-index: 2;
  width: 108px;
  height: 108px;
  display: grid;
  place-items: center;
  transform-origin: center center;
  transform-style: preserve-3d;
  animation: loaderLogoRotate 1.6s linear infinite;
  will-change: transform, opacity;
}

.logo-loader.is-exiting .loader-mark {
  animation: loaderLogoZoomOut 0.85s cubic-bezier(0.55, 0.05, 0.85, 0.35) forwards;
}

.loader-mark img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(0 0 18px rgba(255, 204, 3, 0.32));
}

@keyframes loaderLogoRotate {
  from {
    transform: rotateY(0deg);
  }
  to {
    transform: rotateY(360deg);
  }
}

@keyframes loaderLogoZoomOut {
  0% {
    transform: scale(1) rotateY(0deg);
    opacity: 1;
  }
  35% {
    opacity: 1;
  }
  100% {
    transform: scale(22) rotateY(0deg);
    opacity: 0;
  }
}

@keyframes loaderCircleZoomOut {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(12);
    opacity: 0;
  }
}

@keyframes loaderCircleSpin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(-360deg);
  }
}
</style>
