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
  buildSkillTree,
  computePlayerLevel,
  pickRecommendedAction,
  type DailyQuest,
} from '@/domain/game-progression'
import { ensureCatalog, selectCourse, selectLecture } from '@/services/learning/learning.service.solid'
import WidgetFocusTimer from '@/components/widgets/WidgetFocusTimer'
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
  Flame,
  StickyNote,
  Target,
  Timer,
  Zap,
} from '@/components/icons'

const WEEK_DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const
const TODAY_WEEK_IDX = (new Date().getDay() + 6) % 7

function todayDateKey(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function scrollToHomeSection(id: string): void {
  const target = document.getElementById(id)
  if (!target) return
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export default function QuestHub(): JSX.Element {
  const firstName = createMemo(() => app.profile.name.trim().split(/\s+/)[0] || '')
  const levelInfo = createMemo(() => computePlayerLevel(app.points, app.streak))
  const xpLadder = createMemo(() => buildExperienceLadder(app.points, 4))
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
    { label: 'Focus Studio', sub: 'Deep-work sprint timer', icon: Timer, action: () => scrollToHomeSection('home-focus') },
  ] as const

  return (
    <Show
      when={isMobile.current}
      fallback={
    <div class="flex flex-col gap-8 lg:gap-10 max-w-[1380px] w-full mx-auto pt-4 lg:pt-8 pb-10">
      {/* 1. Open Editorial Hero Stage — floats directly on the unified celestial canvas */}
      <section
        data-home-section="overview"
        class="scroll-mt-20 relative grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6 min-h-[340px] lg:min-h-[380px] pt-2 pb-4"
      >
        {/* Hero-scoped decorative celestial accents (scroll away cleanly with the hero) */}
        <div
          aria-hidden="true"
          class="hidden lg:block pointer-events-none absolute left-1 -top-3 size-[74px] rounded-full opacity-75"
          style={{
            background:
              'radial-gradient(circle at 70% 34%, oklch(0.28 0 0 / 0.52) 0%, oklch(0.12 0 0 / 0.72) 48%, oklch(0.085 0 0 / 0.85) 100%)',
            'box-shadow': 'inset -6px 4px 16px oklch(1 0 0 / 0.08)',
          }}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          class="hidden xl:block pointer-events-none absolute left-1.5 top-[72%] size-4.5 text-white/34"
          fill="currentColor"
        >
          <path d="M14 1 C14.6 9.2, 18.8 13.4, 27 14 C18.8 14.6, 14.6 18.8, 14 27 C13.4 18.8, 9.2 14.6, 1 14 C9.2 13.4, 13.4 9.2, 14 1 Z" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          class="hidden lg:block pointer-events-none absolute right-[2%] top-[6%] size-8 text-white/46"
          fill="currentColor"
        >
          <path d="M14 1 C14.6 9.2, 18.8 13.4, 27 14 C18.8 14.6, 14.6 18.8, 14 27 C13.4 18.8, 9.2 14.6, 1 14 C9.2 13.4, 13.4 9.2, 14 1 Z" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 28 28"
          class="hidden lg:block pointer-events-none absolute right-[26%] top-[14%] size-3.5 text-white/32"
          fill="currentColor"
        >
          <path d="M14 1 C14.6 9.2, 18.8 13.4, 27 14 C18.8 14.6, 14.6 18.8, 14 27 C13.4 18.8, 9.2 14.6, 1 14 C9.2 13.4, 13.4 9.2, 14 1 Z" />
        </svg>
        {/* Subtle left vertical editorial anchor (mirrors poster margin rhythm) */}
        <div
          aria-hidden="true"
          class="hidden xl:flex lg:col-span-1 flex-col gap-1.5 text-[10.5px] font-medium tracking-[0.22em] text-muted-foreground/55 select-none pl-1"
        >
          <span>LEARN</span>
          <span>FOCUS</span>
          <span>MASTER</span>
        </div>

        {/* Focal Headline, Ruled Kicker & Sleek Pill CTA */}
        <div class="lg:col-span-8 xl:col-span-7 flex flex-col items-start gap-5 min-w-0">
          {/* Ruled eyebrow line */}
          <div class="flex items-center gap-3.5 text-[12px] tracking-[0.14em] text-muted-foreground/90 font-medium max-w-full">
            <span aria-hidden="true" class="hidden sm:block h-px w-8 bg-white/25 shrink-0" />
            <span class="truncate">
              {firstName() ? `Welcome back, ${firstName()}` : 'Welcome back'} · Lv {levelInfo().level} {levelInfo().rankTitle} · {app.profile.examName || 'Set your track'}
            </span>
            <span aria-hidden="true" class="hidden sm:block h-px w-8 bg-white/25 shrink-0" />
          </div>

          <h2 class="font-heading text-[clamp(34px,4vw,54px)] font-extrabold tracking-[-0.032em] leading-[1.06] text-foreground text-balance max-w-[18ch]">
            {recommended().title}
          </h2>

          <p class="text-[15px] text-muted-foreground leading-[1.6] max-w-[54ch]">
            {recommended().subtitle}
            <Show when={resumeLecture()}>
              {(lec) => (
                <span class="text-foreground/75 tabular-nums">
                  {' '}· {lec().subjectName || 'Library'} · {Math.max(1, Math.round(lec().video.durationSec / 60))}m{lec().started ? ` · ${lec().pct}% watched` : ''}
                </span>
              )}
            </Show>
          </p>

          <div class="flex flex-wrap items-center gap-3.5 pt-1">
            <button
              type="button"
              onClick={() => void launchRecommended()}
              class="min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-full px-7 text-[14px] font-semibold btn-tint-solid whitespace-nowrap transition-transform duration-150 active:scale-[0.97]"
            >
              <span>{recommended().ctaLabel}</span>
              <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                openCurriculumPicker()
              }}
              class="min-h-[48px] inline-flex items-center gap-1.5 px-4 text-[13.5px] font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
            >
              <span>Switch track</span>
              <ChevronRight class="size-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                scrollToHomeSection('home-focus')
              }}
              aria-label="Open Focus Studio"
              title="Open Focus Studio"
              class="size-[44px] shrink-0 rounded-full bg-white/[0.06] hover:bg-white/[0.12] grid place-items-center text-foreground/90 transition-all active:scale-[0.94]"
            >
              <Timer class="size-[17px]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right Sculptural Monochrome Eclipse Dial (daily progress + exam countdown) */}
        <div class="lg:col-span-4 flex flex-col items-center lg:items-end justify-center gap-4">
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              scrollToHomeSection('home-analytics')
            }}
            aria-label={`${daysToExam()} days to ${app.countdownLabel || 'Exam Day'}. Daily goal ${dailyEnergyPct()} percent complete. Jump to Analytics.`}
            class="group relative size-[244px] xl:size-[268px] rounded-full orbital-eclipse grid place-items-center transition-transform duration-300 hover:scale-[1.02] active:scale-[0.99] outline-none focus-visible:ring-2 focus-visible:ring-white/45"
          >
            {/* Outer delicate orbital progress arc */}
            <svg viewBox="0 0 220 220" class="absolute inset-0 size-full -rotate-90" aria-hidden="true">
              <circle
                cx="110"
                cy="110"
                r="98"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                stroke-width="2"
              />
              <circle
                cx="110"
                cy="110"
                r="98"
                fill="none"
                stroke="var(--tint-signal)"
                stroke-width="3"
                stroke-linecap="round"
                stroke-dasharray="615.75"
                stroke-dashoffset={String(615.75 * (1 - Math.min(100, Math.max(2, dailyEnergyPct())) / 100))}
                class="transition-[stroke-dashoffset] duration-700 ease-out"
                opacity="0.9"
              />
            </svg>

            <div class="relative z-10 flex flex-col items-center justify-center text-center px-6 tabular-nums">
              <span class="text-[11px] font-medium tracking-[0.16em] text-muted-foreground/90 truncate max-w-[16ch]">
                {app.countdownLabel || app.profile.examName || 'Exam Day'}
              </span>
              <span class="font-heading text-[64px] xl:text-[72px] font-extrabold tracking-[-0.04em] leading-[0.94] text-foreground mt-2">
                {daysToExam()}
              </span>
              <span class="text-[12.5px] font-medium text-muted-foreground mt-1">
                days to go
              </span>
              <span class="mt-4 text-[12px] text-foreground/80 font-medium inline-flex items-center gap-1.5">
                <span>{app.hoursToday.toFixed(1)} / {app.dailyGoalHours}h today</span>
                <ArrowRight class="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </button>

          {/* Whisper-quiet 7-day cadence caption beneath eclipse */}
          <div class="flex items-center gap-3 w-[244px] xl:w-[268px] justify-between px-2 text-[11.5px] text-muted-foreground tabular-nums">
            <span>Last 7 days</span>
            <div class="flex items-end gap-1 h-4 flex-1 max-w-[90px]" role="img" aria-label={`7-day study sparkline totaling ${weekSpark().totalHours} hours`}>
              <For each={weekSpark().bars}>
                {(bar) => (
                  <span
                    class={cn(
                      'flex-1 rounded-full',
                      bar.minutes === 0 && 'bg-white/[0.1]',
                      !bar.isToday && bar.minutes > 0 && 'bg-white/[0.45]',
                    )}
                    style={
                      bar.isToday && bar.minutes > 0
                        ? `height: ${bar.heightPct}%; background: var(--tint-signal)`
                        : `height: ${Math.max(18, bar.heightPct)}%`
                    }
                  />
                )}
              </For>
            </div>
            <span class="text-foreground/85 font-medium">{weekSpark().totalHours}h</span>
          </div>
        </div>
      </section>

      {/* 2. Seamless Three-Column Instrument Row */}
      <section aria-label="Study metrics and shortcuts" class="flex flex-col gap-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Experience */}
          <div class="cockpit-tile rounded-[26px] p-5 lg:p-6 flex flex-col justify-between gap-3.5">
            <div class="flex items-center justify-between gap-2 text-[12.5px] text-muted-foreground">
              <span class="font-medium">Experience</span>
              <span class="inline-flex items-center gap-1.5 tabular-nums">
                {levelInfo().streakMultiplier}x streak
                <Zap class="size-3.5 text-[var(--tint-signal)] opacity-85" aria-hidden="true" />
              </span>
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[26px] font-semibold tracking-[-0.02em] leading-none text-foreground">
                {levelInfo().totalXp.toLocaleString()}
                <span class="text-[13px] font-medium text-muted-foreground ml-1">XP</span>
              </span>
              <span class="text-[12px] text-muted-foreground">
                {levelInfo().xpIntoLevel}/{levelInfo().xpForNextLevel} to Lv {levelInfo().level + 1}
              </span>
            </div>
            <div
              class="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden"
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

          {/* Weekly Study Rhythm — plush circular 7-day dots */}
          <div class="cockpit-tile rounded-[26px] p-5 lg:p-6 flex flex-col justify-between gap-3.5">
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
                          'size-9 rounded-full grid place-items-center transition-all duration-200',
                          active()
                            ? 'bg-[var(--tint-signal)]/18 text-[var(--tint-signal)]'
                            : 'bg-white/[0.045] text-muted-foreground/70 hover:bg-white/[0.085]',
                          isToday && !active() && 'bg-white/[0.09] text-foreground',
                        )}
                      >
                        <Show
                          when={active()}
                          fallback={<span class="size-1.5 rounded-full bg-current opacity-45" aria-hidden="true" />}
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
          </div>

          {/* Next XP Milestone */}
          <button
            type="button"
            onClick={() => {
              playActionTick(app.soundEnabled)
              scrollToHomeSection('home-experience')
            }}
            class="group cockpit-tile cockpit-tile-press rounded-[26px] p-5 lg:p-6 flex flex-col justify-between gap-3.5 text-left hover:-translate-y-0.5"
          >
            <div class="flex items-center justify-between gap-2 text-[12.5px] text-muted-foreground w-full">
              <span class="font-medium">Next XP milestone</span>
              <ChevronRight class="size-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground" aria-hidden="true" />
            </div>
            <div class="flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-heading text-[26px] font-semibold tracking-[-0.02em] leading-none text-foreground">
                {xpLadder().nextMilestone.toLocaleString()}
                <span class="text-[13px] font-medium text-muted-foreground ml-1">XP</span>
              </span>
              <span class="text-[12px] text-muted-foreground">
                {xpLadder().xpToNext.toLocaleString()} left
              </span>
            </div>
            <div class="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                class="h-full rounded-full transition-[width] duration-500"
                style={`width: ${xpLadder().progressPct}%; background: var(--tint-signal)`}
              />
            </div>
          </button>
        </div>

        {/* 4. Quick Launch Soft Squircle Strip */}
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                  class="group cockpit-tile cockpit-tile-press rounded-[24px] p-4 flex items-center gap-3.5 text-left hover:-translate-y-0.5"
                >
                  <span class="size-12 rounded-[18px] bg-white/[0.065] grid place-items-center text-foreground/90 shrink-0 transition-colors group-hover:bg-white/[0.11] group-hover:text-foreground">
                    <Icon class="size-[19px]" aria-hidden="true" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="font-heading text-[14px] font-semibold text-foreground truncate leading-tight">{sc.label}</p>
                    <p class="text-[12px] text-muted-foreground truncate mt-0.5">{sc.sub}</p>
                  </div>
                </button>
              )
            }}
          </For>
        </div>
      </section>

      {/* 5. Daily Quests & Focus Timer */}
      <section data-home-section="quests" class="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div class="lg:col-span-7 cockpit-tile rounded-[28px] p-6 lg:p-7 flex flex-col">
          <div class="flex items-baseline justify-between gap-3 pb-3">
            <h3 class="font-heading text-[21px] font-semibold tracking-[-0.02em] text-foreground leading-tight">
              Daily Quests
            </h3>
            <span class="text-[12.5px] text-muted-foreground tabular-nums whitespace-nowrap">
              <span class="text-foreground font-semibold">{completedQuestCount()}</span> of {quests().length} done
            </span>
          </div>

          <div class="flex flex-col gap-1 flex-1">
            <For each={quests()} keyed={(q) => q.id}>
              {(q) => (
                <div class="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-5">
                  <div class="min-w-0 flex-1 flex flex-col gap-1.5">
                    <div class="flex flex-wrap items-baseline gap-x-2.5 text-[14.5px]">
                      <span class="font-heading font-semibold text-foreground">{q().title}</span>
                      <span
                        class="text-[12px] font-medium tabular-nums whitespace-nowrap text-muted-foreground"
                      >
                        +{q().rewardXp} XP
                      </span>
                    </div>
                    <p class="text-[13px] text-muted-foreground leading-relaxed">{q().subtitle}</p>
                    <div class="flex items-center gap-3 pt-1">
                      <div class="flex-1 h-2 rounded-full bg-white/[0.08] overflow-hidden max-w-[280px]">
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
                              class="w-full sm:w-auto sm:min-w-[130px] flex items-center justify-center gap-1.5 rounded-full bg-white/[0.065] hover:bg-white/[0.12] text-foreground px-4 py-2 min-h-[40px] text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-all active:scale-[0.97]"
                            >
                              <span>{q().actionLabel}</span>
                              <ArrowRight class="size-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          }
                        >
                          <button
                            type="button"
                            onClick={() => claimQuest(q())}
                            class="w-full sm:w-auto sm:min-w-[130px] flex items-center justify-center gap-1.5 rounded-full btn-tint-solid px-4 py-2 min-h-[40px] text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-transform active:scale-[0.97]"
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

        {/* Right: Soft Focus Timer */}
        <div class="lg:col-span-5 cockpit-tile rounded-[28px] p-6 lg:p-7 flex flex-col justify-center">
          <WidgetFocusTimer
            variant="hero"
            onOpenStudio={() => {
              playActionTick(app.soundEnabled)
              scrollToHomeSection('home-focus')
            }}
          />
        </div>
      </section>

      {/* 6. Interactive Branching Skill Mastery Tree */}
      <section data-home-section="skill-tree" data-guide="skill-tree" class="scroll-mt-20">
        <SkillTree />
      </section>
    </div>
      }
    >
      {/* Mobile-only (< 1024px) Obsidian Cockpit — native tactile hierarchy, white accent, real Delta data */}
      <div class="flex flex-col gap-6 pt-1 pb-2">
        {/* 1. Warm Native Greeting & Quick Triggers */}
        <div class="flex items-center justify-between gap-3 px-0.5">
          <div class="min-w-0">
            <h2 class="font-heading text-[22px] font-semibold tracking-[-0.02em] leading-[1.15] text-foreground truncate">
              {firstName() ? `Welcome back, ${firstName()}` : 'Welcome back'}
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

        {/* 2. Open Seamless Hero Stage with Friendly Daily Ring */}
        <section
          data-home-section="overview"
          class="px-1 pt-2 pb-1 flex flex-col gap-5"
        >
          <div class="flex items-center justify-between gap-4">
            <div class="min-w-0 flex-1 flex flex-col gap-1.5">
              <p class="text-[12px] font-medium text-muted-foreground">Up next for you</p>
              <h3 class="font-heading text-[19px] font-semibold tracking-[-0.02em] leading-[1.24] text-foreground line-clamp-3">
                {recommended().title}
              </h3>
              <p class="text-[12.5px] text-muted-foreground leading-[1.45] line-clamp-2 mt-0.5">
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

            {/* Soft Daily Focus Ring */}
            <div
              class="relative size-[94px] shrink-0 grid place-items-center"
              role="img"
              aria-label={`Daily goal ${dailyEnergyPct()} percent complete: ${app.hoursToday.toFixed(1)} of ${app.dailyGoalHours} hours`}
            >
              <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="rgba(255,255,255,0.03)"
                  stroke="rgba(255,255,255,0.08)"
                  stroke-width="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="var(--tint-signal)"
                  stroke-width="8"
                  stroke-linecap="round"
                  stroke-dasharray="251.33"
                  stroke-dashoffset={String(251.33 * (1 - Math.min(100, Math.max(0, dailyEnergyPct())) / 100))}
                  class="transition-[stroke-dashoffset] duration-700 ease-out"
                />
              </svg>
              <div class="absolute inset-0 flex flex-col items-center justify-center tabular-nums">
                <span class="font-heading text-[18px] font-semibold leading-none text-foreground">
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
                scrollToHomeSection('home-focus')
              }}
              aria-label="Open Focus Studio"
              class="size-[46px] shrink-0 rounded-full bg-white/[0.08] grid place-items-center text-foreground transition-transform active:scale-[0.94] hover:bg-white/[0.14]"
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
                scrollToHomeSection('home-experience')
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
        <section aria-label="Weekly study rhythm" class="flex flex-col gap-3 px-0.5 pt-2">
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
                          ? 'bg-[var(--tint-signal)]/16 text-[var(--tint-signal)]'
                          : 'bg-white/[0.045] text-muted-foreground/70',
                        isToday && !active() && 'bg-white/[0.1] text-foreground',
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
                              class="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] px-4 text-[12.5px] font-semibold text-foreground active:scale-[0.97] transition-all"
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
              scrollToHomeSection('home-focus')
            }}
          />
        </div>

        {/* 8. Interactive Skill Mastery Tree */}
        <section data-home-section="skill-tree" data-guide="skill-tree" class="scroll-mt-20">
          <SkillTree />
        </section>
      </div>
    </Show>
  )
}
