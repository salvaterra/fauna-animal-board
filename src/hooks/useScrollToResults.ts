import { useEffect } from 'react'

/** Scroll the results panel into view, even if the user already scrolled. */
export function scrollToResults() {
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  const behavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth'

  const tryScroll = (triesLeft: number) => {
    const el = document.getElementById('results')
    if (!el) {
      if (triesLeft > 0) {
        requestAnimationFrame(() => tryScroll(triesLeft - 1))
      }
      return
    }

    const scroller = document.scrollingElement ?? document.documentElement
    const top = el.getBoundingClientRect().top + scroller.scrollTop - 8
    scroller.scrollTo({ top: Math.max(0, top), behavior })
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(() => tryScroll(16))
  })
}

export function useScrollToResults(searched: boolean, loading: boolean) {
  // Depend on both flags so each new search re-scrolls: loading flips
  // true at start and false when results land (searched alone stays true).
  useEffect(() => {
    if (!searched && !loading) return
    scrollToResults()
  }, [searched, loading])
}
