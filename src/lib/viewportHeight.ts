/** Size the app to the visible iOS Safari viewport (excludes browser chrome). */
export function bindViewportHeight() {
  const root = document.documentElement

  const sync = () => {
    const viewport = window.visualViewport
    // Prefer visualViewport; fall back to innerHeight. Do not use layout
    // viewport / inset:0 — that leaves a cream gap above the Safari bar.
    const height = Math.round(viewport?.height ?? window.innerHeight)
    root.style.setProperty('--app-height', `${height}px`)
  }

  const syncFrame = () => {
    window.requestAnimationFrame(sync)
  }

  sync()
  window.addEventListener('resize', syncFrame)
  window.addEventListener('orientationchange', syncFrame)
  window.visualViewport?.addEventListener('resize', syncFrame)
  window.visualViewport?.addEventListener('scroll', syncFrame)

  return () => {
    window.removeEventListener('resize', syncFrame)
    window.removeEventListener('orientationchange', syncFrame)
    window.visualViewport?.removeEventListener('resize', syncFrame)
    window.visualViewport?.removeEventListener('scroll', syncFrame)
  }
}
