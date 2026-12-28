// SkillTree — interactive branching mastery graph + live node inspector.
// Uses reactive store reads over subjects, chapters, videos, and videoProgress
// so completing a lesson immediately unlocks downstream nodes and lights up
// dependency paths.
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { app, derived } from '@/state/store.solid'
import { appStore } from '@/state/store'
import type { SubjectId } from '@/data/content/content-types'
import {
  buildChapterSkillGraph,
  SKILL_STAGE_LABELS,
  type ChapterSkillNode,
  type SkillNodeStatus,
} from '@/domain/game-progression'
import { ensureCatalog, selectCourse, selectLecture } from '@/services/learning/learning.service.solid'
import { GlassCard, SmooothySlider } from '@/components/ui'
import { playActionTick } from '@/lib/sound'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import {
  ArrowRight,
  Atom,
  BookOpen,
  Check,
  Cpu,
  Dna,
  FlaskConical,
  Play,
  Sigma,
} from '@/components/icons'
import type { LucideIconProps } from '@/components/icons'

type IconComponent = Component<LucideIconProps>
type TreeFilter = 'all' | 'ready' | 'mastered' | 'locked'

const TREE_FILTERS: { id: TreeFilter; label: string }[] = [
  { id: 'all', label: 'All Nodes' },
  { id: 'ready', label: 'Ready & Active' },
  { id: 'mastered', label: 'Mastered' },
  { id: 'locked', label: 'Locked' },
]

const SUBJECT_ICONS: Record<SubjectId, IconComponent> = {
  physics: Atom,
  chemistry: FlaskConical,
  maths: Sigma,
  biology: Dna,
  cs: Cpu,
  english: BookOpen,
}

const STATUS_META: Record<
  SkillNodeStatus,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  mastered: {
    label: 'Mastered',
    shortLabel: 'Mastered',
    badgeClass: 'text-foreground',
  },
  active: {
    label: 'In Progress',
    shortLabel: 'Active',
    badgeClass: 'text-foreground',
  },
  unlocked: {
    label: 'Unlocked',
    shortLabel: 'Ready',
    badgeClass: 'text-foreground/80',
  },
  locked: {
    label: 'Locked',
    shortLabel: 'Locked',
    badgeClass: 'text-muted-foreground/75',
  },
}

// Each grid column is strictly 250 units in viewBox (1000 / 4), each row is
// 130 units (390 / 3). Each cell wrapper uses px-[8%] (20 SVG units each side),
// so a card spans [col*250 + 20, col*250 + 230] horizontally with 40 SVG units
// of open curve runway between columns.
const COL_W = 250
const ROW_H = 130
const CELL_PAD_X = 20

function edgePath(fromCol: number, fromRow: number, toCol: number, toRow: number): string {
  if (fromCol === toCol) {
    const x = fromCol * COL_W + COL_W / 2
    const y1 = fromRow * ROW_H + (toRow > fromRow ? ROW_H - 12 : 12)
    const y2 = toRow * ROW_H + (toRow > fromRow ? 12 : ROW_H - 12)
    return `M ${x} ${y1} L ${x} ${y2}`
  }
  const forward = toCol > fromCol
  const x1 = fromCol * COL_W + (forward ? COL_W - CELL_PAD_X : CELL_PAD_X)
  const y1 = fromRow * ROW_H + ROW_H / 2
  const x2 = toCol * COL_W + (forward ? CELL_PAD_X : COL_W - CELL_PAD_X)
  const y2 = toRow * ROW_H + ROW_H / 2
  const dx = (x2 - x1) * 0.55
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

export default function SkillTree(props?: { horizontal?: boolean }): JSX.Element {
  const [selectedSubject, setSelectedSubject] = createSignal<SubjectId>(
    untrack(() => app.subjects[0]?.id ?? 'physics'),
  )
  const [selectedChapterId, setSelectedChapterId] = createSignal<string | null>(null)
  const [hoveredChapterId, setHoveredChapterId] = createSignal<string | null>(null)
  const [statusFilter, setStatusFilter] = createSignal<TreeFilter>('all')
  const [focusedStage, setFocusedStage] = createSignal<number | null>(null)

  const subjects = createMemo(() => app.subjects)

  createEffect(
    () => app.subjects,
    (list) => {
      const current = untrack(() => selectedSubject())
      if (list.length > 0 && !list.some((s) => s.id === current)) {
        setSelectedSubject(list[0]!.id)
        setSelectedChapterId(null)
      }
    },
  )

  const graph = createMemo(() => {
    const vp = app.videoProgress
    const subId = selectedSubject()
    const chs = app.chapters
    const vids = app.videos
    return buildChapterSkillGraph(subId, chs, vids, vp)
  })
  const rowCount = createMemo(() =>
    Math.max(3, ...graph().nodes.map((n) => n.laneIndex + 1)),
  )

  const incomingIds = createMemo(() => new Set(graph().edges.map((e) => e.toId)))
  const outgoingIds = createMemo(() => new Set(graph().edges.map((e) => e.fromId)))

  // Auto-select the active (or first unlocked) node when switching subjects or on load
  createEffect(
    () => ({ sub: selectedSubject(), nodes: graph().nodes }),
    ({ nodes }) => {
      if (!nodes.length) return
      const current = untrack(() => selectedChapterId())
      if (current && nodes.some((n) => n.chapterId === current)) return
      const preferred =
        nodes.find((n) => n.status === 'active') ??
        nodes.find((n) => n.status === 'unlocked') ??
        nodes[0]
      if (preferred) setSelectedChapterId(preferred.chapterId)
    },
  )

  const selectedNode = createMemo<ChapterSkillNode | null>(() => {
    const nodes = graph().nodes
    return nodes.find((n) => n.chapterId === selectedChapterId()) ?? nodes[0] ?? null
  })

  const spotlightId = createMemo(
    () => hoveredChapterId() ?? selectedNode()?.chapterId ?? null,
  )

  const connectedNodeIds = createMemo(() => {
    const targetId = spotlightId()
    const ids = new Set<string>()
    if (!targetId) return ids
    ids.add(targetId)
    for (const edge of graph().edges) {
      if (edge.fromId === targetId) ids.add(edge.toId)
      if (edge.toId === targetId) ids.add(edge.fromId)
    }
    return ids
  })

  const hasActiveFilter = createMemo(
    () => statusFilter() !== 'all' || focusedStage() !== null,
  )

  function nodeMatchesFilter(node: ChapterSkillNode): boolean {
    const stage = focusedStage()
    if (stage !== null && node.stageIndex !== stage) return false
    const filter = statusFilter()
    if (filter === 'ready') return node.status === 'active' || node.status === 'unlocked'
    if (filter === 'mastered') return node.status === 'mastered'
    if (filter === 'locked') return node.status === 'locked'
    return true
  }

  const masteredCount = createMemo(
    () => graph().nodes.filter((n) => n.status === 'mastered').length,
  )
  const readyCount = createMemo(
    () => graph().nodes.filter((n) => n.status === 'active' || n.status === 'unlocked').length,
  )

  const subjectCompletionPct = createMemo(() => {
    const pct = derived.subjectProgress[selectedSubject()] ?? 0
    return Math.round(pct * 100)
  })

  function pickSubject(id: SubjectId): void {
    if (id === selectedSubject()) return
    playActionTick(app.soundEnabled)
    setSelectedSubject(id)
    setSelectedChapterId(null)
    setHoveredChapterId(null)
  }

  function pickNode(node: ChapterSkillNode): void {
    playActionTick(app.soundEnabled)
    setSelectedChapterId(node.chapterId)
  }

  function jumpToChapter(chapterId: string): void {
    playActionTick(app.soundEnabled)
    setStatusFilter('all')
    setFocusedStage(null)
    setSelectedChapterId(chapterId)
  }

  function toggleStageFocus(idx: number): void {
    playActionTick(app.soundEnabled)
    setFocusedStage((prev) => (prev === idx ? null : idx))
  }

  function clearFilters(): void {
    playActionTick(app.soundEnabled)
    setStatusFilter('all')
    setFocusedStage(null)
  }

  async function openInLearning(videoId?: string | null): Promise<void> {
    playActionTick(app.soundEnabled)
    await ensureCatalog('delta-local')
    const targetVideo = videoId ?? selectedNode()?.nextVideoId
    if (targetVideo) {
      selectLecture('delta-local', targetVideo)
    } else {
      selectCourse('delta-local', selectedSubject())
    }
    app.setTab('learning')
  }

  function watchInTheater(videoId: string): void {
    void openInLearning(videoId)
  }

  function completeLessonQuick(videoId: string, title: string, alreadyCompleted: boolean): void {
    if (alreadyCompleted) {
      watchInTheater(videoId)
      return
    }
    appStore.getState().markVideoComplete(videoId)
    toast('Skill node advanced', {
      description: `Completed "${title}"`,
    })
  }

  return (
    <GlassCard class={cn('flex flex-col overflow-hidden', props?.horizontal ? 'h-full max-h-full' : '')}>
      {/* Header + Underline Subject Track Tabs */}
      <div class="flex flex-col">
        <div class="flex flex-wrap items-end justify-between gap-3 px-5 sm:px-6 pt-5 pb-3.5">
          <div>
            <h3 class="font-heading text-[17px] font-semibold tracking-tight text-foreground leading-tight">
              Interactive Skill Tree
            </h3>
            <p class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-muted-foreground mt-1 tabular-nums">
              <span>
                <span class="text-foreground/90 font-medium">{masteredCount()}/{graph().nodes.length}</span> mastered
              </span>
              <span>{readyCount()} ready</span>
              <span>{subjectCompletionPct()}% track completion</span>
            </p>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            {/* Node Status Spotlight Filter */}
            <div
              class="inline-flex items-center gap-0.5 rounded-[10px] bg-[oklch(0.118_0_0)] border border-white/[0.08] p-0.5"
              role="group"
              aria-label="Filter skill nodes"
            >
              <For each={TREE_FILTERS}>
                {(item) => {
                  const active = () => statusFilter() === item.id
                  return (
                    <button
                      type="button"
                      aria-pressed={active() ? 'true' : 'false'}
                      onClick={() => {
                        playActionTick(app.soundEnabled)
                        setStatusFilter(item.id)
                      }}
                      class={cn(
                        'rounded-[8px] px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0',
                        active()
                          ? 'bg-white/[0.12] text-foreground ring-1 ring-inset ring-white/[0.14]'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {item.label}
                    </button>
                  )
                }}
              </For>
            </div>

            <button
              type="button"
              onClick={() => {
                playActionTick(app.soundEnabled)
                app.setTab('syllabus')
              }}
              class="flex items-center gap-1.5 rounded-[10px] btn-surface-cta px-3 py-1.5 text-[12px] font-medium whitespace-nowrap shrink-0"
            >
              <span>Full Syllabus</span>
            </button>
          </div>
        </div>

        {/* Architectural Underline Subject Track Tabs (Smooothy damped rail) */}
        <SmooothySlider
          ariaLabel="Subject skill tracks"
          showControls={false}
          showProgress={false}
          velocitySkew={false}
          itemGapClass="[&>*]:pr-1 [&>*:last-child]:pr-0"
          class="rounded-none border-y border-white/[0.08] bg-[oklch(0.145_0_0)]"
          trackClass="px-5 sm:px-6 items-center"
        >
          <div class="flex items-center shrink-0" role="tablist" aria-label="Subject skill tracks">
            <For each={subjects()}>
              {(sub) => {
                const Icon = untrack(() => SUBJECT_ICONS[sub.id] ?? BookOpen)
                const active = () => selectedSubject() === sub.id
                const pct = () => Math.round((derived.subjectProgress[sub.id] ?? 0) * 100)
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active() ? 'true' : 'false'}
                    onClick={() => pickSubject(sub.id)}
                    class={cn(
                      'relative flex items-center gap-2 px-3 py-2.5 text-[12.5px] transition-colors duration-150 whitespace-nowrap shrink-0',
                      active()
                        ? 'text-foreground font-semibold'
                        : 'text-muted-foreground font-medium hover:text-foreground/90',
                    )}
                  >
                    <Icon
                      class={cn('size-3.5 shrink-0', !active() && 'text-muted-foreground/75')}
                      style={active() ? 'color: var(--tint-signal)' : undefined}
                      aria-hidden="true"
                    />
                    <span>{sub.name}</span>
                    <span
                      class={cn(
                        'tabular-nums text-[11.5px]',
                        active() ? 'text-foreground/80' : 'text-muted-foreground/65',
                      )}
                    >
                      {pct()}%
                    </span>
                    <Show when={active()}>
                      <span
                        aria-hidden="true"
                        class="absolute inset-x-2 bottom-0 h-[1.5px] rounded-t-[1px]"
                        style="background: var(--tint-signal)"
                      />
                    </Show>
                  </button>
                )
              }}
            </For>
          </div>
        </SmooothySlider>
      </div>

      {/* Two-Zone Skill Graph + Integrated Hairline-Divided Node Inspector */}
      <div
        class={cn(
          'grid grid-cols-1 items-stretch',
          props?.horizontal ? 'lg:grid-cols-12 flex-1 min-h-0' : 'xl:grid-cols-12',
        )}
      >
        {/* Left/Main Zone: 4-Stage Branching Blueprint Canvas */}
        <div
          class={cn(
            'flex flex-col gap-3 p-4 sm:p-5 bg-[oklch(0.118_0_0)]',
            props?.horizontal ? 'lg:col-span-8 min-h-0 overflow-y-auto md:overflow-hidden scroll-thin' : 'xl:col-span-8',
          )}
        >
          {/* Stage Headers (Desktop 4-col — aligned directly over node edges) */}
          <div class="hidden md:flex items-center justify-between gap-2">
            <div class="grid grid-cols-4 flex-1">
              <For each={SKILL_STAGE_LABELS}>
                {(stage, idx) => {
                  const activeStage = () => focusedStage() === idx()
                  return (
                    <div class="px-[8%]">
                      <button
                        type="button"
                        onClick={() => toggleStageFocus(idx())}
                        aria-pressed={activeStage() ? 'true' : 'false'}
                        title={activeStage() ? 'Click to show all stages' : `Focus ${stage}`}
                        class={cn(
                          'w-full flex items-center gap-1.5 pb-1.5 border-b text-left transition-colors duration-150 whitespace-nowrap',
                          activeStage()
                            ? 'border-white/70 text-foreground'
                            : focusedStage() !== null
                              ? 'border-white/[0.05] text-muted-foreground/45 hover:text-foreground'
                              : 'border-white/[0.08] text-muted-foreground hover:text-foreground hover:border-white/20',
                        )}
                      >
                        <span class="text-[12px] font-medium truncate">{stage}</span>
                      </button>
                    </div>
                  )
                }}
              </For>
            </div>
            <Show when={hasActiveFilter()}>
              <button
                type="button"
                onClick={clearFilters}
                class="text-[12px] font-medium text-foreground underline underline-offset-4 whitespace-nowrap shrink-0 pr-1"
              >
                Reset
              </button>
            </Show>
          </div>

          {/* Desktop Branching Graph (4 columns x N rows with exact edge-to-edge SVG connectors) */}
          <div class="hidden md:block relative">
            <svg
              viewBox={`0 0 1000 ${rowCount() * ROW_H}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
            >
              <For each={graph().edges}>
                {(edge) => {
                  const isConnected = () => {
                    const spot = spotlightId()
                    return spot !== null && (edge.fromId === spot || edge.toId === spot)
                  }
                  const isFlowing = () => edge.unlocked && !edge.mastered
                  return (
                    <path
                      d={edgePath(edge.fromCol, edge.fromRow, edge.toCol, edge.toRow)}
                      fill="none"
                      vector-effect="non-scaling-stroke"
                      stroke-width={isConnected() ? 2 : edge.mastered ? 1.5 : edge.unlocked ? 1.25 : 1}
                      stroke-dasharray={
                        isFlowing() ? '4 4' : edge.unlocked ? undefined : '2.5 3.5'
                      }
                      class={cn(
                        'transition-[opacity,stroke-width] duration-150',
                        isFlowing() && 'skill-edge-flow',
                      )}
                      style={
                        isConnected()
                          ? edge.unlocked
                            ? 'stroke: var(--tint-signal); opacity: 0.92;'
                            : 'stroke: oklch(1 0 0 / 0.45);'
                          : edge.mastered
                            ? 'stroke: var(--tint-signal); opacity: 0.5;'
                            : edge.unlocked
                              ? 'stroke: var(--tint-signal); opacity: 0.28;'
                              : 'stroke: oklch(1 0 0 / 0.14);'
                      }
                    />
                  )
                }}
              </For>
            </svg>

            <div class="relative z-10 grid grid-cols-4" style={`grid-template-rows: repeat(${rowCount()}, minmax(0, 1fr));`}>
              <For each={graph().nodes} keyed={(n) => n.chapterId}>
                {(node) => {
                  const isSelected = () => selectedNode()?.chapterId === node().chapterId
                  const isHovered = () => hoveredChapterId() === node().chapterId
                  const isNeighbor = () => !isSelected() && connectedNodeIds().has(node().chapterId)
                  const matches = () => nodeMatchesFilter(node())
                  const meta = () => STATUS_META[node().status]
                  const hasIn = () => incomingIds().has(node().chapterId)
                  const hasOut = () => outgoingIds().has(node().chapterId)
                  const portLit = () => isSelected() || isHovered() || isNeighbor() || node().status === 'mastered'
                  return (
                    <div
                      class="px-[8%] py-2 flex items-stretch"
                      style={`grid-column: ${node().stageIndex + 1}; grid-row: ${node().laneIndex + 1};`}
                    >
                      <button
                        type="button"
                        onClick={() => pickNode(node())}
                        onMouseEnter={() => setHoveredChapterId(node().chapterId)}
                        onMouseLeave={() => setHoveredChapterId((prev) => (prev === node().chapterId ? null : prev))}
                        aria-pressed={isSelected() ? 'true' : 'false'}
                        class={cn(
                          'relative w-full min-h-[108px] rounded-[11px] p-2.5 sm:p-3 text-left flex flex-col justify-between gap-2 transition-all duration-150 active:scale-[0.985]',
                          isSelected()
                            ? 'text-foreground'
                            : isHovered() || isNeighbor()
                              ? 'bg-[oklch(0.185_0_0)] ring-1 ring-white/[0.2]'
                              : node().status === 'locked'
                                ? 'bg-[oklch(0.128_0_0)] ring-1 ring-white/[0.07] opacity-70 hover:opacity-95'
                                : node().status === 'mastered'
                                  ? 'bg-[oklch(0.145_0_0)] ring-1 ring-white/[0.14] hover:bg-[oklch(0.185_0_0)]'
                                  : 'bg-[oklch(0.145_0_0)] ring-1 ring-white/[0.09] hover:bg-[oklch(0.185_0_0)]',
                          !matches() && !isSelected() && 'opacity-25 hover:opacity-80',
                        )}
                        style={
                          isSelected()
                            ? 'background: oklch(0.185 0 0); box-shadow: 0 0 0 1.5px var(--tint-signal)'
                            : undefined
                        }
                      >
                        {/* Precision circular port anchors locked to exact SVG line endpoints */}
                        <Show when={hasIn()}>
                          <span
                            aria-hidden="true"
                            class={cn(
                              'pointer-events-none absolute -left-[3.5px] top-1/2 -translate-y-1/2 size-[6px] rounded-full border border-[oklch(0.118_0_0)]',
                              isSelected() ? 'scale-110' : portLit() ? 'bg-white/75' : 'bg-white/22',
                            )}
                            style={isSelected() ? 'background: var(--tint-signal)' : undefined}
                          />
                        </Show>
                        <Show when={hasOut()}>
                          <span
                            aria-hidden="true"
                            class={cn(
                              'pointer-events-none absolute -right-[3.5px] top-1/2 -translate-y-1/2 size-[6px] rounded-full border border-[oklch(0.118_0_0)]',
                              isSelected() ? 'scale-110' : portLit() ? 'bg-white/75' : 'bg-white/22',
                            )}
                            style={isSelected() ? 'background: var(--tint-signal)' : undefined}
                          />
                        </Show>

                        <div class="flex items-center justify-between gap-1 text-[11px]">
                          <span class="text-muted-foreground/80 tabular-nums">
                            Ch. {node().number}
                          </span>
                          <span
                            class={cn('font-medium whitespace-nowrap', meta().badgeClass)}
                            style={node().status === 'active' ? 'color: var(--tint-signal)' : undefined}
                          >
                            {meta().shortLabel}
                          </span>
                        </div>

                        <p class="text-[12.5px] font-semibold text-foreground leading-[1.28] line-clamp-2">
                          {node().title}
                        </p>

                        <div class="flex flex-col gap-1 pt-0.5">
                          <div class="h-[3px] w-full rounded-full bg-white/[0.09] overflow-hidden">
                            <div
                              class="h-full rounded-full transition-[width] duration-300"
                              style={`width: ${node().completionPct}%; background: var(--tint-signal)`}
                            ></div>
                          </div>
                          <div class="flex items-center justify-between text-[11px] text-muted-foreground/85 tabular-nums">
                            <span>
                              {node().completedVideos}/{node().totalVideos}
                            </span>
                            <span>+{node().xpReward} XP</span>
                          </div>
                        </div>
                      </button>
                    </div>
                  )
                }}
              </For>
            </div>
          </div>

          {/* Mobile / Tablet Responsive Stage List (< md) */}
          <div class="md:hidden flex flex-col gap-3">
            <For each={SKILL_STAGE_LABELS}>
              {(stage, idx) => {
                const stageNodes = () =>
                  graph().nodes.filter(
                    (n) => n.stageIndex === idx() && nodeMatchesFilter(n),
                  )
                return (
                  <Show when={stageNodes().length > 0}>
                    <div class="flex flex-col gap-2">
                      <p class="kicker">
                        {stage}
                      </p>
                      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <For each={stageNodes()} keyed={(n) => n.chapterId}>
                          {(node) => {
                            const isSelected = () => selectedNode()?.chapterId === node().chapterId
                            const meta = () => STATUS_META[node().status]
                            return (
                              <button
                                type="button"
                                onClick={() => pickNode(node())}
                                aria-pressed={isSelected() ? 'true' : 'false'}
                                class={cn(
                                  'rounded-[10px] p-3 text-left flex flex-col gap-2 transition-colors',
                                  isSelected()
                                    ? 'bg-[oklch(0.185_0_0)]'
                                    : node().status === 'locked'
                                      ? 'bg-[oklch(0.128_0_0)] ring-1 ring-white/[0.07] opacity-70'
                                      : 'bg-[oklch(0.145_0_0)] ring-1 ring-white/[0.09]',
                                )}
                                style={
                                  isSelected()
                                    ? 'box-shadow: 0 0 0 1.5px var(--tint-signal)'
                                    : undefined
                                }
                              >
                                <div class="flex items-center justify-between gap-2 text-[11.5px]">
                                  <span class="text-muted-foreground tabular-nums">
                                    Ch. {node().number}
                                  </span>
                                  <span class={cn('font-medium', meta().badgeClass)}>
                                    {meta().shortLabel}
                                  </span>
                                </div>
                                <p class="text-[13px] font-semibold text-foreground">{node().title}</p>
                                <div class="flex items-center justify-between text-[11.5px] text-muted-foreground tabular-nums">
                                  <span>
                                    {node().completedVideos}/{node().totalVideos} lessons
                                  </span>
                                  <span>{node().completionPct}%</span>
                                </div>
                              </button>
                            )
                          }}
                        </For>
                      </div>
                    </div>
                  </Show>
                )
              }}
            </For>
            <Show when={hasActiveFilter() && graph().nodes.every((n) => !nodeMatchesFilter(n))}>
              <div class="rounded-[10px] p-4 text-center flex flex-col items-center gap-2">
                <p class="text-[13px] text-muted-foreground">No chapters match this filter yet.</p>
                <button
                  type="button"
                  onClick={clearFilters}
                  class="rounded-[10px] btn-surface-cta px-3 py-1.5 text-[12px] font-medium"
                >
                  Show all chapters
                </button>
              </div>
            </Show>
          </div>
        </div>

        {/* Right Zone: Integrated Hairline-Divided Node Inspector (no nested elevated box) */}
        <div
          class={cn(
            'p-5 flex flex-col justify-between gap-4 border-t border-white/[0.08] bg-[oklch(0.145_0_0)]',
            props?.horizontal
              ? 'lg:col-span-4 lg:border-t-0 lg:border-l min-h-0 overflow-hidden'
              : 'xl:col-span-4 xl:border-t-0 xl:border-l',
          )}
        >
          <Show when={selectedNode()} keyed>
            {(node) => {
              const meta = () => STATUS_META[node.status]
              return (
                <>
                  <div class={cn('flex flex-col gap-3', props?.horizontal && 'min-h-0 flex-1 overflow-hidden')}>
                    <div class="flex items-center justify-between gap-2">
                      <span class="kicker">
                        {node.stageLabel}, Chapter {node.number}
                      </span>
                      <span
                        class={cn('text-[12px] font-medium', meta().badgeClass)}
                        style={node.status === 'active' ? 'color: var(--tint-signal)' : undefined}
                      >
                        {meta().label}
                      </span>
                    </div>

                    <div>
                      <h4 class="font-heading text-[19px] font-semibold tracking-tight leading-snug text-foreground">
                        {node.title}
                      </h4>
                      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground mt-1.5 tabular-nums">
                        <span>{node.durationMin}m</span>
                        <span class="text-foreground/85 font-medium">+{node.xpReward} XP</span>
                        <span>{node.completionPct}% complete</span>
                      </div>

                      <div class="h-1 w-full rounded-full bg-white/[0.09] overflow-hidden mt-3">
                        <div
                          class="h-full rounded-full transition-[width] duration-300"
                          style={`width: ${node.completionPct}%; background: var(--tint-signal)`}
                        ></div>
                      </div>
                    </div>

                    <Show when={node.prerequisiteTitles.length > 0}>
                      <div class="flex items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
                        <p class="truncate">
                          From: <span class="text-foreground/85">{node.prerequisiteTitles.join(' / ')}</span>
                        </p>
                        <Show when={node.status === 'locked' && node.prerequisiteIds[0]}>
                          {(prereqId) => (
                            <button
                              type="button"
                              onClick={() => jumpToChapter(prereqId())}
                              class="underline underline-offset-4 font-medium whitespace-nowrap shrink-0"
                              style="color: var(--tint-signal)"
                            >
                              Trace prereq
                            </button>
                          )}
                        </Show>
                      </div>
                    </Show>

                    {/* Lesson Checklist inside Selected Skill Node */}
                    <div
                      class={cn(
                        'flex flex-col gap-1 pt-3 border-t border-white/[0.08]',
                        props?.horizontal && 'min-h-0 flex-1 overflow-y-auto scroll-thin pr-0.5',
                      )}
                    >
                      <div class="flex items-center justify-between mb-1 shrink-0">
                        <p class="kicker">Node Lessons</p>
                        <span class="text-[11.5px] text-muted-foreground tabular-nums">
                          {node.completedVideos}/{node.totalVideos}
                        </span>
                      </div>
                      <div class="divide-y divide-white/[0.065]">
                        <For each={node.videos}>
                          {(v) => (
                            <div class="flex items-center gap-2.5 py-2 first:pt-1 last:pb-0.5 hover:bg-white/[0.035] rounded-[8px] px-2 -mx-2 transition-colors duration-150">
                              <button
                                type="button"
                                onClick={() => completeLessonQuick(v.id, v.title, v.completed)}
                                aria-label={
                                  v.completed
                                    ? `Watch ${v.title}`
                                    : `Mark ${v.title} complete`
                                }
                                title={v.completed ? 'Completed, click to watch' : 'Mark lesson complete (+XP)'}
                                class={cn(
                                  'grid place-items-center size-5 rounded-[7px] shrink-0 transition-all active:scale-90',
                                  !v.completed && 'bg-[oklch(0.118_0_0)] border border-white/[0.12] text-muted-foreground/70 hover:text-foreground hover:bg-white/[0.12]',
                                )}
                                style={
                                  v.completed
                                    ? 'background: var(--tint-signal); color: var(--tint-signal-foreground)'
                                    : undefined
                                }
                              >
                                <Check class="size-3" aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                onClick={() => watchInTheater(v.id)}
                                class="min-w-0 flex-1 text-left group"
                              >
                                <span
                                  class={cn(
                                    'block text-[12.5px] font-medium truncate transition-colors group-hover:text-foreground',
                                    v.completed ? 'text-muted-foreground line-through decoration-white/30' : 'text-foreground/92',
                                  )}
                                >
                                  {v.title}
                                </span>
                                <span class="block text-[11px] text-muted-foreground/80 truncate">
                                  {v.instructor}
                                </span>
                              </button>

                              <span class="text-[11.5px] text-muted-foreground/75 tabular-nums shrink-0">
                                {Math.round(v.durationSec / 60)}m
                              </span>

                              <button
                                type="button"
                                onClick={() => watchInTheater(v.id)}
                                aria-label={`Play ${v.title}`}
                                class="grid place-items-center size-6 rounded-[8px] text-muted-foreground hover:text-foreground hover:bg-white/[0.08] transition-colors shrink-0"
                              >
                                <Play class="size-3 fill-current" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </For>
                      </div>
                    </div>
                  </div>

                  <Show
                    when={node.status === 'locked' && node.prerequisiteIds[0]}
                    fallback={
                      <button
                        type="button"
                        onClick={() => void openInLearning(node.nextVideoId)}
                        class="w-full flex items-center justify-center gap-2 rounded-[10px] px-4 py-2.5 text-[13px] font-semibold btn-tint-solid whitespace-nowrap"
                      >
                        <span>
                          {node.status === 'mastered'
                            ? 'Review in Learning'
                            : node.status === 'active'
                              ? 'Continue Lesson'
                              : 'Start Chapter Node'}
                        </span>
                        <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
                      </button>
                    }
                  >
                    {(prereqId) => (
                      <button
                        type="button"
                        onClick={() => jumpToChapter(prereqId())}
                        class="w-full flex items-center justify-center gap-2 rounded-[10px] btn-instrument px-4 py-2.5 text-[13px] font-semibold whitespace-nowrap"
                      >
                        <span>Unlock via {node.prerequisiteTitles[0] ?? 'Prerequisite'}</span>
                        <ArrowRight class="size-4 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </Show>
                </>
              )
            }}
          </Show>
        </div>
      </div>
    </GlassCard>
  )
}
