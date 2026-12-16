import { registerSW } from 'virtual:pwa-register'

/**
 * Keeps the installed app current.
 *
 * - Checks for a new version on start, whenever the app comes back to the foreground, and hourly.
 *   (Browsers only check on a full page load, and an installed PWA mostly resumes from the background.)
 * - The new service worker takes over by itself; the page then reloads to run the new code, but never in
 *   the middle of a lesson: it waits until the lesson is closed.
 * - Progress lives in localStorage and downloaded papers in their own cache: an update touches neither.
 */

const FLAG = 'hungaringo:updated'
const lessonOpen = () => !!document.querySelector('.lesson')

function reloadWhenSafe() {
  const go = () => {
    sessionStorage.setItem(FLAG, '1')
    window.location.reload()
  }
  if (!lessonOpen()) return go()
  const obs = new MutationObserver(() => {
    if (!lessonOpen()) {
      obs.disconnect()
      go()
    }
  })
  obs.observe(document.body, { childList: true, subtree: true })
}

export function startUpdates() {
  registerSW({
    immediate: true,
    onNeedReload: reloadWhenSafe,
    onRegisteredSW(_url, reg) {
      if (!reg) return
      let last = 0
      const check = () => {
        if (!navigator.onLine || Date.now() - last < 60_000) return
        last = Date.now()
        reg.update().catch(() => {})
      }
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check())
      window.addEventListener('online', check)
      setInterval(check, 60 * 60_000)
    },
  })

  // An old page asking for a code chunk that the new version removed: load the new version instead.
  window.addEventListener('vite:preloadError', (e) => {
    e.preventDefault()
    reloadWhenSafe()
  })

  if (sessionStorage.getItem(FLAG)) {
    sessionStorage.removeItem(FLAG)
    const t = document.createElement('div')
    t.className = 'update-toast'
    t.setAttribute('role', 'status')
    t.textContent = 'Frissítve a legújabb verzióra'
    document.body.append(t)
    setTimeout(() => t.remove(), 3000)
  }
}
