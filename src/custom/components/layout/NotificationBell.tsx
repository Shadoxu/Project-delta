// NotificationBell — the inbox: bell button + day-bucketed, kind-collapsed
// panel. Ported from src/lib/_legacy/notification-bell.svelte (chrome
// rebuild, Phase A). Deep-links still go through setTab (the store mirror
// follows the URL), live kinds additionally land in the Library's live view.
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { Portal, type JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore, type DeltaNotification, type NotificationKind } from '@/state/store'
import { mediaQuery } from '@/state/media.solid'
import { cn } from '@/lib/utils'
import {
        Bell, BellOff, Award, Target, ClipboardCheck, Timer, Play, Radio,
        MessagesSquare, Sun, CircleAlert, CheckCheck, Trash2, X, ChevronDown, SlidersHorizontal,
} from '@/components/icons'
import type { LucideIconProps } from '@/components/icons'
import type { Component } from 'solid-js'
import { Key } from '@/lib/solid/key'
import { shouldDismissSheet } from '@/lib/mobile-nav-motion'

// PORT-NOTE: the original typed icon slots with `IconComponent` from
// '@/lib/icon-type'. Under strictFunctionTypes the vendored lucide components
// (props: LucideIconProps) do not assign to that wider Component<IconProps>
// (its aria-hidden accepts boolean), so this alias keeps the registry's own
// component type until the shared type is reconciled.
type IconComponent = Component<LucideIconProps>

const KIND_META: Record<NotificationKind, { icon: IconComponent; label: string }> = {
        achievement: { icon: Award, label: 'Achievement' },
        milestone: { icon: Target, label: 'Milestone' },
        test: { icon: ClipboardCheck, label: 'Test' },
        focus: { icon: Timer, label: 'Focus' },
        lecture: { icon: Play, label: 'Lecture' },
        live: { icon: Radio, label: 'Live' },
        doubt: { icon: MessagesSquare, label: 'Doubt' },
        day: { icon: Sun, label: 'New day' },
        system: { icon: CircleAlert, label: 'System' },
}

function timeAgo(at: number): string {
        const s = Math.max(0, Math.floor((Date.now() - at) / 1000))
        if (s < 60) return 'just now'
        const m = Math.floor(s / 60)
        if (m < 60) return `${m}m ago`
        const h = Math.floor(m / 60)
        if (h < 24) return `${h}h ago`
        return `${Math.floor(h / 24)}d ago`
}

function dayLabel(at: number): string {
        const d = new Date(at)
        const today = new Date().toDateString()
        const yesterday = new Date(Date.now() - 86_400_000).toDateString()
        if (d.toDateString() === today) return 'Today'
        if (d.toDateString() === yesterday) return 'Yesterday'
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Collapse consecutive same-kind items (spam protection): 10 lecture pings in a
// row render as one row + a tidy "+9 more" expander instead of a flooded inbox.
interface KindRun {
        key: string
        kind: NotificationKind
        items: DeltaNotification[]
}

// Group into day buckets, newest first.
interface DayGroup {
        label: string
        runs: KindRun[]
        count: number
}

export default function NotificationBell(props: { placement?: 'top' | 'rail'; compact?: boolean }): JSX.Element {
        let wrapRef: HTMLDivElement | undefined

        const unread = createMemo(() => app.notifications.filter((n) => !n.read).length)
        const mutedKinds = createMemo(() => Object.values(app.notifPrefs).filter((v) => v === false).length)

        // Which multi-item runs are expanded (per session, not persisted).
        // PORT-NOTE: the Svelte source used `SvelteSet` (svelte/reactivity); a
        // signal-held Set with copy-on-write is the Solid equivalent.
        const [expandedRuns, setExpandedRuns] = createSignal<Set<string>>(new Set<string>())
        const isMobileSheet = mediaQuery('(max-width: 639px)')
        let sheetRef: HTMLDivElement | undefined
        let sheetStartY = 0
        let sheetStartAt = 0
        let sheetDragging = false

        function onSheetTouchStart(e: TouchEvent) {
                if (typeof window === 'undefined' || window.innerWidth >= 640 || e.touches.length !== 1) return
                sheetDragging = true
                sheetStartY = e.touches[0]!.clientY
                sheetStartAt = performance.now()
                if (sheetRef) sheetRef.style.transition = 'none'
        }

        function onSheetTouchMove(e: TouchEvent) {
                if (!sheetDragging || !sheetRef || e.touches.length !== 1) return
                const dy = Math.max(0, e.touches[0]!.clientY - sheetStartY)
                sheetRef.style.transform = `translate3d(0, ${dy}px, 0)`
        }

        function onSheetTouchEnd(e: TouchEvent) {
                if (!sheetDragging || !sheetRef) return
                sheetDragging = false
                const dy = e.changedTouches.length === 1 ? e.changedTouches[0]!.clientY - sheetStartY : 0
                const dt = performance.now() - sheetStartAt
                if (shouldDismissSheet(dy, dt)) {
                        sheetRef.style.transition = 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)'
                        sheetRef.style.transform = 'translate3d(0, 100%, 0)'
                        window.setTimeout(() => {
                                appStore.getState().setNotifOpen(false)
                        }, 160)
                } else {
                        sheetRef.style.transition = 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)'
                        sheetRef.style.transform = ''
                }
        }
        function toggleRun(key: string) {
                setExpandedRuns((prev) => {
                        const next = new Set(prev)
                        if (next.has(key)) next.delete(key)
                        else next.add(key)
                        return next
                })
        }

        const groups = createMemo<DayGroup[]>(() => {
                const out: DayGroup[] = []
                app.notifications.forEach((n) => {
                        const label = dayLabel(n.at)
                        const lastGroup = out[out.length - 1]
                        if (lastGroup && lastGroup.label === label) {
                                const run = lastGroup.runs[lastGroup.runs.length - 1]
                                if (run && run.kind === n.kind) run.items.push(n)
                                else lastGroup.runs.push({ key: `run-${n.id}`, kind: n.kind, items: [n] })
                                lastGroup.count++
                        } else {
                                out.push({ label, runs: [{ key: `run-${n.id}`, kind: n.kind, items: [n] }], count: 1 })
                        }
                })
                return out
        })

        // Outside click + Escape close the panel.
        createEffect(
                () => app.notifOpen,
                (open) => {
                        if (!open) return
                        const onDown = (e: MouseEvent) => {
                                const target = e.target as Node
                                if (wrapRef?.contains(target) || sheetRef?.contains(target)) return
                                appStore.getState().setNotifOpen(false)
                        }
                        const onKey = (e: KeyboardEvent) => {
                                if (e.key === 'Escape') appStore.getState().setNotifOpen(false)
                        }
                        document.addEventListener('mousedown', onDown)
                        window.addEventListener('keydown', onKey)
                        return () => {
                                document.removeEventListener('mousedown', onDown)
                                window.removeEventListener('keydown', onKey)
                        }
                },
        )

        function openItem(n: DeltaNotification) {
                if (!n.read) appStore.getState().markNotificationRead(n.id)
                if (n.tab) appStore.getState().setTab(n.tab)
                // Live notifications deep-jump into the Library's live view (Task 19 —
                // the Live subsystem merged into the Library; the kind still says 'live').
                if (n.kind === 'live') appStore.getState().setTab('learning')
                appStore.getState().setNotifOpen(false)
        }

        // One inbox row. `compact` trims padding for the expanded tail of a group.
        const item = (n: DeltaNotification, i: number, compact: boolean): JSX.Element => {
                const meta = KIND_META[n.kind]
                const Icon = meta.icon
                return (
                        <button
                                onClick={() => openItem(n)}
                                style={`animation-delay: ${Math.min(i, 8) * 30}ms`}
                                class={cn(
                                        'relative w-full text-left flex gap-3 px-4 transition-colors animate-[notifItem_0.28s_ease_both] hover:bg-white/[0.05] active:bg-white/[0.08]',
                                        compact ? 'py-2' : 'py-3',
                                        !n.read && 'bg-white/[0.035]'
                                )}
                        >
                                {!n.read ? <span class="absolute left-1.5 top-1/2 -translate-y-1/2 size-1.5 rounded-full bg-primary"></span> : null}
                                <span class="grid place-items-center size-8 rounded-[8px] bg-white/5 border border-border shrink-0 mt-0.5">
                                        <Icon class="size-4 text-primary" />
                                </span>
                                <span class="min-w-0 flex-1">
                                        <span class="flex items-baseline gap-2">
                                                <span class={cn('text-[13px] leading-snug', !n.read ? 'font-medium text-foreground' : 'text-foreground/85')}>
                                                        {n.title}
                                                </span>
                                                <span class="ml-auto text-[12px] text-muted-foreground tabular shrink-0">{timeAgo(n.at)}</span>
                                        </span>
                                        <span class="block text-[12px] text-muted-foreground leading-relaxed mt-0.5 line-clamp-2">{n.body}</span>
                                </span>
                        </button>
                )
        }

        return (
                <div class="relative" ref={(el) => (wrapRef = el)}>
                        <button
                                onClick={() => appStore.getState().setNotifOpen(!app.notifOpen)}
                                aria-label={`Notifications${unread() ? ` — ${unread()} unread` : ''}`}
                                aria-expanded={app.notifOpen ? 'true' : 'false'}
                                class={cn(
                                        'relative grid place-items-center rounded-full transition-all active:scale-95',
                                        props.compact
                                                ? cn(
                                                        'size-11',
                                                        app.notifOpen
                                                                ? 'bg-primary text-primary-foreground'
                                                                : 'bg-transparent text-muted-foreground hover:bg-white/[0.07] hover:text-foreground',
                                                )
                                                : cn(
                                                        'size-9 border border-border',
                                                        app.notifOpen
                                                                ? 'bg-primary text-primary-foreground'
                                                                : 'bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground',
                                                ),
                                )}
                        >
                                <Bell class={props.compact ? 'size-[18px]' : 'size-4'} />
                                {unread() > 0 ? (
                                        <Key value={unread()}>
                                                {() => (
                                                        <span
                                                                class={cn(
                                                                        'absolute min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-white text-black text-[11px] font-bold tabular ring-2 ring-background animate-[pop_0.35s_cubic-bezier(0.22,1,0.36,1)]',
                                                                        props.compact ? 'top-1.5 right-1.5' : '-top-1 -right-1',
                                                                )}
                                                        >
                                                                {unread() > 9 ? '9+' : unread()}
                                                        </span>
                                                )}
                                        </Key>
                                ) : null}
                        </button>

                        <Show when={app.notifOpen}>
                                {(() => {
                                        const panel = () => (
                                                <>
                                                        <button
                                                                type="button"
                                                                aria-label="Close notifications"
                                                                onClick={() => appStore.getState().setNotifOpen(false)}
                                                                class="sm:hidden fixed inset-0 z-[94] bg-black/55 backdrop-blur-[2px] animate-backdrop-in cursor-default"
                                                        />
                                                        <div
                                                                ref={(el) => (sheetRef = el)}
                                                                role="dialog"
                                                                aria-label="Notification center"
                                                                class={cn(
                                                                        'fixed inset-x-0 bottom-0 z-[95] flex flex-col max-h-[82dvh] glass-strong rounded-t-[24px] sm:rounded-[14px] elev-3 border-t border-white/[0.1] sm:border sm:border-border pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-0 overflow-hidden animate-sheet-up sm:animate-[notifPanel_0.22s_cubic-bezier(0.22,1,0.36,1)] sm:inset-x-auto sm:bottom-auto sm:max-h-none',
                                                                        props.placement === 'rail'
                                                                                ? 'lg:absolute lg:left-[calc(100%+12px)] lg:right-auto lg:top-auto lg:bottom-0 lg:w-[380px] origin-bottom-left'
                                                                                : 'sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[min(380px,calc(100vw-24px))] origin-top-right',
                                                                )}
                                                        >
                                        {/* Mobile drag grabber handle */}
                                        <div
                                                class="sm:hidden shrink-0 pt-2.5 pb-1 flex justify-center touch-none cursor-grab active:cursor-grabbing"
                                                onTouchStart={onSheetTouchStart}
                                                onTouchMove={onSheetTouchMove}
                                                onTouchEnd={onSheetTouchEnd}
                                                onTouchCancel={onSheetTouchEnd}
                                        >
                                                <span aria-hidden="true" class="h-1 w-10 rounded-full bg-white/22" />
                                        </div>

                                        {/* Header */}
                                        <div
                                                class="flex items-center gap-2 px-4 py-3 border-b border-border shrink-0"
                                                onTouchStart={onSheetTouchStart}
                                                onTouchMove={onSheetTouchMove}
                                                onTouchEnd={onSheetTouchEnd}
                                                onTouchCancel={onSheetTouchEnd}
                                        >
                                                <Bell class="size-4 text-primary" />
                                                <span class="text-sm font-medium">Notifications</span>
                                                {unread() > 0 ? (
                                                        <span class="rounded-full bg-white text-black text-[12px] font-bold px-1.5 py-0.5 tabular">
                                                                {unread()} new
                                                        </span>
                                                ) : null}
                                                <div class="ml-auto flex items-center gap-1">
                                                        <button
                                                                onClick={() => appStore.getState().markAllNotificationsRead()}
                                                                disabled={unread() === 0}
                                                                aria-label="Mark all as read"
                                                                title="Mark all as read"
                                                                class="grid place-items-center size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                                                        >
                                                                <CheckCheck class="size-3.5" />
                                                        </button>
                                                        <button
                                                                onClick={() => appStore.getState().clearNotifications()}
                                                                disabled={app.notifications.length === 0}
                                                                aria-label="Clear all notifications"
                                                                title="Clear all"
                                                                class="grid place-items-center size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                                                        >
                                                                <Trash2 class="size-3.5" />
                                                        </button>
                                                        <button
                                                                onClick={() => appStore.getState().setNotifOpen(false)}
                                                                aria-label="Close notifications"
                                                                class="grid place-items-center size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors sm:hidden"
                                                        >
                                                                <X class="size-3.5" />
                                                        </button>
                                                </div>
                                        </div>

                                        {/* List */}
                                        <Show
                                                when={app.notifications.length !== 0}
                                                fallback={
                                                        <div class="flex flex-col items-center gap-2.5 text-center px-8 py-10 text-muted-foreground">
                                                                <span class="grid place-items-center size-12 rounded-[12px] bg-white/5 border border-border">
                                                                        <BellOff class="size-5" />
                                                                </span>
                                                                <p class="text-sm font-medium text-foreground">You're all caught up</p>
                                                                <p class="text-xs leading-relaxed">
                                                                        Level ups, XP milestones, personal bests and reminders will land here as they happen.
                                                                </p>
                                                        </div>
                                                }
                                        >
                                                <div class="max-h-[min(420px,50dvh)] overflow-y-auto scroll-thin overscroll-contain">
                                                        <For each={groups()}>
                                                                {(g) => (
                                                                        <div>
                                                                                <p class="sticky top-0 z-10 px-4 py-1.5 text-[12px] text-muted-foreground font-medium bg-background/85 backdrop-blur-sm border-b border-border/60">
                                                                                        {g.label}
                                                                                </p>
                                                                                <For each={g.runs}>
                                                                                        {(run, ri) => {
                                                                                                const head = run.items[0]!
                                                                                                const rest = run.items.slice(1)
                                                                                                // PORT-NOTE: accessors, not consts — the runs loop re-renders on
                                                                                                // notifications changes, but notifNoCollapse can change while the
                                                                                                // panel is open, so its read must stay reactive.
                                                                                                const alwaysOpen = () => app.notifNoCollapse[run.kind] === true
                                                                                                const restUnread = rest.filter((n) => !n.read).length
                                                                                                return (
                                                                                                        <div>
                                                                                                                {item(head, ri(), false)}
                                                                                                                {rest.length > 0 && !expandedRuns().has(run.key) && !alwaysOpen() ? (
                                                                                                                        <button
                                                                                                                                onClick={() => toggleRun(run.key)}
                                                                                                                                class="relative w-full flex items-center gap-2 pl-[52px] pr-4 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                                                                                                                                aria-label={`Show ${rest.length} more ${KIND_META[run.kind].label.toLowerCase()} notifications`}
                                                                                                                        >
                                                                                                                                {restUnread > 0 ? <span class="absolute left-[46px] top-1/2 -translate-y-1/2 size-1 rounded-full bg-primary"></span> : null}
                                                                                                                                <span class="text-[12px] text-muted-foreground">
                                                                                                                                        +{rest.length} more {KIND_META[run.kind].label.toLowerCase()} update{rest.length === 1 ? '' : 's'}
                                                                                                                                </span>
                                                                                                                                <ChevronDown class="size-3 text-muted-foreground" />
                                                                                                                        </button>
                                                                                                                ) : null}
                                                                                                                {rest.length > 0 && (expandedRuns().has(run.key) || alwaysOpen()) ? (
                                                                                                                        <>
                                                                                                                                <For each={rest}>
                                                                                                                                        {(n, i) => item(n, ri() + i() + 1, !alwaysOpen())}
                                                                                                                                </For>
                                                                                                                                {!alwaysOpen() ? (
                                                                                                                                        <button
                                                                                                                                                onClick={() => toggleRun(run.key)}
                                                                                                                                                class="relative w-full flex items-center gap-2 pl-[52px] pr-4 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                                                                                                                                                aria-label={`Collapse ${KIND_META[run.kind].label.toLowerCase()} group`}
                                                                                                                                        >
                                                                                                                                                <span class="text-[12px] text-muted-foreground/70">Show less</span>
                                                                                                                                                <ChevronDown class="size-3 text-muted-foreground/70 rotate-180" />
                                                                                                                                        </button>
                                                                                                                                ) : null}
                                                                                                                        </>
                                                                                                                ) : null}
                                                                                                        </div>
                                                                                                )
                                                                                        }}
                                                                                </For>
                                                                        </div>
                                                                )}
                                                        </For>
                                                        <div class="px-4 py-2.5 border-t border-border flex items-center justify-between gap-3">
                                                                <p class="text-[12px] text-muted-foreground leading-relaxed">
                                                                        {app.notifications.length} notification{app.notifications.length === 1 ? '' : 's'} · tap one to jump to it
                                                                        {mutedKinds() > 0 ? (
                                                                                <> · {mutedKinds()} kind{mutedKinds() === 1 ? '' : 's'} muted</>
                                                                        ) : null}
                                                                </p>
                                                                <button
                                                                        onClick={() => { appStore.getState().setTab('profile'); appStore.getState().jumpToSettings(); appStore.getState().setNotifOpen(false) }}
                                                                        class="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors underline-offset-2 hover:underline shrink-0"
                                                                >
                                                                        <SlidersHorizontal class="size-3" /> Preferences
                                                                </button>
                                                        </div>
                                                </div>
                                        </Show>
                                                        </div>
                                                </>
                                        )
                                        return (
                                                <Show when={isMobileSheet.current} fallback={panel()}>
                                                        <Portal mount={document.body}>{panel()}</Portal>
                                                </Show>
                                        )
                                })()}
                        </Show>
                </div>
        )
}
