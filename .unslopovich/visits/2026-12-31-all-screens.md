# Unslopovich Visit Report — All Core Screens (`treat`)

- **Date**: 2026-12-31
- **Scope**: `/`, `/learning`, `/notes`, `/tests`, `/syllabus`, `/profile`
- **Chart**: `.unslopovich/chart.md`
- **Verdict**: The workspace stopped fighting the student on first load and stopped pretending zero progress was already in motion.

## Treatments Applied

### 1. First-run friction & pulsing overlays
- Disabled the blocking startup onboarding modal by default in `src/state/store.ts` (`onboardingDone: true`, `onboardingActive` now only triggers via `?onboarding` query param or Settings replay).
- Muted pulsing header beacon dots by default (`onboardingHintsMuted: true`); progressive hints remain available from Settings.
- Removed the unused `shouldPlayBootSplash()` helper from `src/state/store.ts`.

### 2. Honest empty states & progress indicators
- `src/domain/game-progression.ts`: `pickRecommendedAction` now checks whether a node has started (`completionPct > 0 || completedVideos > 0`) and shows `Start ...` / `First lesson` / `Start lesson` at 0% instead of `Continue ...` / `Resume Skill Node`.
- `src/custom/components/widgets/hubs/QuestHub.tsx`:
  - Changed the hero eclipse progress arc minimum from `Math.max(2, dailyEnergyPct())` to `Math.max(0, dailyEnergyPct())` so 0% renders empty instead of a fake 2% arc.
  - Updated both desktop and mobile weekday strips from ambiguous solid white dots under `0 days streak` to clearly labeled `Planned days` with filled dots only when `studyHeatmap` has logged activity and subtle outline rings for planned-only days.
- `src/custom/components/widgets/WidgetGreeting.tsx`: Removed the `'there'` fallback when `app.profile.name` is blank.
- `src/custom/components/widgets/WidgetExamDetails.tsx`: Shows `'Not started'` when logged hours are `0` instead of `'Push harder'`.
- `src/custom/components/widgets/WidgetAiInsight.tsx`: Renamed `'AI Insights'` to `'Study Insights'`; hid the cycling button when only one insight exists and renamed it from `'Ask AI'` to `'Next insight'`.

### 3. Decorative clutter removed
- `src/custom/components/widgets/hubs/QuestHub.tsx`: Removed the radial-gradient planet orb, three decorative four-point sparkle SVGs, vertical `LEARN / FOCUS / MASTER` margin stamp, and flanking hairline eyebrow bars.

### 4. Plain student-facing copy
- Replaced RPG/template jargon across navigation, hubs, and metadata:
  - `Quest Hub` → `Home` / `Home Hub` (`SideRail.tsx`, `TopNav.tsx`, `ExperienceHub.tsx`, `TrophyRoom.tsx`, `widgets.json`)
  - `Test Arena` → `Practice Tests` (`SideRail.tsx`, `TopNav.tsx`)
  - `Daily Quests` → `Today’s plan` (`QuestHub.tsx`)
  - `Deep Focus Sprint` / `Daily Energy Target` / `Arena Trial` / `Knowledge Archive` → `Focus session` / `Daily study goal` / `Practice test` / `Revision notes` (`game-progression.ts`, `game-progression.test.ts`)
  - `Endless XP Ladder` / `Infinite XP Ladder` / `Infinite XP Sources` → `XP milestones` / `Ways to earn XP` (`experience-section.tsx`, `profile.tsx`, `widgets.json`)
  - `AI Insights` → `Study Insights` (`WidgetAiInsight.tsx`, `registry.ts`, `widgets.json`)

## Brand Decisions Preserved
- Monochrome charcoal surfaces (`oklch(0.118–0.132 0 0)`), `--tint-signal` accent, Red Hat Display / Red Hat Text / JetBrains Mono typography, desktop left rail, mobile floating bottom dock, all 54 widgets and routes.

## Verified
- `compile_applet`: passed (`Build succeeded - the applet is compiled`).
- `lint_applet`: passed (`tsc --noEmit`, 0 errors).
- Unit tests (`npx tsx --test`): 63/63 passed.
- Headless Chromium (`playwright-cli`) after dev server restart:
  - `/` (`1280×800` & `375×812`): screenshot verified — no startup dialog, no pulsing beacons, no decorative planet/sparkles/margin stamp, `Start lesson` at 0%, empty progress arc at 0%, `Planned days` rings, `Today’s plan`, `scrollW === innerW`, 0 console errors.
  - `/tests` (`375×812`): screenshot verified — `Practice Tests` header, `scrollW === innerW`, 0 console errors.
  - `/profile` (`375×812`): screenshot verified — `XP milestones` (`hasInfinite: false`), honest zero metrics, `scrollW === innerW`, 0 console errors.
  - `/learning`, `/notes`, `/syllabus` (`375×812`): DOM/layout checked — `scrollW === innerW`, 0 console errors.

## Remaining Warnings / Not Checked
- **Pre-existing console warnings**: Solid `[STRICT_READ_UNTRACKED]` warnings and `RadialBarChart` `[UNSTABLE_LIST_IDENTITY]` warnings remain (0 errors).
- **Minor copy nit observed on `/profile`**: The badge under the XP ring reads `0% to 0.5k` next to `+500 XP to the 500 milestone`.
- **Performance**: **Not profiled** (frame timing, bundle waterfalls, and low-end mobile CPU not measured).
- **Hardware & accessibility checks not run**: Real iPhone/Android safe-area/keyboard/touch behavior, 200% browser zoom, screen reader traversal, and light theme (app is dark-only).
