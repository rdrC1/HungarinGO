import { useCallback, useEffect, useState } from 'react'
import { LEVELS, SUBJECTS, examTitle, loadExam } from './data'
import { useStore } from './store'
import type { ExamMeta } from './types'
import { Lesson, type LessonItem } from './components/Lesson'
import { Icon, LogoMark } from './components/ui'
import { AudioPlayer } from './components/AudioPlayer'
import { Learn } from './screens/Learn'
import { Review } from './screens/Review'
import { Archive } from './screens/Archive'
import { Profile } from './screens/Profile'

type Tab = 'learn' | 'review' | 'archive' | 'profile'
const TABS: { id: Tab; label: string; icon: () => React.JSX.Element }[] = [
  { id: 'learn', label: 'Tanulás', icon: Icon.home },
  { id: 'review', label: 'Gyakorlás', icon: Icon.review },
  { id: 'archive', label: 'Archívum', icon: Icon.archive },
  { id: 'profile', label: 'Profil', icon: Icon.profile },
]

function tabFromHash(): Tab {
  const h = location.hash.replace(/^#\/?/, '').split('/')[0]
  return (TABS.find((t) => t.id === h)?.id ?? 'learn') as Tab
}

function useTheme() {
  const theme = useStore((s) => s.theme)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e1016' : '#f6f7fb')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

export default function App() {
  useTheme()
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [lesson, setLesson] = useState<{ items: LessonItem[]; title: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const due = useStore((s) => {
    const now = Date.now()
    return Object.values(s.tasks).filter((p) => p.due <= now).length
  })

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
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

  const openLesson = useCallback((items: LessonItem[], title: string) => {
    history.pushState({ lesson: true }, '')
    setLesson({ items, title })
  }, [])

  const closeLesson = useCallback(() => {
    if (history.state?.lesson) history.back()
    else setLesson(null)
  }, [])

  const startFromPath = useCallback(
    async (meta: ExamMeta, k: number) => {
      setLoading(true)
      try {
        const exam = await loadExam(meta.id)
        const ids = new Set(meta.lessons[k].ids)
        const items = exam.items.filter((t) => ids.has(t.id)).map((task) => ({ exam, task }))
        openLesson(items, `${SUBJECTS[meta.subject].short} ${examTitle(meta)} ${LEVELS[meta.level].toLowerCase()}`)
      } catch (e) {
        alert(`Nem sikerült betölteni: ${(e as Error).message}`)
      } finally {
        setLoading(false)
      }
    },
    [openLesson],
  )

  return (
    <div className="shell">
      <nav className="tabbar" aria-label="Fő navigáció">
        <div className="logo">
          <LogoMark /> HungarinGO
        </div>
        {TABS.map((t) => (
          <a
            key={t.id}
            className="tab"
            href={`#/${t.id}`}
            aria-current={tab === t.id ? 'page' : undefined}
            style={{ textDecoration: 'none', position: 'relative' }}
          >
            <t.icon />
            <span>{t.label}</span>
            {t.id === 'review' && due > 0 && <span className="badge">{due > 99 ? '99+' : due}</span>}
          </a>
        ))}
      </nav>
      <main className="main">
        {tab === 'learn' && <Learn onStart={startFromPath} />}
        {tab === 'review' && <Review onStart={openLesson} />}
        {tab === 'archive' && <Archive onStart={openLesson} />}
        {tab === 'profile' && <Profile />}
      </main>
      {loading && (
        <div className="sheet-backdrop" style={{ alignItems: 'center' }}>
          <div className="spinner" />
        </div>
      )}
      {lesson && <Lesson items={lesson.items} title={lesson.title} onExit={closeLesson} />}
      <AudioPlayer />
    </div>
  )
}
