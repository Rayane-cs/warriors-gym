<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const containerRef = ref(null)

let renderer = null
let scene = null
let camera = null
let modelGroup = null
let animFrameId = null
let disposed = false

// Smoothed animation targets driven by scroll + pointer
const target = {
  x: 1.8,
  y: 0.25,
  z: 0,
  rotX: 0.08,
  rotY: -0.45,
  scale: 1.05
}

const pointer = { x: 0, y: 0 }
let scrollProgress = 0

function computeScrollTargets(p) {
  const isMobile = window.innerWidth < 860
  const xAmp = isMobile ? 0.55 : 2.15
  const baseScale = isMobile ? 0.72 : 1.08

  // Keyframes across 0 -> 1 scroll progress
  const keyframes = [
    { at: 0.0, x: xAmp, y: 0.22, rotX: 0.08, rotY: -0.48, scale: baseScale * 1.12 },
    { at: 0.24, x: -xAmp * 0.92, y: 0.05, rotX: 0.14, rotY: 2.25, scale: baseScale * 0.96 },
    { at: 0.5, x: xAmp * 0.88, y: -0.1, rotX: -0.08, rotY: 3.85, scale: baseScale * 0.9 },
    { at: 0.76, x: -xAmp * 0.78, y: 0.1, rotX: 0.12, rotY: 5.55, scale: baseScale * 1.0 },
    { at: 1.0, x: xAmp * 0.65, y: 0.0, rotX: 0.04, rotY: Math.PI * 2 - 0.25, scale: baseScale * 0.92 }
  ]

  let a = keyframes[0]
  let b = keyframes[keyframes.length - 1]
  for (let i = 0; i < keyframes.length - 1; i++) {
    if (p >= keyframes[i].at && p <= keyframes[i + 1].at) {
      a = keyframes[i]
      b = keyframes[i + 1]
      break
    }
  }
  const span = Math.max(b.at - a.at, 0.0001)
  const t = Math.min(Math.max((p - a.at) / span, 0), 1)
  // Smoothstep easing
  const ease = t * t * (3 - 2 * t)

  target.x = a.x + (b.x - a.x) * ease
  target.y = a.y + (b.y - a.y) * ease
  target.rotX = a.rotX + (b.rotX - a.rotX) * ease
  target.rotY = a.rotY + (b.rotY - a.rotY) * ease
  target.scale = a.scale + (b.scale - a.scale) * ease
}

function handleScroll() {
  const maxScroll = Math.max(
    document.documentElement.scrollHeight - window.innerHeight,
    1
  )
  scrollProgress = Math.min(Math.max(window.scrollY / maxScroll, 0), 1)
  computeScrollTargets(scrollProgress)
}

function handlePointerMove(e) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1
  pointer.y = (e.clientY / window.innerHeight) * 2 - 1
}

function handleResize() {
  if (!renderer || !camera) return
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
  computeScrollTargets(scrollProgress)
}

onMounted(() => {
  const container = containerRef.value
  if (!container) return

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  try {
    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    )
    camera.position.set(0, 0, 5.4)

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(window.innerWidth, window.innerHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.25
    container.appendChild(renderer.domElement)

    // Studio gold lighting rig
    const ambient = new THREE.AmbientLight(0xffffff, 0.55)
    scene.add(ambient)

    const keyLight = new THREE.DirectionalLight(0xffe169, 3.2)
    keyLight.position.set(4, 5, 6)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0xffcc03, 2.4)
    rimLight.position.set(-5, 2, -4)
    scene.add(rimLight)

    const fillLight = new THREE.PointLight(0xffffff, 1.4, 20)
    fillLight.position.set(-3, -3, 5)
    scene.add(fillLight)

    modelGroup = new THREE.Group()
    scene.add(modelGroup)

    const loader = new GLTFLoader()
    loader.load(
      '/models/warriors-gym-logo.glb',
      (gltf) => {
        if (disposed) return
        const root = gltf.scene
        root.traverse((child) => {
          if (child.isMesh) {
            child.material = new THREE.MeshStandardMaterial({
              color: 0xffcc03,
              metalness: 0.88,
              roughness: 0.22,
              emissive: 0x1a1300,
              emissiveIntensity: 0.35
            })
          }
        })
        modelGroup.add(root)
        handleScroll()
        modelGroup.position.set(target.x, target.y, target.z)
        modelGroup.rotation.set(target.rotX, target.rotY, 0)
        modelGroup.scale.setScalar(target.scale)
      },
      undefined,
      (err) => {
        console.warn('Could not load 3D Warriors Gym logo:', err)
      }
    )

    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    handleScroll()

    const clock = new THREE.Clock()
    const animate = () => {
      if (disposed) return
      animFrameId = requestAnimationFrame(animate)

      const elapsed = clock.getElapsedTime()
      if (modelGroup) {
        const damp = reduceMotion ? 1 : 0.065
        const floatY = reduceMotion ? 0 : Math.sin(elapsed * 1.4) * 0.08
        const parallaxY = reduceMotion ? 0 : pointer.x * 0.16
        const parallaxX = reduceMotion ? 0 : pointer.y * 0.08

        modelGroup.position.x += (target.x - modelGroup.position.x) * damp
        modelGroup.position.y += (target.y + floatY - modelGroup.position.y) * damp
        modelGroup.rotation.x += (target.rotX + parallaxX - modelGroup.rotation.x) * damp
        modelGroup.rotation.y += (target.rotY + parallaxY - modelGroup.rotation.y) * damp

        const nextScale =
          modelGroup.scale.x + (target.scale - modelGroup.scale.x) * damp
        modelGroup.scale.setScalar(nextScale)
      }

      renderer.render(scene, camera)
    }
    animate()
  } catch (err) {
    console.warn('WebGL 3D background disabled:', err)
  }
})

onBeforeUnmount(() => {
  disposed = true
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('pointermove', handlePointerMove)
  if (animFrameId) cancelAnimationFrame(animFrameId)
  if (renderer) {
    renderer.dispose()
    if (renderer.domElement?.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement)
    }
  }
})
</script>

<template>
  <div ref="containerRef" class="logo-3d-stage" aria-hidden="true"></div>
</template>

<style scoped>
.logo-3d-stage {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.42;
}

@media (max-width: 860px) {
  .logo-3d-stage {
    opacity: 0.24;
  }
}
</style>
