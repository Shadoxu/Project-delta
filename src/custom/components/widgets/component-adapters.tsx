// Zero-prop widget adapters connecting all standalone app components to the
// unified WIDGET_REGISTRY & WidgetContent dispatcher using live store state.
import { createMemo, createSignal, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import { openNotesView, type NotesViewMode } from '@/state/workspace-links.solid'
import { focusStudio } from '@/services/focus.service.solid'
import { learning, providers } from '@/services/learning/learning.service.solid'
import { openCurriculumPicker } from '@/widgets/workspace/curriculum-modal.solid'
import { cn } from '@/lib/utils'
import { toast } from '@/lib/toast'
import { EmptyState, Toggle } from '@/components/ui'
import { BookOpen, Play, ClipboardList, SlidersHorizontal } from '@/components/icons'
import { windowCells, dayShort } from './shared'

import Bento from '@/widgets/hubs/bento'
import AreaChart from '@/widgets/charts/AreaChart'
import BarChart from '@/widgets/charts/BarChart'
import LineChart from '@/widgets/charts/LineChart'
import RadialBarChart from '@/widgets/charts/RadialBarChart'
import NotesBook from '@/widgets/notes/NotesBook'
import NotionEditor from '@/widgets/notes/NotionEditor'
import DatabaseViews from '@/widgets/notes/DatabaseViews'
import KnowledgeGraph from '@/widgets/notes/KnowledgeGraph'
import NotesViewBar from '@/widgets/notes/NotesViewBar'
import SessionHistory from '@/widgets/focus/SessionHistory'
import LectureDetail from '@/widgets/learning/LectureDetail'
import PlayerStage from '@/widgets/learning/PlayerStage'
import Media01Player, {
  DEFAULT_MEDIA_01_CHAPTERS,
  DEFAULT_MEDIA_01_SRC,
} from '@/widgets/learning/Media01Player'
import SettingsRow from '@/widgets/workspace/SettingsRow'
import AnalysisView from '@/widgets/tests/AnalysisView'
import AttemptView from '@/widgets/tests/AttemptView'
import ResultsView from '@/widgets/tests/ResultsView'
import type { Question } from '@/data/content/content-types'
import type { ResultData } from '@/widgets/tests/types'

function noop(): void {}

// --- Layout / Bento widget adapter (guards against recursive self-nesting) ---

export function BentoGridWidget(): JSX.Element {
  const safeWidgets = createMemo(() =>
    app.widgets.filter((w) => w.type !== 'bentoGrid' && w.type !== 'packagesPanel').slice(0, 4),
  )
  return (
    <Show
      when={safeWidgets().length > 0}
      fallback={<EmptyState icon={<SlidersHorizontal class="size-5" aria-hidden="true" />} title="Empty grid" hint="Add widgets from the Playground to populate this grid." />}
    >
      <div class="min-w-0 w-full overflow-hidden">
        <Bento widgets={safeWidgets()} />
      </div>
    </Show>
  )
}

// --- Notes & 3D Books widget adapters ---------------------------------------

export function NotesBookWidget(): JSX.Element {
  return (
    <div class="min-w-0 w-full">
      <NotesBook
        embedded
        onSwitchToLedger={() => openNotesView('ledger')}
        onSwitchView={(mode) => openNotesView(mode)}
        onRequestDelete={(note) => {
          appStore.getState().deleteNote(note.id)
          toast('Note deleted', { description: note.title })
        }}
      />
    </div>
  )
}

export function NotionEditorWidget(): JSX.Element {
  const [draft, setDraft] = createSignal(
    '# Study Scratchpad\n- Capture key ideas here\n- Type `/` for commands or `[[Note]]` to link notes',
  )
  return (
    <div class="min-w-0 w-full h-full overflow-auto scroll-thin">
      <NotionEditor
        value={app.quickScratch || draft()}
        onChange={(md) => {
          setDraft(md)
          appStore.getState().setQuickScratch(md)
        }}
        surface="dark"
      />
    </div>
  )
}

export function DatabaseViewsWidget(): JSX.Element {
  const [mode, setMode] = createSignal<'table' | 'board'>('table')
  return (
    <div class="min-w-0 w-full flex flex-col gap-3">
      <div class="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode('table')}
          aria-pressed={mode() === 'table' ? 'true' : 'false'}
          class={cn(
            'rounded-[8px] border px-2.5 py-1 text-[11px] font-medium transition-colors',
            mode() === 'table'
              ? 'bg-white/[0.14] border-white/[0.24] text-foreground'
              : 'bg-white/[0.02] border-white/[0.08] text-muted-foreground hover:text-foreground',
          )}
        >
          Table
        </button>
        <button
          type="button"
          onClick={() => setMode('board')}
          aria-pressed={mode() === 'board' ? 'true' : 'false'}
          class={cn(
            'rounded-[8px] border px-2.5 py-1 text-[11px] font-medium transition-colors',
            mode() === 'board'
              ? 'bg-white/[0.14] border-white/[0.24] text-foreground'
              : 'bg-white/[0.02] border-white/[0.08] text-muted-foreground hover:text-foreground',
          )}
        >
          Board
        </button>
      </div>
      <DatabaseViews
        mode={mode()}
        onOpenNote={(id, m) => openNotesView(m ?? 'ledger', id)}
        onRequestDelete={(note) => appStore.getState().deleteNote(note.id)}
      />
    </div>
  )
}

export function KnowledgeGraphWidget(): JSX.Element {
  return (
    <div class="min-w-0 w-full h-full min-h-[260px]">
      <KnowledgeGraph
        onOpenNote={(id, mode) => openNotesView(mode ?? 'ledger', id)}
        onCreateNote={() => openNotesView('ledger')}
      />
    </div>
  )
}

export function NotesViewBarWidget(): JSX.Element {
  const [active, setActive] = createSignal<NotesViewMode>('book')
  return (
    <div class="flex flex-col justify-center gap-2 h-full">
      <p class="kicker">Notes Workspace Views</p>
      <NotesViewBar
        active={active()}
        onSelect={(mode) => {
          setActive(mode)
          openNotesView(mode)
        }}
      />
    </div>
  )
}

// --- Chart widget adapters (bound to live heatmap / history / subjects) -----

export function AreaChartWidget(): JSX.Element {
  const data = createMemo(() =>
    windowCells(app.studyHeatmap, 14).map((c) => ({
      day: dayShort(c.date),
      minutes: Math.max(0, c.minutes),
    })),
  )
  return (
    <div class="h-full min-h-[160px] w-full flex flex-col gap-2">
      <p class="kicker">14-Day Study Area</p>
      <div class="flex-1 min-h-[120px]">
        <AreaChart data={data()} xKey="day" yKey="minutes" suffix="m" xTickInterval={2} />
      </div>
    </div>
  )
}

export function BarChartWidget(): JSX.Element {
  const data = createMemo(() =>
    windowCells(app.studyHeatmap, 7).map((c) => ({
      day: dayShort(c.date),
      hours: Math.round((Math.max(0, c.minutes) / 60) * 10) / 10,
    })),
  )
  return (
    <div class="h-full min-h-[160px] w-full flex flex-col gap-2">
      <p class="kicker">Weekly Hours Bar</p>
      <div class="flex-1 min-h-[120px]">
        <BarChart data={data()} xKey="day" yKey="hours" suffix="h" referenceLine={app.dailyGoalHours} />
      </div>
    </div>
  )
}

export function LineChartWidget(): JSX.Element {
  const data = createMemo(() => {
    const rows = app.history.slice(0, 8).reverse()
    if (rows.length > 0) {
      return rows.map((r, i) => ({
        label: `#${i + 1}`,
        score: r.total > 0 ? Math.round((r.score / r.total) * 100) : 0,
      }))
    }
    return windowCells(app.studyHeatmap, 7).map((c) => ({
      label: dayShort(c.date),
      score: Math.min(100, Math.round((Math.max(0, c.minutes) / Math.max(1, app.dailyGoalHours * 60)) * 100)),
    }))
  })
  return (
    <div class="h-full min-h-[160px] w-full flex flex-col gap-2">
      <p class="kicker">Trend Line</p>
      <div class="flex-1 min-h-[120px]">
        <LineChart data={data()} xKey="label" yKey="score" suffix="%" yDomain={[0, 100]} />
      </div>
    </div>
  )
}

export function RadialBarChartWidget(): JSX.Element {
  const data = createMemo(() => {
    const progress = app.subjectProgress()
    return app.subjects.slice(0, 5).map((s) => ({
      name: s.name,
      value: Math.round((progress[s.id] ?? 0) * 100),
    }))
  })
  return (
    <div class="h-full min-h-[180px] w-full flex flex-col gap-2">
      <p class="kicker">Subject Completion Rings</p>
      <div class="flex-1 min-h-[130px]">
        <Show
          when={data().length > 0}
          fallback={<EmptyState icon={<BookOpen class="size-5" aria-hidden="true" />} title="No subjects yet" hint="Pick a curriculum track to see subject rings." />}
        >
          <RadialBarChart data={data()} dataKey="value" nameKey="name" suffix="%" domain={[0, 100]} />
        </Show>
      </div>
    </div>
  )
}

// --- Learning & Video widget adapters ---------------------------------------

export function Media01PlayerWidget(): JSX.Element {
  return (
    <div class="min-w-0 w-full">
      <Media01Player
        playerId="widget-media-01"
        src={DEFAULT_MEDIA_01_SRC}
        title="Project Delta Video Player"
        subtitle="Chaptered inline lecture playback"
        chapters={DEFAULT_MEDIA_01_CHAPTERS}
        inline
        hideTrigger
      />
    </div>
  )
}

export function PlayerStageWidget(): JSX.Element {
  const defaultCaps = providers[0]!.descriptor.capabilities
  return (
    <div class="min-w-0 w-full">
      <PlayerStage
        playerId="widget-player-stage"
        caps={defaultCaps}
        positionSec={0}
        state="idle"
        rate={1}
        durationSec={172}
        chapters={DEFAULT_MEDIA_01_CHAPTERS}
        src={DEFAULT_MEDIA_01_SRC}
        title="Lecture Player Stage"
        subtitle="Inline playback surface"
        onPlay={noop}
        onPause={noop}
        onSeek={noop}
        onRate={noop}
      />
    </div>
  )
}

export function LectureDetailWidget(): JSX.Element {
  const activeBundle = createMemo(() => {
    const provider = providers[0]!
    const catalog = learning.catalogs[provider.descriptor.id]
    const course = catalog?.courses[0]
    if (!course) return null
    const chapter = catalog.chapters[course.id]?.[0]
    if (!chapter) return null
    const lecture = catalog.lectures[chapter.id]?.[0]
    if (!lecture) return null
    return { provider: provider.descriptor, course, chapter, lecture }
  })

  return (
    <Show
      when={activeBundle()}
      keyed
      fallback={
        <EmptyState
          icon={<Play class="size-5" aria-hidden="true" />}
          title="No active lecture"
          hint="Open the Learn tab to load your lecture catalog and launch a session."
        />
      }
    >
      {(b) => (
        <div class="min-w-0 w-full">
          <LectureDetail
            provider={b.provider}
            course={b.course}
            chapter={b.chapter}
            lecture={b.lecture}
            prev={null}
            next={null}
            onNavigate={noop}
            onBack={() => appStore.getState().setTab('learning')}
          />
        </div>
      )}
    </Show>
  )
}

// --- Focus widget adapters --------------------------------------------------

export function SessionHistoryWidget(): JSX.Element {
  return (
    <div class="min-w-0 w-full h-full overflow-auto scroll-thin">
      <SessionHistory records={focusStudio.history} />
    </div>
  )
}

// --- Assessment / Test widget adapters --------------------------------------

function sampleResultData(): ResultData | null {
  const row = app.history[0]
  if (!row) return null
  const test = app.tests[0] ?? {
    id: row.id,
    name: row.name,
    type: 'Mock',
    subject: app.subjects[0]?.name ?? 'General',
    questionCount: Math.max(1, row.total),
    durationMin: 30,
    deadlineHours: null,
    difficulty: 'Moderate' as const,
  }
  return {
    test,
    questions: [],
    answers: {},
    marked: {},
    correct: Math.max(0, Math.round(row.score / 4)),
    wrong: 0,
    unattempted: 0,
    score: row.score,
    total: row.total,
    timeTaken: 0,
  }
}

export function AttemptViewWidget(): JSX.Element {
  const [idx, setIdx] = createSignal(0)
  const [answers, setAnswers] = createSignal<Record<number, number>>({})
  const [marked, setMarked] = createSignal<Record<number, boolean>>({})
  const [visited, setVisited] = createSignal<Record<number, boolean>>({ 0: true })
  const [palette, setPalette] = createSignal(false)

  const sampleTest = createMemo(() =>
    app.tests[0] ?? {
      id: 'widget-sample-test',
      name: 'Quick Practice Check',
      type: 'Practice',
      subject: app.subjects[0]?.name ?? 'General',
      questionCount: 1,
      durationMin: 15,
      deadlineHours: null,
      difficulty: 'Moderate' as const,
    },
  )

  const sampleQuestions = createMemo<Question[]>(() => [
    {
      id: 'w-q1',
      text: 'Select a full test paper from the Tests page to start a timed attempt.',
      options: ['Open Tests', 'Review Notes', 'Start Focus Sprint', 'View Syllabus'],
      correctIndex: 0,
      explanation: 'Full timed papers with autosave and review live in the Tests workflow.',
      subject: sampleTest().subject,
    },
  ])

  return (
    <div class="min-w-0 w-full">
      <AttemptView
        test={sampleTest()}
        questions={sampleQuestions()}
        idx={idx()}
        answers={answers()}
        marked={marked()}
        visited={visited()}
        secondsLeft={sampleTest().durationMin * 60}
        saved
        palette={palette()}
        totalSeconds={sampleTest().durationMin * 60}
        answeredCount={Object.keys(answers()).length}
        onExit={() => appStore.getState().setTab('tests')}
        onTogglePalette={() => setPalette((p) => !p)}
        onGo={(n) => {
          setIdx(n)
          setVisited((v) => ({ ...v, [n]: true }))
        }}
        onAnswer={(i, oi) => setAnswers((a) => ({ ...a, [i]: oi }))}
        onClear={(i) =>
          setAnswers((a) => {
            const next = { ...a }
            delete next[i]
            return next
          })
        }
        onMark={(i) => setMarked((m) => ({ ...m, [i]: !m[i] }))}
        onRequestSubmit={() => appStore.getState().setTab('tests')}
        onRetry={noop}
      />
    </div>
  )
}

export function ResultsViewWidget(): JSX.Element {
  const result = createMemo(() => sampleResultData())
  return (
    <Show
      when={result()}
      keyed
      fallback={
        <EmptyState
          icon={<ClipboardList class="size-5" aria-hidden="true" />}
          title="No test results yet"
          hint="Complete a practice test to inspect your score ring and accuracy breakdown."
        />
      }
    >
      {(r) => (
        <ResultsView
          result={r}
          onAnalysis={() => appStore.getState().setTab('tests')}
          onBack={() => appStore.getState().setTab('tests')}
        />
      )}
    </Show>
  )
}

export function AnalysisViewWidget(): JSX.Element {
  const latestRow = createMemo(() => app.history[0] ?? null)
  const latestResult = createMemo(() => sampleResultData())
  return (
    <Show
      when={latestRow() || latestResult()}
      fallback={
        <EmptyState
          icon={<ClipboardList class="size-5" aria-hidden="true" />}
          title="No analysis available"
          hint="Finish a timed test to generate subject-by-subject analysis."
        />
      }
    >
      <AnalysisView
        result={latestResult()}
        row={latestRow()}
        onBack={() => appStore.getState().setTab('tests')}
      />
    </Show>
  )
}

// --- Workspace control widget adapters -------------------------------------

export function CurriculumPickerWidget(): JSX.Element {
  return (
    <div class="flex h-full flex-col justify-between gap-3">
      <div>
        <p class="kicker mb-1">Curriculum Track</p>
        <p class="text-[14px] font-semibold tracking-tight text-foreground truncate">
          {app.profile.examName || 'Custom workspace'}
        </p>
        <p class="mt-0.5 text-[12px] text-muted-foreground">
          {app.subjects.length} active subject{app.subjects.length === 1 ? '' : 's'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => openCurriculumPicker()}
        class="self-start rounded-[10px] btn-tint-soft px-3 py-1.5 text-[12px] font-medium"
      >
        Switch track
      </button>
    </div>
  )
}

export function SettingsRowWidget(): JSX.Element {
  return (
    <div class="flex h-full flex-col justify-center">
      <SettingsRow label="Sound effects" hint="Subtle tactile audio feedback for study actions">
        <Toggle
          checked={app.soundEnabled}
          onchange={(v) => appStore.getState().setSoundEnabled(v)}
          label="Toggle sound effects"
        />
      </SettingsRow>
    </div>
  )
}
