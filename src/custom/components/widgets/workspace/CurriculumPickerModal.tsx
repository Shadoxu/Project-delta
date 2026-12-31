// CurriculumPickerModal — monochrome white-on-obsidian bottom sheet (mobile)
// and centered dialog (desktop) allowing learners on ANY curriculum (NEET, BSc,
// MSc, JEE, University, UPSC, Law, Finance, Tech Certs, Languages, or Custom)
// to switch exam tracks, toggle subjects, or add custom subjects & names.

import { For, Show, createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Check, Plus, X } from '@/components/icons'
import { app } from '@/state/store.solid'
import { appStore } from '@/state/store'
import {
  EXAM_PRESETS,
  SUBJECT_LIBRARY,
  createCustomSubject,
  getMarkingSchemeForExam,
  isAcademicCurriculum,
  resolveSubjectsFromIds,
  slugifySubjectId,
  type ExamPreset,
  type SubjectCategory,
} from '@/data/content/curriculum'
import type { Subject } from '@/data/content/content-types'
import { toast } from '@/lib/toast'
import { playActionTick } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { closeCurriculumPicker, isCurriculumPickerOpen } from './curriculum-modal.solid'

const CATEGORIES: SubjectCategory[] = [
  'STEM',
  'Medicine & Health',
  'Tech & Data',
  'Business & Law',
  'Humanities',
  'Languages & Skills',
]

export default function CurriculumPickerModal(): JSX.Element {
  const [selectedPresetId, setSelectedPresetId] = createSignal<string>('bsc')
  const [examName, setExamName] = createSignal('')
  const [pickedSubjects, setPickedSubjects] = createSignal<Subject[]>([])
  const [customSubjectInput, setCustomSubjectInput] = createSignal('')
  const [step, setStep] = createSignal<'track' | 'subjects'>('track')
  const [activeCategory, setActiveCategory] = createSignal<SubjectCategory | 'All'>('All')

  // Sync draft state from the current workspace every time the picker opens.
  createEffect(
    () => isCurriculumPickerOpen(),
    (isOpen) => {
      if (!isOpen) return
      const state = untrack(() => ({
        examName: app.profile.examName.trim(),
        subjects: app.subjects.map((s) => ({ id: s.id, name: s.name, icon: s.icon, color: s.color, ...(s.topics ? { topics: [...s.topics] } : {}) })),
      }))
      const matched = EXAM_PRESETS.find(
        (p) => p.id !== 'custom' && p.name.toLowerCase() === state.examName.toLowerCase(),
      )
      setSelectedPresetId(matched ? matched.id : state.examName ? 'custom' : '')
      setExamName(state.examName || '')
      setPickedSubjects(state.subjects)
      setCustomSubjectInput('')
      setStep('track')
      setActiveCategory('All')

      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') closeCurriculumPicker()
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    },
  )

  const selectedIds = createMemo(() => new Set(pickedSubjects().map((s) => s.id)))
  const previewScheme = createMemo(() => getMarkingSchemeForExam(examName() || selectedPresetId()))
  const previewAcademic = createMemo(() => isAcademicCurriculum(examName() || selectedPresetId()))

  const visibleLibrary = createMemo(() => {
    const cat = activeCategory()
    return cat === 'All'
      ? SUBJECT_LIBRARY
      : SUBJECT_LIBRARY.filter((s) => s.category === cat)
  })

  function selectPreset(preset: ExamPreset): void {
    playActionTick(app.soundEnabled)
    setSelectedPresetId(preset.id)
    if (preset.id === 'custom') {
      if (!EXAM_PRESETS.some((p) => p.id !== 'custom' && p.name === examName())) {
        // Keep whatever custom name the user typed
      } else {
        setExamName('')
      }
      setStep('subjects')
      return
    }
    setExamName(preset.name)
    const resolved = resolveSubjectsFromIds(preset.subjectIds)
    if (resolved.length > 0) setPickedSubjects(resolved)
  }

  function toggleSubject(sub: Subject): void {
    playActionTick(app.soundEnabled)
    setPickedSubjects((prev) => {
      const exists = prev.some((s) => s.id === sub.id)
      if (exists) {
        if (prev.length <= 1) return prev
        return prev.filter((s) => s.id !== sub.id)
      }
      return [...prev, { id: sub.id, name: sub.name, icon: sub.icon, color: sub.color }]
    })
  }

  function addCustomSubject(): void {
    const clean = customSubjectInput().trim()
    if (!clean) return
    const id = slugifySubjectId(clean)
    if (pickedSubjects().some((s) => s.id === id || s.name.toLowerCase() === clean.toLowerCase())) {
      setCustomSubjectInput('')
      return
    }
    const created = createCustomSubject(clean, pickedSubjects().length)
    setPickedSubjects((prev) => [...prev, created])
    setCustomSubjectInput('')
    playActionTick(app.soundEnabled)
  }

  function handleApply(): void {
    const finalName =
      examName().trim() ||
      (selectedPresetId() !== 'custom'
        ? (EXAM_PRESETS.find((p) => p.id === selectedPresetId())?.name ?? 'Study Track')
        : 'Study Track')
    const subjects = pickedSubjects().length > 0 ? pickedSubjects() : app.subjects
    if (subjects.length === 0) return

    const s = appStore.getState()
    const prevExam = s.profile.examName.trim()
    s.setProfile({ examName: finalName })
    if (!s.countdownLabel || s.countdownLabel === 'Exam Day' || s.countdownLabel === prevExam) {
      s.setCountdown(finalName, s.customCountdownDate)
    }
    s.applyCurriculum(finalName, subjects)
    playActionTick(s.soundEnabled)
    toast('Curriculum updated', {
      description: `${finalName} · ${subjects.length} subject${subjects.length === 1 ? '' : 's'} ready.`,
    })
    closeCurriculumPicker()
  }

  return (
    <Show when={isCurriculumPickerOpen()}>
      <div
        class="fixed inset-0 z-[80] flex items-end lg:items-center justify-center bg-black/70 backdrop-blur-md lg:p-6"
        onClick={closeCurriculumPicker}
        role="dialog"
        aria-modal="true"
        aria-label="Choose your curriculum"
      >
        <div
          class={cn(
            'w-full lg:max-w-[680px] max-h-[88dvh] lg:max-h-[84dvh] flex flex-col overflow-hidden',
            'bg-[oklch(0.11_0_0)] border border-white/[0.12] text-foreground shadow-[0_32px_90px_rgba(0,0,0,0.85)]',
            'rounded-t-[26px] lg:rounded-[20px]',
          )}
          onClick={(e) => e.stopPropagation()}
          role="presentation"
        >
          {/* Mobile grab handle */}
          <div class="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
            <span class="w-10 h-1 rounded-full bg-white/20" />
          </div>

          {/* Header */}
          <div class="px-5 pt-3 lg:pt-5 pb-3.5 border-b border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
            <div class="min-w-0">
              <h2 class="font-heading text-[19px] font-bold tracking-[-0.025em] leading-tight">
                Choose your track
              </h2>
              <p class="text-[12.5px] text-muted-foreground mt-0.5 leading-snug">
                Tailors your subjects, mock tests, and grading for NEET, BSc, MSc, JEE, or any custom goal.
              </p>
            </div>
            <button
              type="button"
              onClick={closeCurriculumPicker}
              aria-label="Close curriculum picker"
              class="size-9 rounded-full bg-white/[0.06] border border-white/[0.1] grid place-items-center text-muted-foreground hover:text-foreground shrink-0 active:scale-95 transition-transform"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Two-step switcher */}
          <div class="px-5 pt-3 pb-2 flex items-center gap-1.5 shrink-0">
            <div class="inline-flex items-center p-1 rounded-full bg-white/[0.05] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setStep('track')}
                class={cn(
                  'rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors',
                  step() === 'track'
                    ? 'bg-[var(--tint-signal)] text-[var(--tint-signal-foreground)] font-semibold'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                1. Track
              </button>
              <button
                type="button"
                onClick={() => setStep('subjects')}
                class={cn(
                  'rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors',
                  step() === 'subjects'
                    ? 'bg-[var(--tint-signal)] text-[var(--tint-signal-foreground)] font-semibold'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                2. Subjects ({pickedSubjects().length})
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div class="flex-1 min-h-0 overflow-y-auto scroll-area overscroll-contain px-5 py-3 flex flex-col gap-4">
            <Show
              when={step() === 'track'}
              fallback={
                <>
                  {/* Active custom track name */}
                  <div class="flex flex-col gap-1.5">
                    <label for="curriculum-exam-name" class="text-[12px] font-medium text-muted-foreground">
                      Curriculum or exam name
                    </label>
                    <input
                      id="curriculum-exam-name"
                      type="text"
                      value={examName()}
                      placeholder="e.g. NEET, BSc Physics, MSc Data Science, GATE"
                      onInput={(e) => setExamName(e.currentTarget.value)}
                      class="h-11 w-full rounded-[12px] bg-white/[0.05] border border-white/[0.11] px-3.5 text-[13.5px] text-foreground placeholder:text-muted-foreground/65 focus:outline-none focus:border-white/35"
                    />
                  </div>

                  {/* Add custom subject */}
                  <form
                    class="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      addCustomSubject()
                    }}
                  >
                    <input
                      type="text"
                      value={customSubjectInput()}
                      placeholder="Add a custom subject (e.g. Quantum Mechanics)"
                      aria-label="Add a custom subject"
                      onInput={(e) => setCustomSubjectInput(e.currentTarget.value)}
                      class="flex-1 min-w-0 h-10 rounded-[12px] bg-white/[0.04] border border-white/[0.1] px-3 text-[13px] text-foreground placeholder:text-muted-foreground/65 focus:outline-none focus:border-white/30"
                    />
                    <button
                      type="submit"
                      class="h-10 rounded-[12px] bg-white/[0.09] border border-white/[0.14] px-3.5 text-[12.5px] font-medium text-foreground inline-flex items-center gap-1.5 hover:bg-white/[0.14] shrink-0 active:scale-95 transition-transform"
                    >
                      <Plus class="size-3.5" aria-hidden="true" />
                      Add
                    </button>
                  </form>

                  {/* Selected subjects */}
                  <div class="flex flex-col gap-2">
                    <p class="text-[12px] font-medium text-muted-foreground">
                      Selected ({pickedSubjects().length})
                    </p>
                    <div class="flex flex-wrap gap-1.5">
                      <For each={pickedSubjects()}>
                        {(sub) => (
                          <button
                            type="button"
                            onClick={() => toggleSubject(sub)}
                            aria-label={`Remove ${sub.name}`}
                            class={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
                              'bg-[var(--tint-signal)] text-[var(--tint-signal-foreground)]',
                              pickedSubjects().length <= 1 && 'opacity-70 cursor-not-allowed',
                            )}
                          >
                            <span>{sub.name}</span>
                            <Show when={pickedSubjects().length > 1}>
                              <X class="size-3 opacity-70" aria-hidden="true" />
                            </Show>
                          </button>
                        )}
                      </For>
                    </div>
                  </div>

                  {/* Category filter */}
                  <div class="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    <For each={['All', ...CATEGORIES] as const}>
                      {(cat) => (
                        <button
                          type="button"
                          onClick={() => setActiveCategory(cat)}
                          class={cn(
                            'rounded-full px-3 py-1 text-[11.5px] font-medium whitespace-nowrap shrink-0 border transition-colors',
                            activeCategory() === cat
                              ? 'bg-white/[0.14] border-white/25 text-foreground'
                              : 'bg-white/[0.03] border-white/[0.08] text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {cat}
                        </button>
                      )}
                    </For>
                  </div>

                  {/* Subject library */}
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pb-1">
                    <For each={visibleLibrary()}>
                      {(sub) => {
                        const active = () => selectedIds().has(sub.id)
                        return (
                          <button
                            type="button"
                            onClick={() => toggleSubject(sub)}
                            aria-pressed={active() ? 'true' : 'false'}
                            class={cn(
                              'flex items-center justify-between gap-2.5 rounded-[12px] px-3 py-2.5 text-left border transition-colors active:scale-[0.99]',
                              active()
                                ? 'bg-white/[0.1] border-white/30 text-foreground'
                                : 'bg-white/[0.025] border-white/[0.07] text-foreground/85 hover:bg-white/[0.06]',
                            )}
                          >
                            <div class="min-w-0">
                              <p class="text-[13px] font-medium truncate">{sub.name}</p>
                              <p class="text-[11px] text-muted-foreground truncate">{sub.category}</p>
                            </div>
                            <span
                              class={cn(
                                'size-5 rounded-full grid place-items-center shrink-0 border transition-colors',
                                active()
                                  ? 'bg-[var(--tint-signal)] border-[var(--tint-signal)] text-[var(--tint-signal-foreground)]'
                                  : 'border-white/20 text-transparent',
                              )}
                            >
                              <Check class="size-3" aria-hidden="true" />
                            </span>
                          </button>
                        )
                      }}
                    </For>
                  </div>
                </>
              }
            >
              {/* Step 1: Track Presets */}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-1">
                <For each={EXAM_PRESETS}>
                  {(preset) => {
                    const active = () => selectedPresetId() === preset.id
                    return (
                      <button
                        type="button"
                        onClick={() => selectPreset(preset)}
                        aria-pressed={active() ? 'true' : 'false'}
                        class={cn(
                          'rounded-[16px] p-3.5 text-left border transition-all active:scale-[0.985] flex flex-col gap-1',
                          active()
                            ? 'bg-white/[0.1] border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                            : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06]',
                        )}
                      >
                        <div class="flex items-center justify-between gap-2">
                          <span class="font-heading text-[14.5px] font-semibold tracking-tight text-foreground truncate">
                            {preset.name}
                          </span>
                          <span
                            class={cn(
                              'size-5 rounded-full grid place-items-center shrink-0 border',
                              active()
                                ? 'bg-[var(--tint-signal)] border-[var(--tint-signal)] text-[var(--tint-signal-foreground)]'
                                : 'border-white/15 text-transparent',
                            )}
                          >
                            <Check class="size-3" aria-hidden="true" />
                          </span>
                        </div>
                        <span class="text-[11px] text-muted-foreground/85">{preset.category}</span>
                        <span class="text-[12px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                          {preset.blurb}
                        </span>
                      </button>
                    )
                  }}
                </For>
              </div>
            </Show>
          </div>

          {/* Footer summary + Apply */}
          <div class="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.08] bg-[oklch(0.1_0_0)] flex items-center justify-between gap-3 shrink-0">
            <div class="min-w-0 text-[12px] text-muted-foreground">
              <p class="font-medium text-foreground truncate">
                {examName().trim() || (EXAM_PRESETS.find((p) => p.id === selectedPresetId())?.name ?? 'Current track')}
              </p>
              <p class="truncate tabular-nums">
                {pickedSubjects().length} subj · {previewAcademic() ? 'Unit & Final' : 'Mocks'} · {previewScheme().shortLabel.replace(' marking', '')}
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <Show when={step() === 'track'}>
                <button
                  type="button"
                  onClick={() => setStep('subjects')}
                  class="min-h-[42px] rounded-full bg-white/[0.07] border border-white/[0.12] px-4 text-[12.5px] font-medium text-foreground hover:bg-white/[0.12] active:scale-[0.97]"
                >
                  Customize
                </button>
              </Show>
              <button
                type="button"
                onClick={handleApply}
                class="min-h-[42px] rounded-full btn-tint-solid px-5 text-[13px] font-semibold active:scale-[0.97]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      </div>
    </Show>
  )
}
