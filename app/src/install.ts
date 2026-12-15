import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}

let deferred: BeforeInstallPromptEvent | null = null
let installed = false
const subs = new Set<() => void>()
const notify = () => subs.forEach((f) => f())

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as BeforeInstallPromptEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  deferred = null
  installed = true
  notify()
})

/** Every display mode an installed PWA can run in (the manifest asks for window-controls-overlay on desktop). */
const APP_MODES = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay']
const queries = APP_MODES.map((m) => window.matchMedia(`(display-mode: ${m})`))
queries.forEach((q) => q.addEventListener('change', notify))

/** True when the page runs as the installed app, not in a browser tab. */
export function isStandalone() {
  return (
    queries.some((q) => q.matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true || // iOS home screen
    document.referrer.startsWith('android-app://') // Android trusted web activity
  )
}

export type Platform =
  | 'prompt' // Chrome, Edge, Samsung Internet…: the browser's own install dialog
  | 'ios' // iPhone, iPad: Share → Add to Home Screen
  | 'mac-safari' // Safari on a Mac: File → Add to Dock
  | 'inapp' // Facebook, Instagram, Messenger… in-app browsers cannot install
  | 'android-menu' // Android browser without the dialog: menu → Install / Add to Home screen
  | 'desktop-other' // e.g. Firefox on a computer: no install support

function platform(): Platform {
  if (deferred) return 'prompt'
  const ua = navigator.userAgent
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat/i.test(ua)) return 'inapp'
  if (/iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android-menu'
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua)) return 'mac-safari'
  return 'desktop-other'
}

export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force((x) => x + 1)
    subs.add(f)
    return () => {
      subs.delete(f)
    }
  }, [])
  const p = platform()
  return {
    canPrompt: !!deferred,
    ios: p === 'ios',
    platform: p,
    standalone: isStandalone(),
    installed,
    prompt: async () => {
      if (!deferred) return false
      const ev = deferred
      await ev.prompt()
      const { outcome } = await ev.userChoice
      deferred = null
      notify()
      return outcome === 'accepted'
    },
  }
}
