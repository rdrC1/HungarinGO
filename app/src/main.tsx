import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/figtree/wght.css'
import './index.css'
import App from './App.tsx'
import { startUpdates } from './update'
import { guardPage } from './guard'
import { loadNotes } from './learn'
import { getState } from './store'
import { SUBJECT_ORDER } from './data'
import type { SubjectId } from './types'

startUpdates()
guardPage()

// the first screen is Tananyag: fetch its notes while React starts
{
  const fromHash = location.hash.split('/')[2] as SubjectId
  const s = getState()
  if (s.onboarded) loadNotes(SUBJECT_ORDER.includes(fromHash) ? fromHash : s.current).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
