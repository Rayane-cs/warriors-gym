<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

const enabled = ref(false)
const visible = ref(false)
const hovering = ref(false)
const pressed = ref(false)

const dotRef = ref(null)
const ringRef = ref(null)

let targetX = -100
let targetY = -100
let ringX = -100
let ringY = -100
let rafId = null

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="tab"], input, select, textarea, .expandable-card, [draggable="true"]'

function updateLoop() {
  ringX += (targetX - ringX) * 0.16
  ringY += (targetY - ringY) * 0.16

  if (dotRef.value) {
    dotRef.value.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`
  }
  if (ringRef.value) {
    ringRef.value.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`
  }

  rafId = requestAnimationFrame(updateLoop)
}

function handleMove(e) {
  targetX = e.clientX
  targetY = e.clientY
  if (!visible.value) {
    ringX = targetX
    ringY = targetY
    visible.value = true
  }
  const hit = e.target && e.target.closest ? e.target.closest(INTERACTIVE_SELECTOR) : null
  hovering.value = Boolean(hit)
}

function handleLeave() {
  visible.value = false
  pressed.value = false
}

function handleDown() {
  pressed.value = true
}

function handleUp() {
  pressed.value = false
}

onMounted(() => {
  const isFine =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(pointer: fine)').matches

  if (!isFine) return

  enabled.value = true
  document.documentElement.classList.add('has-custom-cursor')

  window.addEventListener('mousemove', handleMove, { passive: true })
  document.addEventListener('mouseleave', handleLeave)
  window.addEventListener('mousedown', handleDown, { passive: true })
  window.addEventListener('mouseup', handleUp, { passive: true })

  rafId = requestAnimationFrame(updateLoop)
})

onBeforeUnmount(() => {
  document.documentElement.classList.remove('has-custom-cursor')
  window.removeEventListener('mousemove', handleMove)
  document.removeEventListener('mouseleave', handleLeave)
  window.removeEventListener('mousedown', handleDown)
  window.removeEventListener('mouseup', handleUp)
  if (rafId !== null) cancelAnimationFrame(rafId)
})
</script>

<template>
  <div
    v-if="enabled"
    class="custom-cursor-layer"
    :class="{
      'is-visible': visible,
      'is-hovering': hovering,
      'is-pressed': pressed
    }"
    aria-hidden="true"
  >
    <span ref="ringRef" class="cursor-ring">
      <span class="cursor-ring-inner"></span>
    </span>
    <span ref="dotRef" class="cursor-dot">
      <span class="cursor-dot-inner"></span>
    </span>
  </div>
</template>

<style scoped>
.custom-cursor-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 200;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.custom-cursor-layer.is-visible {
  opacity: 1;
}

.cursor-dot,
.cursor-ring {
  position: fixed;
  top: 0;
  left: 0;
  pointer-events: none;
  will-change: transform;
}

.cursor-dot-inner {
  display: block;
  width: 7px;
  height: 7px;
  margin-left: -3.5px;
  margin-top: -3.5px;
  border-radius: 50%;
  background: #ffcc03;
  box-shadow: 0 0 10px rgba(255, 204, 3, 0.85);
  transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), background 0.16s ease;
}

.cursor-ring-inner {
  display: block;
  width: 34px;
  height: 34px;
  margin-left: -17px;
  margin-top: -17px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 204, 3, 0.58);
  background: rgba(255, 204, 3, 0.04);
  box-shadow: 0 0 18px rgba(255, 204, 3, 0.14);
  transition:
    width 0.26s cubic-bezier(0.34, 1.4, 0.5, 1),
    height 0.26s cubic-bezier(0.34, 1.4, 0.5, 1),
    margin 0.26s cubic-bezier(0.34, 1.4, 0.5, 1),
    border-color 0.2s ease,
    background 0.2s ease,
    transform 0.16s ease;
}

.custom-cursor-layer.is-hovering .cursor-ring-inner {
  width: 52px;
  height: 52px;
  margin-left: -26px;
  margin-top: -26px;
  border-color: rgba(255, 204, 3, 0.92);
  background: rgba(255, 204, 3, 0.12);
}

.custom-cursor-layer.is-hovering .cursor-dot-inner {
  transform: scale(0.55);
  background: #f4f4f5;
}

.custom-cursor-layer.is-pressed .cursor-ring-inner {
  transform: scale(0.78);
}

.custom-cursor-layer.is-pressed .cursor-dot-inner {
  transform: scale(1.35);
}
</style>
