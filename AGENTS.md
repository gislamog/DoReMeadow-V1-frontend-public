# AGENTS.md — Piano Pogo Game

Read this before making changes. Plain static site: `public/` is served as-is, no
build step. Pages are `public/*.html`; shared logic/styles are `public/assets/`.

## Grading rule: yellow vs. green step circles

The lesson-progress circles in the top nav (`.lesson-step`) are colored by
whether the student missed at least once on that note/round:

- **Green (`.is-done`)** — correct on the first try, no misses.
- **Yellow (`.is-retry`)** — got it wrong at least once before getting it right.

This is computed once, centrally, in `lesson.js`'s `onProgress` callback via
`currentMisses > 0 ? 'yellow' : 'green'`, fed by each activity module
(`playNote.js`, `placeNote.js`, `echoNote.js`). **Do not reimplement this
per-lesson or per-activity** — if a new activity type is added, it must call
`onProgress(done, total, result)` with `result` computed the same way.

### Exception: "Meet" lessons are ungraded

`meet-c`, `meet-e`, `meet-g` (and any lesson with `penalizeStars: false` in
`curriculum.js`) are first-exposure teaching steps, not quizzes. Misses there
never turn the circle yellow and never cost stars — see `isUngraded()` in
`stars.js`. This is intentional; keep it when touching grading logic.

## Star rules

Stars are computed in `stars.js`:

- Ungraded lessons (see above) always award all 3 stars.
- Graded lessons lose a star roughly proportional to how many yellow
  (retried) notes occurred vs. total notes in the lesson —
  `starsFromYellows()`. Don't hardcode star counts in `curriculum.js`.

## Note randomization

`noteSequence()` in `playNote.js` is the single source of truth for
randomizing note order across lessons with `random: true`. It does an
independent random pick per slot and only patches in any pool item that
didn't appear by chance (when there's room) — it does **not** forbid
consecutive repeats or enforce alternation. A 2-note pool must be allowed to
produce things like `C-C-E-C-E-E`, not just alternating `C-E-C-E`. If this
ever regresses back to strict alternation, it's a bug (a 2-item pool with a
"never repeat" rule only has 2 possible sequences).

## Curriculum structure

- `curriculum.js` — `LESSONS` object is the single source of truth for every
  lesson's steps, help text, and options. `SECTION_LESSONS` defines lesson
  order for the Learn page.
- Each lesson has one or more `steps`; each step's `activity` field picks the
  activity module (`playNote` default, `'place'`, or `'echo'`).
- `lesson.js` is the runtime that boots a lesson page, wires the staff/piano/
  nudge-buttons DOM, and drives whichever activity module the step needs.

## Cache-busting

Scripts and styles are loaded with `?v=N` query params (see `lesson.html`,
`nav.js`'s dynamic `import('./lesson.js?v=N')`). **Bump the version number
whenever you edit `lesson.js` or `lesson.css`**, in every place they're
referenced, or browsers may serve stale cached copies.

## Progress persistence

`progress.js` stores everything in a single `localStorage` blob
(`piano-pogo-progress-v1`): completed lessons, unlocked lessons, and
one-time intro flags (`introsSeen`). Add new persisted flags to this same
object rather than creating new `localStorage` keys.

## Style conventions

- No frameworks, no build step, no npm deps for the app itself — vanilla JS
  modules (`import`/`export`), vanilla CSS.
- Reuse existing shared modules (`mountStaff`, `mountPiano`) instead of
  hand-drawing new staff/piano UI — this keeps note glyphs, colors, and
  spacing identical everywhere the game shows a staff or keyboard.
