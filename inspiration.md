# inspiration.md

Rules for any AI designing the mobile version of our existing desktop learning app.

## Before changing anything

Before you write or edit a single file, tell me what you are about to change:

- Which page or component
- What you will change about it
- Why

Wait for my go-ahead. Do this for every change, not just structural ones — this applies even to a visual-only tweak. Never batch several changes into one silent pass and explain afterward.

## Priority

1. **Our desktop app** decides structure, features, content and behaviour.
2. **This file** decides how references may be used.
3. **Reference screenshots** inspire the visuals only.

If they conflict, the higher item wins.

## Keep from the desktop app

- Pages, their names and their hierarchy
- Navigation destinations and order
- User flows and the number of steps
- Features, fields, buttons and what they do
- Content, wording and order of sections
- Data, roles, permissions and business rules
- Brand name, logo and brand colours

Do not add, remove, merge, split or rename any of these because a reference app does it differently.

## Take from the references (visuals only)

- **Surfaces:** layered backgrounds, soft cards, thin dividers
- **Colour use:** one accent for primary actions; separate colours for success, warning, streaks and errors
- **Type:** clear heading, readable body, quiet secondary text
- **Shape:** rounded cards, pill chips, consistent line icons
- **Components:** tabs, chips, progress bars, list rows, bottom sheets (styling only)
- **Motion:** short transitions, skeleton loading, gentle reward animation
- **States:** illustrated empty screens, clear loading and validation

## Allowed mobile adaptation

These change the layout, not the structure, so no approval is needed:

- Stack columns in one column, keeping their order
- Wrap or scroll wide tables and code
- Enlarge touch targets to at least 44 × 44 pt
- Keep body text around 16 px
- Respect safe areas and the on-screen keyboard

## Structural changes

Allowed only if keeping the desktop structure would:

- stop a user completing a task,
- make content unreadable or controls untappable, or
- break an accessibility or platform requirement.

A nicer look or a popular pattern is **not** a reason.

For a structural change specifically, ask using this format:

> **Page:**
> **Problem on mobile:**
> **Why visual changes can't fix it:**
> **Smallest change needed:**

Wait for a yes. Without one, keep the original structure.

## Where to look

Screenshots are grouped by page type in `page_folders.zip`. Attach the folder that matches the page being designed.

| Look for | Reference | Folder |
|---|---|---|
| Onboarding, rewards, code workspace | TUF | 02, 05, 08 |
| Focused home, coach marks, growth | Solve Arena | 02, 03, 07 |
| Lists, category tiles, calendar | LeetCode | 04, 17 |
| Chat and AI states | Gemma chat, TUF | 12 |

## Do not

- Copy another app's logo, artwork, mascot, illustrations or exact screen
- Invent a feature seen only in a reference
- Treat earlier suggestions, such as a five-tab layout, as approved

## Check before delivering each screen

- [ ] Every desktop feature and action is still there
- [ ] Names, order and flows match the desktop app
- [ ] Our brand colours and logo are used
- [ ] Text is readable in every colour mode we support
- [ ] Any structural change was approved
