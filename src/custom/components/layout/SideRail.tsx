// SideRail — slim dark left vertical navigation rail (desktop) + compact
// mobile header and bottom navigation strip. Mirrors the rounded inset
// workspace shell pattern with stacked icon+label destinations, quick-create
// action trigger, flyout workspaces menu, and bottom utility controls.
import { createEffect, createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore, type TabId } from '@/state/store'
import { pathForTab } from '@/lib/routes'
import { resolve } from '@/lib/navigation'
import { Avatar, DeltaLogo, IconButton } from '@/components/ui'
import NotificationBell from './NotificationBell'
import { openPalette } from '@/state/palette-state.solid'
import { playActionTick } from '@/lib/sound'
import { clearLecture } from '@/services/learning'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  House,
  ListChecks,
  MessageCircle,
  NotebookPen,
  Pencil,
  Search,
  Target,
  Timer,
  X,
} from '@/components/icons'
import type { LucideIconProps } from '@/components/icons'

type IconComponent = Component<LucideIconProps>

export const RAIL_ITEMS: { id: TabId; label: string; icon: IconComponent }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'learning', label: 'Learn', icon: GraduationCap },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'tests', label: 'Tests', icon: ClipboardList },
  { id: 'syllabus', label: 'Syllabus', icon: ListChecks },
]

export const TAB_LABELS: Partial<Record<TabId, string>> = {
  home: 'Quest Hub',
  learning: 'Learning',
  tests: 'Test Arena',
  notes: 'Notes',
  focus: 'Focus Studio',
  analytics: 'Analytics',
  profile: 'Profile & Settings',
  syllabus: 'Syllabus Map',
  doubts: 'Doubt Forum',
  playground: 'Board Editor',
}

export function DesktopSideRail(): JSX.Element {
  const [quickOpen, setQuickOpen] = createSignal(false)

  const profileName = createMemo(() => app.profile.name)
  const onProfile = createMemo(() => app.activeTab === 'profile')

  createEffect(
    () => app.activeTab,
    () => {
      setQuickOpen(false)
    },
  )

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && quickOpen()) {
      setQuickOpen(false)
    }
  }

  onSettled(() => {
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  })



  const QUICK_ACTIONS: { label: string; subtitle: string; icon: IconComponent; run: () => void }[] = [
    {
      label: 'New study note',
      subtitle: 'Draft a quick formula or concept',
      icon: Pencil,
      run: () => {
        const sub = appStore.getState().subjects[0]?.name ?? 'General'
        appStore.getState().addNote({ title: 'Untitled note', subject: sub, content: '', tags: [] })
        app.setTab('notes')
        toast('Note created — start writing')
      },
    },
    {
      label: 'Start focus sprint',
      subtitle: 'Launch a timed distraction-free session',
      icon: Timer,
      run: () => app.setTab('focus'),
    },
    {
      label: 'Take practice test',
      subtitle: 'Open the timed Test Arena',
      icon: Target,
      run: () => app.setTab('tests'),
    },
    {
      label: 'Ask a doubt',
      subtitle: 'Post a question to your forum',
      icon: MessageCircle,
      run: () => app.setTab('doubts'),
    },
    {
      label: 'Browse lectures',
      subtitle: 'Continue your course modules',
      icon: BookOpen,
      run: () => app.setTab('learning'),
    },
  ]

  return (
    <aside
      aria-label="Primary workspace navigation"
      class="hidden lg:flex flex-col items-center justify-between w-[68px] shrink-0 pt-1.5 pb-3 px-0 select-none relative z-40"
    >
      {/* Top Group: Quick Action + Stacked Nav Destinations */}
      <div class="flex flex-col items-center gap-2.5 w-full">
        {/* Primary Quick-Create Trigger */}
        <div class="relative">
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              setQuickOpen(!quickOpen())
            }}
            aria-label={quickOpen() ? 'Close quick create menu' : 'Quick create study action'}
            aria-expanded={quickOpen() ? 'true' : 'false'}
            aria-haspopup="menu"
            title="Quick create"
            class={cn(
              'grid place-items-center size-10 rounded-[14px] transition-all duration-150 active:scale-95',
              quickOpen()
                ? 'btn-tint-solid'
                : 'cockpit-tile cockpit-tile-press text-foreground hover:bg-white/[0.08]',
            )}
          >
            <Show when={quickOpen()} fallback={<Pencil class="size-[15px]" aria-hidden="true" />}>
              <X class="size-[15px]" aria-hidden="true" />
            </Show>
          </button>

          <Show when={quickOpen()}>
            <button
              type="button"
              class="fixed inset-0 z-[70] cursor-default"
              aria-label="Close quick create menu"
              onClick={() => setQuickOpen(false)}
            ></button>
            <div
              role="menu"
              aria-label="Quick study actions"
              class="absolute left-[calc(100%+12px)] top-0 z-[75] w-64 glass-strong rounded-[14px] elev-3 p-1.5"
            >
              <p class="px-2.5 pt-1.5 pb-1.5 kicker">
                Quick Actions
              </p>
              <For each={QUICK_ACTIONS}>
                {(action) => (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      playActionTick(app.soundEnabled)
                      setQuickOpen(false)
                      action.run()
                    }}
                    class="w-full flex items-center gap-2.5 rounded-[10px] px-2 py-2 text-left text-foreground/90 hover:bg-white/[0.075] hover:text-white transition-colors duration-150"
                  >
                    <span class="grid place-items-center size-7 rounded-[8px] bg-white/[0.06] text-foreground/85 shrink-0">
                      <action.icon class="size-3.5" aria-hidden="true" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-[12.5px] font-medium truncate">{action.label}</span>
                      <span class="block text-[11px] text-muted-foreground truncate">{action.subtitle}</span>
                    </span>
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>

        <span aria-hidden="true" class="w-6 h-px bg-white/[0.08] my-0.5"></span>

        {/* Stacked Icon Navigation Items */}
        <nav aria-label="Primary" class="flex flex-col items-center gap-2 w-full bg-transparent! border-transparent!">
          <For each={RAIL_ITEMS}>
            {(item) => {
              const active = () => app.activeTab === item.id
              return (
                <a
                  href={resolve(pathForTab(item.id))}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={active() ? 'page' : undefined}
                  class={cn(
                    'relative group grid place-items-center size-10 rounded-[14px] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.92] outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                    active()
                      ? 'bg-white/[0.11] ring-1 ring-inset ring-white/[0.16] text-[var(--tint-signal)] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'text-muted-foreground hover:text-foreground hover:bg-white/[0.055]',
                  )}
                  onClick={() => {
                    if (item.id === 'learning') clearLecture()
                    if (!active()) playActionTick(app.soundEnabled)
                  }}
                >
                  <item.icon class="size-[18px] shrink-0" aria-hidden="true" />
                  <span class="sr-only">{item.label}</span>
                </a>
              )
            }}
          </For>
        </nav>
      </div>

      {/* Bottom Utility Cluster */}
      <div class="flex flex-col items-center gap-2 w-full pt-2">
        <span aria-hidden="true" class="w-6 h-px bg-white/[0.08] mb-0.5"></span>

        <NotificationBell placement="rail" />

        <a
          href={resolve(pathForTab('profile'))}
          aria-label="Your profile and settings"
          aria-current={onProfile() ? 'page' : undefined}
          title="Profile & Settings"
          class={cn(
            'rounded-full transition-all duration-150 shrink-0 mt-1',
            onProfile()
              ? 'ring-2 ring-primary ring-offset-2 ring-offset-background'
              : 'opacity-90 hover:opacity-100 hover:ring-1 hover:ring-white/25',
          )}
        >
          <Avatar name={profileName()} size={32} />
        </a>
      </div>
    </aside>
  )
}

export function MobileTopBar(): JSX.Element {
  const profileName = createMemo(() => app.profile.name)
  const onProfile = createMemo(() => app.activeTab === 'profile')
  const pageTitle = createMemo(() => {
    if (app.activeTab === 'learning' && app.libraryView === 'doubts') return 'Doubts'
    if (app.activeTab === 'home' && app.dashboardView === 'focus') return 'Focus Studio'
    if (app.activeTab === 'home' && app.dashboardView === 'analytics') return 'Analytics'
    return TAB_LABELS[app.activeTab] ?? 'Project Delta'
  })

  return (
    <header class="lg:hidden shrink-0 h-[54px] px-3.5 bg-[oklch(0.105_0_0_/_0.82)] backdrop-blur-2xl flex items-center justify-between gap-2 border-b border-white/[0.05]">
      <div class="flex items-center gap-1.5 min-w-0">
        <a
          href={resolve(pathForTab('home'))}
          aria-label="Project Delta — go to Quest Hub"
          class="grid place-items-center size-10 -ml-1.5 rounded-full shrink-0 transition-all hover:bg-white/[0.06] active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <DeltaLogo class="size-5.5" />
        </a>
        <h1 class="font-heading text-[16px] font-bold tracking-[-0.02em] text-foreground truncate">
          {pageTitle()}
        </h1>
      </div>

      <div class="flex items-center gap-0.5 shrink-0 -mr-1.5">
        <IconButton
          label="Search Project Delta"
          class="size-10 rounded-full bg-transparent! border-transparent! text-muted-foreground hover:text-foreground hover:bg-white/[0.08]!"
          onclick={() => openPalette('topbar')}
        >
          <Search class="size-[18px]" />
        </IconButton>
        <NotificationBell compact />
        <a
          href={resolve(pathForTab('profile'))}
          aria-label="Your profile and settings"
          aria-current={onProfile() ? 'page' : undefined}
          class="grid place-items-center size-10 rounded-full shrink-0 transition-all hover:bg-white/[0.06] active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <span
            class={cn(
              'rounded-full transition-all',
              onProfile()
                ? 'ring-2 ring-[var(--tint-ring)] ring-offset-2 ring-offset-background'
                : 'ring-1 ring-white/[0.16]',
            )}
          >
            <Avatar name={profileName()} size={28} />
          </span>
        </a>
      </div>
    </header>
  )
}

const MOBILE_ITEMS: { id: TabId; label: string; icon: IconComponent }[] = [
  ...RAIL_ITEMS,
  { id: 'focus', label: 'Focus', icon: Timer },
]

export function MobileBottomNav(): JSX.Element {
  let navRef: HTMLElement | undefined
  const itemRefs: (HTMLAnchorElement | undefined)[] = []
  const [pillRect, setPillRect] = createSignal<{ x: number; w: number } | null>(null)

  const activeIdx = createMemo(() => {
    const isFocus = app.activeTab === 'focus' || (app.activeTab === 'home' && app.dashboardView === 'focus')
    if (isFocus) return MOBILE_ITEMS.findIndex((i) => i.id === 'focus')
    if (app.activeTab === 'home') return MOBILE_ITEMS.findIndex((i) => i.id === 'home')
    return MOBILE_ITEMS.findIndex((i) => i.id === app.activeTab)
  })

  function measurePill(idx: number) {
    const itemEl = idx >= 0 ? itemRefs[idx] : undefined
    if (!navRef || !itemEl || itemEl.offsetWidth === 0) {
      setPillRect(null)
      return
    }
    setPillRect({ x: itemEl.offsetLeft, w: itemEl.offsetWidth })
  }

  createEffect(
    () => activeIdx(),
    (idx) => {
      measurePill(idx)
    },
  )

  onSettled(() => {
    measurePill(activeIdx())
    if (typeof ResizeObserver === 'undefined' || !navRef) return
    const ro = new ResizeObserver(() => measurePill(activeIdx()))
    ro.observe(navRef)
    return () => ro.disconnect()
  })

  return (
    <div class="lg:hidden fixed inset-x-0 bottom-0 z-[70] pointer-events-none px-4 pt-5 pb-[max(0.8rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[oklch(0.105_0_0_/_0.96)] via-[oklch(0.105_0_0_/_0.52)] to-transparent flex justify-center">
      <nav
        ref={(el) => (navRef = el)}
        aria-label="Mobile navigation"
        class="pointer-events-auto relative w-full max-w-[400px] h-[60px] p-1.5 rounded-full cockpit-dock flex items-center justify-between gap-0.5"
      >
        {/* Sliding active luminous halo capsule */}
        <span
          aria-hidden="true"
          class={cn(
            'pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-white/[0.11] ring-1 ring-inset ring-white/[0.15] transition-[transform,width,opacity] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform',
            pillRect() === null ? 'opacity-0' : 'opacity-100',
          )}
          style={{
            width: pillRect() ? `${pillRect()!.w}px` : '44px',
            transform: pillRect() ? `translate3d(${pillRect()!.x}px, 0, 0)` : 'translate3d(0,0,0)',
          }}
        >
          <span
            class="absolute bottom-[5px] left-1/2 -translate-x-1/2 size-[3.5px] rounded-full"
            style={{ background: 'var(--tint-signal)' }}
          />
        </span>
        <For each={MOBILE_ITEMS}>
          {(item, i) => {
            const active = () => activeIdx() === i()
            return (
              <a
                ref={(el) => {
                  itemRefs[i()] = el
                }}
                href={resolve(pathForTab(item.id))}
                aria-label={item.label}
                title={item.label}
                aria-current={active() ? 'page' : undefined}
                onClick={() => {
                  if (item.id === 'learning') clearLecture()
                  if (!active()) playActionTick(app.soundEnabled)
                }}
                class={cn(
                  'relative z-10 flex-1 min-w-[44px] h-[48px] rounded-full flex items-center justify-center transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.88] outline-none focus-visible:ring-2 focus-visible:ring-white/40',
                  active()
                    ? 'text-[var(--tint-signal)]'
                    : 'text-muted-foreground/85 hover:text-foreground',
                )}
              >
                <item.icon
                  class={cn('size-[20px] shrink-0 transition-transform duration-150', active() && '-translate-y-[2px] dock-pop')}
                  aria-hidden="true"
                />
                <span class="sr-only">{item.label}</span>
              </a>
            )
          }}
        </For>
      </nav>
    </div>
  )
}
