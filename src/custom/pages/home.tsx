// ============================================================================
// / — HOME · Game-aligned Quest Hub + Trophy Room + customizable Telemetry Board.
// ============================================================================
import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import { toast } from '@/lib/toast'
import { goto, resolve } from '@/lib/navigation'
import { playActionTick } from '@/lib/sound'
import {
  LayoutGrid,
  Plus,
  X,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Scaling,
  Check,
  RotateCcw,
  PackagePlus,
} from '@/components/icons'
import { GlassCard } from '@/components/ui'
import QuestHub from '@/components/dashboard/QuestHub'
import ExperienceHub from '@/components/dashboard/ExperienceHub'
import LayoutPresetStrip from '@/components/widgets/LayoutPresetStrip'
import AnalyticsPage from '@/pages/analytics'
import FocusStudio from '@/features/focus'
import { PageRenderer } from '@/platform/pages/PageRenderer'
import { dashboardPage, effectiveBoard } from '@/platform/pages/page-engine'
import {
  WIDGET_MANIFESTS,
  manifestFor,
  effectiveSpan,
  mobileMinHFor,
  spanClassFor,
  type WidgetPlacement,
} from '@/platform/widgets/widget-engine'
import { nextSpanToken, SPAN_LABELS } from '@/platform/widgets/spans'
import { isEnabled } from '@/services/packages.service.solid'
import { mediaQuery } from '@/state/media.solid'
import { cn } from '@/lib/utils'

type DashboardView = 'quest' | 'focus' | 'analytics' | 'experience'

const VIEW_OPTIONS: { value: DashboardView; label: string }[] = [
  { value: 'quest', label: 'Quest Hub' },
  { value: 'focus', label: 'Focus' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'experience', label: 'Experience' },
]

export default function Home(): JSX.Element {
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40'

  const rangeLabel = createMemo(() => {
    const end = new Date()
    const start = new Date(end.getTime() - 29 * 86_400_000)
    const day = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    return `${day(start)} - ${day(end)}, ${end.toLocaleDateString('en-US', { year: 'numeric' })}`
  })

  const board = createMemo(() => effectiveBoard(dashboardPage, app.widgets))
  const currentView = createMemo<DashboardView>(() => {
    const v = app.dashboardView
    if (!v || v === 'bento') return 'quest'
    if (v === 'trophies') return 'experience'
    return v
  })

  const [editing, setEditing] = createSignal(false)
  const [addOpen, setAddOpen] = createSignal(false)

  createEffect(
    () => currentView(),
    () => {
      setEditing(false)
      setAddOpen(false)
    },
  )

  const unplaced = createMemo(() => {
    const placed = new Set(board().map((w) => w.type))
    return Object.values(WIDGET_MANIFESTS).filter((m) => !placed.has(m.type))
  })

  function changeView(v: DashboardView): void {
    if (v === currentView()) return
    playActionTick(app.soundEnabled)
    setEditing(false)
    setAddOpen(false)
    appStore.getState().setDashboardView(v)
    if (v === 'focus') goto(resolve('/focus'))
    else if (v === 'analytics') goto(resolve('/analytics'))
    else goto(resolve('/'))
    const main = document.getElementById('main')
    main?.scrollTo({ top: 0, behavior: 'auto' })
  }

  function startEditing(): void {
    setEditing(true)
    setAddOpen(false)
  }

  function doneEditing(): void {
    setEditing(false)
    setAddOpen(false)
    toast('Dashboard layout saved', { description: 'Your arrangement persists across sessions.' })
  }

  function resetBoard(): void {
    appStore.getState().resetWidgets()
    toast('Dashboard reset', {
      description: 'Back to the default layout. Packages and settings are untouched.',
    })
  }

  function move(w: WidgetPlacement, dir: -1 | 1): void {
    appStore.getState().moveWidget(w.id, dir)
  }

  function resize(w: WidgetPlacement): void {
    const next = nextSpanToken(effectiveSpan(w))
    appStore.getState().updateWidget(w.id, { span: next })
  }

  function remove(w: WidgetPlacement): void {
    appStore.getState().removeWidget(w.id)
  }

  function add(type: string): void {
    appStore.getState().addWidget(type)
    setAddOpen(false)
    toast('Widget added to the board')
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    if (addOpen()) setAddOpen(false)
    else if (editing()) doneEditing()
  }

  onSettled(() => {
    window.addEventListener('keydown', onKeydown)
    return () => {
      window.removeEventListener('keydown', onKeydown)
    }
  })

  const cold = createMemo(
    () => !app.contentHydrated && app.widgets.length === 0 && app.studyHeatmap.length === 0,
  )

  const SKELETON_TYPES = [
    'greeting',
    'liveStatus',
    'kpiRow',
    'heroChart',
    'radialGauge',
    'aiInsight',
    'usageBars',
    'activeDays',
    'nextClass',
    'streak',
    'dailyGoal',
    'heatmap',
  ]

  const narrow = mediaQuery('(max-width: 639px)')
  const tileDelay = (i: number) => Math.min(i * 45, 540)

  function skeletonStyle(type: string, i: number): string {
    const min = narrow.current ? `min-height: ${mobileMinHFor(type)}px; ` : ''
    if (app.reduceMotion) return `${min}animation: none`
    return `${min}animation: fadeUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) backwards; animation-delay: ${tileDelay(i)}ms`
  }

  function customize(placement: WidgetPlacement, i: number): JSX.Element {
    return (
      <Show when={editing()}>
        <div
          class="pointer-events-none absolute inset-0 z-10 rounded-[inherit] ring-1 ring-[var(--tint-ring)]"
          aria-hidden="true"
        ></div>
        <div class="absolute top-2 right-2 z-20 flex items-center gap-1">
          <button
            onClick={() => move(placement, -1)}
            disabled={i === 0}
            aria-label={`Move ${manifestFor(placement.type)?.name ?? placement.type} earlier`}
            class={cn(
              'grid place-items-center size-7 rounded-[10px] glass-strong border border-white/[0.11] elev-2 text-foreground transition-colors hover:bg-white/15 disabled:opacity-30 disabled:pointer-events-none',
              focusRing,
            )}
          >
            <ChevronLeft class="size-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={() => move(placement, 1)}
            disabled={i === board().length - 1}
            aria-label={`Move ${manifestFor(placement.type)?.name ?? placement.type} later`}
            class={cn(
              'grid place-items-center size-7 rounded-[10px] glass-strong border border-white/[0.11] elev-2 text-foreground transition-colors hover:bg-white/15 disabled:opacity-30 disabled:pointer-events-none',
              focusRing,
            )}
          >
            <ChevronRight class="size-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={() => resize(placement)}
            aria-label={`Resize ${manifestFor(placement.type)?.name ?? placement.type} (current: ${SPAN_LABELS[effectiveSpan(placement)]})`}
            class={cn(
              'flex items-center gap-1 h-7 px-2.5 rounded-[10px] glass-strong border border-white/[0.11] elev-2 text-foreground transition-colors hover:bg-white/15',
              focusRing,
            )}
          >
            <Scaling class="size-3" aria-hidden="true" />
            <span class="text-[11.5px] font-medium">{SPAN_LABELS[effectiveSpan(placement)]}</span>
          </button>
          <button
            onClick={() => remove(placement)}
            aria-label={`Remove ${manifestFor(placement.type)?.name ?? placement.type} from the board`}
            class={cn(
              'grid place-items-center size-7 rounded-[10px] btn-tint-solid elev-2 transition-transform hover:scale-105 active:scale-95',
              focusRing,
            )}
          >
            <X class="size-3.5" aria-hidden="true" />
          </button>
        </div>
        <span class="absolute bottom-2 left-3 z-20 kicker pointer-events-none">
          {manifestFor(placement.type)?.name ?? placement.type}
        </span>
      </Show>
    )
  }

  return (
    <>
      <h1 class="sr-only">Dashboard</h1>

      <div class="relative w-full min-w-0">
        <Show
          when={cold()}
          fallback={
            <div class="min-w-0 px-4 sm:px-6 pt-3 lg:pt-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-6 flex flex-col gap-4 max-lg:cockpit-ambient-top">
              {/* Mobile/Tablet View Switcher (< lg) — compact floating pill capsule */}
              <div class="lg:hidden flex items-center overflow-x-auto scroll-none -mx-1 px-1">
                <div class="inline-flex items-center gap-0.5 p-1 rounded-full bg-white/[0.04] ring-1 ring-inset ring-white/[0.07] max-w-full overflow-x-auto scroll-none">
                  <For each={VIEW_OPTIONS}>
                    {(opt) => {
                      const active = () => currentView() === opt.value
                      return (
                        <button
                          type="button"
                          onClick={() => changeView(opt.value)}
                          aria-pressed={active() ? 'true' : 'false'}
                          class={cn(
                            'px-3.5 py-1.5 min-h-[34px] rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.95]',
                            active()
                              ? 'bg-[var(--tint-signal)] text-[var(--tint-signal-foreground)] font-semibold shadow-sm'
                              : 'text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {opt.label}
                        </button>
                      )
                    }}
                  </For>
                </div>
              </div>

              {/* View Body */}
              <Show when={currentView() === 'quest'}>
                <div class="flex flex-col gap-6 lg:gap-8">
                  {/* Primary: Quest Hub */}
                  <QuestHub />

                  {/* Secondary: Customizable Telemetry Board */}
                  <section
                    data-home-section="telemetry"
                    aria-label="Telemetry Board"
                    class="telemetry-contain scroll-mt-20 pt-5 lg:pt-7 border-t border-white/[0.08] flex flex-col gap-3.5 lg:gap-4"
                  >
                    <div class="flex flex-wrap items-end justify-between gap-3 px-0.5">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-baseline gap-2.5">
                          <h2 class="font-heading text-[16px] lg:text-[18px] font-semibold tracking-tight text-foreground whitespace-nowrap">
                            Telemetry Board
                          </h2>
                          <span class="hidden sm:inline text-[12.5px] text-muted-foreground tabular-nums whitespace-nowrap">
                            {rangeLabel()}
                          </span>
                        </div>
                        <LayoutPresetStrip class="mt-2 lg:mt-2.5" />
                      </div>

                      <Show when={app.widgets.length > 0}>
                        <Show
                          when={editing()}
                          fallback={
                            <button
                              onClick={startEditing}
                              class={cn(
                                'flex items-center gap-1.5 rounded-[10px] max-lg:rounded-full max-lg:min-h-[38px] max-lg:px-3.5 btn-surface-cta px-3 py-1.5 text-[12px] font-medium whitespace-nowrap',
                                focusRing,
                              )}
                            >
                              <SlidersHorizontal class="size-3" aria-hidden="true" />
                              Customize
                            </button>
                          }
                        >
                          <div class="flex shrink-0 items-center gap-2 flex-wrap">
                            <div class="relative">
                              <button
                                onClick={() => setAddOpen(!addOpen())}
                                aria-expanded={addOpen() ? 'true' : 'false'}
                                aria-haspopup="menu"
                                class={cn(
                                  'flex items-center gap-1.5 rounded-[10px] px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap',
                                  addOpen() ? 'btn-tint-solid font-semibold' : 'btn-surface-cta',
                                  focusRing,
                                )}
                              >
                                <PackagePlus class="size-3" aria-hidden="true" /> Add widget
                              </button>
                              <Show when={addOpen()}>
                                <button
                                  class="fixed inset-0 z-[80] cursor-default"
                                  aria-label="Close widget picker"
                                  onClick={() => setAddOpen(false)}
                                ></button>
                                <div
                                  role="menu"
                                  aria-label="Add widgets"
                                  class="absolute right-0 top-full z-[85] mt-2 w-[min(340px,86vw)] glass-strong rounded-[14px] elev-3 border border-white/[0.08] overflow-hidden"
                                >
                                  <p class="px-4 pt-3 pb-1.5 text-[11.5px] text-muted-foreground font-medium">
                                    Available widgets
                                  </p>
                                  <div class="max-h-72 overflow-y-auto scroll-thin p-1.5">
                                    <Show
                                      when={unplaced().length === 0}
                                      fallback={
                                        <For each={unplaced()}>
                                          {(m) => (
                                            <button
                                              role="menuitem"
                                              onClick={() => add(m.type)}
                                              class={cn(
                                                'w-full flex items-start gap-2.5 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.07]',
                                                focusRing,
                                              )}
                                            >
                                              <span class="mt-0.5 flex-1 min-w-0">
                                                <span class="block text-[12.5px] font-medium truncate">
                                                  {m.name}
                                                </span>
                                                <span class="block text-[12px] text-muted-foreground truncate">
                                                  {m.description}
                                                </span>
                                              </span>
                                              <Plus
                                                class="size-3.5 mt-1 shrink-0 text-muted-foreground"
                                                aria-hidden="true"
                                              />
                                            </button>
                                          )}
                                        </For>
                                      }
                                    >
                                      <p class="px-3 py-4 text-[12px] text-muted-foreground text-center">
                                        Every widget is already on the board.
                                      </p>
                                    </Show>
                                  </div>
                                  <button
                                    role="menuitem"
                                    onClick={() => {
                                      setAddOpen(false)
                                      app.setTab('playground')
                                    }}
                                    class="w-full flex items-center gap-2 border-t border-white/[0.08] px-4 py-2.5 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
                                  >
                                    <SlidersHorizontal class="size-3" aria-hidden="true" />
                                    More layout tools in Board Editor
                                  </button>
                                </div>
                              </Show>
                            </div>

                            <button
                              onClick={resetBoard}
                              class={cn(
                                'flex items-center gap-1.5 rounded-[10px] btn-surface-cta px-3.5 py-1.5 text-[12px] font-medium whitespace-nowrap',
                                focusRing,
                              )}
                            >
                              <RotateCcw class="size-3" aria-hidden="true" /> Reset
                            </button>
                            <button
                              onClick={doneEditing}
                              class={cn(
                                'flex items-center gap-1.5 rounded-[10px] btn-tint-solid px-3.5 py-1.5 text-[12px] font-semibold elev-1 whitespace-nowrap',
                                focusRing,
                              )}
                            >
                              <Check class="size-3" aria-hidden="true" /> Done
                            </button>
                          </div>
                        </Show>
                      </Show>
                    </div>

                    <Show
                      when={app.widgets.length === 0}
                      fallback={
                        <PageRenderer
                          page={dashboardPage}
                          widgets={board()}
                          enabled={(pkgId) => isEnabled(pkgId)}
                          reduceMotion={app.reduceMotion}
                          customize={customize}
                        />
                      }
                    >
                      <div class="grid place-items-center py-8">
                        <GlassCard class="max-w-md w-[92vw] p-7 text-center flex flex-col items-center gap-3">
                          <span
                            class="grid place-items-center size-11 rounded-[12px]"
                            style="background: var(--tint-wash); color: var(--tint-signal)"
                          >
                            <LayoutGrid class="size-5" aria-hidden="true" />
                          </span>
                          <h3 class="text-base font-medium">Your telemetry board is empty</h3>
                          <p class="text-sm text-muted-foreground text-balance">
                            Head to the Board Editor to add widgets and arrange your personalized telemetry cards.
                          </p>
                          <button
                            onClick={() => app.setTab('playground')}
                            class={cn(
                              'mt-1 flex items-center gap-1.5 rounded-[10px] btn-tint-solid px-4 py-2 text-sm font-medium',
                              focusRing,
                            )}
                          >
                            Open Board Editor
                          </button>
                        </GlassCard>
                      </div>
                    </Show>
                  </section>
                </div>
              </Show>

              <Show when={currentView() === 'focus'}>
                <FocusStudio embedded />
              </Show>

              <Show when={currentView() === 'analytics'}>
                <AnalyticsPage embedded />
              </Show>

              <Show when={currentView() === 'experience'}>
                <ExperienceHub />
              </Show>
            </div>
          }
        >
          <div class="px-4 sm:px-6 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6">
            <div
              class="grid w-full min-w-0 grid-flow-row-dense grid-cols-1 gap-4 sm:auto-rows-[120px] sm:grid-cols-2 lg:grid-cols-4"
              role="status"
              aria-busy="true"
              aria-label="Preparing your dashboard"
            >
              <For each={SKELETON_TYPES}>
                {(type, i) => (
                  <GlassCard
                    class={cn('group relative min-w-0 min-h-0 overflow-hidden p-5', spanClassFor({ id: type, type }))}
                    style={skeletonStyle(type, i())}
                  >
                    <div class="h-full w-full rounded-[10px] skeleton-shimmer"></div>
                  </GlassCard>
                )}
              </For>
            </div>
          </div>
        </Show>
      </div>
    </>
  )
}
