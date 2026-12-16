import { useEffect, type ReactNode } from 'react'
import { Icon } from '../icons'
import { dayKey, liveStreak, useStore } from '../store'
import type { Block, Run } from '../types'

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="ico">
      <rect width="64" height="64" rx="16" fill="var(--brand)" />
      <path
        d="M44.5 23A14.5 14.5 0 1 0 46.5 33H33.5"
        fill="none"
        stroke="var(--on-brand)"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Bar({ value, color, label }: { value: number; color?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      style={color ? ({ '--fill': color } as React.CSSProperties) : undefined}
    >
      <i style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Streak and today's goal, shown in page headers. */
export function Stats() {
  const streak = useStore((s) => liveStreak(s))
  const today = useStore((s) => s.days[dayKey()] ?? 0)
  const goal = useStore((s) => s.goal)
  const frac = Math.min(1, today / goal)
  const C = 2 * Math.PI * 11
  return (
    <>
      <span className={`stat-pill flame${streak ? '' : ' off'}`} title={`${streak} napos sorozat`}>
        <Icon name="fire" size={18} />
        {streak}
      </span>
      <span
        className={`stat-pill goal-pill${frac >= 1 ? ' hit' : ''}`}
        title={`Mai cél: ${today} / ${goal} XP`}
        aria-label={`Mai cél: ${today} / ${goal} XP`}
      >
        <svg viewBox="0 0 28 28" width="18" height="18" aria-hidden="true">
          <circle cx="14" cy="14" r="11" />
          <circle
            cx="14"
            cy="14"
            r="11"
            className="goal-fill"
            style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac) }}
          />
        </svg>
        <span className="num">
          {today}/{goal}
        </span>
      </span>
    </>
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
      <div
        className={`sheet${full ? ' full' : ''}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h3>{title}</h3>
          {actions}
          <button className="iconbtn" onClick={onClose} aria-label="Bezárás">
            <Icon name="x" />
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

const PTS_LINE = /^\s*\d+(,\d+)?\s*pont\s*$/

export function RichText({ blocks, className }: { blocks: Block[]; className?: string }) {
  return (
    <div className={`rich ${className ?? ''}`}>
      {blocks.map((b, i) => {
        // "6 pont" lines come from the answer boxes of the paper: show them as quiet labels
        if (b.r.length === 1 && typeof b.r[0] === 'string' && PTS_LINE.test(b.r[0]))
          return (
            <p key={i} className="rich-pts">
              {b.r[0].trim()}
            </p>
          )
        const inner = b.r.map((r, j) => <RunView key={j} run={r} />)
        if (b.t === 'h') return <h4 key={i}>{inner}</h4>
        if (b.t === 'q') return <blockquote key={i}>{inner}</blockquote>
        return <p key={i}>{inner}</p>
      })}
    </div>
  )
}
