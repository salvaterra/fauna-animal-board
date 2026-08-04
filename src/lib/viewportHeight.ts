/** Keep --app-height locked to the visible viewport (iOS Safari URL bar safe). */
export function bindViewportHeight() {
  const root = document.documentElement

  const sync = () => {
    const viewport = window.visualViewport
    const height = viewport?.height ?? window.innerHeight
    const offset = viewport?.offsetTop ?? 0
    root.style.setProperty('--app-height', `${Math.round(height)}px`)
    root.style.setProperty('--app-top', `${Math.round(offset)}px`)
  }

  sync()
  window.addEventListener('resize', sync)
  window.visualViewport?.addEventListener('resize', sync)
  window.visualViewport?.addEventListener('scroll', sync)

  return () => {
    window.removeEventListener('resize', sync)
    window.visualViewport?.removeEventListener('resize', sync)
    window.visualViewport?.removeEventListener('scroll', sync)
  }
}
