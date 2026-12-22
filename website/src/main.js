import { createApp } from 'vue'
import './style.css'

const isAdminRoute = window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')

async function mountApp() {
  const { default: RootComponent } = isAdminRoute
    ? await import('./admin/AdminApp.vue')
    : await import('./App.vue')
  createApp(RootComponent).mount('#app')
}

mountApp()
