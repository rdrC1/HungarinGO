import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DATA } from '../data'
import type { AudioTrack } from '../types'
import './audio.css'

/* ------------------------------------------------------------------ */
/* Tiny global "now playing" store: one <audio> element for the whole */
/* app, so playback continues seamlessly between tasks and screens.    */
/* ------------------------------------------------------------------ */

interface Playing {
  tracks: AudioTrack[]
  i: number
  title: string // e.g. "Angol 2024. május – Hallott szövegértés"
}

let playing: Playing | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export function playAudio(tracks: AudioTrack[], i: number, title: string) {
  if (playing && playing.tracks === tracks && playing.i === i) {
    const el = document.getElementById('hg-audio') as HTMLAudioElement | null
    el?.play().catch(() => {})
    return
  }
  playing = { tracks, i, title }
  emit()
}

export function stopAudio() {
  playing = null
  emit()
}

export function useNowPlaying() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => playing,
  )
}

/** Bundled copy if the pipeline downloaded one, otherwise stream live from the official server. */
export function trackSrc(t: AudioTrack) {
  return t.file ? `${DATA}${t.file}` : t.url
}

const fmt = (s: number) =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––'

const RATES = [0.75, 0.9, 1, 1.1, 1.25]

export function AudioPlayer() {
  const now = useNowPlaying()
  const ref = useRef<HTMLAudioElement>(null)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(NaN)
  const [paused, setPaused] = useState(true)
  const [buffering, setBuffering] = useState(false)
  const [err, setErr] = useState(false)
  const [rate, setRate] = useState(1)
  const [usedFallback, setUsedFallback] = useState(false)

  const track = now ? now.tracks[now.i] : null
  const src = track ? (usedFallback ? track.url : trackSrc(track)) : undefined

  // new track: reset + autoplay
  useEffect(() => {
    setErr(false)
    setT(0)
    setDur(NaN)
    const el = ref.current
    if (!el || !src) return
    el.playbackRate = rate
    el.play().catch(() => setPaused(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  useEffect(() => setUsedFallback(false), [track])

  // lock-screen / headset controls (iOS, Android, desktop media keys)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !now || !track) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: now.title,
      album: 'HungarinGO',
      artwork: [{ src: `${import.meta.env.BASE_URL}icon-512.png`, sizes: '512x512', type: 'image/png' }],
    })
    const el = ref.current
    const ms = navigator.mediaSession
    ms.setActionHandler('play', () => el?.play())
    ms.setActionHandler('pause', () => el?.pause())
    ms.setActionHandler('seekbackward', () => el && (el.currentTime = Math.max(0, el.currentTime - 10)))
    ms.setActionHandler('seekforward', () => el && (el.currentTime = el.currentTime + 10))
    ms.setActionHandler('previoustrack', now.i > 0 ? () => playAudio(now.tracks, now.i - 1, now.title) : null)
    ms.setActionHandler(
      'nexttrack',
      now.i + 1 < now.tracks.length ? () => playAudio(now.tracks, now.i + 1, now.title) : null,
    )
  }, [now, track])

  if (!now || !track) return null
  const el = ref.current
  const seek = (d: number) => el && (el.currentTime = Math.min(Math.max(0, el.currentTime + d), dur || 1e9))

  return (
    <div className="player" role="region" aria-label="Hanganyag lejátszó">
      <audio
        id="hg-audio"
        ref={ref}
        src={src}
        preload="auto"
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDur(e.currentTarget.duration)}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onEnded={() => {
          if (now.i + 1 < now.tracks.length) playAudio(now.tracks, now.i + 1, now.title)
        }}
        onError={() => {
          // bundled copy missing? fall back to the official stream once
          if (!usedFallback && track.file) setUsedFallback(true)
          else setErr(true)
        }}
      />
      <div className="player-inner">
        <button
          className="player-play"
          aria-label={paused ? 'Lejátszás' : 'Szünet'}
          onClick={() => (paused ? el?.play().catch(() => setErr(true)) : el?.pause())}
        >
          {buffering && !paused ? (
            <span className="player-spin" />
          ) : paused ? (
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path fill="currentColor" d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z" />
            </svg>
          )}
        </button>
        <div className="player-main">
          <div className="player-title">
            <b>{track.title}</b>
            <small>{err ? 'Nem sikerült lejátszani – ' : now.title}</small>
            {err && (
              <a href={track.url} target="_blank" rel="noreferrer">
                megnyitás
              </a>
            )}
          </div>
          <div className="player-bar">
            <span>{fmt(t)}</span>
            <input
              type="range"
              min={0}
              max={Number.isFinite(dur) ? dur : 0}
              step={0.5}
              value={t}
              onChange={(e) => el && (el.currentTime = +e.target.value)}
              aria-label="Pozíció"
            />
            <span>{fmt(dur)}</span>
          </div>
        </div>
        <div className="player-side">
          <button onClick={() => seek(-10)} aria-label="10 mp vissza">
            −10
          </button>
          <button
            onClick={() => {
              const r = RATES[(RATES.indexOf(rate) + 1) % RATES.length]
              setRate(r)
              if (el) el.playbackRate = r
            }}
            aria-label="Lejátszási sebesség"
          >
            {rate}×
          </button>
          {now.tracks.length > 1 && (
            <select
              value={now.i}
              onChange={(e) => playAudio(now.tracks, +e.target.value, now.title)}
              aria-label="Sáv"
            >
              {now.tracks.map((tr, k) => (
                <option key={k} value={k}>
                  {tr.title}
                </option>
              ))}
            </select>
          )}
          <button onClick={stopAudio} aria-label="Bezárás">
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}
