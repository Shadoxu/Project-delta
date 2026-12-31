// ============================================================================
// LayoutPresetStrip — one-click monochrome Telemetry Board preset switcher.
// ----------------------------------------------------------------------------
// Renders four crisp hairline schematic buttons (Default, Exam Sprint,
// Minimal Focus, Analytics Deep Dive) + an honest "Custom" readout when the
// current widget list diverges from every preset.
// ============================================================================
import { createMemo, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import {
  LAYOUT_PRESETS,
  matchLayoutPreset,
  type LayoutPresetId,
} from '@/platform/pages/layout-presets'
import { playActionTick } from '@/lib/sound'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { SmooothySlider } from '@/components/ui'

export interface LayoutPresetStripProps {
  /** Compact inline layout (Home header) vs fuller cards (Playground toolbar). */
  variant?: 'inline' | 'cards'
  class?: string
  onSelect?: (id: LayoutPresetId) => void
}

export default function LayoutPresetStrip(props: LayoutPresetStripProps): JSX.Element {
  const activePreset = createMemo(() => matchLayoutPreset(app.widgets))

  function selectPreset(id: LayoutPresetId, label: string, count: number) {
    if (activePreset() === id) return
    playActionTick(app.soundEnabled)
    appStore.getState().applyLayoutPreset(id)
    props.onSelect?.(id)
    toast(`${label} layout applied`, {
      description: `${count} widgets arranged across your Telemetry Board.`,
    })
  }

  const presetItems = () => (
    <>
      <For each={LAYOUT_PRESETS}>
        {(preset) => {
          const active = () => activePreset() === preset.id
          return (
            <button
              type="button"
              onClick={() => selectPreset(preset.id, preset.label, preset.widgets.length)}
              aria-pressed={active() ? 'true' : 'false'}
              title={preset.description}
              class={cn(
                'group shrink-0 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.98]',
                props.variant === 'cards'
                  ? cn(
                      'rounded-[16px] p-2.5 flex flex-col gap-2',
                      active()
                        ? 'bg-white/[0.09] text-foreground'
                        : 'bg-white/[0.03] text-muted-foreground hover:bg-white/[0.06] hover:text-foreground',
                    )
                  : cn(
                      'flex items-center gap-2 rounded-full px-3 py-1.5 whitespace-nowrap',
                      active()
                        ? 'bg-white/[0.11] text-foreground font-medium'
                        : 'bg-white/[0.035] text-muted-foreground hover:bg-white/[0.07] hover:text-foreground',
                    ),
              )}
            >
              {/* Miniature 4-col monochrome schematic wireframe */}
              <span
                aria-hidden="true"
                class={cn(
                  'grid grid-cols-4 grid-rows-4 gap-[2px] shrink-0 rounded-[5px] p-[2px]',
                  props.variant === 'cards' ? 'h-9 w-full bg-white/[0.04]' : 'h-4 w-6 bg-white/[0.05]',
                )}
              >
                <For each={preset.schematic}>
                  {(blk) => (
                    <span
                      class={cn(
                        'rounded-[1px] transition-colors',
                        blk.col,
                        blk.row,
                        blk.accent
                          ? active()
                            ? ''
                            : 'bg-white/35 group-hover:bg-white/55'
                          : active()
                            ? 'bg-white/28'
                            : 'bg-white/14 group-hover:bg-white/22',
                      )}
                      style={blk.accent && active() ? 'background: var(--tint-signal)' : undefined}
                    />
                  )}
                </For>
              </span>

              <Show
                when={props.variant === 'cards'}
                fallback={
                  <span class="text-[11.5px] leading-none">
                    {preset.shortLabel}
                  </span>
                }
              >
                <div class="min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[12.5px] font-medium truncate text-foreground">
                      {preset.label}
                    </span>
                    <span class="text-[11px] tabular-nums text-muted-foreground shrink-0">
                      {preset.widgets.length}
                    </span>
                  </div>
                  <p class="text-[11px] text-muted-foreground truncate mt-0.5">
                    {preset.description}
                  </p>
                </div>
              </Show>
            </button>
          )
        }}
      </For>

      <Show when={activePreset() === 'custom' && props.variant !== 'cards'}>
        <span
          class="shrink-0 px-3 py-1 rounded-full bg-white/[0.035] text-[11px] font-medium text-muted-foreground"
          title="Current layout differs from the built-in presets"
        >
          Custom
        </span>
      </Show>
    </>
  )

  return (
    <Show
      when={props.variant === 'cards'}
      fallback={
        <SmooothySlider
          ariaLabel="Telemetry Board layout presets"
          showControls={false}
          showProgress={false}
          velocitySkew={false}
          itemGapClass="[&>*]:pr-1.5 [&>*:last-child]:pr-0"
          class={props.class}
          trackClass="items-center py-0.5"
        >
          <div class="flex items-center gap-1.5 shrink-0" role="group" aria-label="Telemetry Board layout presets">
            {presetItems()}
          </div>
        </SmooothySlider>
      }
    >
      <div
        class={cn('grid grid-cols-2 lg:grid-cols-4 gap-2', props.class)}
        role="group"
        aria-label="Telemetry Board layout presets"
      >
        {presetItems()}
      </div>
    </Show>
  )
}
