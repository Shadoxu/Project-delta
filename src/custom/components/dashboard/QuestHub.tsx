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
    <div class="flex flex-col gap-6 lg:gap-7 pt-2 sm:pt-3 pb-8">
      {/* 1. Compact Desktop Cockpit Greeting Row */}
      <div class="flex items-center justify-between gap-4 px-0.5">
        <div class="min-w-0">
          <h2 class="font-heading text-[26px] xl:text-[30px] font-bold tracking-[-0.03em] leading-[1.08] text-foreground truncate">
            {firstName() ? `Hey, ${firstName()}` : 'Your Cockpit'}
          </h2>
          <p class="text-[13px] text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
            <Show when={app.profile.batch.trim()}>
              <span class="text-foreground/85 font-medium">{app.profile.batch}</span>
              <span aria-hidden="true" class="text-white/20">·</span>
            </Show>
            <span>{levelInfo().rankTitle}</span>
            <span aria-hidden="true" class="text-white/20">·</span>
            <span>Level {levelInfo().level}</span>
            <span aria-hidden="true" class="text-white/20">·</span>
            <span>{app.profile.examName || 'Set your exam or goal'}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playActionTick(app.soundEnabled)
            openCurriculumPicker()
          }}
          class="h-10 shrink-0 inline-flex items-center gap-1.5 rounded-full cockpit-tile cockpit-tile-press px-4 text-[13px] font-medium text-foreground/90 hover:text-foreground whitespace-nowrap"
        >
          <span>Switch track</span>
          <ChevronRight class="size-3.5 text-muted-foreground" aria-hidden="true" />
        </button>
      </div>

      {/* 2. Primary 12-Col Hero Row: Up Next + Daily Focus Ring & Spotlight Exam Countdown */}
      <section data-home-section="overview" class="scroll-mt-20 flex flex-col gap-4">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left 8 cols: Luminous Hero Instrument */}
          <div class="lg:col-span-8 cockpit-hero rounded-[24px] p-6 lg:p-7 flex flex-col justify-between gap-6">
            <div class="flex items-center justify-between gap-6">
              <div class="min-w-0 flex-1 flex flex-col gap-2">
                <p class="text-[12px] font-medium text-muted-foreground">Up next</p>
                <h3 class="font-heading text-[clamp(24px,2.8vw,36px)] font-bold tracking-[-0.03em] leading-[1.08] text-foreground text-balance">
                  {recommended().title}
                </h3>
                <p class="text-[14.5px] text-muted-foreground leading-[1.45] max-w-[56ch] mt-0.5">
                  {recommended().subtitle}
                  <Show when={resumeLecture()}>
                    {(lec) => (
                      <span class="text-muted-foreground/85 tabular-nums">
                        {' '}· {lec().subjectName || 'Library'} · {Math.max(1, Math.round(lec().video.durationSec / 60))}m{lec().started ? ` · ${lec().pct}% watched` : ''}
                      </span>
                    )}
                  </Show>
                </p>
              </div>

              {/* Layered SVG Daily Focus Ring Instrument */}
              <div
                class="relative size-[112px] shrink-0 grid place-items-center"
                role="img"
                aria-label={`Daily goal ${dailyEnergyPct()} percent complete: ${app.hoursToday.toFixed(1)} of ${app.dailyGoalHours} hours`}
              >
                <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    stroke-width="1.5"
                    stroke-dasharray="1.5 6.5"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="rgba(255,255,255,0.09)"
                    stroke-width="6.5"
                  />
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
                  <span class="font-heading text-[22px] font-bold leading-none text-foreground">
                    {app.hoursToday.toFixed(1)}h
                  </span>
                  <span class="text-[11px] text-muted-foreground mt-1">
                    of {app.dailyGoalHours}h goal
                  </span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void launchRecommended()}
                class="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full px-6 text-[14px] font-semibold btn-tint-solid whitespace-nowrap transition-transform active:scale-[0.97]"
              >
                <span>{recommended().ctaLabel}</span>
                <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playActionTick(app.soundEnabled)
                  app.setTab('focus')
                }}
                aria-label="Open Focus Studio"
                title="Open Focus Studio"
                class="size-[46px] shrink-0 rounded-full bg-white/[0.08] border border-white/[0.12] grid place-items-center text-foreground transition-all active:scale-[0.94] hover:bg-white/[0.14]"
              >
                <Timer class="size-[18px]" aria-hidden="true" />
              </button>
              <span class="ml-auto text-[12.5px] text-muted-foreground tabular-nums hidden sm:inline">
                {dailyEnergyPct()}% daily goal logged
              </span>
            </div>
          </div>

          {/* Right 4 cols: Spotlight Exam Countdown + 7-day cadence sparkline */}
          <div class="lg:col-span-4 cockpit-spotlight rounded-[24px] p-6 flex flex-col justify-between gap-5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="text-[12px] font-medium text-muted-foreground truncate">
                  {app.countdownLabel || app.profile.examName || 'Exam Day'}
                </p>
                <div class="flex items-baseline gap-2 mt-2 tabular-nums">
                  <span class="font-heading text-[clamp(48px,4.5vw,66px)] font-bold tracking-[-0.045em] leading-[0.92] text-foreground">
                    {daysToExam()}
                  </span>
                  <span class="text-[14px] text-muted-foreground font-medium">days left</span>
                </div>
                <p class="text-[12.5px] text-muted-foreground/85 tabular-nums mt-2">
                  {app.customCountdownDate || 'No date set'}
                </p>
              </div>
              <span class="size-10 rounded-[14px] bg-white/[0.06] ring-1 ring-inset ring-white/[0.09] grid place-items-center text-[var(--tint-signal)] shrink-0">
                <Target class="size-[18px]" aria-hidden="true" />
              </span>
            </div>

            <div class="flex flex-col gap-2.5 pt-3.5 border-t border-white/[0.08]">
              <div class="flex items-center justify-between text-[12px]">
                <span class="text-muted-foreground">Last 7 days</span>
                <span class="text-foreground font-medium tabular-nums">{weekSpark().totalHours}h logged</span>
              </div>
              <div class="flex items-end gap-1.5 h-9" role="img" aria-label={`7-day study sparkline totaling ${weekSpark().totalHours} hours`}>
                <For each={weekSpark().bars}>
                  {(bar) => (
                    <span
                      title={`${bar.date}${bar.isToday ? ' (today)' : ''}: ${Math.round((bar.minutes / 60) * 10) / 10}h`}
                      class={cn(
                        'flex-1 rounded-full transition-opacity',
                        bar.minutes === 0 && 'bg-white/[0.08]',
                        !bar.isToday && bar.minutes > 0 && 'bg-white/[0.34] hover:bg-white/[0.55]',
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
              <button
                type="button"
                onClick={() => {
                  playActionTick(app.soundEnabled)
                  app.setTab('analytics')
                }}
                class="self-start inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground/85 hover:text-foreground transition-colors mt-0.5"
              >
                <span>Open Analytics</span>
                <ArrowRight class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* 3. Three-Column Instrument Deck */}
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Experience */}
          <div class="cockpit-tile rounded-[22px] p-5 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2 text-[12.5px] text-muted-foreground">
              <span class="font-medium">Experience</span>
              <span class="inline-flex items-center gap-1.5 tabular-nums">
                {levelInfo().streakMultiplier}x streak
                <Zap class="size-3.5 text-[var(--tint-signal)] opacity-85" aria-hidden="true" />
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[26px] font-bold tracking-[-0.025em] leading-none text-foreground">
                {levelInfo().totalXp.toLocaleString()}
                <span class="text-[13px] font-medium text-muted-foreground ml-1">XP</span>
              </span>
              <span class="text-[12px] text-muted-foreground">
                {levelInfo().xpIntoLevel}/{levelInfo().xpForNextLevel} to Lv {levelInfo().level + 1}
              </span>
            </div>
            <div
              class="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={levelInfo().progressPct}
              aria-label={`Level ${levelInfo().level} experience progress`}
            >
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${levelInfo().progressPct}%; background: var(--tint-signal)`}
              />
            </div>
          </div>

          {/* Weekly Study Rhythm — tactile circular 7-day dots */}
          <div class="cockpit-tile rounded-[22px] p-5 flex flex-col justify-between gap-3">
            <div class="flex items-center justify-between gap-2 text-[12.5px]">
              <span class="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Flame class="size-3.5 text-[var(--tint-signal)]" aria-hidden="true" />
                <span class="tabular-nums">{app.streak} {app.streak === 1 ? 'day' : 'days'} streak</span>
              </span>
              <span class="text-[12px] text-muted-foreground tabular-nums">Weekly rhythm</span>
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
                      class="flex flex-col items-center gap-1.5 py-0.5 active:scale-90 transition-transform"
                    >
                      <span
                        class={cn(
                          'size-8 rounded-full grid place-items-center transition-all duration-200',
                          active()
                            ? 'bg-[var(--tint-signal)]/16 ring-1 ring-[var(--tint-signal)]/65 text-[var(--tint-signal)]'
                            : 'bg-white/[0.03] ring-1 ring-white/[0.09] text-muted-foreground/70 hover:bg-white/[0.07]',
                          isToday && !active() && 'ring-white/45 text-foreground',
                        )}
                      >
                        <Show
                          when={active()}
                          fallback={<span class="size-1.5 rounded-full bg-current opacity-40" aria-hidden="true" />}
                        >
                          <span class="size-2 rounded-full bg-[var(--tint-signal)]" aria-hidden="true" />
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
          </div>

          {/* Next XP Milestone */}
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              appStore.getState().setDashboardView('experience')
            }}
            class="group cockpit-tile cockpit-tile-press rounded-[22px] p-5 flex flex-col justify-between gap-3 text-left"
          >
            <div class="flex items-center justify-between gap-2 text-[12.5px] text-muted-foreground w-full">
              <span class="font-medium">Next XP milestone</span>
              <ChevronRight class="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[26px] font-bold tracking-[-0.025em] leading-none text-foreground">
                {xpLadder().nextMilestone.toLocaleString()}
                <span class="text-[13px] font-medium text-muted-foreground ml-1">XP</span>
              </span>
              <span class="text-[12px] text-muted-foreground">
                {xpLadder().xpToNext.toLocaleString()} left
              </span>
            </div>
            <div class="h-1.5 w-full rounded-full bg-white/[0.09] overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${xpLadder().progressPct}%; background: var(--tint-signal)`}
              />
            </div>
          </button>
        </div>

        {/* 4. Quick Launch Squircle Strip */}
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <For each={mobileShortcuts}>
            {(sc) => {
              const Icon = sc.icon
              return (
                <button
                  type="button"
                  onClick={() => {
                    playActionTick(app.soundEnabled)
                    sc.action()
                  }}
                  class="group cockpit-tile cockpit-tile-press rounded-[20px] p-4 flex items-center gap-3.5 text-left"
                >
                  <span class="size-11 rounded-[14px] bg-white/[0.06] ring-1 ring-inset ring-white/[0.1] grid place-items-center text-foreground/90 shrink-0 transition-colors group-hover:bg-white/[0.11] group-hover:text-foreground">
                    <Icon class="size-[18px]" aria-hidden="true" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="font-heading text-[13.5px] font-semibold text-foreground truncate leading-tight">{sc.label}</p>
                    <p class="text-[12px] text-muted-foreground truncate mt-0.5">{sc.sub}</p>
                  </div>
                </button>
              )
            }}
          </For>
        </div>
      </section>

      {/* 5. Daily Quests & Focus Timer Instruments */}
      <section data-home-section="quests" class="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div class="lg:col-span-7 cockpit-tile rounded-[24px] p-6 flex flex-col">
          <div class="flex items-baseline justify-between gap-3 pb-4 border-b border-white/[0.07]">
            <h3 class="font-heading text-[21px] font-bold tracking-[-0.025em] text-foreground leading-tight">
              Daily Quests
            </h3>
            <span class="text-[12.5px] text-muted-foreground tabular-nums whitespace-nowrap">
              <span class="text-foreground font-semibold">{completedQuestCount()}</span> of {quests().length} completed
            </span>
          </div>

          <div class="divide-y divide-white/[0.07] flex-1">
            <For each={quests()} keyed={(q) => q.id}>
              {(q) => (
                <div class="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
                  <div class="min-w-0 flex-1 flex flex-col gap-1.5">
                    <div class="flex flex-wrap items-baseline gap-x-2.5 text-[14.5px]">
                      <span class="font-heading font-semibold text-foreground">{q().title}</span>
                      <span
                        class="text-[12px] font-semibold tabular-nums whitespace-nowrap"
                        style="color: var(--tint-signal)"
                      >
                        +{q().rewardXp} XP
                      </span>
                    </div>
                    <p class="text-[13px] text-muted-foreground leading-snug">{q().subtitle}</p>
                    <div class="flex items-center gap-3 pt-1">
                      <div class="flex-1 h-1.5 rounded-full bg-white/[0.09] overflow-hidden max-w-[280px]">
                        <div
                          class="h-full rounded-full transition-[width] duration-500"
                          style={`width: ${q().progressPct}%; background: var(--tint-signal)`}
                        />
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
                              class="w-full sm:w-auto sm:min-w-[128px] flex items-center justify-center gap-1.5 rounded-full btn-surface-cta px-4 py-2 min-h-[38px] text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-transform active:scale-[0.97]"
                            >
                              <span>{q().actionLabel}</span>
                              <ArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          }
                        >
                          <button
                            type="button"
                            onClick={() => claimQuest(q())}
                            class="w-full sm:w-auto sm:min-w-[128px] flex items-center justify-center gap-1.5 rounded-full btn-tint-solid px-4 py-2 min-h-[38px] text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.97]"
                          >
                            <span>Claim +{q().rewardXp} XP</span>
                          </button>
                        </Show>
                      }
                    >
                      <span class="flex items-center gap-1.5 text-[12.5px] font-medium text-muted-foreground whitespace-nowrap px-2">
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

        {/* Right: Elevated Obsidian Pomodoro Instrument */}
        <div class="lg:col-span-5 cockpit-tile rounded-[24px] p-6 flex flex-col justify-center">
          <WidgetFocusTimer
            variant="hero"
            onOpenStudio={() => {
              playActionTick(app.soundEnabled)
              app.setTab('focus')
            }}
          />
        </div>
      </section>

      {/* 6. Interactive Branching Skill Mastery Tree */}
      <section data-home-section="skill-tree" data-guide="skill-tree" class="scroll-mt-20">
        <SkillTree />
      </section>

      {/* 7. Experience Horizon & Recent Activity */}
      <section data-home-section="experience" class="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-6 cockpit-spotlight rounded-[24px] p-6 flex flex-col gap-5">
          <div class="flex items-baseline justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <h3 class="font-heading text-[20px] font-bold tracking-[-0.025em] text-foreground leading-tight">
              Experience Horizon
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                appStore.getState().setDashboardView('experience')
              }}
              class="text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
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
              />
            </div>
            <div class="flex items-center justify-between gap-2 text-[12px] text-muted-foreground/85 tabular-nums">
              <span>{xpLadder().prevMilestone.toLocaleString()} XP cleared</span>
              <span>Next rank: {levelInfo().nextRankTitle} (Level {levelInfo().nextRankLevel})</span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  class="group bg-white/[0.04] hover:bg-white/[0.08] rounded-[14px] p-3.5 text-left transition-colors duration-150 flex items-center justify-between gap-2"
                >
                  <div class="min-w-0">
                    <p class="text-[13px] font-semibold text-foreground truncate">{stream.title}</p>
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

        <div class="lg:col-span-6 cockpit-tile rounded-[24px] p-6 flex flex-col gap-3">
          <div class="flex items-baseline justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <h3 class="font-heading text-[20px] font-bold tracking-[-0.025em] text-foreground leading-tight">
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                app.setTab('notes')
              }}
              class="text-[12.5px] font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              Open Notes <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <Show
            when={app.activity.length > 0}
            fallback={
              <p class="text-[13.5px] text-muted-foreground py-4">
                Complete a lesson, focus sprint, or test to record activity here.
              </p>
            }
          >
            <div class="divide-y divide-white/[0.07]">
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
