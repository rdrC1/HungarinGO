/*
 * The app behaves like an app: no page zoom and no copying outside form fields.
 * The crop viewer (.zoom-view) handles its own pinch and wheel zoom.
 */

const editable = (t: EventTarget | null) =>
  t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable="true"]')
const inZoomView = (t: EventTarget | null) => t instanceof Element && !!t.closest('.zoom-view')

export function guardPage() {
  // copying / cutting text from the page
  for (const type of ['copy', 'cut'] as const)
    document.addEventListener(type, (e) => {
      if (!editable(e.target) && !editable(document.activeElement)) e.preventDefault()
    })
  document.addEventListener('selectstart', (e) => {
    if (!editable(e.target)) e.preventDefault()
  })

  // pinch zoom: iOS ignores user-scalable=no, so stop its gesture events and two-finger moves
  const stopGesture = (e: Event) => !inZoomView(e.target) && e.preventDefault()
  document.addEventListener('gesturestart', stopGesture, { passive: false })
  document.addEventListener('gesturechange', stopGesture, { passive: false })
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1 && !inZoomView(e.target)) e.preventDefault()
    },
    { passive: false },
  )

  // desktop: ctrl + wheel (and trackpad pinch) and ctrl +/-/0
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey && !inZoomView(e.target)) e.preventDefault()
    },
    { passive: false },
  )
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', 'Add', 'Subtract'].includes(e.key)) e.preventDefault()
  })
}
