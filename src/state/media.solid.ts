// Reactive orientation & viewport metrics (Solid 2.0).
// Layout switches strictly on orientation (landscape vs portrait), never on
// device-type width breakpoints. Auto-scaling reacts smoothly to resize/rotation.

import { createRoot, createSignal } from 'solid-js'
import {
  computeBaseAutoScale,
  resolveOrientation,
  type ViewportOrientation,
} from '@/lib/theme/viewport-scale'

export class MediaQuery {
  #mql: MediaQueryList | null = null
  #value = createSignal(false, { ownedWrite: true })
  #onChange = () => {
    this.#setValue(this.#mql?.matches ?? false)
  }

  constructor(query: string) {
    if (typeof window !== 'undefined') {
      createRoot(() => {
        this.#mql = window.matchMedia(query)
        this.#setValue(this.#mql.matches)
        this.#mql.addEventListener('change', this.#onChange)
      })
    }
  }

  #setValue(v: boolean): void {
    this.#value[1](v)
  }

  get current(): boolean {
    return this.#value[0]()
  }
}

export function mediaQuery(query: string): MediaQuery {
  return new MediaQuery(query)
}

interface ViewportSnapshot {
  width: number
  height: number
  orientation: ViewportOrientation
  autoScale: number
}

function readInitialSnapshot(): ViewportSnapshot {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900, orientation: 'landscape', autoScale: 0.9 }
  }
  const width = window.innerWidth || 1440
  const height = window.innerHeight || 900
  const orientation = resolveOrientation(width, height)
  document.documentElement.dataset.orientation = orientation
  return {
    width,
    height,
    orientation,
    autoScale: computeBaseAutoScale(width, height, orientation),
  }
}

const initialSnap = readInitialSnapshot()
const [viewportSig, setViewportSig] = createSignal<ViewportSnapshot>(initialSnap, {
  ownedWrite: true,
})

if (typeof window !== 'undefined') {
  let lastOrientation: ViewportOrientation = initialSnap.orientation
  let lastWidth = initialSnap.width
  let lastScreenOrientationType = window.screen?.orientation?.type ?? ''

  const syncViewport = (forceOrientation = false) => {
    const width = window.innerWidth || 1440
    const height = window.innerHeight || 900
    const curScreenType = window.screen?.orientation?.type ?? ''
    const screenRotated = curScreenType !== lastScreenOrientationType
    lastScreenOrientationType = curScreenType

    const activeEl = document.activeElement
    const editingInput =
      activeEl instanceof HTMLElement &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.isContentEditable)

    // Guard portrait layouts from flipping to landscape solely because a mobile
    // soft keyboard reduced viewport height while typing in a form field.
    let nextOrientation = resolveOrientation(width, height)
    if (
      !forceOrientation &&
      !screenRotated &&
      editingInput &&
      lastOrientation === 'portrait' &&
      Math.abs(width - lastWidth) < 24
    ) {
      nextOrientation = 'portrait'
    }

    lastOrientation = nextOrientation
    lastWidth = width
    document.documentElement.dataset.orientation = nextOrientation
    setViewportSig({
      width,
      height,
      orientation: nextOrientation,
      autoScale: computeBaseAutoScale(width, height, nextOrientation),
    })
  }

  window.addEventListener('resize', () => syncViewport(false), { passive: true })
  window.addEventListener('orientationchange', () => syncViewport(true), { passive: true })
  window.screen?.orientation?.addEventListener?.('change', () => syncViewport(true))
}

export const viewport = {
  get width(): number {
    return viewportSig().width
  },
  get height(): number {
    return viewportSig().height
  },
  get orientation(): ViewportOrientation {
    return viewportSig().orientation
  },
  get autoScale(): number {
    return viewportSig().autoScale
  },
}

export const isLandscape = {
  get current(): boolean {
    return viewportSig().orientation === 'landscape'
  },
}

export const isPortrait = {
  get current(): boolean {
    return viewportSig().orientation === 'portrait'
  },
}

// Backwards-compatible alias: portrait layout replaces device-width mobile checks.
export const isMobile = isPortrait
