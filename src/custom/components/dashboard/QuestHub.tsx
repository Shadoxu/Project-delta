// QuestHub — gamified primary Dashboard view. Surfaces Player Rank/XP bar,
// interactive Daily Streak counter + 7-day cadence strip, Recommended Next
// Mission, claimable Daily Quests, Focus Sprint timer, Exam Milestone,
// interactive branching Skill Tree, Closest Trophies, and Recent Activity.
import { createMemo, For, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app, derived } from '@/state/store.solid'
import { appStore } from '@/state/store'
import {
  buildDailyQuests,
  buildExperienceLadder,
  buildExperienceStreams,
  buildSkillTree,
  computePlayerLevel,
  pickRecommendedAction,
  type DailyQuest,
} from '@/domain/game-progression'
import { ensureCatalog, selectCourse, selectLecture } from '@/services/learning/learning.service.solid'
import WidgetFocusTimer from '@/components/widgets/WidgetFocusTimer'
import { GlassCard } from '@/components/ui'
import SkillTree from './SkillTree'
import { playActionTick, playQuestClaimChime } from '@/lib/sound'
import { mediaQuery } from '@/state/media.solid'
import { cn } from '@/lib/utils'
import { openCurriculumPicker } from '@/features/curriculum/curriculum-modal.solid'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Flame,
  Sparkles,
  StickyNote,
  Target,
  Timer,
  Trophy,
  Zap,
} from '@/components/icons'

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const
const TODAY_WEEK_IDX = (new Date().getDay() + 6) % 7

function todayDateKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatTimeAgo(minutesAgo: number): string {
  if (minutesAgo <= 0) return 'Just now'
  if (minutesAgo < 60) return `${minutesAgo}m ago`
  const h = Math.floor(minutesAgo / 60)
  return `${h}h ago`
}

export default function QuestHub(): JSX.Element {
  const firstName = createMemo(() => app.profile.name.trim().split(/\s+/)[0] || '')
  const levelInfo = createMemo(() => computePlayerLevel(app.points, app.streak))
  const xpLadder = createMemo(() => buildExperienceLadder(app.points, 4))
  const xpStreams = createMemo(() => buildExperienceStreams(levelInfo().streakMultiplier))
  const claimedToday = createMemo(() => app.claimedQuestsByDate[todayDateKey()] ?? [])

  const quests = createMemo(() =>
    buildDailyQuests({
      hoursToday: app.hoursToday,
      dailyGoalHours: app.dailyGoalHours,
      focusSessionsToday: app.focusSessionsToday,
      history: app.history,
      notes: app.notes,
      claimedTodayIds: claimedToday(),
    }),
  )

  const skills = createMemo(() => {
    const _hydrated = app.contentHydrated
    const _subLen = app.subjects.length
    const vp = app.videoProgress
    const subjectProgress = { ...derived.subjectProgress }
    void _hydrated
    void _subLen
    return buildSkillTree(app.subjects, app.chapters, app.videos, vp, subjectProgress)
  })

  const recommended = createMemo(() => pickRecommendedAction(quests(), skills()))

  const completedQuestCount = createMemo(() => quests().filter((q) => q.completed).length)

  const daysToExam = createMemo(() => {
    const ts = new Date(app.customCountdownDate).getTime()
    return Number.isFinite(ts) ? Math.max(0, Math.ceil((ts - Date.now()) / 86_400_000)) : 0
  })

  const dailyEnergyPct = createMemo(() =>
    Math.min(100, Math.round((app.hoursToday / Math.max(1, app.dailyGoalHours)) * 100)),
  )

  const resumeLecture = createMemo(() => {
    const vids = app.videos
    if (!vids.length) return null
    const vp = app.videoProgress
    const inProgress = vids
      .filter((v) => {
        const p = vp[v.id]
        return p && !p.completed && p.fraction > 0
      })
      .sort((a, b) => (vp[b.id]?.fraction ?? 0) - (vp[a.id]?.fraction ?? 0))
    const target = inProgress[0] ?? vids.find((v) => !vp[v.id]?.completed) ?? vids[0]!
    const subjectName = app.subjects.find((s) => s.id === target.subjectId)?.name ?? ''
    const pct = Math.round((vp[target.id]?.fraction ?? 0) * 100)
    return { video: target, subjectName, pct, started: pct > 0 }
  })

  const weekSpark = createMemo(() => {
    const byDate = new Map(app.studyHeatmap.map((c) => [c.date, Math.max(0, c.minutes)]))
    const days: { date: string; minutes: number; isToday: boolean }[] = []
    const now = new Date()
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      days.push({ date: key, minutes: byDate.get(key) ?? 0, isToday: i === 0 })
    }
    const maxMin = Math.max(1, ...days.map((c) => c.minutes))
    const totalMin = days.reduce((acc, c) => acc + c.minutes, 0)
    const bars = days.map((c) => ({
      date: c.date,
      minutes: c.minutes,
      heightPct: c.minutes > 0 ? Math.max(16, Math.round((c.minutes / maxMin) * 100)) : 8,
      isToday: c.isToday,
    }))
    return { bars, totalHours: Math.round((totalMin / 60) * 10) / 10 }
  })

  async function launchRecommended() {
    const rec = recommended()
    if (rec.claimQuestId && rec.claimQuestTitle && rec.claimRewardXp) {
      playQuestClaimChime(app.soundEnabled)
      appStore.getState().claimQuestReward(rec.claimQuestId, rec.claimQuestTitle, rec.claimRewardXp)
      return
    }
    playActionTick(app.soundEnabled)
    if (rec.videoId) {
      await ensureCatalog('delta-local')
      selectLecture('delta-local', rec.videoId)
    } else if (rec.subjectId) {
      await ensureCatalog('delta-local')
      selectCourse('delta-local', rec.subjectId)
    }
    app.setTab(rec.route)
  }

  function claimQuest(q: DailyQuest) {
    if (!q.completed || q.claimed) return
    playQuestClaimChime(app.soundEnabled)
    appStore.getState().claimQuestReward(q.id, q.title, q.rewardXp)
  }

  function launchQuestRoute(q: DailyQuest) {
    playActionTick(app.soundEnabled)
    app.setTab(q.route)
  }

  function toggleWeekdayCadence(idx: number) {
    playActionTick(app.soundEnabled)
    const next = [...app.streakWeek]
    next[idx] = !next[idx]
    appStore.getState().setStreakWeek(next)
  }

  const isMobile = mediaQuery('(max-width: 1023px)')

  const mobileShortcuts = [
    { label: 'Practice Test', sub: 'Timed mock & analysis', icon: ClipboardCheck, action: () => app.setTab('tests') },
    { label: 'Syllabus Map', sub: 'Track chapter progress', icon: BookOpen, action: () => app.setTab('syllabus') },
    { label: 'Notes', sub: 'Flashcards & summaries', icon: StickyNote, action: () => app.setTab('notes') },
    { label: 'Focus Studio', sub: 'Deep-work sprint timer', icon: Timer, action: () => app.setTab('focus') },
  ] as const

  return (
    <Show
      when={isMobile.current}
      fallback={
    <div class="flex flex-col gap-10 sm:gap-12 pt-2 sm:pt-4 pb-6">
      {/* 1. OPEN EDITORIAL HERO — no enclosing card, concrete mission headline + display exam countdown */}
      <section data-home-section="overview" class="scroll-mt-20 flex flex-col gap-8">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <div class="lg:col-span-8 flex flex-col items-start gap-5 min-w-0">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
              <Show when={firstName()}>
                <span class="text-foreground font-medium">{firstName()}</span>
              </Show>
              <Show when={app.profile.batch.trim()}>
                <span class="text-foreground/85 font-medium">{app.profile.batch}</span>
              </Show>
              <span>{app.profile.examName || 'Set your exam or goal'}</span>
              <span class="tabular-nums">
                Rank: <span class="text-foreground/90 font-medium">{levelInfo().rankTitle}</span> (Level {levelInfo().level})
              </span>
              <button
                type="button"
                onClick={() => {
                  playActionTick(app.soundEnabled)
                  openCurriculumPicker()
                }}
                class="underline decoration-white/25 underline-offset-4 hover:decoration-white text-foreground/90 hover:text-foreground font-medium transition-colors"
              >
                Switch track
              </button>
            </div>

            <div class="flex flex-col gap-3 min-w-0 max-w-3xl">
              <h2 class="font-heading text-[clamp(30px,4.4vw,54px)] font-bold tracking-[-0.028em] leading-[1.04] text-foreground text-balance">
                {recommended().title}
              </h2>
              <p class="text-[15.5px] sm:text-[17px] text-muted-foreground leading-[1.5] max-w-[60ch]">
                {recommended().subtitle}
                <Show when={resumeLecture()}>
                  {(lec) => (
                    <span class="text-muted-foreground/85">
                      {' '}({lec().subjectName || 'Library'}, {Math.max(1, Math.round(lec().video.durationSec / 60))} min{lec().started ? `, ${lec().pct}% watched` : ''})
                    </span>
                  )}
                </Show>
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
              <button
                type="button"
                onClick={() => void launchRecommended()}
                class="inline-flex items-center justify-center gap-2 rounded-[10px] px-6 py-3 min-h-[44px] text-[14.5px] font-semibold btn-tint-solid whitespace-nowrap"
              >
                <span>{recommended().ctaLabel}</span>
                <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
              </button>

              <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    app.setTab('tests')
                  }}
                  class="text-foreground/85 hover:text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-white transition-colors font-medium min-h-[44px] inline-flex items-center"
                >
                  Practice Test
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    app.setTab('syllabus')
                  }}
                  class="text-foreground/85 hover:text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-white transition-colors font-medium min-h-[44px] inline-flex items-center"
                >
                  Syllabus Map
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    app.setTab('notes')
                  }}
                  class="text-foreground/85 hover:text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-white transition-colors font-medium min-h-[44px] inline-flex items-center"
                >
                  Notes
                </button>
              </div>
            </div>
          </div>

          {/* Right open-canvas Exam Countdown + 7-day cadence sparkline */}
          <div class="lg:col-span-4 lg:border-l lg:border-white/[0.08] lg:pl-8 flex flex-col justify-between gap-5">
            <div class="flex items-end justify-between lg:flex-col lg:items-start gap-2">
              <div>
                <p class="kicker mb-1">
                  {app.countdownLabel || app.profile.examName || 'Exam Day'}
                </p>
                <div class="flex items-baseline gap-2.5 tabular-nums">
                  <span class="font-heading text-[clamp(52px,6vw,78px)] font-bold tracking-[-0.04em] leading-[0.95] text-foreground">
                    {daysToExam()}
                  </span>
                  <span class="text-[15px] text-muted-foreground font-medium">
                    days left
                  </span>
                </div>
                <p class="text-[13px] text-muted-foreground/85 tabular-nums mt-1.5">
                  {app.customCountdownDate || 'No date set'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playActionTick(app.soundEnabled)
                  app.setTab('analytics')
                }}
                class="text-[13px] font-medium text-foreground/85 hover:text-foreground underline decoration-white/25 underline-offset-4 hover:decoration-white transition-colors shrink-0 lg:mt-1"
              >
                Open Analytics
              </button>
            </div>

            <div class="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
              <div class="flex items-center justify-between text-[12.5px]">
                <span class="text-muted-foreground">Last 7 days</span>
                <span class="text-foreground font-medium tabular-nums">{weekSpark().totalHours}h logged</span>
              </div>
              <div class="flex items-end gap-1.5 h-8" role="img" aria-label={`7-day study sparkline totaling ${weekSpark().totalHours} hours`}>
                <For each={weekSpark().bars}>
                  {(bar) => (
                    <span
                      title={`${bar.date}${bar.isToday ? ' (today)' : ''}: ${Math.round((bar.minutes / 60) * 10) / 10}h`}
                      class={cn(
                        'flex-1 rounded-t-[4px] transition-opacity',
                        bar.minutes === 0 && 'bg-white/[0.09]',
                        !bar.isToday && bar.minutes > 0 && 'bg-white/[0.35] hover:bg-white/[0.55]',
                      )}
                      style={
                        bar.isToday && bar.minutes > 0
                          ? `height: ${bar.heightPct}%; background: var(--tint-signal)`
                          : `height: ${bar.heightPct}%`
                      }
                    ></span>
                  )}
                </For>
              </div>
            </div>
          </div>
        </div>

        {/* Hairline-Ruled 4-Column Facts & Progress Strip */}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] border border-white/[0.08] rounded-[14px] overflow-hidden">
          <div class="bg-[oklch(0.145_0_0)] p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div class="flex items-baseline justify-between gap-2">
              <span class="kicker">Experience</span>
              <span class="text-[12px] text-muted-foreground tabular-nums">
                {levelInfo().streakMultiplier}x streak
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[22px] font-bold tracking-[-0.02em] text-foreground">
                {levelInfo().totalXp.toLocaleString()} XP
              </span>
              <span class="text-[12px] text-muted-foreground">
                {levelInfo().xpIntoLevel}/{levelInfo().xpForNextLevel} to Lv {levelInfo().level + 1}
              </span>
            </div>
            <div
              class="relative h-1 w-full rounded-full bg-white/[0.09] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={levelInfo().progressPct}
              aria-label={`Level ${levelInfo().level} experience progress`}
            >
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${levelInfo().progressPct}%; background: var(--tint-signal)`}
              ></div>
            </div>
          </div>

          <div class="bg-[oklch(0.145_0_0)] p-4 sm:p-5 flex flex-col justify-between gap-2.5">
            <div class="flex items-baseline justify-between gap-2">
              <span class="kicker">Study streak</span>
              <span class="text-[13px] font-semibold text-foreground tabular-nums">
                {app.streak} {app.streak === 1 ? 'day' : 'days'} active
              </span>
            </div>
            <div class="grid grid-cols-7 gap-1" role="group" aria-label="Weekly study cadence">
              <For each={WEEK_DAYS}>
                {(day, i) => {
                  const active = () => Boolean(app.streakWeek[i()])
                  const isToday = untrack(i) === TODAY_WEEK_IDX
                  return (
                    <button
                      type="button"
                      onClick={() => toggleWeekdayCadence(i())}
                      aria-pressed={active() ? 'true' : 'false'}
                      aria-label={`Toggle ${day} study day`}
                      class={cn(
                        'flex items-center justify-center h-7 w-full rounded-[7px] text-[11px] font-semibold transition-colors duration-150',
                        active()
                          ? 'bg-[oklch(0.185_0_0)] text-foreground ring-1 ring-inset ring-white/[0.22]'
                          : 'bg-[oklch(0.118_0_0)] text-muted-foreground hover:bg-white/[0.08] hover:text-foreground',
                        isToday && 'ring-1 ring-inset ring-[var(--tint-ring)]',
                      )}
                    >
                      {day}
                    </button>
                  )
                }}
              </For>
            </div>
          </div>

          <div class="bg-[oklch(0.145_0_0)] p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div class="flex items-baseline justify-between gap-2">
              <span class="kicker">Logged today</span>
              <span class="text-[12px] text-muted-foreground tabular-nums">{dailyEnergyPct()}%</span>
            </div>
            <span class="font-heading text-[22px] font-bold tracking-[-0.02em] text-foreground tabular-nums">
              {app.hoursToday.toFixed(1)} <span class="text-[14px] font-medium text-muted-foreground">of {app.dailyGoalHours}h goal</span>
            </span>
            <div class="h-1 w-full rounded-full bg-white/[0.09] overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${dailyEnergyPct()}%; background: var(--tint-signal)`}
              ></div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              appStore.getState().setDashboardView('experience')
            }}
            class="group bg-[oklch(0.145_0_0)] hover:bg-[oklch(0.185_0_0)] p-4 sm:p-5 flex flex-col justify-between gap-2 text-left transition-colors"
          >
            <div class="flex items-center justify-between gap-2 w-full">
              <span class="kicker">Next XP milestone</span>
              <ChevronRight class="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
            </div>
            <span class="font-heading text-[22px] font-bold tracking-[-0.02em] text-foreground tabular-nums">
              {xpLadder().nextMilestone.toLocaleString()} XP
            </span>
            <span class="text-[12px] text-muted-foreground tabular-nums">
              {xpLadder().xpToNext.toLocaleString()} XP left from lectures and focus
            </span>
          </button>
        </div>
      </section>

      {/* 2. ASYMMETRIC BAND: Open Hairline Daily Quests Ledger vs Elevated Pomodoro Instrument */}
      <section data-home-section="quests" class="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Open editorial ledger directly on the dark ground */}
        <div class="lg:col-span-7 flex flex-col">
          <div class="flex items-baseline justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <h3 class="font-heading text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-foreground leading-tight">
              Daily Quests
            </h3>
            <span class="text-[13px] text-muted-foreground tabular-nums whitespace-nowrap">
              <span class="text-foreground font-semibold">{completedQuestCount()}</span> of {quests().length} completed
            </span>
          </div>

          <div class="divide-y divide-white/[0.07] border-b border-white/[0.07]">
            <For each={quests()} keyed={(q) => q.id}>
              {(q) => (
                <div class="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
                  <div class="min-w-0 flex-1 flex flex-col gap-1.5">
                    <div class="flex flex-wrap items-baseline gap-x-3 text-[15px]">
                      <span class="font-heading font-semibold text-foreground">{q().title}</span>
                      <span
                        class="text-[12.5px] font-semibold tabular-nums whitespace-nowrap"
                        style="color: var(--tint-signal)"
                      >
                        +{q().rewardXp} XP
                      </span>
                    </div>
                    <p class="text-[13.5px] text-muted-foreground leading-snug">{q().subtitle}</p>
                    <div class="flex items-center gap-3 pt-1">
                      <div class="flex-1 h-1 rounded-full bg-white/[0.09] overflow-hidden max-w-[300px]">
                        <div
                          class="h-full rounded-full transition-[width] duration-500"
                          style={`width: ${q().progressPct}%; background: var(--tint-signal)`}
                        ></div>
                      </div>
                      <span class="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap">
                        {q().current}/{q().target} {q().unit}
                      </span>
                    </div>
                  </div>

                  <div class="shrink-0 flex items-center justify-end sm:min-w-[138px]">
                    <Show
                      when={q().claimed}
                      fallback={
                        <Show
                          when={q().completed}
                          fallback={
                            <button
                              type="button"
                              onClick={() => launchQuestRoute(q())}
                              aria-label={`${q().actionLabel} for ${q().title}`}
                              class="w-full sm:w-auto sm:min-w-[132px] flex items-center justify-center gap-1.5 rounded-[10px] btn-surface-cta px-3.5 py-2.5 min-h-[40px] text-[13px] font-medium whitespace-nowrap shrink-0"
                            >
                              <span>{q().actionLabel}</span>
                              <ArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          }
                        >
                          <button
                            type="button"
                            onClick={() => claimQuest(q())}
                            class="w-full sm:w-auto sm:min-w-[132px] flex items-center justify-center gap-1.5 rounded-[10px] btn-tint-solid px-3.5 py-2.5 min-h-[40px] text-[13px] font-semibold whitespace-nowrap shrink-0"
                          >
                            <span>Claim +{q().rewardXp} XP</span>
                          </button>
                        </Show>
                      }
                    >
                      <span class="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground whitespace-nowrap px-2">
                        <CheckCircle2 class="size-4 shrink-0" aria-hidden="true" />
                        Claimed
                      </span>
                    </Show>
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>

        {/* Right: Elevated flat dark matte Pomodoro Instrument Panel */}
        <GlassCard class="lg:col-span-5 p-5 sm:p-6 flex flex-col">
          <WidgetFocusTimer
            variant="hero"
            onOpenStudio={() => {
              playActionTick(app.soundEnabled)
              app.setTab('focus')
            }}
          />
        </GlassCard>
      </section>

      {/* 3. INTERACTIVE BRANCHING SKILL MASTERY TREE */}
      <section data-home-section="skill-tree" data-guide="skill-tree" class="scroll-mt-20">
        <SkillTree />
      </section>

      {/* 4. OPEN TWO-COLUMN HAIRLINE BAND: Experience Horizon & Recent Activity */}
      <section data-home-section="experience" class="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start pt-2">
        <div class="lg:col-span-6 flex flex-col gap-5">
          <div class="flex items-baseline justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <h3 class="font-heading text-[22px] font-bold tracking-[-0.02em] text-foreground leading-tight">
              Experience Horizon
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                appStore.getState().setDashboardView('experience')
              }}
              class="text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              Open Experience <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="text-[13.5px] font-medium text-foreground">
                Next target: <span class="font-heading font-bold">{xpLadder().nextMilestone.toLocaleString()} XP</span>
              </span>
              <span class="text-[12.5px] text-muted-foreground">
                {xpLadder().xpToNext.toLocaleString()} XP left
              </span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${xpLadder().progressPct}%; background: var(--tint-signal)`}
              ></div>
            </div>
            <div class="flex items-center justify-between gap-2 text-[12px] text-muted-foreground/85 tabular-nums">
              <span>{xpLadder().prevMilestone.toLocaleString()} XP cleared</span>
              <span>Next rank: {levelInfo().nextRankTitle} (Level {levelInfo().nextRankLevel})</span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-px bg-white/[0.08] border border-white/[0.08] rounded-[14px] overflow-hidden">
            <For each={xpStreams()}>
              {(stream) => (
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    if (stream.route !== 'home') {
                      app.setTab(stream.route)
                    } else {
                      appStore.getState().setDashboardView('experience')
                    }
                  }}
                  class="group bg-[oklch(0.145_0_0)] hover:bg-[oklch(0.185_0_0)] p-4 text-left transition-colors duration-150 flex items-center justify-between gap-2"
                >
                  <div class="min-w-0">
                    <p class="text-[13.5px] font-semibold text-foreground truncate">{stream.title}</p>
                    <p class="text-[12px] font-medium tabular-nums mt-0.5 text-muted-foreground">
                      {stream.rateLabel}
                    </p>
                  </div>
                  <ArrowRight class="size-3.5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground shrink-0" aria-hidden="true" />
                </button>
              )}
            </For>
          </div>
        </div>

        <div class="lg:col-span-6 flex flex-col gap-3">
          <div class="flex items-baseline justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <h3 class="font-heading text-[22px] font-bold tracking-[-0.02em] text-foreground leading-tight">
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                app.setTab('notes')
              }}
              class="text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              Open Notes <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <Show
            when={app.activity.length > 0}
            fallback={
              <p class="text-[14px] text-muted-foreground py-3 border-b border-white/[0.07]">
                Complete a lesson, focus sprint, or test to record activity here.
              </p>
            }
          >
            <div class="divide-y divide-white/[0.07] border-b border-white/[0.07]">
              <For each={app.activity.slice(0, 5)} keyed={(item) => item.id}>
                {(item) => (
                  <div class="py-3.5 flex items-baseline justify-between gap-3">
                    <span class="min-w-0 text-[13.5px] text-foreground/92 truncate">{item().label}</span>
                    <span class="text-[12px] text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                      {formatTimeAgo(item().minutesAgo)}
                    </span>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </section>
    </div>
      }
    >
      {/* Mobile-only (< 1024px) Obsidian Cockpit — native tactile hierarchy, white accent, real Delta data */}
      <div class="flex flex-col gap-6 pt-1 pb-2">
        {/* 1. Compact Native Greeting & Quick Triggers (no bulky web search slab) */}
        <div class="flex items-center justify-between gap-3 px-0.5">
          <div class="min-w-0">
            <h2 class="font-heading text-[22px] font-bold tracking-[-0.03em] leading-[1.1] text-foreground truncate">
              {firstName() ? `Hey, ${firstName()}` : 'Your Cockpit'}
            </h2>
            <p class="text-[12.5px] text-muted-foreground mt-0.5 flex items-center gap-1.5 tabular-nums truncate">
              <span>{levelInfo().rankTitle}</span>
              <span aria-hidden="true" class="text-white/20">·</span>
              <span>Level {levelInfo().level}</span>
              <span aria-hidden="true" class="text-white/20">·</span>
              <span>{app.profile.examName || 'Study goal'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              openCurriculumPicker()
            }}
            aria-label="Switch curriculum or exam track"
            class="h-10 shrink-0 rounded-full cockpit-tile cockpit-tile-press px-4 text-[12px] font-medium text-foreground/90 whitespace-nowrap"
          >
            Track
          </button>
        </div>

        {/* 2. Signature Luminous Hero Instrument Card with Daily Energy Ring */}
        <section
          data-home-section="overview"
          class="cockpit-hero rounded-[24px] p-5 flex flex-col gap-5"
        >
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0 flex-1 flex flex-col gap-1.5">
              <p class="text-[12px] font-medium text-muted-foreground">Up next</p>
              <h3 class="font-heading text-[19px] font-bold tracking-[-0.025em] leading-[1.2] text-foreground line-clamp-3">
                {recommended().title}
              </h3>
              <p class="text-[12.5px] text-muted-foreground leading-[1.4] line-clamp-2 mt-0.5">
                {recommended().subtitle}
                <Show when={resumeLecture()}>
                  {(lec) => (
                    <span class="text-muted-foreground/80">
                      {' '}· {Math.max(1, Math.round(lec().video.durationSec / 60))}m{lec().started ? ` · ${lec().pct}%` : ''}
                    </span>
                  )}
                </Show>
              </p>
            </div>

            {/* Layered SVG Daily Focus Ring Instrument */}
            <div
              class="relative size-[92px] shrink-0 grid place-items-center"
              role="img"
              aria-label={`Daily goal ${dailyEnergyPct()} percent complete: ${app.hoursToday.toFixed(1)} of ${app.dailyGoalHours} hours`}
            >
              <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                {/* Outer calibration ticks */}
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  stroke-width="1.5"
                  stroke-dasharray="1.5 6.5"
                />
                {/* Recessed track */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="rgba(255,255,255,0.09)"
                  stroke-width="6.5"
                />
                {/* Active monochrome sweep arc */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="none"
                  stroke="var(--tint-signal)"
                  stroke-width="6.5"
                  stroke-linecap="round"
                  stroke-dasharray="238.76"
                  stroke-dashoffset={String(238.76 * (1 - Math.min(100, Math.max(0, dailyEnergyPct())) / 100))}
                  class="transition-[stroke-dashoffset] duration-700 ease-out"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                <span class="font-heading text-[19px] font-bold leading-none text-foreground">
                  {app.hoursToday.toFixed(1)}h
                </span>
                <span class="text-[10px] text-muted-foreground mt-1">
                  of {app.dailyGoalHours}h
                </span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void launchRecommended()}
              class="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full px-5 text-[13.5px] font-semibold btn-tint-solid transition-transform active:scale-[0.97]"
            >
              <span class="truncate">{recommended().ctaLabel}</span>
              <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                app.setTab('focus')
              }}
              aria-label="Open Focus Studio"
              class="size-[46px] shrink-0 rounded-full bg-white/[0.08] border border-white/[0.12] grid place-items-center text-foreground transition-transform active:scale-[0.94] hover:bg-white/[0.14]"
            >
              <Timer class="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* 3. Asymmetric Instrument Bento (breaks the 2x2 boxy grid) */}
        <div class="grid grid-cols-12 gap-2.5 items-stretch">
          {/* Left tall focal countdown instrument */}
          <div class="col-span-6 cockpit-tile rounded-[22px] p-4 flex flex-col justify-between min-h-[156px]">
            <div class="flex items-center justify-between gap-2 text-[12px] text-muted-foreground">
              <span class="truncate font-medium">{app.countdownLabel || 'Exam Day'}</span>
              <Target class="size-3.5 shrink-0 text-[var(--tint-signal)] opacity-80" aria-hidden="true" />
            </div>
            <div class="my-2 tabular-nums">
              <div class="font-heading text-[44px] font-bold tracking-[-0.045em] leading-none text-foreground">
                {daysToExam()}
              </div>
              <div class="text-[12px] text-muted-foreground mt-1">days remaining</div>
            </div>
            <div class="flex items-end gap-[4px] h-7 pt-1" role="img" aria-label={`7-day sparkline totaling ${weekSpark().totalHours} hours`}>
              <For each={weekSpark().bars}>
                {(bar) => (
                  <span
                    class={cn(
                      'flex-1 rounded-full transition-all',
                      bar.minutes === 0 && 'bg-white/[0.08]',
                      !bar.isToday && bar.minutes > 0 && 'bg-white/[0.34]',
                    )}
                    style={
                      bar.isToday && bar.minutes > 0
                        ? `height: ${bar.heightPct}%; background: var(--tint-signal)`
                        : `height: ${Math.max(14, bar.heightPct)}%`
                    }
                  />
                )}
              </For>
            </div>
          </div>

          {/* Right stacked compact telemetry pair */}
          <div class="col-span-6 flex flex-col gap-2.5 min-w-0">
            <div class="flex-1 cockpit-tile rounded-[20px] p-3.5 flex flex-col justify-between gap-1.5 min-w-0">
              <div class="flex items-center justify-between gap-1.5 text-[11.5px] text-muted-foreground">
                <span class="truncate font-medium">Experience</span>
                <Zap class="size-3.5 shrink-0 text-[var(--tint-signal)] opacity-80" aria-hidden="true" />
              </div>
              <div class="tabular-nums">
                <span class="font-heading text-[22px] font-bold tracking-[-0.02em] leading-none text-foreground">
                  {levelInfo().totalXp.toLocaleString()}
                </span>
                <span class="text-[11px] text-muted-foreground ml-1">XP</span>
              </div>
              <div class="flex flex-col gap-1">
                <div class="h-1 w-full rounded-full bg-white/[0.09] overflow-hidden">
                  <div
                    class="h-full rounded-full transition-[width] duration-500"
                    style={`width: ${levelInfo().progressPct}%; background: var(--tint-signal)`}
                  />
                </div>
                <span class="text-[10.5px] text-muted-foreground tabular-nums truncate">
                  {levelInfo().xpIntoLevel}/{levelInfo().xpForNextLevel} to Lv {levelInfo().level + 1}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                appStore.getState().setDashboardView('experience')
              }}
              class="flex-1 cockpit-tile cockpit-tile-press rounded-[20px] p-3.5 flex flex-col justify-between gap-1 text-left min-w-0"
            >
              <div class="flex items-center justify-between gap-1 text-[11.5px] text-muted-foreground w-full">
                <span class="truncate font-medium">Next milestone</span>
                <ChevronRight class="size-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
              </div>
              <div class="tabular-nums">
                <span class="font-heading text-[20px] font-bold tracking-[-0.02em] leading-none text-foreground">
                  {xpLadder().nextMilestone.toLocaleString()}
                </span>
                <span class="text-[11px] text-muted-foreground ml-1">XP</span>
              </div>
              <span class="text-[10.5px] text-muted-foreground tabular-nums truncate">
                {xpLadder().xpToNext.toLocaleString()} left to unlock
              </span>
            </button>
          </div>
        </div>

        {/* 4. Tactile Circular 7-Day Rhythm Strip (open, zero box soup) */}
        <section aria-label="Weekly study rhythm" class="flex flex-col gap-3 px-0.5 pt-1 border-t border-white/[0.07]">
          <div class="flex items-center justify-between gap-2 pt-3">
            <span class="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-foreground">
              <Flame class="size-4 text-[var(--tint-signal)]" aria-hidden="true" />
              <span class="tabular-nums">{app.streak} {app.streak === 1 ? 'day' : 'days'} streak</span>
            </span>
            <span class="text-[12px] text-muted-foreground tabular-nums">
              {levelInfo().streakMultiplier}x XP bonus
            </span>
          </div>
          <div class="flex items-center justify-between gap-1" role="group" aria-label="Weekly study cadence">
            <For each={WEEK_DAYS}>
              {(day, i) => {
                const active = () => Boolean(app.streakWeek[i()])
                const isToday = untrack(i) === TODAY_WEEK_IDX
                return (
                  <button
                    type="button"
                    onClick={() => toggleWeekdayCadence(i())}
                    aria-pressed={active() ? 'true' : 'false'}
                    aria-label={`Toggle ${day} study day`}
                    class="flex flex-col items-center gap-1.5 min-w-[40px] py-1 active:scale-90 transition-transform"
                  >
                    <span
                      class={cn(
                        'size-9 rounded-full grid place-items-center transition-all duration-200',
                        active()
                          ? 'bg-[var(--tint-signal)]/16 ring-1 ring-[var(--tint-signal)]/65 text-[var(--tint-signal)]'
                          : 'bg-white/[0.03] ring-1 ring-white/[0.09] text-muted-foreground/70',
                        isToday && !active() && 'ring-white/45 text-foreground',
                      )}
                    >
                      <Show
                        when={active()}
                        fallback={<span class="size-1.5 rounded-full bg-current opacity-40" aria-hidden="true" />}
                      >
                        <span class="size-2.5 rounded-full bg-[var(--tint-signal)]" aria-hidden="true" />
                      </Show>
                    </span>
                    <span
                      class={cn(
                        'text-[10.5px] font-medium tabular-nums',
                        isToday ? 'text-foreground font-semibold' : 'text-muted-foreground',
                      )}
                    >
                      {day}
                    </span>
                  </button>
                )
              }}
            </For>
          </div>
        </section>

        {/* 5. App-Style Squircle Quick Launch Row (90px vs 240px boxy list) */}
        <section aria-label="Quick launch" class="grid grid-cols-4 gap-2.5">
          <For each={mobileShortcuts}>
            {(item) => {
              const Icon = item.icon
              const shortLabel = item.label.split(' ')[0]
              return (
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    item.action()
                  }}
                  class="flex flex-col items-center gap-2 py-1 active:scale-[0.94] transition-transform"
                >
                  <span class="size-[56px] w-full rounded-[18px] cockpit-tile grid place-items-center text-[var(--tint-signal)]">
                    <Icon class="size-[21px]" aria-hidden="true" />
                  </span>
                  <span class="text-[11.5px] font-medium text-foreground/88 truncate max-w-full">
                    {shortLabel}
                  </span>
                </button>
              )
            }}
          </For>
        </section>

        {/* 6. Horizontal Thumb-Flickable Daily Quests Deck */}
        <section data-home-section="quests" class="scroll-mt-20 flex flex-col gap-3">
          <div class="flex items-baseline justify-between gap-2 px-0.5">
            <h3 class="font-heading text-[16px] font-semibold tracking-tight text-foreground">
              Daily Quests
            </h3>
            <span class="text-[12px] text-muted-foreground tabular-nums">
              <span class="text-foreground font-semibold">{completedQuestCount()}</span>/{quests().length} done
            </span>
          </div>
          <div class="cockpit-snap -mx-4 px-4 flex gap-3 overflow-x-auto scroll-none pb-1">
            <For each={quests()} keyed={(q) => q.id}>
              {(q) => (
                <article class="cockpit-tile w-[82%] max-w-[300px] shrink-0 rounded-[22px] p-4 flex flex-col justify-between gap-3.5">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0 flex-1">
                      <span class="text-[11.5px] font-semibold tabular-nums" style="color: var(--tint-signal)">
                        +{q().rewardXp} XP
                      </span>
                      <h4 class="font-heading text-[15px] font-semibold text-foreground leading-snug mt-0.5 line-clamp-1">
                        {q().title}
                      </h4>
                      <p class="text-[12px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                        {q().subtitle}
                      </p>
                    </div>
                    <span class="text-[11px] text-muted-foreground tabular-nums shrink-0 pt-0.5">
                      {q().current}/{q().target} {q().unit}
                    </span>
                  </div>

                  <div class="flex flex-col gap-2.5">
                    <div class="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        class="h-full rounded-full transition-[width] duration-500"
                        style={`width: ${q().progressPct}%; background: var(--tint-signal)`}
                      />
                    </div>
                    <Show
                      when={q().claimed}
                      fallback={
                        <Show
                          when={q().completed}
                          fallback={
                            <button
                              type="button"
                              onClick={() => launchQuestRoute(q())}
                              aria-label={`${q().actionLabel} for ${q().title}`}
                              class="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] px-4 text-[12.5px] font-semibold text-foreground active:scale-[0.97] transition-all"
                            >
                              <span>{q().actionLabel}</span>
                              <ArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          }
                        >
                          <button
                            type="button"
                            onClick={() => claimQuest(q())}
                            class="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full btn-tint-solid px-4 text-[12.5px] font-semibold active:scale-[0.97]"
                          >
                            <span>Claim +{q().rewardXp} XP</span>
                          </button>
                        </Show>
                      }
                    >
                      <span class="inline-flex items-center justify-center gap-1.5 min-h-[38px] text-[12.5px] font-medium text-muted-foreground">
                        <CheckCircle2 class="size-4 shrink-0" style="color: var(--tint-signal)" aria-hidden="true" />
                        Claimed
                      </span>
                    </Show>
                  </div>
                </article>
              )}
            </For>
          </div>
        </section>

        {/* 7. Pomodoro Focus Timer Instrument */}
        <div class="cockpit-spotlight rounded-[24px] p-4 flex flex-col">
          <WidgetFocusTimer
            variant="hero"
            onOpenStudio={() => {
              playActionTick(app.soundEnabled)
              app.setTab('focus')
            }}
          />
        </div>

        {/* 8. Interactive Skill Mastery Tree */}
        <section data-home-section="skill-tree" data-guide="skill-tree" class="scroll-mt-20">
          <SkillTree />
        </section>

        {/* 9. Experience Horizon — Open Typographic + Hairline Rows */}
        <section data-home-section="experience" class="scroll-mt-20 flex flex-col gap-3 pt-2 border-t border-white/[0.07]">
          <div class="flex items-center justify-between gap-2 px-0.5 pt-2">
            <h3 class="font-heading text-[16px] font-semibold tracking-tight text-foreground">
              Experience Horizon
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                appStore.getState().setDashboardView('experience')
              }}
              class="text-[12.5px] font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5"
            >
              All <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <div class="px-0.5 flex flex-col gap-2">
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[20px] font-bold tracking-[-0.02em] text-foreground">
                {xpLadder().nextMilestone.toLocaleString()} XP
              </span>
              <span class="text-[12px] text-muted-foreground">{xpLadder().xpToNext.toLocaleString()} left</span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${xpLadder().progressPct}%; background: var(--tint-signal)`}
              />
            </div>
            <div class="flex items-center justify-between gap-2 text-[11.5px] text-muted-foreground tabular-nums">
              <span>{xpLadder().prevMilestone.toLocaleString()} cleared</span>
              <span>{levelInfo().nextRankTitle} · Lv {levelInfo().nextRankLevel}</span>
            </div>
          </div>

          <div class="divide-y divide-white/[0.07] border-t border-white/[0.07]">
            <For each={xpStreams()}>
              {(stream) => (
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    if (stream.route !== 'home') {
                      app.setTab(stream.route)
                    } else {
                      appStore.getState().setDashboardView('experience')
                    }
                  }}
                  class="w-full min-h-[52px] px-0.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors active:bg-white/[0.04]"
                >
                  <div class="min-w-0">
                    <p class="text-[14px] font-semibold text-foreground truncate">{stream.title}</p>
                    <p class="text-[12px] text-muted-foreground tabular-nums">{stream.rateLabel}</p>
                  </div>
                  <ChevronRight class="size-4 text-muted-foreground/70 shrink-0" aria-hidden="true" />
                </button>
              )}
            </For>
          </div>
        </section>

        {/* 10. Recent Activity — Clean Hairline Feed */}
        <section class="flex flex-col gap-2 pt-2 border-t border-white/[0.07]">
          <div class="flex items-center justify-between gap-2 px-0.5 pt-2">
            <h3 class="font-heading text-[16px] font-semibold tracking-tight text-foreground">
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                app.setTab('notes')
              }}
              class="text-[12.5px] font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5"
            >
              Notes <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <Show
            when={app.activity.length > 0}
            fallback={
              <p class="text-[13px] text-muted-foreground px-0.5 py-2">
                Complete a lesson, focus sprint, or test to record activity here.
              </p>
            }
          >
            <div class="divide-y divide-white/[0.07]">
              <For each={app.activity.slice(0, 5)} keyed={(item) => item.id}>
                {(item) => (
                  <div class="px-0.5 py-3 flex items-center justify-between gap-3">
                    <span class="min-w-0 text-[13.5px] text-foreground/92 truncate">{item().label}</span>
                    <span class="text-[11.5px] text-muted-foreground tabular-nums whitespace-nowrap shrink-0">
                      {formatTimeAgo(item().minutesAgo)}
                    </span>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </section>
      </div>
    </Show>
  )
}
