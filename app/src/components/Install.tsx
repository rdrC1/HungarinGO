import { useEffect, useState, type ReactNode } from 'react'
import { useInstall, type Platform } from '../install'
import { Icon, type IconName } from '../icons'
import { Sheet } from './ui'

const DISMISS_KEY = 'hungaringo:install-later'
const chromium = /Chrome|Chromium|Edg\//.test(navigator.userAgent)
const canInstallHere = (p: Platform) => p !== 'inapp' && (p !== 'desktop-other' || chromium)

function Steps({ steps }: { steps: [IconName | null, ReactNode][] }) {
  return (
    <ol className="install-steps">
      {steps.map(([icon, text], i) => (
        <li key={i}>
          <span className="install-n num">{i + 1}</span>
          <span className="grow">{text}</span>
          {icon && <Icon name={icon} size={22} className="faint" />}
        </li>
      ))}
    </ol>
  )
}

function howTo(p: Platform): ReactNode {
  switch (p) {
    case 'ios':
      return (
        <Steps
          steps={[
            ['share', <>Koppints a <b>Megosztás</b> gombra (Safariban alul, iPaden fent).</>],
            ['plusSquare', <>Válaszd a <b>Főképernyőhöz adás</b> pontot.</>],
            [null, <>Koppints a <b>Hozzáadás</b> gombra.</>],
          ]}
        />
      )
    case 'android-menu':
      return (
        <Steps
          steps={[
            ['menuDots', <>Nyisd meg a böngésző menüjét.</>],
            [null, <>Válaszd az <b>Alkalmazás telepítése</b> vagy a <b>Hozzáadás a kezdőképernyőhöz</b> pontot.</>],
          ]}
        />
      )
    case 'mac-safari':
      return <Steps steps={[[null, <>A menüsorban: <b>Fájl → Hozzáadás a Dockhoz</b>.</>]]} />
    case 'inapp':
      return (
        <p className="muted">
          Ebben a beépített böngészőben nem telepíthető. Nyisd meg a jobb felső menüből{' '}
          <b>böngészőben</b> (Safari vagy Chrome), és ott telepítsd.
        </p>
      )
    case 'desktop-other':
      return chromium ? (
        <Steps
          steps={[
            [null, <>Kattints a címsor jobb szélén a <b>telepítés</b> ikonra,</>],
            ['menuDots', <>vagy a menüben: <b>Alkalmazás telepítése</b>.</>],
          ]}
        />
      ) : (
        <p className="muted">
          Ez a böngésző nem tud alkalmazást telepíteni. Nyisd meg az oldalt <b>Chrome</b>-ban vagy <b>Edge</b>-ben, és
          ott telepítsd.
        </p>
      )
    default:
      return null
  }
}

/** The install sheet itself; also opened from the Profile screen. */
export function InstallSheet({ onClose }: { onClose: () => void }) {
  const install = useInstall()
  const [done, setDone] = useState(false)
  const ok = done || install.installed

  return (
    <Sheet title={ok ? 'Telepítve' : 'Telepítsd az appot'} onClose={onClose}>
      <div className="install">
        {ok ? (
          <>
            <p>Mostantól a kezdőképernyőről vagy az alkalmazások közül indítsd: így offline is működik.</p>
            <button className="btn block" onClick={onClose}>
              Rendben
            </button>
          </>
        ) : (
          <>
            <p>Saját ikonról, teljes képernyőn indul, és internet nélkül is működik.</p>
            {install.canPrompt ? (
              <button className="btn block" onClick={async () => setDone(await install.prompt())}>
                <Icon name="download" size={20} /> Telepítés
              </button>
            ) : (
              <>
                {howTo(install.platform)}
                {canInstallHere(install.platform) && (
                  <p className="faint install-note">Ha már telepítetted, nyisd meg onnan.</p>
                )}
              </>
            )}
            <button className="btn secondary block" onClick={onClose}>
              Most nem
            </button>
          </>
        )}
      </div>
    </Sheet>
  )
}

/** Pops up once per browser session whenever the app is opened in a browser tab instead of as the installed app. */
export function InstallPrompt({ paused }: { paused: boolean }) {
  const { standalone } = useInstall()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (standalone || sessionStorage.getItem(DISMISS_KEY)) return
    // give the browser a moment to offer its own install dialog
    const t = window.setTimeout(() => setOpen(true), 1500)
    return () => window.clearTimeout(t)
  }, [standalone])

  if (!open || paused || standalone) return null
  return (
    <InstallSheet
      onClose={() => {
        sessionStorage.setItem(DISMISS_KEY, '1')
        setOpen(false)
      }}
    />
  )
}
