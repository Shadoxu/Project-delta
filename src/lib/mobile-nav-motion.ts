import { routePathFromPathname, type TabId } from './routes'

/**
 * Exact order of destinations in the mobile floating bottom dock.
 * Matches MOBILE_ITEMS in SideRail.tsx so directional transitions,
 * indicator gliding, and swipe paging always agree.
 */
export const MOBILE_DOCK_ORDER: readonly TabId[] = [
  'home',
  'learning',
  'notes',
  'tests',
  'syllabus',
  'focus',
] as const

export type NavTransitionKind = 'forward' | 'back' | 'push' | 'pop' | 'none'

/** Map a pathname (with optional deployment base) to its mobile dock index, or -1 for secondary pages. */
export function dockIndexForPath(pathname: string, base?: string): number {
  const cleanRaw = routePathFromPathname(pathname, base)
  const clean = cleanRaw.length > 1 ? cleanRaw.replace(/\/+$/, '') : cleanRaw
  if (clean === '/' || clean === '/home') return 0
  if (clean === '/learning' || clean === '/library' || clean === '/doubts') return 1
  if (clean === '/notes') return 2
  if (clean === '/tests') return 3
  if (clean === '/syllabus') return 4
  if (clean === '/focus') return 5
  return -1
}

/** Determine directional animation when moving between two routes on mobile. */
export function computeNavTransition(fromPath: string, toPath: string, base?: string): NavTransitionKind {
  const fromCleanRaw = routePathFromPathname(fromPath, base)
  const toCleanRaw = routePathFromPathname(toPath, base)
  const fromClean = fromCleanRaw.length > 1 ? fromCleanRaw.replace(/\/+$/, '') : fromCleanRaw
  const toClean = toCleanRaw.length > 1 ? toCleanRaw.replace(/\/+$/, '') : toCleanRaw
  if (fromClean === toClean) return 'none'

  const fromIdx = dockIndexForPath(fromClean, '/')
  const toIdx = dockIndexForPath(toClean, '/')

  if (fromIdx >= 0 && toIdx >= 0) {
    if (toIdx === fromIdx) return 'none'
    return toIdx > fromIdx ? 'forward' : 'back'
  }
  if (fromIdx >= 0 && toIdx < 0) return 'push'
  if (fromIdx < 0 && toIdx >= 0) return 'pop'
  return 'push'
}

export interface SwipeResult {
  targetTab: TabId
  direction: 'forward' | 'back'
}

/**
 * Resolve a touch swipe gesture into a neighboring mobile dock tab change,
 * or null if the gesture was too short, too vertical, or at an edge tab.
 */
export function resolveDockSwipe(
  dx: number,
  dy: number,
  durationMs: number,
  currentIdx: number,
  order: readonly TabId[] = MOBILE_DOCK_ORDER,
): SwipeResult | null {
  if (currentIdx < 0 || currentIdx >= order.length) return null
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)

  // Prefer vertical page scrolling over accidental horizontal switches.
  if (absY * 1.15 > absX) return null

  const isQuickFlick = absX >= 42 && durationMs > 0 && durationMs <= 260
  const isClearDrag = absX >= 64
  if (!isQuickFlick && !isClearDrag) return null

  if (dx < 0) {
    const nextIdx = currentIdx + 1
    if (nextIdx >= order.length) return null
    return { targetTab: order[nextIdx]!, direction: 'forward' }
  }

  const prevIdx = currentIdx - 1
  if (prevIdx < 0) return null
  return { targetTab: order[prevIdx]!, direction: 'back' }
}

/** Pure rubber-band offset for live swipe drag feedback (clamped smoothly). */
export function rubberBandSwipeOffset(dx: number, currentIdx: number, count: number): number {
  const atStart = currentIdx <= 0 && dx > 0
  const atEnd = currentIdx >= count - 1 && dx < 0
  const factor = atStart || atEnd ? 0.14 : 0.34
  const max = atStart || atEnd ? 18 : 42
  return Math.max(-max, Math.min(max, dx * factor))
}

/** Pure decision for mobile bottom-sheet vertical swipe-to-dismiss. */
export function shouldDismissSheet(dy: number, durationMs: number): boolean {
  if (dy <= 0) return false
  if (dy >= 84) return true
  return dy >= 44 && durationMs > 0 && durationMs <= 260
}
