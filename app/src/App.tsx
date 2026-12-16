import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useState, type ComponentType } from 'react'
import { loadItems, type LessonItem } from './course'
import { useStore } from './store'
import { Icon, type IconName } from './icons'
import { LogoMark } from './components/ui'
import { AudioPlayer } from './components/AudioPlayer'
import { InstallPrompt } from './components/Install'
import { Home } from './screens/Home'
import { Review } from './screens/Review'
import Study from './screens/Study'
import { warmScreens, warmSubject } from './preload'

/** A lazy screen that, once preloaded, renders straight away instead of flashing the Suspense fallback. */
function preloadable<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let Ready: ComponentType<P> | null = null
  const get = () => load().then((m) => ((Ready = m.default), m))
  const Lazy = lazy(get)
  const Screen = (props: P) => (Ready ? <Ready {...props} /> : <Lazy {...props} />)
  Screen.preload = get
  return Screen
}

const Lesson = preloadable(() => import('./components/Lesson'))
const Onboarding = preloadable(() => import('./screens/Onboarding'))
const Profile = preloadable(() => import('./screens/Profile'))
const Archive = preloadable(() => import('./screens/Archive'))

type Route = 'learn' | 'study' | 'review' | 'profile' | 'archive'
const TABS: { id: Route; label: string; icon: IconName; active: IconName }[] = [
  { id: 'study', label: 'Tananyag', icon: 'book', active: 'bookFill' },
  { id: 'learn', label: 'Gyakorlás', icon: 'exam', active: 'examFill' },
  { id: 'review', label: 'Ismétlés', icon: 'repeat', active: 'repeatFill' },
  { id: 'profile', label: 'Profil', icon: 'user', active: 'userFill' },
]

function routeFromHash(): Route {
  const h = location.hash.replace(/^#\/?/, '').split('/')[0]
  return (['learn', 'study', 'review', 'profile', 'archive'] as Route[]).includes(h as Route) ? (h as Route) : 'study'
}

function useTheme() {
  const theme = useStore((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#121311' : '#f5f3ee')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

/* -------- starting a lesson from anywhere -------- */
/** practice: task id -> study topic key, so the results count for those topics (and Ismétlés) instead of the course */
type Start = (ids: string[], title: string, practice?: Record<string, string>) => Promise<void>
const LessonCtx = createContext<Start>(async () => {})
export const useStartLesson = () => useContext(LessonCtx)

export default function App() {
  useTheme()
  const onboarded = useStore((s) => s.onboarded)
  const [route, setRoute] = useState<Route>(routeFromHash)
  const [lesson, setLesson] = useState<{
    items: LessonItem[]
    title: string
    practice?: Record<string, string>
  } | null>(null)
  const [loading, setLoading] = useState(false)
  const due = useStore((s) => {
    const now = Date.now()
    let n = 0
    for (const k in s.drill) if (s.drill[k].due <= now) n++
    return n
  })

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash())
      window.scrollTo(0, 0)
    }
    // Android back button / browser back closes an open lesson instead of leaving the app.
    const onPop = (e: PopStateEvent) => {
      if (!e.state?.lesson) setLesson(null)
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onPop)
    }
  }, [])

  // warm up what the learner is likely to open: their subjects' notes and catalogs, then the other screens
  const plan = useStore((s) => s.plan)
  const current = useStore((s) => s.current)
  useEffect(() => {
    if (!onboarded) return
    warmSubject(current, plan[current], true)
    for (const sub of Object.keys(plan) as (keyof typeof plan)[]) warmSubject(sub, plan[sub])
    warmScreens([Lesson.preload, Profile.preload, Archive.preload])
  }, [onboarded, plan, current])

  const start = useCallback<Start>(async (ids, title, practice) => {
    // preloaded lessons open at once: show the spinner only if loading really takes a while
    const slow = window.setTimeout(() => setLoading(true), 200)
    try {
      const items = await loadItems(ids)
      if (!items.length) throw new Error('A feladatok nem tölthetők be.')
      history.pushState({ lesson: true }, '')
      setLesson({ items, title, practice })
    } catch (e) {
      alert(`Nem sikerült betölteni: ${(e as Error).message}`)
    } finally {
      clearTimeout(slow)
      setLoading(false)
    }
  }, [])

  const closeLesson = useCallback(() => {
    if (history.state?.lesson) history.back()
    else setLesson(null)
  }, [])

  return (
    <LessonCtx.Provider value={start}>
      {!onboarded ? (
        <Suspense fallback={<div className="spinner" />}>
          <Onboarding />
        </Suspense>
      ) : (
        <div className="shell">
          <nav className="tabbar" aria-label="Fő navigáció">
            <div className="logo">
              <LogoMark size={30} /> HungarinGO
            </div>
            {TABS.map((t) => {
              const on = route === t.id || (t.id === 'profile' && route === 'archive')
              return (
                <a key={t.id} className="tab" href={`#/${t.id}`} aria-current={on ? 'page' : undefined}>
                  <Icon name={on ? t.active : t.icon} size={24} />
                  <span>{t.label}</span>
                  {t.id === 'review' && due > 0 && <span className="dot">{due > 99 ? '99+' : due}</span>}
                </a>
              )
            })}
          </nav>
          <main className="main">
            <Suspense fallback={<div className="spinner" />}>
              <div key={route} className="screen-in">
                {route === 'learn' && <Home />}
                {route === 'study' && <Study />}
                {route === 'review' && <Review />}
                {route === 'profile' && <Profile />}
                {route === 'archive' && <Archive />}
              </div>
            </Suspense>
          </main>
        </div>
      )}
      {loading && (
        <div className="overlay">
          <div className="spinner" />
        </div>
      )}
      {lesson && (
        <Suspense
          fallback={
            <div className="overlay">
              <div className="spinner" />
            </div>
          }
        >
          <Lesson items={lesson.items} title={lesson.title} practice={lesson.practice} onExit={closeLesson} />
        </Suspense>
      )}
      <AudioPlayer />
      {onboarded && <InstallPrompt paused={!!lesson || loading} />}
    </LessonCtx.Provider>
  )
}
