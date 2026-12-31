# Project Delta — Unslopovich Chart

- **Product**: Project Delta — personal learning assistant and exam-prep workspace (lessons, notes, practice tests, syllabus map, focus timer, progress).
- **Kind**: Web application people work in (responsive desktop + mobile PWA).
- **Stack**: SolidJS 2 + Vite + TypeScript + Tailwind CSS v4 (dark-only monochrome charcoal shell with Red Hat Display & Red Hat Text).
- **Core screens**: `/` (Home / Quest Hub), `/learning`, `/notes`, `/tests`, `/syllabus`, `/profile`.
- **Top tasks**:
  1. Start or resume the next lesson and watch/track progress.
  2. Run a focus session and track daily study time.
  3. Practice with timed tests, review syllabus chapters, and keep revision notes.
- **Brand decisions (preserve)**:
  - Monochrome charcoal ground (`oklch(0.118 0 0)`–`oklch(0.132 0 0)`) with soft white `--tint-signal` accent (user-configurable in Settings → Appearance).
  - Red Hat Display headings + Red Hat Text body + JetBrains Mono code/numbers.
  - Persistent left icon rail on desktop (`>= lg`) and floating bottom dock on mobile (`< lg`).
  - All 54 modular components organized as widgets under `src/custom/components/widgets/`.
- **Accepted exceptions**:
  - Dark-only theme (`color-scheme: dark`).
  - Mobile-native CSS rules (`touch-action: manipulation`, `@media (pointer: coarse)` 16px inputs, `overscroll-behavior`, `env(safe-area-inset-*)`).
