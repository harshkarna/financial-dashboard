'use client'

import { useEffect } from 'react'

const SELECTOR = '.nw-card, .nw-spotlight'

/** One delegated listener that feeds the pointer position to the card under it. */
export function useSpotlight() {
  useEffect(() => {
    if (window.matchMedia('(hover: none)').matches) return
    let current: HTMLElement | null = null

    const clear = (el: HTMLElement | null) => {
      el?.style.removeProperty('--mx')
      el?.style.removeProperty('--my')
    }
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(SELECTOR) as HTMLElement | null
      if (el !== current) {
        clear(current)
        current = el
      }
      if (!el) return
      const rect = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`)
      el.style.setProperty('--my', `${e.clientY - rect.top}px`)
    }
    const onLeave = () => {
      clear(current)
      current = null
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      clear(current)
    }
  }, [])
}
