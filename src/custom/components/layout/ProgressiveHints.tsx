// ProgressiveHints — zero-pill in-context Discovery Guide.
// Immediately after first-time bootup completes, highlights controls and
// opens interactive anchored callout cards right beside each target so users
// see WHERE to click and HOW each feature works without a floating Guide pill.
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import {
  ArrowRight,
  Check,
  X,
} from '@/components/icons'
import { playActionTick } from '@/lib/sound'
import { cn } from '@/lib/utils'
import {
  computeDiscoveryProgress,
  getDiscoverySpot,
  resolveBeaconCoords,
  resolveBeaconsForTab,
  type DiscoverySpot,
  type ProgressiveHintId,
} from './onboarding-profile'

interface BoxRect {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

interface MeasuredBeacon {
  spot: DiscoverySpot
  rect: BoxRect
  x: number
  y: number
}

/** Picks the first visible DOM element matching selector (desktop vs mobile nav). */
function findVisibleElement(selector: string): HTMLElement | null {
  const nodes = document.querySelectorAll(selector)
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i] as HTMLElement
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) return el
  }
  return null
}

function measureToOverlay(el: HTMLElement, overlayEl: HTMLElement): BoxRect | null {
  const r = el.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return null
  const ov = overlayEl.getBoundingClientRect()
  const cw = overlayEl.clientWidth || window.innerWidth
  const ch = overlayEl.clientHeight || window.innerHeight
  const sx = ov.width > 0 ? cw / ov.width : 1
  const sy = ov.height > 0 ? ch / ov.height : 1
  const left = (r.left - ov.left) * sx
  const top = (r.top - ov.top) * sy
  const width = r.width * sx
  const height = r.height * sy
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  }
}

export default function ProgressiveHints(): JSX.Element {
  const [beacons, setBeacons] = createSignal<MeasuredBeacon[]>([])
  const [activeId, setActiveId] = createSignal<ProgressiveHintId | null>(null)
  const [activeRect, setActiveRect] = createSignal<BoxRect | null>(null)
  const [ovSize, setOvSize] = createSignal<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  })
  const [mediaOpen, setMediaOpen] = createSignal(false)

  let overlayEl: HTMLDivElement | undefined
  let pendingShowTimer = 0
  let pausedTabs = new Set<string>()

  const [modalOpen, setModalOpen] = createSignal(false)

  const isVisible = createMemo(() => {
    if (!app.onboardingDone || app.onboardingActive) return false
    if (mediaOpen() || modalOpen()) return false
    if (app.onboardingHintsMuted) return false
    return true
  })

  const progress = createMemo(() =>
    computeDiscoveryProgress(
      app.onboardingPace,
      app.onboardingDismissedHints,
      app.onboardingCompletedHints,
    ),
  )

  const activeSpot = createMemo<DiscoverySpot | null>(() => {
    const id = activeId()
    return id ? getDiscoverySpot(id) : null
  })

  function measureAll() {
    if (!overlayEl || !isVisible()) {
      setBeacons([])
      setActiveRect(null)
      return
    }
    const cw = overlayEl.clientWidth || window.innerWidth
    const ch = overlayEl.clientHeight || window.innerHeight
    setOvSize({ w: cw, h: ch })

    const s = appStore.getState()
    const eligible = resolveBeaconsForTab(
      s.activeTab,
      s.onboardingDismissedHints,
      s.onboardingCompletedHints,
      s.onboardingHintsMuted,
    )

    const measured: MeasuredBeacon[] = []
    for (const spot of eligible) {
      const el = findVisibleElement(spot.selector)
      if (!el) continue
      const rect = measureToOverlay(el, overlayEl)
      if (!rect) continue
      // Only show beacons whose anchor is actually within the viewport vertically
      if (rect.bottom < 0 || rect.top > ch || rect.right < 0 || rect.left > cw) continue
      const pos = resolveBeaconCoords(rect, spot.beaconCorner)
      measured.push({ spot, rect, x: pos.x, y: pos.y })
    }
    setBeacons(measured)

    const currId = activeId()
    if (currId) {
      const spot = getDiscoverySpot(currId)
      const el = spot ? findVisibleElement(spot.selector) : null
      if (spot && el) {
        setActiveRect(measureToOverlay(el, overlayEl))
      } else {
        setActiveRect(null)
      }
    } else {
      setActiveRect(null)
    }
  }

  // Track if a .media-01 video modal is currently open so beacons stay out of the way
  onSettled(() => {
    const checkOverlays = () => {
      setMediaOpen(!!document.querySelector('.media-01.is-player-open'))
      setModalOpen(
        !!document.querySelector('[role="dialog"][aria-modal="true"]:not([data-discovery-callout])'),
      )
    }
    checkOverlays()
    const mo = new MutationObserver(checkOverlays)
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-modal', 'role'] })

    let rafId = 0
    const scheduleMeasure = () => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(measureAll)
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeId()) {
          pausedTabs.add(appStore.getState().activeTab)
          setActiveId(null)
        }
      }
    }

    window.addEventListener('resize', scheduleMeasure)
    window.addEventListener('scroll', scheduleMeasure, true)
    window.addEventListener('keydown', onKey)

    const poll = window.setInterval(scheduleMeasure, 800)

    return () => {
      mo.disconnect()
      cancelAnimationFrame(rafId)
      window.clearInterval(poll)
      window.clearTimeout(pendingShowTimer)
      window.removeEventListener('resize', scheduleMeasure)
      window.removeEventListener('scroll', scheduleMeasure, true)
      window.removeEventListener('keydown', onKey)
    }
  })

  function autoOpenNext(force = false) {
    if (!isVisible()) return
    // On mobile viewports, avoid auto-opening a floating dialog over real buttons;
    // users can still tap any pulsing beacon manually.
    if (!force && typeof window !== 'undefined' && window.innerWidth < 1024) return
    const s = appStore.getState()
    if (!force && (activeId() || pausedTabs.has(s.activeTab))) return
    const eligible = resolveBeaconsForTab(
      s.activeTab,
      s.onboardingDismissedHints,
      s.onboardingCompletedHints,
      s.onboardingHintsMuted,
    )
    const nextSpot = eligible.find((spot) => findVisibleElement(spot.selector) !== null) ?? eligible[0] ?? null
    if (!nextSpot) {
      setActiveId(null)
      return
    }
    setActiveId(nextSpot.id)
    const el = findVisibleElement(nextSpot.selector)
    if (el) {
      setActiveRect(overlayEl ? measureToOverlay(el, overlayEl) : null)
    }
    window.setTimeout(measureAll, 80)
  }

  // Re-measure whenever tab, hint state, mute, or media visibility changes,
  // and automatically open the next interactive card after first-time bootup.
  createEffect(
    () => ({
      tab: app.activeTab,
      done: app.onboardingDone,
      activeOnb: app.onboardingActive,
      muted: app.onboardingHintsMuted,
      dismissed: app.onboardingDismissedHints.length,
      completed: app.onboardingCompletedHints.length,
      media: mediaOpen(),
      modal: modalOpen(),
    }),
    ({ done, activeOnb, muted, media, modal }) => {
      window.clearTimeout(pendingShowTimer)
      if (!done || activeOnb || muted || media || modal) {
        setActiveId(null)
        return
      }
      window.setTimeout(measureAll, 80)
      pendingShowTimer = window.setTimeout(() => {
        measureAll()
        autoOpenNext()
      }, 260)
    },
  )

  function openBeacon(spot: DiscoverySpot) {
    playActionTick(appStore.getState().soundEnabled)
    pausedTabs.delete(appStore.getState().activeTab)
    setActiveId(spot.id)
    const el = findVisibleElement(spot.selector)
    if (el) {
      el.scrollIntoView({
        behavior: appStore.getState().reduceMotion ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      })
    }
    window.setTimeout(measureAll, 80)
    window.setTimeout(measureAll, 420)
  }

  function handleGotIt(spot: DiscoverySpot) {
    appStore.getState().completeProgressiveHint(spot.id, spot.rewardXp)
    setActiveId(null)
    window.setTimeout(() => {
      measureAll()
      autoOpenNext(true)
    }, 100)
  }

  function handleTryIt(spot: DiscoverySpot) {
    appStore.getState().completeProgressiveHint(spot.id, spot.rewardXp)
    setActiveId(null)
    const el = findVisibleElement(spot.selector)
    if (!el) return
    el.scrollIntoView({
      behavior: appStore.getState().reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    })
    if (spot.tryAction === 'click') {
      window.setTimeout(() => el.click(), 60)
    } else if (spot.tryAction === 'focus-input') {
      window.setTimeout(() => {
        const input = (el.querySelector('input, textarea') ?? el.querySelector('button')) as HTMLElement | null
        input?.focus({ preventScroll: true })
      }, 120)
    }
  }

  function handleDismissSpot(spot: DiscoverySpot) {
    playActionTick(appStore.getState().soundEnabled)
    appStore.getState().dismissProgressiveHint(spot.id)
    setActiveId(null)
    window.setTimeout(() => {
      measureAll()
      autoOpenNext(true)
    }, 100)
  }

  function handleSkipTour() {
    playActionTick(appStore.getState().soundEnabled)
    appStore.getState().setOnboardingHintsMuted(true)
    appStore.getState().setGuideMapOpen(false)
    setActiveId(null)
  }

  const calloutStyle = createMemo(() => {
    const r = activeRect()
    const { w, h } = ovSize()
    const cardW = Math.min(340, w - 24)
    const estH = 184
    const pad = 16

    if (!r) {
      const left = Math.max(12, Math.min(w - cardW - 12, (w - cardW) / 2))
      const top = Math.max(16, Math.min(h - estH - 16, h * 0.25))
      return `width:${cardW}px;transform:translate3d(${Math.round(left)}px,${Math.round(top)}px,0);`
    }

    let left = r.right + pad
    let top = r.top

    // Flip left if overflowing right edge
    if (left + cardW > w - 12) {
      left = r.left - pad - cardW
    }
    // Otherwise place below or above centered horizontally
    if (left < 12) {
      left = Math.max(12, Math.min(w - cardW - 12, r.left + r.width / 2 - cardW / 2))
      top = r.bottom + pad
      if (top + estH > h - 16) {
        top = Math.max(16, r.top - pad - estH)
      }
    } else {
      top = Math.max(16, Math.min(h - estH - 16, top))
    }

    return `width:${cardW}px;transform:translate3d(${Math.round(left)}px,${Math.round(top)}px,0);`
  })

  return (
    <Show when={isVisible()}>
      {/* Transparent overlay carrying pulsing beacons & anchored callouts (never blocks app clicks) */}
      <div
        ref={overlayEl}
        class="pointer-events-none fixed inset-0 z-[58] overflow-hidden"
        aria-live="polite"
      >
        {/* Subtle hairline highlight ring around the actively selected setting/control */}
        <Show when={activeRect()}>
          {(r) => (
            <div
              aria-hidden="true"
              class="absolute rounded-[12px] border border-white/70 shadow-[0_0_0_3px_rgba(255,255,255,0.12),0_0_24px_rgba(255,255,255,0.18)] transition-[top,left,width,height] duration-200"
              style={`top:${Math.round(r().top - 4)}px;left:${Math.round(r().left - 4)}px;width:${Math.round(r().width + 8)}px;height:${Math.round(r().height + 8)}px;`}
            />
          )}
        </Show>

        {/* Pulsing radar beacons sitting directly on real controls & settings */}
        <For each={beacons()}>
          {(b) => {
            const isSelected = () => activeId() === b.spot.id
            return (
              <button
                type="button"
                data-discovery-beacon={b.spot.id}
                aria-label={`Discover ${b.spot.title}`}
                onClick={(e) => {
                  e.stopPropagation()
                  if (isSelected()) setActiveId(null)
                  else openBeacon(b.spot)
                }}
                style={`transform:translate3d(${Math.round(b.x - 12)}px,${Math.round(b.y - 12)}px,0);`}
                class="pointer-events-auto absolute top-0 left-0 grid size-6 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  class="delta-beacon-ring absolute size-2.5 rounded-full bg-white/70"
                />
                <span
                  aria-hidden="true"
                  class={cn(
                    'relative size-2.5 rounded-full border border-black/50 bg-white shadow-[0_0_10px_rgba(255,255,255,0.75)] transition-transform duration-150',
                    isSelected() ? 'scale-125' : 'hover:scale-125',
                  )}
                />
              </button>
            )
          }}
        </For>

        {/* Anchored WHERE & HOW callout directly beside the selected control */}
        <Show when={activeSpot()} keyed>
          {(spot) => (
            <aside
              role="dialog"
              aria-label={spot.title}
              data-discovery-callout={spot.id}
              style={calloutStyle()}
              class="pointer-events-auto fixed top-0 left-0 z-[62] rounded-[14px] border border-white/[0.11] bg-[#0e0e10]/95 backdrop-blur-xl p-3.5 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] animate-[fadeIn_0.16s_ease_both]"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <p class="text-[10.5px] font-medium tracking-wide text-muted-foreground truncate">
                    {spot.location} · <span class="tabular-nums">{progress().completed + 1}/{progress().total}</span>
                  </p>
                  <h3 class="font-heading text-[13.5px] font-semibold tracking-tight text-foreground mt-0.5 leading-snug">
                    {spot.title}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss callout"
                  onClick={() => handleDismissSpot(spot)}
                  class="grid place-items-center size-6 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-colors shrink-0 -mr-1 -mt-0.5"
                >
                  <X class="size-3.5" aria-hidden="true" />
                </button>
              </div>

              <p class="text-[12px] text-muted-foreground leading-relaxed mt-1.5">
                {spot.how}
              </p>

              <div class="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-white/[0.08]">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="text-[11px] font-medium text-white/75 tabular-nums whitespace-nowrap">
                    +{spot.rewardXp} XP
                  </span>
                  <button
                    type="button"
                    onClick={handleSkipTour}
                    class="text-[11px] text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                  >
                    Skip all
                  </button>
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleGotIt(spot)}
                    class={cn(
                      'min-h-7 inline-flex items-center gap-1 rounded-[10px] px-2.5 text-[11.5px] transition-colors whitespace-nowrap',
                      spot.tryLabel
                        ? 'text-muted-foreground hover:text-foreground hover:bg-white/[0.06]'
                        : 'bg-white font-medium text-black hover:bg-white/90',
                    )}
                  >
                    <Check class="size-3" aria-hidden="true" />
                    <span>Got it</span>
                  </button>
                  <Show when={spot.tryLabel}>
                    <button
                      type="button"
                      onClick={() => handleTryIt(spot)}
                      class="min-h-7 inline-flex items-center gap-1 rounded-[10px] bg-white px-2.5 text-[11.5px] font-medium text-black hover:bg-white/90 transition-colors whitespace-nowrap"
                    >
                      <span>{spot.tryLabel}</span>
                      <ArrowRight class="size-3" aria-hidden="true" />
                    </button>
                  </Show>
                </div>
              </div>
            </aside>
          )}
        </Show>
      </div>
    </Show>
  )
}
