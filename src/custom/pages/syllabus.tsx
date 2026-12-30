// ============================================================================
// /syllabus — the Syllabus Tracker (Phase D, rebuild #3 per the user's order).
// Ported faithfully from src/lib/_legacy/pages/syllabus.svelte. Spec:
// CONTRACT.md + UI-BRIEF.md.
// ============================================================================
// KEPT FROM LEGACY: per-subject pills with icons, chapter accordion with
// per-chapter ProgressRing, lecture rows (done / in-progress % / todo
// states) that open the theater, Task 43 search (chapter-title hits stay
// collapsed; lecture/instructor hits force the chapter open and filter its
// lectures), overall ProgressRing + done/total, CSV export.
// PORT-NOTE: svelte-sonner's toast.success → toast(msg, { description }).
import { toast } from '@/lib/toast'
import { playActionTick } from '@/lib/sound'
import { Atom, FlaskConical, Sigma, Dna, Cpu, BookOpen, ChevronDown, Check, Play, PlayCircle, Download, Plus, X } from '@/components/icons'
import { For, Show, createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { GlassCard, ProgressRing, SearchInput } from '@/components/ui'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import { openLectureInline } from '@/services/learning/open-lecture'
import type { Chapter, SubjectId } from '@/data/content/content-types'
import { cn } from '@/lib/utils'
import type { IconComponent } from '@/lib/icon-type'

export default function SyllabusPage(): JSX.Element {
        const ICONS: Record<string, IconComponent> = { Atom, FlaskConical, Sigma, Dna, Cpu, BookOpen }

        const [subject, setSubject] = createSignal<SubjectId>(untrack(() => app.subjects[0]?.id ?? 'physics'))
        const [openChapter, setOpenChapter] = createSignal<string | null>(null)

        createEffect(
                () => app.subjects,
                (list) => {
                        const current = untrack(() => subject())
                        if (list.length > 0 && !list.some((s) => s.id === current)) {
                                setSubject(list[0]!.id)
                                setOpenChapter(null)
                        }
                },
        )
        // Inline curriculum builder (add subjects, custom topics, and chapters right on /syllabus)
        const [editorOpen, setEditorOpen] = createSignal(false)
        const [inlineChapterOpen, setInlineChapterOpen] = createSignal(false)
        const [newSubjectName, setNewSubjectName] = createSignal('')
        const [newSubjectTopics, setNewSubjectTopics] = createSignal('')
        const [newChapterTitle, setNewChapterTitle] = createSignal('')

        let subjectInputRef: HTMLInputElement | undefined
        let inlineChapterInputRef: HTMLInputElement | undefined

        const showEditor = createMemo(
                () => editorOpen() || (!app.onboardingDone && app.onboardingActive && app.onboardingStep === 1),
        )

        function openSubjectAdder() {
                setEditorOpen(true)
                queueMicrotask(() => {
                        subjectInputRef?.focus()
                        subjectInputRef?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                })
        }

        function openInlineChapterAdder() {
                setInlineChapterOpen(true)
                queueMicrotask(() => {
                        inlineChapterInputRef?.focus()
                        inlineChapterInputRef?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                })
        }

        function handleAddSubject() {
                const name = newSubjectName().trim()
                if (!name) return
                const topics = newSubjectTopics()
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean)
                const created = appStore.getState().addCustomSubjectToCatalog(name, topics)
                if (created) {
                        setSubject(created.id)
                        setOpenChapter(null)
                        setNewSubjectName('')
                        setNewSubjectTopics('')
                        toast('Subject added', { description: `${created.name} added to your syllabus and skill tree.` })
                }
        }

        function handleAddChapter() {
                const title = newChapterTitle().trim()
                if (!title) return
                const activeSub = subject()
                const alreadyExists = appStore
                        .getState()
                        .chapters.some((c) => c.subjectId === activeSub && c.title.toLowerCase() === title.toLowerCase())
                if (alreadyExists) {
                        toast('Chapter already exists', {
                                description: `"${title}" is already in ${app.subjects.find((s) => s.id === activeSub)?.name ?? 'this subject'}.`,
                        })
                        return
                }
                appStore.getState().addChapterToSubject(activeSub, title)
                setNewChapterTitle('')
                setInlineChapterOpen(false)
                toast('Chapter added', { description: `"${title}" added to ${app.subjects.find((s) => s.id === activeSub)?.name ?? 'subject'}.` })
        }

        function handleRemoveSubject(id: SubjectId, name: string) {
                if (app.subjects.length <= 1) return
                appStore.getState().removeSubjectFromCatalog(id)
                toast('Subject removed', { description: `${name} removed from active syllabus.` })
        }

        // Syllabus search (Task 43): filters the chapter accordion of the active
        // subject; chapters that matched only via lecture titles auto-expand and
        // show just the matching lectures. Chapter-title matches stay collapsed.
        const [query, setQuery] = createSignal('')

        const subjectChapters = createMemo(() => app.chapters.filter((c) => c.subjectId === subject()))

        const lectureHit = (videoTitle: string, instructor: string, q: string) =>
                videoTitle.toLowerCase().includes(q) || instructor.toLowerCase().includes(q)

        const searching = createMemo(() => query().trim().length > 0)
        const q = createMemo(() => query().trim().toLowerCase())

        // Visible chapters while searching: chapter-title hits OR any lecture hit
        const visibleChapters = createMemo(() => {
                if (!searching()) return subjectChapters()
                return subjectChapters().filter(
                        (c) =>
                                c.title.toLowerCase().includes(q()) ||
                                app.videos.some((v) => v.chapterId === c.id && lectureHit(v.title, v.instructor, q()))
                )
        })

        // Lectures to render inside a chapter row while searching
        function lecturesFor(chapterId: string, chapterTitle: string) {
                const vids = app.videos.filter((v) => v.chapterId === chapterId)
                if (!searching()) return vids
                if (chapterTitle.toLowerCase().includes(q())) return vids // chapter-level hit → keep the full list
                return vids.filter((v) => lectureHit(v.title, v.instructor, q()))
        }

        // A chapter row is force-opened while searching when the hit came from
        // its lectures (the user needs to SEE them); pure title hits stay closed.
        function autoOpen(chapterId: string, chapterTitle: string) {
                if (!searching()) return openChapter() === chapterId
                if (chapterTitle.toLowerCase().includes(q())) return openChapter() === chapterId
                return app.videos.some((v) => v.chapterId === chapterId && lectureHit(v.title, v.instructor, q()))
        }

        function chapterStats(cid: string) {
                const vids = app.videos.filter((v) => v.chapterId === cid)
                const done = vids.filter((v) => app.videoProgress[v.id]?.completed).length
                return { total: vids.length, done, pct: vids.length ? done / vids.length : 0 }
        }

        const overall = createMemo(() => {
                const vids = app.videos.filter((v) => v.subjectId === subject())
                const done = vids.filter((v) => app.videoProgress[v.id]?.completed).length
                return { total: vids.length, done, pct: vids.length ? done / vids.length : 0 }
        })
        const activeSubject = createMemo(() => app.subjects.find((s) => s.id === subject()))
        const activeColor = createMemo(() => activeSubject()?.color ?? 'var(--tint-signal)')

        // Export the active subject's chapter-by-chapter progress as CSV
        function exportCsv() {
                const sub = app.subjects.find((s) => s.id === subject())
                const rows = [
                        ['Chapter', 'Title', 'Topics Done', 'Topics Total', 'Completion %', 'Duration (min)'],
                        ...subjectChapters().map((c) => {
                                const st = chapterStats(c.id)
                                return [String(c.number), c.title, String(st.done), String(st.total), `${Math.round(st.pct * 100)}%`, String(c.durationMin)]
                        }),
                        [],
                        ['TOTAL', sub?.name ?? subject(), String(overall().done), String(overall().total), `${Math.round(overall().pct * 100)}%`, ''],
                ]
                const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url
                a.download = `${subject()}-syllabus-progress.csv`
                a.click()
                URL.revokeObjectURL(url)
                toast('Syllabus exported', { description: `${sub?.name} progress saved as CSV.` })
        }

        function checkOffVideo(videoId: string, title: string, e: MouseEvent) {
                e.stopPropagation()
                const already = Boolean(appStore.getState().videoProgress[videoId]?.completed)
                if (already) {
                        playActionTick(app.soundEnabled)
                        openLectureInline(videoId)
                        return
                }
                appStore.getState().markVideoComplete(videoId)
                toast('Lesson checked off', { description: `Completed "${title}"` })
        }

        function checkOffChapter(chapterId: string, title: string, e: MouseEvent) {
                e.stopPropagation()
                const pending = app.videos.filter(
                        (v) => v.chapterId === chapterId && !app.videoProgress[v.id]?.completed,
                )
                if (pending.length === 0) return
                for (const v of pending) {
                        appStore.getState().markVideoComplete(v.id)
                }
                toast('Chapter completed', {
                        description: `${pending.length} lesson${pending.length === 1 ? '' : 's'} checked off in "${title}"`,
                })
        }

        // PORT-NOTE: the {#each} row's {@const st / open / vids} deriveds become a
        // local component with thunks so they stay reactive (search + accordion).
        function ChapterRow(props: { c: Chapter }): JSX.Element {
                const st = () => chapterStats(props.c.id)
                const open = () => autoOpen(props.c.id, props.c.title)
                const vids = () => lecturesFor(props.c.id, props.c.title)

                return (
                        <div>
                                <div class="flex items-center gap-2 pr-4 hover:bg-white/[0.022] transition-colors">
                                        <button
                                                type="button"
                                                onClick={() => {
                                                        playActionTick(app.soundEnabled)
                                                        setOpenChapter((oc) => (oc === props.c.id ? null : props.c.id))
                                                }}
                                                class="flex-1 min-w-0 flex items-center gap-3.5 px-4 py-3 max-lg:min-h-[56px] text-left"
                                                aria-expanded={open() ? 'true' : 'false'}
                                        >
                                                <span class="w-6 shrink-0 text-[12px] font-medium tabular-nums text-muted-foreground/70">
                                                        {props.c.number}.
                                                </span>
                                                <ProgressRing value={st().pct} size={34} stroke={3} strokeColor={st().pct === 1 ? 'var(--tint-signal)' : activeColor()}>
                                                        <Show when={st().pct === 1} fallback={<span class="text-[10px] font-medium tabular-nums text-muted-foreground">{Math.round(st().pct * 100)}</span>}>
                                                                <Check class="size-3.5 text-foreground" />
                                                        </Show>
                                                </ProgressRing>
                                                <div class="min-w-0 flex-1">
                                                        <p class="font-heading text-[14px] font-semibold tracking-tight truncate">{props.c.title}</p>
                                                        <div class="mt-1 flex items-center gap-2.5">
                                                                <span class="hidden sm:block h-[3px] w-16 shrink-0 rounded-full bg-white/[0.08] overflow-hidden" aria-hidden="true">
                                                                        <span
                                                                                class="block h-full bg-foreground/80 transition-[width] duration-300"
                                                                                style={`width: ${Math.round(st().pct * 100)}%`}
                                                                        />
                                                                </span>
                                                                <p class="text-[11.5px] text-muted-foreground flex items-center gap-1.5 tabular-nums truncate">
                                                                        <span>{searching() ? `${vids().length} matching` : `${st().done}/${st().total} topics`}</span>
                                                                        <span aria-hidden="true" class="text-white/20">·</span>
                                                                        <span>{props.c.durationMin}m</span>
                                                                </p>
                                                        </div>
                                                </div>
                                        </button>

                                        <Show when={st().total > 0 && st().done < st().total}>
                                                <button
                                                        type="button"
                                                        onClick={(e) => checkOffChapter(props.c.id, props.c.title, e)}
                                                        title={`Mark all remaining lessons in ${props.c.title} complete`}
                                                        class="hidden sm:inline-flex items-center gap-1 rounded-[10px] btn-surface-cta px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0"
                                                >
                                                        <Check class="size-3 text-foreground/85" aria-hidden="true" />
                                                        <span>Check chapter</span>
                                                </button>
                                        </Show>

                                        <button
                                                type="button"
                                                tabindex={-1}
                                                aria-hidden="true"
                                                onClick={() => {
                                                        playActionTick(app.soundEnabled)
                                                        setOpenChapter((oc) => (oc === props.c.id ? null : props.c.id))
                                                }}
                                                class="grid place-items-center size-7 rounded-[8px] text-muted-foreground/75 hover:text-foreground transition-colors shrink-0"
                                        >
                                                <ChevronDown class={cn('size-4 transition-transform duration-150', open() && 'rotate-180')} />
                                        </button>
                                </div>
                                <Show when={open()}>
                                        <div class="border-t border-white/[0.08] bg-white/[0.015] divide-y divide-white/[0.07]">
                                                <For each={vids()}>
                                                        {(v) => {
                                                                const p = () => app.videoProgress[v.id]
                                                                return (
                                                                        <div class="flex items-center gap-3 pl-4 sm:pl-[54px] pr-4 py-2.5 max-lg:min-h-[48px] hover:bg-white/[0.03] transition-colors">
                                                                                <button
                                                                                        type="button"
                                                                                        onClick={(e) => checkOffVideo(v.id, v.title, e)}
                                                                                        aria-label={p()?.completed ? `Watch ${v.title}` : `Mark ${v.title} complete (+XP)`}
                                                                                        title={p()?.completed ? 'Completed — click to watch' : 'Check off lesson (+XP)'}
                                                                                        class={cn(
                                                                                                'grid place-items-center size-5 max-lg:size-6 rounded-[7px] shrink-0 transition-transform active:scale-90',
                                                                                                p()?.completed
                                                                                                        ? 'bg-[var(--tint-signal)] text-[var(--tint-signal-foreground)] ring-1 ring-inset ring-[var(--tint-signal)]'
                                                                                                        : 'bg-white/[0.04] ring-1 ring-inset ring-white/[0.16] text-muted-foreground hover:bg-white/[0.12] hover:text-foreground',
                                                                                        )}
                                                                                >
                                                                                        <Check class="size-3 max-lg:size-3.5" aria-hidden="true" />
                                                                                </button>

                                                                                <button
                                                                                        type="button"
                                                                                        onClick={() => openLectureInline(v.id)}
                                                                                        class="flex-1 min-w-0 flex items-center gap-2.5 text-left group"
                                                                                >
                                                                                        <span class={cn('text-[13.5px] flex-1 min-w-0 truncate transition-colors', p()?.completed ? 'text-muted-foreground line-through' : 'text-foreground/95 group-hover:text-white')}>
                                                                                                {v.title}
                                                                                        </span>
                                                                                        <Show when={p() && p()!.fraction > 0 && !p()?.completed}>
                                                                                                <span class="flex items-center gap-1 text-[11.5px] text-foreground/85 tabular-nums shrink-0">
                                                                                                        <PlayCircle class="size-3" aria-hidden="true" />
                                                                                                        {Math.round(p()!.fraction * 100)}%
                                                                                                </span>
                                                                                        </Show>
                                                                                        <span class="hidden sm:inline text-[12px] text-muted-foreground shrink-0">{v.instructor}</span>
                                                                                        <Play class="size-3 text-muted-foreground/60 group-hover:text-foreground shrink-0" aria-hidden="true" />
                                                                                </button>
                                                                        </div>
                                                                )
                                                        }}
                                                </For>
                                        </div>
                                </Show>
                        </div>
                )
        }

        return (
                <>
                        <h1 class="sr-only">Syllabus Tracker</h1>

                        <div class="h-full flex flex-col gap-4">
                                {/* Mobile-only (< lg): Obsidian Cockpit subject progress instrument */}
                                <div class="lg:hidden cockpit-hero rounded-[24px] p-5 flex flex-col gap-4">
                                        <div class="flex items-center justify-between gap-4">
                                                <div class="min-w-0 flex-1">
                                                        <p class="text-[12px] font-medium text-muted-foreground">Curriculum</p>
                                                        <h2 class="font-heading text-[21px] font-bold tracking-[-0.025em] leading-tight truncate mt-0.5">
                                                                {activeSubject()?.name ?? 'Syllabus'}
                                                        </h2>
                                                        <p class="text-[12.5px] text-muted-foreground tabular-nums mt-1.5">
                                                                <span class="text-foreground font-semibold">{overall().done}</span>/{overall().total} topics · {subjectChapters().length} {subjectChapters().length === 1 ? 'chapter' : 'chapters'}
                                                        </p>
                                                </div>
                                                <div class="relative size-[74px] shrink-0 grid place-items-center" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(overall().pct * 100)} aria-label="Subject completion">
                                                        <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                                                                <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.5" stroke-dasharray="1.5 6.5" />
                                                                <circle cx="50" cy="50" r="37" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="6.5" />
                                                                <circle
                                                                        cx="50"
                                                                        cy="50"
                                                                        r="37"
                                                                        fill="none"
                                                                        stroke="var(--tint-signal)"
                                                                        stroke-width="6.5"
                                                                        stroke-linecap="round"
                                                                        stroke-dasharray="232.48"
                                                                        stroke-dashoffset={String(232.48 * (1 - overall().pct))}
                                                                        class="transition-[stroke-dashoffset] duration-500 ease-out"
                                                                />
                                                        </svg>
                                                        <span class="font-heading text-[16px] font-bold leading-none tabular-nums text-[var(--tint-signal)] absolute">
                                                                {Math.round(overall().pct * 100)}%
                                                        </span>
                                                </div>
                                        </div>

                                        <div class="flex items-center gap-2">
                                                <button
                                                        type="button"
                                                        onClick={() => setEditorOpen(!editorOpen())}
                                                        class={cn(
                                                                'flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold transition-all active:scale-[0.97]',
                                                                showEditor() ? 'btn-tint-solid' : 'bg-white/[0.08] border border-white/[0.11] text-foreground',
                                                        )}
                                                >
                                                        <Plus class="size-3.5" aria-hidden="true" />
                                                        <span>{showEditor() ? 'Done' : 'Manage'}</span>
                                                </button>
                                                <button
                                                        type="button"
                                                        onClick={exportCsv}
                                                        class="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-full bg-white/[0.06] border border-white/[0.09] px-4 text-[12.5px] font-medium text-foreground/90 active:scale-[0.97]"
                                                        aria-label={`Export ${subject()} progress as CSV`}
                                                >
                                                        <Download class="size-3.5" /> CSV
                                                </button>
                                        </div>
                                </div>

                                {/* Desktop Obsidian Cockpit header */}
                                <div class="hidden lg:flex items-center justify-between flex-wrap gap-4 cockpit-hero rounded-[24px] p-5">
                                        <div class="flex items-center gap-4 min-w-0">
                                                <ProgressRing value={overall().pct} size={58} stroke={4.5} strokeColor={overall().pct === 1 ? 'var(--tint-signal)' : activeColor()}>
                                                        <span class="text-[13px] font-semibold tabular-nums">{Math.round(overall().pct * 100)}%</span>
                                                </ProgressRing>
                                                <div class="min-w-0">
                                                        <p class="kicker">Curriculum</p>
                                                        <h2 class="font-heading text-[22px] font-bold tracking-[-0.025em] leading-tight truncate">
                                                                {activeSubject()?.name ?? 'Syllabus'}
                                                        </h2>
                                                        <p class="text-[12.5px] text-muted-foreground tabular-nums mt-0.5">
                                                                {overall().done}/{overall().total} topics done · {subjectChapters().length} {subjectChapters().length === 1 ? 'chapter' : 'chapters'}
                                                        </p>
                                                </div>
                                        </div>

                                        <div class="flex items-center gap-2.5 ml-auto">
                                                <button
                                                        type="button"
                                                        onClick={() => setEditorOpen(!editorOpen())}
                                                        class={cn(
                                                                'min-h-[40px] flex items-center gap-1.5 rounded-full px-4 text-[12.5px] font-medium transition-all active:scale-[0.97]',
                                                                showEditor()
                                                                        ? 'btn-tint-solid'
                                                                        : 'bg-white/[0.08] border border-white/[0.11] text-foreground hover:bg-white/[0.13]',
                                                        )}
                                                >
                                                        <Plus class="size-3.5" aria-hidden="true" />
                                                        <span>{showEditor() ? 'Hide builder' : 'Manage subjects'}</span>
                                                </button>
                                                <button
                                                        onClick={exportCsv}
                                                        class="min-h-[40px] flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/[0.09] hover:bg-white/[0.12] text-foreground/90 px-4 text-[12.5px] font-medium transition-all active:scale-[0.97]"
                                                        aria-label={`Export ${subject()} progress as CSV`}
                                                >
                                                        <Download class="size-3.5" /> Export CSV
                                                </button>
                                        </div>
                                </div>

                                <Show when={showEditor()}>
                                        <GlassCard data-guide="syllabus-editor" class="p-4 flex flex-col gap-3">
                                                <div class="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                                                        <label class="md:col-span-4 block">
                                                                <span class="block text-[12px] font-medium text-muted-foreground mb-1">
                                                                        New subject name
                                                                </span>
                                                                <input
                                                                        ref={(el) => { subjectInputRef = el }}
                                                                        value={newSubjectName()}
                                                                        onInput={(e) => setNewSubjectName(e.currentTarget.value)}
                                                                        onKeyDown={(e) => {
                                                                                if (e.isComposing || e.keyCode === 229) return
                                                                                if (e.key === 'Enter') {
                                                                                        e.preventDefault()
                                                                                        handleAddSubject()
                                                                                }
                                                                        }}
                                                                        placeholder="e.g. Organic Chemistry, Macroeconomics"
                                                                        class="w-full rounded-[10px] border border-border bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/25 placeholder:text-muted-foreground/50"
                                                                />
                                                        </label>
                                                        <label class="md:col-span-6 block">
                                                                <span class="block text-[12px] font-medium text-muted-foreground mb-1">
                                                                        Chapters / topics (optional, comma-separated)
                                                                </span>
                                                                <input
                                                                        value={newSubjectTopics()}
                                                                        onInput={(e) => setNewSubjectTopics(e.currentTarget.value)}
                                                                        onKeyDown={(e) => {
                                                                                if (e.isComposing || e.keyCode === 229) return
                                                                                if (e.key === 'Enter') {
                                                                                        e.preventDefault()
                                                                                        handleAddSubject()
                                                                                }
                                                                        }}
                                                                        placeholder="Leave blank or list topics separated by commas"
                                                                        class="w-full rounded-[10px] border border-border bg-white/5 px-3 py-2 text-sm outline-none focus:border-white/25 placeholder:text-muted-foreground/50"
                                                                />
                                                        </label>
                                                        <div class="md:col-span-2 flex justify-end">
                                                                <button
                                                                        type="button"
                                                                        onClick={handleAddSubject}
                                                                        disabled={!newSubjectName().trim()}
                                                                        class="w-full flex items-center justify-center gap-1.5 rounded-[10px] btn-tint-solid px-3.5 py-2 text-xs font-medium disabled:opacity-40"
                                                                >
                                                                        <Plus class="size-3.5" aria-hidden="true" />
                                                                        <span>Add subject</span>
                                                                </button>
                                                        </div>
                                                </div>

                                                <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                                                        <input
                                                                value={newChapterTitle()}
                                                                onInput={(e) => setNewChapterTitle(e.currentTarget.value)}
                                                                onKeyDown={(e) => {
                                                                        if (e.isComposing || e.keyCode === 229) return
                                                                        if (e.key === 'Enter') {
                                                                                e.preventDefault()
                                                                                handleAddChapter()
                                                                        }
                                                                }}
                                                                placeholder={`Add another chapter to ${app.subjects.find((s) => s.id === subject())?.name ?? 'this subject'}…`}
                                                                class="flex-1 min-w-[200px] rounded-[10px] border border-border bg-white/5 px-3 py-1.5 text-xs sm:text-sm outline-none focus:border-white/25 placeholder:text-muted-foreground/50"
                                                        />
                                                        <button
                                                                type="button"
                                                                onClick={handleAddChapter}
                                                                disabled={!newChapterTitle().trim()}
                                                                class="rounded-[10px] bg-white/[0.08] hover:bg-white/[0.15] border border-border px-3 py-1.5 text-xs font-medium disabled:opacity-40 transition-colors"
                                                        >
                                                                Add chapter
                                                        </button>
                                                </div>
                                        </GlassCard>
                                </Show>

                                <div class="flex items-end gap-3 flex-wrap justify-between border-b border-white/[0.08]">
                                        <div class="flex items-center gap-1 overflow-x-auto scroll-none -mb-px max-w-full">
                                                <For each={app.subjects}>
                                                        {(s) => {
                                                                const Icon = untrack(() => ICONS[s.icon] ?? BookOpen)
                                                                const active = () => subject() === s.id
                                                                return (
                                                                        <div
                                                                                class={cn(
                                                                                        'relative inline-flex items-center shrink-0 transition-colors',
                                                                                        active() ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                                                                                )}
                                                                        >
                                                                                <button
                                                                                        onClick={() => { playActionTick(app.soundEnabled); setSubject(s.id); setOpenChapter(null) }}
                                                                                        class={cn('flex items-center gap-1.5 px-3 pb-2.5 pt-1 max-lg:min-h-[44px] text-[13px] whitespace-nowrap', active() ? 'font-semibold' : 'font-medium')}
                                                                                        aria-pressed={active() ? 'true' : 'false'}
                                                                                >
                                                                                        {Icon && <Icon class="size-3.5" style={active() ? `color: ${s.color}` : undefined} />} {s.name}
                                                                                </button>
                                                                                <Show when={showEditor() && app.subjects.length > 1}>
                                                                                        <button
                                                                                                type="button"
                                                                                                onClick={() => handleRemoveSubject(s.id, s.name)}
                                                                                                aria-label={`Remove ${s.name}`}
                                                                                                title={`Remove ${s.name}`}
                                                                                                class="pr-2 -ml-1 pb-2.5 pt-1 opacity-70 hover:opacity-100 transition-opacity"
                                                                                        >
                                                                                                <X class="size-3" aria-hidden="true" />
                                                                                        </button>
                                                                                </Show>
                                                                                <Show when={active()}>
                                                                                        <span class="absolute left-2 right-2 bottom-0 h-[1.5px] rounded-full bg-[var(--tint-signal)]" aria-hidden="true" />
                                                                                </Show>
                                                                        </div>
                                                                )
                                                        }}
                                                </For>
                                                <button
                                                        type="button"
                                                        onClick={() => {
                                                                if (showEditor()) {
                                                                        setEditorOpen(false)
                                                                } else {
                                                                        openSubjectAdder()
                                                                }
                                                        }}
                                                        class="inline-flex items-center gap-1 px-2.5 pb-2.5 pt-1 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap shrink-0"
                                                >
                                                        <Plus class="size-3" aria-hidden="true" />
                                                        <span>Add subject</span>
                                                </button>
                                        </div>
                                        <SearchInput value={query()} onInput={setQuery} placeholder={`Search ${activeSubject()?.name ?? ''} syllabus…`} class="w-full sm:w-60 mb-2" />
                                </div>

                                <GlassCard class="flex-1 min-h-0 flex flex-col overflow-hidden max-lg:rounded-[16px]">
                                        <div class="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.08] bg-white/[0.014] shrink-0">
                                                <p class="kicker tabular-nums">
                                                        {activeSubject()?.name ?? 'Subject'} · {searching() ? `${visibleChapters().length} of ${subjectChapters().length}` : subjectChapters().length} {subjectChapters().length === 1 ? 'chapter' : 'chapters'}
                                                </p>
                                                <button
                                                        type="button"
                                                        onClick={() => {
                                                                if (inlineChapterOpen()) {
                                                                        setInlineChapterOpen(false)
                                                                } else {
                                                                        openInlineChapterAdder()
                                                                }
                                                        }}
                                                        class="inline-flex items-center gap-1.5 rounded-[10px] btn-surface-cta px-2.5 py-1 text-[12px] font-medium whitespace-nowrap shrink-0"
                                                >
                                                        <Plus class="size-3.5" aria-hidden="true" />
                                                        <span>{inlineChapterOpen() ? 'Cancel' : 'Add chapter'}</span>
                                                </button>
                                        </div>

                                        <Show when={inlineChapterOpen()}>
                                                <div class="flex flex-wrap items-center gap-2 border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 shrink-0">
                                                        <input
                                                                ref={(el) => { inlineChapterInputRef = el }}
                                                                value={newChapterTitle()}
                                                                onInput={(e) => setNewChapterTitle(e.currentTarget.value)}
                                                                onKeyDown={(e) => {
                                                                        if (e.isComposing || e.keyCode === 229) return
                                                                        if (e.key === 'Enter') {
                                                                                e.preventDefault()
                                                                                handleAddChapter()
                                                                        } else if (e.key === 'Escape') {
                                                                                setInlineChapterOpen(false)
                                                                        }
                                                                }}
                                                                placeholder={`New chapter title for ${activeSubject()?.name ?? 'this subject'}…`}
                                                                class="flex-1 min-w-[200px] rounded-[10px] border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs sm:text-sm outline-none focus:border-white/30 placeholder:text-muted-foreground/55"
                                                        />
                                                        <button
                                                                type="button"
                                                                onClick={handleAddChapter}
                                                                disabled={!newChapterTitle().trim()}
                                                                class="inline-flex items-center gap-1.5 rounded-[10px] btn-tint-solid px-3 py-1.5 text-xs font-medium disabled:opacity-40 whitespace-nowrap shrink-0"
                                                        >
                                                                <Plus class="size-3.5" aria-hidden="true" />
                                                                <span>Save chapter</span>
                                                        </button>
                                                </div>
                                        </Show>

                                        <div class="flex-1 min-h-0 overflow-y-auto scroll-area">
                                                <Show
                                                        when={searching() && visibleChapters().length === 0}
                                                        fallback={
                                                                <div class="divide-y divide-white/[0.065]">
                                                                        <For each={visibleChapters()}>
                                                                                {(c) => <ChapterRow c={c} />}
                                                                        </For>
                                                                </div>
                                                        }
                                                >
                                                        <div class="py-12 text-center">
                                                                <p class="text-sm text-muted-foreground">No chapters match “{query().trim()}” in this subject.</p>
                                                                <p class="text-[12px] text-muted-foreground/70 mt-1">Try another subject, or a lecture / instructor name.</p>
                                                        </div>
                                                </Show>
                                        </div>
                                </GlassCard>
                                        </div>
                                </>
                        )
                }
