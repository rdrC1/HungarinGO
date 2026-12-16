// Phosphor icons (MIT), inlined at build time: only the handful the app actually uses.
import house from '@phosphor-icons/core/assets/regular/house.svg?raw'
import houseFill from '@phosphor-icons/core/assets/fill/house-fill.svg?raw'
import repeat from '@phosphor-icons/core/assets/regular/arrows-clockwise.svg?raw'
import repeatFill from '@phosphor-icons/core/assets/bold/arrows-clockwise-bold.svg?raw'
import user from '@phosphor-icons/core/assets/regular/user.svg?raw'
import userFill from '@phosphor-icons/core/assets/fill/user-fill.svg?raw'
import x from '@phosphor-icons/core/assets/bold/x-bold.svg?raw'
import caretLeft from '@phosphor-icons/core/assets/bold/caret-left-bold.svg?raw'
import caretRight from '@phosphor-icons/core/assets/bold/caret-right-bold.svg?raw'
import caretDown from '@phosphor-icons/core/assets/bold/caret-down-bold.svg?raw'
import check from '@phosphor-icons/core/assets/bold/check-bold.svg?raw'
import fire from '@phosphor-icons/core/assets/fill/fire-fill.svg?raw'
import play from '@phosphor-icons/core/assets/fill/play-fill.svg?raw'
import pause from '@phosphor-icons/core/assets/fill/pause-fill.svg?raw'
import zoomIn from '@phosphor-icons/core/assets/regular/magnifying-glass-plus.svg?raw'
import zoomOut from '@phosphor-icons/core/assets/regular/magnifying-glass-minus.svg?raw'
import download from '@phosphor-icons/core/assets/regular/download-simple.svg?raw'
import external from '@phosphor-icons/core/assets/regular/arrow-square-out.svg?raw'
import minus from '@phosphor-icons/core/assets/bold/minus-bold.svg?raw'
import share from '@phosphor-icons/core/assets/regular/export.svg?raw'
import plusSquare from '@phosphor-icons/core/assets/regular/plus-square.svg?raw'
import book from '@phosphor-icons/core/assets/regular/book-open.svg?raw'
import bookFill from '@phosphor-icons/core/assets/fill/book-open-fill.svg?raw'
import bulb from '@phosphor-icons/core/assets/regular/lightbulb.svg?raw'
import warn from '@phosphor-icons/core/assets/regular/warning.svg?raw'
import checkCircle from '@phosphor-icons/core/assets/fill/check-circle-fill.svg?raw'
import circle from '@phosphor-icons/core/assets/regular/circle.svg?raw'
import exam from '@phosphor-icons/core/assets/regular/exam.svg?raw'
import examFill from '@phosphor-icons/core/assets/fill/exam-fill.svg?raw'
import lock from '@phosphor-icons/core/assets/regular/lock-simple.svg?raw'
import menuDots from '@phosphor-icons/core/assets/bold/dots-three-vertical-bold.svg?raw'

const inner = (svg: string) => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')

const ICONS = {
  exam,
  examFill,
  lock,
  book,
  bookFill,
  bulb,
  warn,
  checkCircle,
  circle,
  share,
  plusSquare,
  menuDots,
  house,
  houseFill,
  repeat,
  repeatFill,
  user,
  userFill,
  x,
  caretLeft,
  caretRight,
  caretDown,
  check,
  fire,
  play,
  pause,
  zoomIn,
  zoomOut,
  download,
  external,
  minus,
}
const PATHS = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, inner(v)])) as Record<IconName, string>

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className ? `ico ${className}` : 'ico'}
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  )
}
