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

`meet-c`, `meet-e`, `meet-g`, `meet-d`, `meet-f` (and any lesson with `penalizeStars: false` in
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

All paths in HTML/JS are **root-relative** (`/learn`, `/games`, `/assets/logo.png`,
`<base href="/">`), not prefixed with `/piano-pogo/` — this site is deployed
standalone at the domain root, not as a moduloworld.com sub-path (see History
below).

## Repo map — the three PianoPogo repos

This repo is one of three that together make up pianopogo.com. All three are
private, under `gislamog`, and are expected to sit as sibling folders on both a
dev machine and the production server:

```
piano-pogo-game/        <- this repo. Owns /learn, /games, /songs, /store,
                            /settings, /home, /assets/*.
piano-pogo-marketing/   <- static marketing site. Owns "/" and everything not
                            this app's.
piano-pogo-backend/      <- NestJS + Prisma + Postgres API. Owns /api/*.
```

None of the three repos reference each other's source at build time — the
split only matters at the Nginx routing layer (see Deployment below). This
repo's own `progress.js` currently stores everything in `localStorage`
(see above) — it is **not yet wired to the backend's Clerk-authenticated
`/api/users/me` endpoint or its Postgres-backed lesson/coin data**. Syncing
real signed-in progress to the backend instead of `localStorage` is a known
follow-up, not yet done.

## Deployment — where and how this actually runs

**Domain:** pianopogo.com, purchased via Cloudflare in **September 2026**,
**expires ~September 2027** (1-year registration — renew before then). Cloudflare
is DNS + CDN only (proxied A record), not the host.

**Host:** the same Oracle Cloud **Always Free tier** ARM (Ampere A1) VM that
already runs **ModuloWorld** (`moduloworld.com`) — `modulo-world-prod`,
`SERVER_IP`. That VM's 4 OCPU / 24GB is the entire Always Free Ampere
allowance for the whole Oracle tenancy, so there was no quota for a second free
VM. PianoPogo is **not** related to ModuloWorld — it's a fully separate site
that happens to share the box (and the Postgres instance) to stay free.

**Compose/Nginx:** defined in the `modulo-world-infrastructure` repo (a sibling
of these three, also private under `gislamog`), in `compose.prod.yaml` and
`nginx/nginx.prod.conf` / `nginx/nginx.bootstrap.conf`. One Nginx process
serves both `moduloworld.com` and `pianopogo.com` via separate `server_name`
blocks in the same file. This service runs as `piano-pogo-game` in that
compose file.

**Database:** this repo has no direct database access — it's a static site.
Signed-in user data (once wired up) goes through `piano-pogo-backend`'s API,
which owns `piano_pogo_prod`, a database on the same shared Postgres instance
ModuloWorld's database lives on (same box, different database).

### Publishing a new image

Every push to `main` triggers `.github/workflows/publish.yml`, building
`linux/arm64` and pushing to `ghcr.io/gislamog/piano-pogo-game`, tagged
`latest` and by full commit SHA. **Private image** — the server pulls it using
a classic GitHub PAT (`read:packages` scope) already configured via
`docker login ghcr.io` there.

### Redeploying on the server

```bash
ssh -i ~/.ssh/SERVER_KEY USER@SERVER_IP
cd /srv/modulo-world
# Update PIANO_POGO_GAME_IMAGE_TAG=<new commit SHA> in .env
docker compose -f compose.prod.yaml pull piano-pogo-game
docker compose -f compose.prod.yaml up -d piano-pogo-game
```

Nginx does not need a reload for an image swap — only for a routing/config
change (`docker exec modulo-world-nginx-1 nginx -t` then `nginx -s reload`).

`/srv/modulo-world` is a **flat deployed copy** of
`modulo-world-infrastructure`'s files, not a git clone — changes to that repo's
compose/nginx files have to be copied to the server by hand after committing.

## History — why paths look the way they do

This site used to be a moduloworld.com sub-path (`/piano-pogo/...`), built and
proxied from `modulo-world-infrastructure`'s compose file as `piano-dash` /
`piano-dash-app` services. That integration was **abandoned** once the
pianopogo.com domain was purchased (Sept 2026) and was **never live in
production** — it existed only as uncommitted local files. All HTML/JS in this
repo was rewritten to drop the `/piano-pogo/` prefix and serve at the domain
root instead. A duplicate `piano-pogo/` folder (kept in sync with `public/` by
hand in earlier commits, never actually read by the Dockerfile) was deleted
for the same reason. If you find a stray reference to `/piano-pogo/` anywhere,
it's a leftover bug, not intentional.
