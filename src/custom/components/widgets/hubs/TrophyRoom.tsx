// TrophyRoom — dedicated progression & badge showcase view inside Dashboard,
// showing the full Rank Progression Ladder alongside the live Achievements gallery.
import { createMemo, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { computePlayerLevel } from '@/domain/game-progression'
import { useLiveAchievements } from '@/widgets/hubs/use-achievements.solid'
import AchievementsSection from '@/widgets/hubs/achievements-section'
import { GlassCard } from '@/components/ui'
import { cn } from '@/lib/utils'
import { CheckCircle2, Crown, Flame, Trophy, Zap } from '@/components/icons'

const RANK_LADDER = [
  { level: 1, title: 'Initiate', perk: 'Home dashboard unlocked' },
  { level: 3, title: 'Apprentice', perk: 'Daily quest streak momentum' },
  { level: 5, title: 'Pathfinder', perk: 'Multi-subject mastery tracker' },
  { level: 8, title: 'Tactician', perk: 'Timed Arena specialization' },
  { level: 12, title: 'Adept', perk: 'High-consistency study cadence' },
  { level: 16, title: 'Master', perk: 'Cross-syllabus command' },
  { level: 21, title: 'Grandmaster', perk: 'Peak self-mastery tier' },
] as const

export default function TrophyRoom(props?: { horizontal?: boolean }): JSX.Element {
  const levelInfo = createMemo(() => computePlayerLevel(app.points, app.streak))
  const live = useLiveAchievements()

  const summary = (
    <div
      class={cn(
        props?.horizontal && 'shrink-0 h-full snap-start w-[min(90vw,760px)] flex flex-col justify-center',
      )}
    >
      {/* Rank Summary Hero */}
      <GlassCard class="p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3.5 min-w-0">
            <span
              class="grid place-items-center size-12 rounded-[12px] shrink-0"
              style="background: var(--tint-wash); color: var(--tint-signal)"
            >
              <Crown class="size-6" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="text-[12.5px] text-muted-foreground">
                Current Standing
              </p>
              <h2 class="font-heading text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                Level {levelInfo().level} · {levelInfo().rankTitle}
              </h2>
            </div>
          </div>

          <div class="flex items-center gap-4 flex-wrap text-[13px] tabular-nums">
            <div class="flex items-center gap-1.5">
              <Zap class="size-4 shrink-0" style="color: var(--tint-signal)" aria-hidden="true" />
              <span class="font-semibold text-foreground">{levelInfo().totalXp.toLocaleString()} XP</span>
            </div>
            <span aria-hidden="true" class="text-white/20">·</span>
            <div class="flex items-center gap-1.5">
              <Flame class="size-4 shrink-0" style="color: var(--tint-signal)" aria-hidden="true" />
              <span class="font-semibold text-foreground">{levelInfo().streakMultiplier}x Streak Bonus</span>
            </div>
            <span aria-hidden="true" class="text-white/20">·</span>
            <div class="flex items-center gap-1.5">
              <Trophy class="size-4 shrink-0" style="color: var(--tint-signal)" aria-hidden="true" />
              <span class="font-semibold text-foreground">
                {live.earnedCount}/{live.list.length} Trophies
              </span>
            </div>
          </div>
        </div>

        {/* Rank Ladder */}
        <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2">
          <For each={RANK_LADDER}>
            {(tier) => {
              const unlocked = () => levelInfo().level >= tier.level
              const isCurrent = () => levelInfo().rankTitle === tier.title
              return (
                <div
                  class={cn(
                    'rounded-[12px] p-3 flex flex-col gap-1.5 ring-1 transition-colors',
                    isCurrent()
                      ? 'bg-[oklch(0.185_0_0)] ring-[var(--tint-ring)]'
                      : unlocked()
                        ? 'bg-[oklch(0.145_0_0)] ring-white/[0.12]'
                        : 'bg-[oklch(0.118_0_0)] ring-white/[0.07] opacity-60',
                  )}
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[11px] font-medium text-muted-foreground tabular-nums">
                      Lv. {tier.level}+
                    </span>
                    {unlocked() ? (
                      <CheckCircle2 class="size-3.5 shrink-0" style="color: var(--tint-signal)" aria-hidden="true" />
                    ) : null}
                  </div>
                  <p class="text-[13px] font-semibold text-foreground">{tier.title}</p>
                  <p class="text-[11px] text-muted-foreground leading-snug">{tier.perk}</p>
                </div>
              )
            }}
          </For>
        </div>
      </GlassCard>
    </div>
  )

  return (
    <Show
      when={props?.horizontal}
      fallback={
        <div class="flex flex-col gap-5">
          {summary}
          {/* Full Live Achievements Gallery */}
          <AchievementsSection />
        </div>
      }
    >
      <>
        {summary}
        <AchievementsSection horizontal />
      </>
    </Show>
  )
}
