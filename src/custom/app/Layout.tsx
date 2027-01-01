// ============================================================================
// ROOT LAYOUT — chrome + all GLOBAL app behavior. Solid Router 2.0 root
// render prop (see App.tsx).
// ============================================================================
// The chrome is REAL: the fixed viewport frame, TopNav, the desktop status
// strip, and the scroll-to-top affordance. Pages are real routes (/, /library,
// /tests, …) — see src/lib/routes.ts for the tab ↔ route mapping.
//
// GLOBAL BEHAVIORS OWNED BY THIS FILE
// 1. URL → activeTab mirror (browser back/forward, manual URL edits)
// 2. Time-of-day study signals (recordActivity — Night Owl / Early Bird)
// 3. Day rollover (rollDay on mount + every 30 s while open past midnight)
// 4. Content hydration from the generated catalog payload (localContentPayload
//    — synchronous, works online or offline; zustand persist caches it)
// 5. Daily auto backup (runAutoCloudSave on a 30 s poll; no-op unless enabled)
// 6. Interface density class on <html> (.density-compact ⇒ root font-size)
// 7. Service-worker registration + online/offline connection toasts
// 8. Global keyboard shortcuts (1–5 tabs, P profile, N notifications,
//    ? cheat sheet, ←/→ cycle, Esc close) — app.setTab() now navigates via goto()
// 9. Toaster mount (dark monochrome theme)
// 10. The single scroll hub (capture listener on the frame's <main>): publishes
//     pageScrolled (>48px — sticky chrome subscribes) and drives ScrollToTop
//     (>420px). One listener, one truth, every header bends together.
// ============================================================================
import { Errored, Show, createEffect, createMemo, createSignal, onSettled, untrack } from 'solid-js'
import { useLocation, useNavigate } from '@solidjs/router'
import type { JSX } from '@solidjs/web'
import { Toaster, toast } from '@/lib/toast'
import { XpCelebrationLayer } from '@/lib/xp-celebration'
import ProgressiveHints from '@/components/layout/ProgressiveHints'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import { runAutoCloudSave } from '@/data/backup/cloud-snapshot'
import { loadDatabaseSnapshot } from '@/data/content/local-content'
import { startDbSync, withDbSyncSuspended } from '@/db/sqlite'
import { setNavigator, resolve } from '@/lib/navigation'
import { pathForTab, routePathFromPathname, tabFromPath } from '@/lib/routes'
import { setPageScrolled, setPageScrollProgress } from '@/state/page-scrolled.solid'
import { isLandscape, isPortrait, viewport } from '@/state/media.solid'
import { computeEffectiveScale } from '@/lib/theme/viewport-scale'
import { playActionTick } from '@/lib/sound'
import {
  MOBILE_DOCK_ORDER,
  computeNavTransition,
  dockIndexForPath,
  resolveDockSwipe,
  rubberBandSwipeOffset,
  type NavTransitionKind,
} from '@/lib/mobile-nav-motion'

// --- chrome ---
import { DesktopSideRail, MobileBottomNav, MobileTopBar, TAB_LABELS } from '@/components/layout/SideRail'
import WorkspaceHeader from '@/components/layout/WorkspaceHeader'
import CelestialBackdrop from '@/components/layout/CelestialBackdrop'
import Onboarding from '@/components/layout/Onboarding'
import InstallBanner from '@/components/layout/InstallBanner'
import Pwa from '@/components/layout/Pwa'
import ShortcutsOverlay from '@/components/layout/ShortcutsOverlay'
import VideoLayer from '@/components/layout/VideoLayer'
import ScrollToTop from '@/components/layout/ScrollToTop'
import CommandPalette from '@/components/layout/CommandPalette'
import CurriculumPickerModal from '@/widgets/workspace/CurriculumPickerModal'
import { palette, closePalette, togglePalette } from '@/state/palette-state.solid'
import { bootRuntime } from '@/platform/runtime'
import { Key } from '@/lib/solid/key'

export default function Layout(props: { children?: JSX.Element }): JSX.Element {
  const location = useLocation()
  const navigate = useNavigate()

  // Module-scope `goto()` callers (the zustand store, services) navigate
  // through this bridge — the original used $app/navigation's goto directly.
  onSettled(() => {
    setNavigator(navigate)
  })

  // --- 1. URL → activeTab mirror -------------------------------------------
  // The URL is the source of truth. Every navigation (goto, back/forward,
  // manual edit) lands here; the store mirror keeps legacy readers in sync.
  function syncViewFromRoute(pathname: string) {
    const routePath = routePathFromPathname(pathname)
    const tab = tabFromPath(routePath)
    if (tab && tab !== appStore.getState().activeTab) {
      appStore.getState().syncActiveTab(tab)
    }
    if (typeof document !== 'undefined') {
      const label =
        routePath === '/focus'
          ? 'Focus Studio'
          : routePath === '/analytics'
            ? 'Analytics'
            : routePath === '/doubts'
              ? 'Doubts'
              : tab
                ? TAB_LABELS[tab]
                : undefined
      document.title =
        label && !(tab === 'home' && routePath !== '/focus' && routePath !== '/analytics')
          ? `${label} — Project Delta`
          : 'Project Delta — Personal Learning Assistant'
    }
    if (routePath === '/doubts') {
      appStore.getState().setLibraryView('doubts')
    } else if (routePath === '/learning' || routePath === '/library') {
      appStore.getState().setLibraryView('lectures')
    } else if (routePath === '/analytics') {
      appStore.getState().setDashboardView('analytics')
    } else if (routePath === '/focus') {
      appStore.getState().setDashboardView('focus')
    } else if (routePath === '/' || routePath === '/home') {
      const dv = appStore.getState().dashboardView
      if (dv === 'analytics' || dv === 'focus') {
        appStore.getState().setDashboardView('quest')
      }
    }
  }

  createEffect(
    () => location.pathname,
    (pathname) => {
      syncViewFromRoute(pathname)
    },
  )

  // --- 2, 3, 4, 5. SQLite boot → hydration → day rollover & activity ----------
  // All catalog arrays, questions, notes, doubts, history, progress, and
  // preferences load directly from the browser-local SQLite database
  // (sql.js + IndexedDB) with zero backend server.
  onSettled(() => {
    let disposed = false
    let unsubDb: (() => void) | null = null

    let retryTimer: ReturnType<typeof setTimeout> | null = null

    const bootDb = (attempt = 0) => {
      void loadDatabaseSnapshot()
        .then((snap) => {
          if (disposed) return
          const store = appStore.getState()
          withDbSyncSuspended(() => {
            store.hydrateFromDatabase(snap.content, snap.videoProgress, snap.appState)
            // Keep the URL authoritative over any persisted dashboardView/libraryView.
            syncViewFromRoute(location.pathname)
          })
          if (unsubDb) {
            unsubDb()
            unsubDb = null
          }
          unsubDb = startDbSync(appStore)
          store.recordActivity()
          store.rollDay()
          runAutoCloudSave()
          if (
            typeof window !== 'undefined' &&
            new URLSearchParams(window.location.search).has('onboarding') &&
            !store.onboardingActive
          ) {
            store.replayOnboarding()
          }
        })
        .catch((err) => {
          if (disposed) return
          if (attempt < 1) {
            retryTimer = setTimeout(() => {
              retryTimer = null
              if (!disposed) bootDb(attempt + 1)
            }, 500)
            return
          }
          console.error('[sqlite] failed to initialize database:', err)
        })
    }

    bootDb()

    const iv = setInterval(() => {
      if (!appStore.getState().contentHydrated) return
      appStore.getState().rollDay()
      runAutoCloudSave()
    }, 30_000)

    return () => {
      disposed = true
      if (retryTimer !== null) clearTimeout(retryTimer)
      clearInterval(iv)
      if (unsubDb) unsubDb()
    }
  })

  // --- 4a. Global Focus Timer driver -----------------------------------------
  // Single authoritative 1s interval across the entire app so the timer ticks
  // in Quest Hub, Bento Widget, Focus Studio, and BottomStrip without double-ticking.
  createEffect(
    () => app.focusRunning,
    (running) => {
      if (!running) return
      const iv = setInterval(() => appStore.getState().tickFocus(), 1000)
      return () => clearInterval(iv)
    },
  )

  // --- 6. Interface density & numeric alignment -------------------------------
  // Compact/Standard/Spacious adjust document root font-size + spacing tokens.
  // data-numeric switches tabular numerals between mono and sans alignment.
  createEffect(
    () => app.density,
    (density) => {
      const el = document.documentElement
      el.classList.toggle('density-compact', density === 'compact')
      el.classList.toggle('density-spacious', density === 'spacious')
    },
  )
  createEffect(
    () => app.numericStyle,
    (numericStyle) => {
      document.documentElement.dataset.numeric = numericStyle
    },
  )

  // --- 6a. UI scale -------------------------------------------------------------
  // Orientation-aware viewport auto-scale combined with user preference (90 = 1.0x).
  createEffect(
    () => computeEffectiveScale(viewport.width, viewport.height, app.uiScale),
    (effectiveScale) => {
      document.documentElement.style.setProperty('--ui-scale', String(effectiveScale))
    },
  )

  // --- 6b. Accent tint + reduce-motion contract --------------------------------
  // data-tint switches the four --tint-* CSS variables (app.css presets);
  // "mono" keeps the historical white. The motion classes form the OS
  // contract: motion-reduced = user asked for damping, motion-opt-out =
  // user explicitly kept motion even if the OS prefers reduced.
  createEffect(
    () => app.accent,
    (accent) => {
      document.documentElement.dataset.tint = accent
    },
  )
  createEffect(
    () => app.reduceMotion,
    (reduceMotion) => {
      const el = document.documentElement
      el.classList.toggle('motion-reduced', reduceMotion)
      el.classList.toggle('motion-opt-out', !reduceMotion)
    },
  )

  // --- 7. Service-worker registration + connection toasts ---------------------
  // (moved out of the old pwa.svelte — the visual offline pill is Pwa.svelte)
  onSettled(() => {
    if (!('serviceWorker' in navigator)) return
    const register = () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
    if (document.readyState === 'complete') {
      register()
      return
    }
    window.addEventListener('load', register, { once: true })
    return () => window.removeEventListener('load', register)
  })
  onSettled(() => {
    const onOnline = () => toast('Back online', { description: 'Live data restored.' })
    const onOffline = () => toast('You are offline', { description: 'Showing cached content.' })
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  })

  // --- 8. Global keyboard shortcuts -------------------------------------------
  // Number-key tab jumps: 1..6 for the six top-nav tabs. The profile page
  // (merged profile + settings) is an account destination behind the avatar —
  // it gets its own P shortcut. Ctrl/Cmd+K opens the command palette.
  // Handlers call app.setTab(), which navigates.
  const NUM_KEYS = ['home', 'learning', 'tests', 'notes', 'focus', 'analytics'] as const

  function onKeydown(e: KeyboardEvent) {
    const s = appStore.getState()
    if (s.onboardingActive) return
    // Command palette first — works even while modifiers are held and
    // regardless of what has focus.
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      togglePalette('shortcut')
      return
    }
    if (e.key === 'Escape') {
      if (palette.open) {
        closePalette()
        return
      }
      if (s.shortcutsOpen) s.setShortcuts(false)
      return
    }
    const el = document.activeElement
    const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable)
    if (typing || s.theaterVideoId) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === '?') {
      s.setShortcuts(!s.shortcutsOpen)
      return
    }
    // navigation keys are swallowed while the cheat sheet is open
    if (s.shortcutsOpen) return
    // an in-progress test attempt must never be destroyed by a
    // stray number/arrow/P/N press (? and Escape above still work)
    if (s.attemptActive) return
    if (e.key.toLowerCase() === 'n') {
      s.setNotifOpen(!s.notifOpen)
      return
    }
    // P — the account page (merged profile + settings), same as the avatar.
    if (e.key.toLowerCase() === 'p') {
      if (s.activeTab !== 'profile') s.setTab('profile')
      return
    }
    if (e.key === 'ArrowRight') s.cycleTab(1)
    if (e.key === 'ArrowLeft') s.cycleTab(-1)
    const n = Number(e.key)
    if (!Number.isNaN(n) && e.key !== ' ' && n >= 1 && n <= NUM_KEYS.length) {
      const target = NUM_KEYS[n - 1]
      if (target && target !== s.activeTab) s.setTab(target)
    }
  }

  onSettled(() => {
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  })

  // --- 10. The scroll hub --------------------------------------------------------
  // The frame's <main> is the app scroller (the document itself never scrolls).
  // One capture-phase listener publishes both scroll thresholds; capture is
  // required because most pages scroll in DESCENDANT containers and scroll
  // events don't bubble (but do propagate down through capture). The effect
  // re-runs per route: the keyed <main> is a fresh DOM node every navigation,
  // which also resets scroll to top for free.
  const [mainRef, setMainRef] = createSignal<HTMLElement>()
  const [showTop, setShowTop] = createSignal(false)
  let scrollTarget: HTMLElement | null = null

  createEffect(
    () => ({ route: location.pathname, el: mainRef() }),
    ({ el }) => {
      scrollTarget = null
      const activePanes = new Set<HTMLElement>()
      setShowTop(false)
      setPageScrolled(false)
      setPageScrollProgress(0)
      if (!el) return

      const isMajorPane = (node: HTMLElement): boolean => {
        if (node === el) return true
        if (node.closest('[role="dialog"], [role="menu"], [role="listbox"], [data-scroll-isolated]')) return false
        const minH = Math.min(240, el.clientHeight * 0.35)
        return node.clientHeight >= minH && node.scrollHeight > node.clientHeight + 24
      }

      const publishScroll = () => {
        let maxTop = el.scrollTop
        for (const pane of activePanes) {
          if (!pane.isConnected) {
            activePanes.delete(pane)
            continue
          }
          if (pane.scrollTop > maxTop) maxTop = pane.scrollTop
        }
        setPageScrolled(maxTop > 10)
        setPageScrollProgress((maxTop - 6) / 76)
      }

      const onScroll = (e: Event) => {
        const t = e.target
        if (!(t instanceof HTMLElement)) return
        if (isMajorPane(t)) {
          if (t !== el) activePanes.add(t)
          publishScroll()
        }
        if (t.scrollTop > 420) {
          scrollTarget = t
          setShowTop(true)
        } else if (t === scrollTarget) {
          scrollTarget = null
          setShowTop(false)
        }
      }
      el.addEventListener('scroll', onScroll, { capture: true, passive: true })
      return () => el.removeEventListener('scroll', onScroll, { capture: true })
    },
  )

  function scrollToTop() {
    const target = scrollTarget ?? mainRef()
    target?.scrollTo({ top: 0, behavior: 'smooth' })
    setShowTop(false)
  }

  // Full-bleed tabs manage their own padding (dashboards, pane layouts,
  // canvases). Every other content page gets a consistent reading gutter
  // from <main>.
  const FULL_BLEED = ['home', 'notes', 'playground', 'learning']

  // Directional mobile route transition (desktop keeps original fadeUp).
  let prevTransitionPath: string | null = null
  const navTransition = createMemo<NavTransitionKind>(() => {
    const cur = routePathFromPathname(location.pathname)
    if (prevTransitionPath === null) {
      prevTransitionPath = cur
      return 'none'
    }
    if (prevTransitionPath === cur) return 'none'
    const dir = computeNavTransition(prevTransitionPath, cur, '/')
    prevTransitionPath = cur
    return dir
  })

  function mainAnimClass(): string {
    if (!isPortrait.current || app.reduceMotion) {
      return 'animate-[fadeUp_0.12s_cubic-bezier(0.16,1,0.3,1)]'
    }
    const dir = navTransition()
    if (dir === 'forward') return 'animate-swipe-left'
    if (dir === 'back') return 'animate-swipe-right'
    if (dir === 'push') return 'animate-page-push'
    if (dir === 'pop') return 'animate-page-pop'
    return 'animate-[fadeUp_0.12s_cubic-bezier(0.16,1,0.3,1)]'
  }

  // Mobile horizontal swipe between the 6 dock tabs with live rubber-band drag.
  let swipeContainerRef: HTMLDivElement | undefined
  function shouldIgnoreSwipeStart(target: EventTarget | null, boundary: HTMLElement): boolean {
    if (!(target instanceof Element)) return true
    if (
      target.closest(
        'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="slider"], video, audio, canvas, .smooothy, [data-no-tab-swipe], .scroll-none',
      )
    ) {
      return true
    }
    let node: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement
    while (node && node !== boundary) {
      const style = window.getComputedStyle(node)
      const scrollsX = style.overflowX === 'auto' || style.overflowX === 'scroll'
      if (scrollsX && node.scrollWidth > node.clientWidth + 2) return true
      node = node.parentElement
    }
    return false
  }

  onSettled(() => {
    const container = swipeContainerRef
    if (!container) return

    let active = false
    let axis: 'x' | 'y' | null = null
    let startX = 0
    let startY = 0
    let startAt = 0
    let curIdx = -1

    const resetDrag = (animate: boolean) => {
      const el = mainRef()
      if (!el) return
      if (animate) {
        el.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)'
        el.style.transform = ''
        window.setTimeout(() => {
          if (mainRef() === el) el.style.transition = ''
        }, 190)
      } else {
        el.style.transition = ''
        el.style.transform = ''
      }
    }

    const onTouchStart = (e: TouchEvent) => {
      if (isLandscape.current || e.touches.length !== 1) return
      const s = appStore.getState()
      if (s.onboardingActive || s.attemptActive || s.theaterVideoId || s.notifOpen || palette.open) return
      const idx = dockIndexForPath(location.pathname)
      if (idx < 0) return
      if (shouldIgnoreSwipeStart(e.target, container)) return
      const t = e.touches[0]!
      active = true
      axis = null
      startX = t.clientX
      startY = t.clientY
      startAt = performance.now()
      curIdx = idx
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return
      const t = e.touches[0]!
      const dx = t.clientX - startX
      const dy = t.clientY - startY
      if (axis === null) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
        axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y'
        if (axis === 'y') {
          active = false
          return
        }
      }
      if (axis !== 'x' || app.reduceMotion) return
      const el = mainRef()
      if (!el) return
      const offset = rubberBandSwipeOffset(dx, curIdx, MOBILE_DOCK_ORDER.length)
      el.style.transition = 'none'
      el.style.transform = `translate3d(${offset}px, 0, 0)`
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (!active) return
      const wasX = axis === 'x'
      active = false
      axis = null
      if (!wasX || e.changedTouches.length !== 1) {
        resetDrag(false)
        return
      }
      const t = e.changedTouches[0]!
      const res = resolveDockSwipe(
        t.clientX - startX,
        t.clientY - startY,
        performance.now() - startAt,
        curIdx,
        MOBILE_DOCK_ORDER,
      )
      if (res) {
        resetDrag(false)
        playActionTick(app.soundEnabled)
        navigate(resolve(pathForTab(res.targetTab)))
      } else {
        resetDrag(true)
      }
    }

    const onTouchCancel = () => {
      if (!active) return
      active = false
      axis = null
      resetDrag(true)
    }

    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: true })
    container.addEventListener('touchend', onTouchEnd, { passive: true })
    container.addEventListener('touchcancel', onTouchCancel, { passive: true })
    return () => {
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
      container.removeEventListener('touchcancel', onTouchCancel)
    }
  })

  // Platform runtime boot — one-shot init log (registries load lazily at
  // import time; this marker makes boot order visible in diagnostics).
  onSettled(() => {
    bootRuntime()
  })

  return (
    <>
      {/* Skip link — the first tab stop (a11y): jumps keyboard users past the
          navigation chrome straight into <main id="main">, which receives focus. */}
      <a class="skip-link" href="#main">
        Skip to main content
      </a>

      {/* App ground + shell: the ambient glow + grain paint behind a floating
          desktop frame (hairline gap from the viewport edges) that collapses to
          the classic full-bleed column on phones. Motion damping classes live on
          <html> (see effect 6b) so they also cover overlays outside the shell. */}
      <div
        class="flex flex-col bg-[oklch(0.118_0_0)]"
        // Inline positioning guarantees the shell always fills the viewport,
        // independent of stylesheet cascade order.
        style="position: fixed; inset: 0"
      >
        <CelestialBackdrop />
        <div class="relative z-10 flex flex-col h-full">
          <div class="desktop-frame relative flex flex-col flex-1 min-h-0">
            <WorkspaceHeader />
            <MobileTopBar />
            <div class="flex-1 min-h-0 flex flex-col lg:flex-row">
              <DesktopSideRail />
              <div
                ref={(el) => (swipeContainerRef = el)}
                class="flex-1 min-w-0 min-h-0 flex flex-col touch-pan-y lg:touch-auto"
              >
                {/* Keyed by pathname: each navigation remounts the page fresh
                    (scroll resets, enter animation replays). */}
                <Key value={location.pathname}>
                  {() => {
                    const activeTab = tabFromPath(untrack(() => location.pathname)) ?? 'home'
                    const mainPadClass =
                      activeTab === 'home'
                        ? ''
                        : FULL_BLEED.includes(activeTab)
                          ? 'lg:pt-[64px]'
                          : 'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))] lg:pl-6 lg:pr-12 pt-4 lg:pt-[76px] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12'
                    return (
                    <main
                      ref={(el) => setMainRef(el)}
                      id="main"
                      tabindex="-1"
                      class={
                        'flex-1 min-h-0 overflow-y-auto overflow-x-hidden scroll-thin overscroll-contain scroll-smooth outline-none ' +
                        untrack(() => mainAnimClass()) +
                        ' ' +
                        mainPadClass
                      }
                    >
                      <Errored
                        fallback={(err): JSX.Element => (
                          <div class="p-6">
                            <p class="text-sm font-semibold mb-2">Page render error</p>
                            <pre class="text-xs whitespace-pre-wrap text-muted-foreground max-h-96 overflow-auto">{String(err())}</pre>
                          </div>
                        )}
                      >
                        {props.children}
                      </Errored>
                    </main>
                    )
                  }}
                </Key>
              </div>
              <MobileBottomNav />
            </div>
          </div>
        </div>
      </div>

      {/* Overlays (each self-gating; ported in src/components/layout/) */}
      <Show when={app.onboardingActive}>
        <Onboarding />
      </Show>
      <ProgressiveHints />
      <InstallBanner />
      <VideoLayer />
      <ShortcutsOverlay />
      <CommandPalette />
      <CurriculumPickerModal />
      <ScrollToTop show={showTop()} onclick={scrollToTop} />
      <Pwa />
      {/* PORT-NOTE: the original svelte-sonner Toaster also docked desktop
          toasts 80px above the frame edge via `offset`; the vendored Toaster
          renders the identical dark monochrome toast styling at the viewport
          default (24px). */}
      <Toaster position="bottom-right" />
      <XpCelebrationLayer />
    </>
  )
}
