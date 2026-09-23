# Pogo Cove Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the painted cove and 3D Blender seal on `/piano-pogo/home` so tapping the sand scoots Pogo there.

**Architecture:** 2D painting in HTML, movement in `cove.js`, floor clamp in `cove-floor.js`, Three.js stamp in `cove-pogo.js`. SPA nav boots Home the same way it boots Learn.

**Tech Stack:** Vanilla ESM, Three.js r170 vendored locally, nginx static files from `public/`.

## Global Constraints

- No Godot. No CDN at runtime. No decorate/store chrome.
- World 1448×1086. Start `(724, 704)`. Speed 170. Arrive 5.
- Orange overlay pixels are walkable; ellipse `(724, 668, 430, 208)` if overlay fails.
- Heading 0 is south (bottom of painting). `setPose({ x, y, headingRad, moving, scale })`.
- Reduced motion: snap, no bob. Hidden tab: pause rAF.
- Do not commit unless the user asks.

### Task 1: Assets and Three.js vendor

- [ ] Copy cove painting, overlay, glb, fallback PNG into `public/assets/cove/`
- [ ] Vendor `three.module.js` + `GLTFLoader.js` under `public/assets/vendor/three/`, patch GLTFLoader to import `./three.module.js`

### Task 2: Floor math (TDD)

- [ ] Failing node tests for heading, depth scale, ellipse clamp, orange detection
- [ ] Implement `public/assets/cove-floor.js`
- [ ] Tests pass

### Task 3: Page + movement + 3D stamp

- [ ] `cove.css`, `cove-pogo.js`, `cove.js` with `boot` / `teardown`
- [ ] Replace Home stub; hook `nav.js` `activatePage` for `home`
- [ ] Browser-check `http://localhost:8080/piano-pogo/home`
