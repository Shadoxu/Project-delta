// ExperienceHub — dedicated infinite XP & level progression view inside
// Dashboard, replacing finite achievements with continuous levels, infinite
// Ascendant rank tiers, XP channels, and recent XP activity ledger.
import { createMemo, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import { buildUpcomingRanks, computePlayerLevel } from '@/domain/game-progression'
import ExperienceSection from '@/components/experience-section'
import { GlassCard, ProgressRing, SmooothySlider } from '@/components/ui'
import { playActionTick } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { CheckCircle2, ChevronRight } from '@/components/icons'

function formatTimeAgo(minutesAgo: number): string {
  if (minutesAgo <= 0) return 'Just now'
  if (minutesAgo < 60) return `${minutesAgo}m ago`
  return `${Math.floor(minutesAgo / 60)}h ago`
}

export default function ExperienceHub(): JSX.Element {
  const levelInfo = createMemo(() => computePlayerLevel(app.points, app.streak))
  const rankTiers = createMemo(() => buildUpcomingRanks(levelInfo().level, 6))
  const xpRemainingToNextLevel = createMemo(() =>
    Math.max(0, levelInfo().xpForNextLevel - levelInfo().xpIntoLevel),
  )

  return (
    <div class="flex flex-col gap-5">
      {/* Unified Infinite Rank & Experience Summary Strip */}
      <GlassCard focal class="overflow-hidden flex flex-col">
        <div class="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div class="lg:col-span-7 p-5 sm:p-6 flex items-center gap-4 min-w-0">
            <ProgressRing
              value={levelInfo().progressPct / 100}
              size={64}
              stroke={4.5}
              ticks={36}
            >
              <div class="text-center leading-tight">
                <span class="block font-heading text-sm font-bold tabular-nums">{levelInfo().level}</span>
                <span class="block text-[10.5px] font-medium text-muted-foreground">Lv</span>
              </div>
            </ProgressRing>

            <div class="min-w-0 flex-1">
              <p class="kicker mb-1">Progression</p>
              <h2 class="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground truncate">
                Level {levelInfo().level}, {levelInfo().rankTitle}
              </h2>
              <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] tabular-nums">
                <span class="font-semibold text-foreground">
                  {levelInfo().totalXp.toLocaleString()} XP
                </span>
                <span class="text-foreground/85">
                  {levelInfo().streakMultiplier}x streak
                </span>
                <Show when={app.pointsToday > 0}>
                  <span class="text-foreground/85">
                    +{app.pointsToday.toLocaleString()} today
                  </span>
                </Show>
              </div>
            </div>
          </div>

          {/* Right side-by-side: Next-milestone delta & level bar */}
          <div class="lg:col-span-5 p-5 sm:p-6 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[oklch(0.118_0_0)] flex flex-col justify-center gap-2.5">
            <div class="flex items-baseline justify-between gap-3">
              <span class="kicker">Next Rank Milestone</span>
              <span class="text-[12px] font-medium text-foreground tabular-nums">
                {levelInfo().progressPct}%
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[18px] font-semibold tracking-tight text-foreground truncate">
                {levelInfo().nextRankTitle}
                <span class="ml-1.5 text-[12px] font-normal text-muted-foreground">
                  Lv. {levelInfo().nextRankLevel}
                </span>
              </span>
              <span class="text-[12px] font-medium text-foreground/90 whitespace-nowrap shrink-0">
                {xpRemainingToNextLevel().toLocaleString()} XP to Lv. {levelInfo().level + 1}
              </span>
            </div>
            <div
              class="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={levelInfo().progressPct}
              aria-label={`Progress to Level ${levelInfo().level + 1}`}
            >
              <div
                class="h-full rounded-full transition-[width] duration-300"
                style={`width: ${levelInfo().progressPct}%; background: var(--tint-signal)`}
              ></div>
            </div>
            <p class="text-[12px] text-muted-foreground tabular-nums">
              {levelInfo().xpIntoLevel.toLocaleString()} of {levelInfo().xpForNextLevel.toLocaleString()} XP to Level {levelInfo().level + 1}
            </p>
          </div>
        </div>

        {/* Dynamic Infinite Rank Horizon (Smooothy smooth slider) */}
        <div class="border-t border-white/[0.08] bg-[oklch(0.118_0_0)]">
          <SmooothySlider
            ariaLabel="Rank horizon"
            itemGapClass="[&>*]:pr-0"
            class="rounded-none"
            showProgress={true}
            trackClass="items-stretch"
          >
            <For each={rankTiers()}>
              {(tier) => (
                <div
                  class={cn(
                    'relative shrink-0 w-[196px] sm:w-[210px] p-3.5 flex flex-col gap-1.5 transition-colors border-r border-white/[0.08]',
                    tier.isCurrent
                      ? 'bg-[oklch(0.185_0_0)]'
                      : tier.unlocked
                        ? 'bg-[oklch(0.145_0_0)]'
                        : 'opacity-55',
                  )}
                >
                  <Show when={tier.isCurrent}>
                    <span
                      class="absolute inset-x-0 top-0 h-[2px]"
                      style="background: var(--tint-signal)"
                      aria-hidden="true"
                    ></span>
                  </Show>
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[11.5px] font-medium text-muted-foreground tabular-nums">
                      Lv. {tier.level}+
                    </span>
                    <Show when={tier.unlocked}>
                      <CheckCircle2 class="size-3.5 text-foreground/90 shrink-0" aria-hidden="true" />
                    </Show>
                  </div>
                  <p class="font-heading text-[13px] font-semibold tracking-tight text-foreground truncate">{tier.title}</p>
                  <p class="text-[11.5px] text-muted-foreground tabular-nums">
                    {tier.xpRequired.toLocaleString()} XP
                  </p>
                </div>
              )}
            </For>
          </SmooothySlider>
        </div>
      </GlassCard>

      {/* Endless XP Ladder + Repeatable Channels (summary merged above) */}
      <ExperienceSection hideSummary />

      {/* Recent XP Activity Ledger */}
      <GlassCard class="p-5 flex flex-col gap-3.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="font-heading text-[15px] font-semibold tracking-tight text-foreground">Recent XP Log</h3>
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              appStore.getState().setDashboardView('quest')
              document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            class="text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
          >
            Back to Quest Hub <ChevronRight class="size-3.5" aria-hidden="true" />
          </button>
        </div>

        <Show
          when={app.activity.length > 0}
          fallback={
            <p class="text-[13px] text-muted-foreground py-2">
              Complete a focus sprint, lesson, daily quest, or practice test to earn XP here.
            </p>
          }
        >
          <div class="divide-y divide-white/[0.07] border-t border-white/[0.08]">
            <For each={app.activity.slice(0, 8)} keyed={(item) => item.id}>
              {(item) => (
                <div class="py-2.5 last:pb-0.5 flex items-center justify-between gap-3">
                  <span class="text-[13px] text-foreground/90 truncate min-w-0">{item().label}</span>
                  <span class="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                    {formatTimeAgo(item().minutesAgo)}
                  </span>
                </div>
              )}
            </For>
          </div>
        </Show>
      </GlassCard>
    </div>
  )
}
