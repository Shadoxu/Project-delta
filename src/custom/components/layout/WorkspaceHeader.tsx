// WorkspaceHeader — seamless transparent top bar aligned to the right of the
// vertical desktop side rail. Displays the Project Delta wordmark and
// compresses smoothly into a thin Apple-style iridescent edge light on scroll.
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { appStore } from '@/state/store'
import { resolve } from '@/lib/navigation'
import { pathForTab } from '@/lib/routes'
import { pageScrollProgress } from '@/state/page-scrolled.solid'
import { cn } from '@/lib/utils'
import { computeHeaderMetrics } from './workspace-header-motion'

export default function WorkspaceHeader(): JSX.Element {
  const [hovered, setHovered] = createSignal(false)
  const [lineVisible, setLineVisible] = createSignal(false)

  // Continuous 0..1 compression progress; smoothly expands back to 0 when
  // the user hovers the thin line or focuses inside the header.
  const metrics = createMemo(() => computeHeaderMetrics(pageScrollProgress.value, hovered()))
  const headerHeight = createMemo(() => metrics().height)
  const contentOpacity = createMemo(() => metrics().contentOpacity)
  const contentScale = createMemo(() => metrics().contentScale)
  const contentShiftY = createMemo(() => metrics().contentShiftY)
  const isCompressed = createMemo(() => metrics().isCompressed)
  const isFullyCompressed = createMemo(() => metrics().isFullyCompressed)

  let settleTimer: ReturnType<typeof setTimeout> | null = null

  function clearSettleTimer() {
    if (settleTimer !== null) {
      clearTimeout(settleTimer)
      settleTimer = null
    }
  }

  // Only reveal the Apple edge border after compression completes (and any
  // height collapse transition settles). Hide immediately on uncompress/hover.
  createEffect(
    () => isFullyCompressed(),
    (fullyCompressed) => {
      clearSettleTimer()
      if (!fullyCompressed) {
        setLineVisible(false)
        return
      }
      settleTimer = setTimeout(() => {
        settleTimer = null
        if (isFullyCompressed()) setLineVisible(true)
      }, 165)
    },
  )

  onCleanup(clearSettleTimer)

  return (
    <header
      onMouseLeave={() => setHovered(false)}
      onFocusIn={() => setHovered(true)}
      onFocusOut={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovered(false)
      }}
      onTransitionEnd={(e) => {
        if (e.target === e.currentTarget && e.propertyName === 'height' && isFullyCompressed()) {
          clearSettleTimer()
          setLineVisible(true)
        }
      }}
      class={cn(
        'hidden lg:block shrink-0 select-none bg-transparent lg:absolute lg:left-[68px] lg:right-0 lg:top-0 lg:z-40 transition-[height] duration-150 ease-out',
        hovered() ? 'pointer-events-auto' : 'pointer-events-none',
      )}
      style={{
        height: `${headerHeight()}px`,
      }}
    >
      {/* Invisible top-edge hover strip when compressed so moving the cursor onto the thin line expands the header */}
      <div
        onMouseEnter={(e) => {
          if ((e.clientX > 2 || e.clientY > 2) && pageScrollProgress.value > 0.5) {
            setHovered(true)
          }
        }}
        onMouseMove={(e) => {
          if ((e.clientX > 2 || e.clientY > 2) && pageScrollProgress.value > 0.5 && !hovered()) {
            setHovered(true)
          }
        }}
        class={cn(
          'absolute inset-x-0 top-0 h-4 z-30',
          isCompressed() || hovered() ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      />

      {/* Frosted scrim while compressing mid-scroll or hovered-expanded over scrolled content */}
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          opacity:
            hovered() && pageScrollProgress.value > 0.05
              ? 0.96
              : Math.sin(metrics().progress * Math.PI) * 0.85,
        }}
      >
        <div
          class="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, oklch(0.118 0 0 / 0.88) 0%, oklch(0.118 0 0 / 0.62) 100%)',
            'backdrop-filter': 'blur(12px)',
            '-webkit-backdrop-filter': 'blur(12px)',
          }}
        />
      </div>

      {/* Main row that smoothly fades and tucks upward as header height compresses to 3px */}
      <div
        class="relative z-10 h-full w-full flex items-center justify-between gap-6 pl-2 pr-8 lg:pr-12 overflow-hidden"
        style={{
          opacity: contentOpacity(),
          transform: `translate3d(0, ${contentShiftY()}px, 0) scale(${contentScale()})`,
          'transform-origin': 'top center',
        }}
      >
        <div
          class={cn(
            'flex items-center min-w-0 shrink-0',
            isCompressed() ? 'pointer-events-none' : 'pointer-events-auto',
          )}
        >
          <a
            href={resolve(pathForTab('home'))}
            onClick={() => appStore.getState().setDashboardView('quest')}
            class="font-heading text-[15.5px] font-bold tracking-[-0.02em] text-foreground hover:text-white transition-colors whitespace-nowrap"
          >
            Project Delta
          </a>
        </div>
      </div>

      {/* Apple-style edge light animation — extends across full width from top-left star corner to top-right corner after compression completes */}
      <div
        data-testid="header-edge-line"
        data-visible={lineVisible() ? 'true' : 'false'}
        aria-hidden="true"
        class={cn(
          'pointer-events-none absolute -left-[68px] right-0 top-0 h-[52px] apple-edge-vertical-fade transition-opacity ease-out',
          lineVisible() ? 'opacity-100 duration-150 apple-edge-ignite' : 'opacity-0 duration-150',
        )}
      >
        {/* Center-top optical flare at ignition */}
        {lineVisible() && (
          <div
            class="apple-edge-flare absolute top-0 left-1/2 w-[36%] h-[18px] rounded-full blur-[10px]"
            style={{
              background:
                'radial-gradient(closest-side, oklch(1 0 0 / 0.85), color-mix(in oklab, var(--tint-signal) 55%, transparent), transparent)',
            }}
          />
        )}

        {/* Soft breathing inward atmospheric glow along the curved top rim */}
        <div class="apple-edge-atmosphere absolute inset-x-0 top-0 h-[28px] overflow-hidden rounded-t-[22px]">
          <div class="apple-edge-beam-secondary h-[12px] opacity-35 blur-[14px]" />
        </div>

        {/* Tight glowing halo hugging the 22px curved bezel */}
        <div class="apple-edge-halo-cutout absolute inset-0 overflow-hidden blur-[4.5px] opacity-75">
          <div class="apple-edge-beam-primary absolute inset-y-0 left-0" />
        </div>

        {/* Crisp 1.5px curved rim with opposing traveling light waves */}
        <div class="apple-edge-rim-cutout absolute inset-0 overflow-hidden">
          <div class="apple-edge-beam-primary absolute inset-y-0 left-0" />
          <div class="apple-edge-beam-secondary absolute inset-y-0 left-0" />
        </div>
      </div>
    </header>
  )
}
