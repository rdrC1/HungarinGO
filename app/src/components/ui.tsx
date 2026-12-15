import { useEffect, type ReactNode } from 'react'
import type { Block, Run } from '../types'

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const Icon = {
  home: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    </svg>
  ),
  review: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </svg>
  ),
  archive: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  ),
  profile: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </svg>
  ),
  close: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  ),
  back: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  ),
  chevron: () => (
    <svg viewBox="0 0 24 24" {...P} width="20" height="20">
      <path d="M9 5l7 7-7 7" />
    </svg>
  ),
  doc: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  ),
  crop: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  ),
  key: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="M10.7 12.3 21 2M16 7l3 3M14 9l2 2" />
    </svg>
  ),
  external: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
    </svg>
  ),
  flame: () => (
    <svg viewBox="0 0 24 24" width="20" height="20">
      <path
        fill="currentColor"
        d="M12 2c1 3.5 5 5.5 5 11a5 5 0 0 1-10 0c0-2.2 1-3.9 2.2-5 .2 1.6 1 2.7 2 3.2C11 8.6 11.3 5 12 2z"
      />
    </svg>
  ),
  bolt: () => (
    <svg viewBox="0 0 24 24" width="20" height="20">
      <path fill="currentColor" d="M13 2 4 14h6l-1 8 9-12h-6z" />
    </svg>
  ),
  check: () => (
    <svg viewBox="0 0 24 24" {...P} strokeWidth={3}>
      <path d="M5 12.5 10 17 19 7" />
    </svg>
  ),
  star: () => (
    <svg viewBox="0 0 24 24">
      <path fill="currentColor" d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
    </svg>
  ),
  book: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zM20 18v3H6" />
    </svg>
  ),
  zoomIn: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3M11 8v6M8 11h6" />
    </svg>
  ),
  zoomOut: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.3-4.3M8 11h6" />
    </svg>
  ),
  download: () => (
    <svg viewBox="0 0 24 24" {...P}>
      <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
    </svg>
  ),
}

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#3e63dd" />
      <rect x="0" y="50" width="22" height="14" fill="#ce2939" />
      <rect x="21" y="50" width="22" height="14" fill="#ffffff" />
      <rect x="42" y="50" width="22" height="14" fill="#2f8f4e" />
      <path
        d="M44 22.5A14 14 0 1 0 46 33H33"
        fill="none"
        stroke="#fff"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0 -4)"
      />
    </svg>
  )
}

export function Sheet({
  title,
  onClose,
  children,
  full,
  actions,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  full?: boolean
  actions?: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className={`sheet${full ? ' full' : ''}`} role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          {actions}
          <button className="iconbtn" onClick={onClose} aria-label="Bezárás">
            <Icon.close />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

function RunView({ run }: { run: Run }) {
  if (typeof run === 'string') return <>{run}</>
  const [text, f] = run
  let el: ReactNode = text
  if (f & 4) el = <sup>{el}</sup>
  if (f & 8) el = <sub>{el}</sub>
  if (f & 2) el = <em>{el}</em>
  if (f & 1) el = <strong>{el}</strong>
  return <>{el}</>
}

export function RichText({ blocks, className }: { blocks: Block[]; className?: string }) {
  return (
    <div className={`rich ${className ?? ''}`}>
      {blocks.map((b, i) => {
        const inner = b.r.map((r, j) => <RunView key={j} run={r} />)
        if (b.t === 'h') return <h4 key={i}>{inner}</h4>
        if (b.t === 'q') return <blockquote key={i}>{inner}</blockquote>
        return <p key={i}>{inner}</p>
      })}
    </div>
  )
}
