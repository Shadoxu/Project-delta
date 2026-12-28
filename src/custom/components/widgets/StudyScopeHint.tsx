// StudyScopeHint — quiet inline timeframe tag + accessible hover/focus breakdown
// popover that reconciles the app's three real study-hour calculations:
//   · Watched videos (all-time videoProgress sum)
//   · Logged 15w     (105-day studyHeatmap sum)
//   · Logged 30d/7d  (rolling window over studyHeatmap)
import { createMemo, createSignal, onSettled, Show } from 'solid-js'
import { Portal, type JSX } from '@solidjs/web'
import { app, useTotalHours } from '@/state/store.solid'
import { cn } from '@/lib/utils'
import { CircleHelp } from '@/components/icons'

export type StudyScopeId = 'watched' | '15w' | '30d' | '7d'

interface StudyScopeHintProps {
  scope: StudyScopeId
  label?: string
  align?: 'left' | 'right' | 'center'
  side?: 'top' | 'bottom'
  class?: string
}

const DEFAULT_LABELS: Record<StudyScopeId, string> = {
  watched: 'All time',
  '15w': '15w',
  '30d': '30d',
  '7d': '7d',
}

function sumTailHours(days: number): number {
  const hm = app.studyHeatmap
  const slice = hm.slice(Math.max(0, hm.length - days))
  const mins = slice.reduce((acc, c) => acc + Math.max(0, c.minutes), 0)
  return Math.round((mins / 60) * 10) / 10
}

export default function StudyScopeHint(props: StudyScopeHintProps): JSX.Element {
  const [open, setOpen] = createSignal(false)
  const [pos, setPos] = createSignal<{ top: number; left: number; above: boolean } | null>(null)
  let triggerRef: HTMLSpanElement | undefined

  const watchedHours = createMemo(() => useTotalHours())
  const logged15w = createMemo(() => {
    const mins = app.studyHeatmap.reduce((acc, c) => acc + Math.max(0, c.minutes), 0)
    return Math.round((mins / 60) * 10) / 10
  })
  const logged30d = createMemo(() => sumTailHours(30))
  const logged7d = createMemo(() => sumTailHours(7))

  const activeExplanation = () => {
    switch (props.scope) {
      case 'watched':
        return 'Completed & in-progress lecture duration'
      case '15w':
        return `Sum of daily logs across ${app.studyHeatmap.length || 105} days`
      case '30d':
        return 'Rolling daily log sum over last 30 days'
      case '7d':
        return 'Rolling daily log sum over last 7 days'
    }
  }

  function updatePos(): void {
    if (!triggerRef) return
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1
    const r = triggerRef.getBoundingClientRect()
    const tipW = 224
    const vw = window.innerWidth / zoom
    const vh = window.innerHeight / zoom
    const leftRaw =
      props.align === 'right'
        ? r.right / zoom - tipW
        : props.align === 'center'
          ? (r.left + r.right) / (2 * zoom) - tipW / 2
          : r.left / zoom
    const left = Math.max(8, Math.min(vw - tipW - 8, leftRaw))
    const preferTop = props.side === 'top'
    const above = preferTop ? r.top / zoom > 156 : vh - r.bottom / zoom < 156
    const top = above ? r.top / zoom - 8 : r.bottom / zoom + 8
    setPos({ top, left, above })
  }

  function showTip(): void {
    updatePos()
    setOpen(true)
  }

  function hideTip(): void {
    setOpen(false)
  }

  onSettled(() => {
    const onReflow = () => {
      if (open()) hideTip()
    }
    window.addEventListener('scroll', onReflow, true)
    window.addEventListener('resize', onReflow)
    return () => {
      window.removeEventListener('scroll', onReflow, true)
      window.removeEventListener('resize', onReflow)
    }
  })

  return (
    <span
      class={cn('relative inline-flex items-center gap-1 align-middle shrink-0', props.class)}
      onMouseEnter={showTip}
      onMouseLeave={hideTip}
    >
      <span
        ref={(el) => (triggerRef = el)}
        tabindex={0}
        onFocus={showTip}
        onBlur={hideTip}
        aria-label={`Timeframe ${props.label ?? DEFAULT_LABELS[props.scope]}: ${activeExplanation()}. Focus or hover to compare study totals.`}
        class="inline-flex items-center gap-1 text-[10.5px] font-medium text-muted-foreground/85 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none cursor-help whitespace-nowrap transition-colors"
      >
        <span>{props.label ?? DEFAULT_LABELS[props.scope]}</span>
        <CircleHelp class="size-2.5 opacity-65 shrink-0" aria-hidden="true" />
      </span>

      <Show when={open() && pos()}>
        {(p) => (
          <Portal mount={document.body}>
            <span
              role="tooltip"
              style={`position: fixed; left: ${p().left}px; top: ${p().top}px; transform: ${p().above ? 'translateY(-100%)' : 'none'};`}
              class="pointer-events-none z-[120] w-56 rounded-[10px] border border-white/[0.1] glass-strong p-2.5 text-left elev-2 normal-case tracking-normal font-sans"
            >
              <span class="block text-[11px] font-medium text-foreground leading-snug">
                {activeExplanation()}
              </span>
              <span class="mt-2 pt-2 border-t border-white/[0.08] flex flex-col gap-1 text-[11px] tabular-nums">
                <span class={cn('flex items-center justify-between gap-2', props.scope === 'watched' ? 'text-foreground font-semibold' : 'text-muted-foreground')}>
                  <span>Watched videos</span>
                  <span>{watchedHours()}h</span>
                </span>
                <span class={cn('flex items-center justify-between gap-2', props.scope === '15w' ? 'text-foreground font-semibold' : 'text-muted-foreground')}>
                  <span>Logged · 15w</span>
                  <span>{logged15w()}h</span>
                </span>
                <span class={cn('flex items-center justify-between gap-2', props.scope === '30d' ? 'text-foreground font-semibold' : 'text-muted-foreground')}>
                  <span>Logged · 30d</span>
                  <span>{logged30d()}h</span>
                </span>
                <span class={cn('flex items-center justify-between gap-2', props.scope === '7d' ? 'text-foreground font-semibold' : 'text-muted-foreground')}>
                  <span>Logged · 7d</span>
                  <span>{logged7d()}h</span>
                </span>
              </span>
            </span>
          </Portal>
        )}
      </Show>
    </span>
  )
}
