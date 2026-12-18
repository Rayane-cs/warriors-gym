import { ref, onBeforeUnmount } from 'vue'

/**
 * Interruptible animated number counter using cancelable requestAnimationFrame.
 */
export function useAnimatedCounter(target, duration = 1100, decimals = 0) {
  const display = ref(decimals > 0 ? (0).toFixed(decimals) : '0')
  let rafId = null
  let currentValue = 0

  function cancel() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  function start(to = target) {
    cancel()
    const from = currentValue
    const startTime = performance.now()

    function step(now) {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      currentValue = from + (to - from) * eased
      display.value = decimals > 0 ? currentValue.toFixed(decimals) : String(Math.round(currentValue))
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      } else {
        currentValue = to
        display.value = decimals > 0 ? to.toFixed(decimals) : String(to)
        rafId = null
      }
    }

    rafId = requestAnimationFrame(step)
  }

  onBeforeUnmount(cancel)

  return { display, start, cancel }
}

/**
 * Interruptible mouse spotlight handler setting CSS variables on a card element.
 */
export function updateSpotlight(event) {
  const el = event.currentTarget
  if (!el) return
  const rect = el.getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  el.style.setProperty('--spot-x', `${x}px`)
  el.style.setProperty('--spot-y', `${y}px`)
  el.style.setProperty('--spot-opacity', '1')
}

export function clearSpotlight(event) {
  const el = event.currentTarget
  if (!el) return
  el.style.setProperty('--spot-opacity', '0')
}

/**
 * Interruptible magnetic pull handlers for buttons.
 */
export function onMagneticMove(event, strength = 0.24) {
  const el = event.currentTarget
  if (!el) return
  const rect = el.getBoundingClientRect()
  const dx = (event.clientX - (rect.left + rect.width / 2)) * strength
  const dy = (event.clientY - (rect.top + rect.height / 2)) * strength
  const clampedX = Math.max(-10, Math.min(10, dx))
  const clampedY = Math.max(-8, Math.min(8, dy))
  el.style.setProperty('--mag-x', `${clampedX.toFixed(2)}px`)
  el.style.setProperty('--mag-y', `${clampedY.toFixed(2)}px`)
  el.classList.add('is-magnetic')
}

export function onMagneticLeave(event) {
  const el = event.currentTarget
  if (!el) return
  el.style.setProperty('--mag-x', '0px')
  el.style.setProperty('--mag-y', '0px')
  el.classList.remove('is-magnetic')
}
