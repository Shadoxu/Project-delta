// Lightweight reactive state for opening/closing the Curriculum & Track Picker
// from anywhere (Home, Profile, Settings, Syllabus, Tests) without persisting
// transient modal state in SQLite.

import { createSignal } from 'solid-js'

const [open, setOpen] = createSignal(false)

export const isCurriculumPickerOpen = open

export function openCurriculumPicker(): void {
  setOpen(true)
}

export function closeCurriculumPicker(): void {
  setOpen(false)
}
