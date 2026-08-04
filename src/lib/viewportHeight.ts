/** Size document to the largest usable visible height (avoids cream gaps on iOS). */
export function bindViewportHeight() {
  const root = document.documentElement

  const sync = () => {
    const vv = window.visualViewport?.height ?? 0
    const inner = window.innerHeight || 0
    const client = root.clientHeight || 0
    // Take the max — a too-small value leaves the cream band above Safari's bar.
    const height = Math.round(Math.max(vv, inner, client, 0))
    if (height <= 0) return
    root.style.setProperty('--app-height', `${height}px`)
    root.style.height = `${height}px`
    document.body.style.height = `${height}px`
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
