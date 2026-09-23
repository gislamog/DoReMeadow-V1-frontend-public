# Pogo’s Cove on Home

Date: 2026-09-19

Replace the Home stub at `/piano-pogo/home` with Pogo’s cove: the existing 2D painting as the room, and the Blender seal as a 3D character you can turn and scoot across the sand. Godot is not used. The 3D viewer is Three.js, embedded in the existing HTML app.

## Goal

A kid opens Home, sees the cove, and can tap the sand. Pogo slides there, faces the direction of travel, and idles with a small bob. Turning him shows his side and back from the same mesh. No 8-way sprite sheets.

## Decisions

- Room: 2D painting. Not a 3D cave.
- Pogo: 3D mesh from Blender. Wearables will be 3D meshes later; v1 ships the bow already on the model.
- Runtime: Three.js on `home.html`. Not Godot WASM.
- Animation authoring: Blender. The current file is a static seated model with no armature. v1 rotates and translates that pose. Walk clips come later, still from Blender, without changing the Home movement API.
- Interaction: port cove-v1 (click sand, scoot, depth scale). Do not ship Decorate, Inventory, Pets, or Save Room.

## Source assets

Copy into the game repo. Do not load from `Piano Game Inspo` at runtime.

| Role | Source | Game path |
| --- | --- | --- |
| Cove painting | `Piano Game Inspo/Cove Background.png` | `public/assets/cove/cove-background.png` |
| Floor / region mask | `Piano Game Inspo/Cove Background_Overlay.png` | `public/assets/cove/cove-overlay.png` |
| Region legend (art reference only, not served) | `Piano Game Inspo/Cove Background_Overlay1.png` | not copied |
| Movement prototype | `Piano Game Inspo/Pogo Views/cove-v1/cove-preview.html` | behavior copied into `cove.js` |
| 3D seal | `Piano Game Inspo/Blender/Pogo_Cartoon_Seal.glb` (from `Pogo_Cartoon_Seal.blend`) | `public/assets/cove/pogo.glb` |
| WebGL fallback | `Piano Game Inspo/Blender/Pogo_Transparent_v2.png` | `public/assets/cove/pogo-fallback.png` |

The overlay legend: orange is floor (walkable). Green is wall. Yellow is shelf. Pink is window. Purple is everything else. v1 only uses orange as walkable. Walls, shelves, and window are ignored until furniture placement exists.

The `.glb` is a character-only export (~9 MB, 41 objects, modifiers applied). It faces −Y with Z up. GLTFLoader converts that to Three.js Y-up. Procedural coat mottling and Blender subsurface shading do not survive the export; Three.js uses the exported base colors plus cove-warm lights.

## Out of scope

- Godot project, WASM embed, or SharedArrayBuffer headers
- 3D room, orbit camera, or 3D furniture
- Rig, walk cycle, or facial clips
- Store, accessory swapping, pets, decorate, save room
- Changes to Learn, Games, Songs, Store, Settings, or nav behavior
- Draco compression (optional later if the 9 MB file is too heavy on school devices)

## Page layout

Keep the existing site chrome: `app-bg`, `app-screen`, `#nav-mount` with Home active.

Remove the “Home” sparkle title and “Coming soon!” copy. The cove is the page, matching the Cove Page mockup and cove-v1, not a titled content page.

`#page-root[data-page="home"]` gets a cove-specific main:

- A short hint: “Tap the sand — Pogo will scoot there”
- `#cove-stage` with aspect ratio **1448 / 1086**, sized like cove-v1: `min(available width, available height × 1448/1086)`, centered in the space below the nav
- Layers inside the stage, back to front:
  1. Cove `<img>` (the painting)
  2. Transparent WebGL `<canvas>` (Pogo)
  3. Destination marker dot (HTML, same as cove-v1)

The canvas and image share one box. Pointer events hit the stage, not the nav. z-index of the stage stays below `#nav-mount` (50).

On narrow viewports the stage shrinks; Pogo’s foot position is always a percentage of the stage, so layout does not need a second camera.

## Architecture

Three units. Home HTML mounts them. Nothing else imports them.

```
home.html
  cove.css
  cove.js          movement, input, floor clamp, game loop
  cove-pogo.js     Three.js scene, GLB, pose
```

### `cove.js`

Owns the 2D world. Coordinates match cove-v1:

- World size: 1448 × 1086
- Start: center of the sand, slightly forward (`x = 724`, `y = 704`)
- Speed: 170 world units per second
- Arrival radius: 5
- Depth scale: `0.76 + t * 0.32` where `t` is Pogo’s Y across the walkable vertical range (same formula as cove-v1)

On pointer down, convert client pixels to world XY. If the point is not on orange floor, snap to the nearest orange pixel (same nearest-floor idea as `Final Animations_Cove/cove.js`). Ignore clicks on purple/green/yellow/pink.

While moving, yaw comes from `atan2` of the travel vector. The 3D mesh yaws continuously; there are no 8 facing sprites.

Idle: no target. Marker hidden. `cove-pogo` applies a 1.6s bob.

`cove.js` does not create WebGL. Each frame it calls:

```
pogo.setPose({ x, y, headingRad, moving, scale })
```

If `cove-pogo` reports it cannot render, `cove.js` positions the fallback PNG with the same `left` / `top` / `scale` math cove-v1 used for `#pogo`.

### `cove-pogo.js`

Owns the 3D viewer. One WebGLRenderer, `alpha: true`, sized to the stage.

This is a 2.5D stamp, not a 3D room camera:

- The painting is not a Three.js texture.
- An orthographic camera looks at Pogo from a three-quarter-front angle close to `Pogo_Preview_v2.png`.
- Pogo’s root sits at the world origin in the 3D scene. The renderer maps that origin to the 2D foot point (`x`, `y`) on the canvas. Scale follows `setPose`.
- Heading rotates Pogo around the up axis so the travel direction in the painting matches the mesh facing. After GLTFLoader’s Y-up conversion, `cove-pogo.js` applies a one-time rest rotation so heading `0` shows Pogo’s face toward the bottom of the painting (south in cove-v1). Other headings are yaw from that rest pose.

Lights: hemisphere (sky `#8ec8e8`, ground `#e8c98a`) plus one key from the round window’s direction (upper left of the painting). No studio backdrop from the `.blend`.

On success, hide the fallback image. On failure (no WebGL, GLB 404, GLTF parse error), leave the fallback visible and skip the animation loop’s 3D path.

Pause `requestAnimationFrame` when `document.hidden` is true.

### `cove.css`

Stage, hint, marker, fallback image. Do not reuse `.learn-main` / `.page-title-lockup` on this page. Home may tighten `#page-root[data-page="home"]` so the stage can use more of the viewport than the titled Learn layout.

## Data flow

No server state. No progress.js. All motion is local:

1. Pointer down on stage → world XY → clamp to orange floor → set `target`
2. Game loop moves `(x, y)` toward `target` at SPEED
3. `setPose` updates the mesh or fallback
4. Arrival clears `target` and starts idle bob

Later accessory load will read equipped items and tell `cove-pogo` to attach meshes. v1 has no such message.

## Error handling

| Failure | Behavior |
| --- | --- |
| WebGL unavailable | Cove painting + fallback PNG, still scoots |
| `pogo.glb` missing or invalid | Same fallback |
| Overlay image missing | Fall back to cove-v1 ellipse clamp: center `(724, 668)`, radii `(430, 208)` |
| Tab hidden | Stop the loop; resume on visible |
| Reduced motion (`prefers-reduced-motion: reduce`) | Instant snap to the tap; no bob |

Clicks on the nav never start a scoot. The canvas does not capture keyboard; tab still moves through nav links.

## Testing

No unit test runner in this repo. Verify in the browser at `http://localhost:8080/piano-pogo/home`:

1. Cove painting fills the stage under the existing nav. Home is the active tab.
2. Pogo is the 3D seal (or fallback PNG if WebGL is blocked). Bow tie is visible.
3. Tap orange sand: marker appears, Pogo scoots there, faces the path, then idles.
4. Tap purple water / rocks: he does not walk off the floor; he goes to the nearest sand.
5. Tap a far point behind him: he turns and you see his back from the same mesh.
6. Near the back of the cave he is smaller; near the water he is larger.
7. Resize desktop and a ~390px-wide viewport: stage keeps 1448:1086, Pogo stays on the sand.
8. Learn, Games, and Settings still load; Home does not leak cove CSS onto them.
9. With WebGL disabled (or a broken `pogo.glb` URL), fallback PNG still scoots.

## File layout (implementation)

```
public/home.html
public/assets/cove.css
public/assets/cove.js
public/assets/cove-pogo.js
public/assets/cove/cove-background.png
public/assets/cove/cove-overlay.png
public/assets/cove/pogo.glb
public/assets/cove/pogo-fallback.png
public/assets/vendor/three/   pinned Three.js + GLTFLoader, no CDN at runtime
```

`home.html` loads `cove.css` and a module script that starts `cove.js`. Three.js is imported only from `cove-pogo.js`. Nginx already serves `/piano-pogo/` files as static assets; no config change.

## Later, not this slice

- Rig Pogo in Blender, export idle/walk clips on the same `.glb`, play them from `setPose({ moving })`.
- Parent hats and glasses to attachment bones; Store writes equipped ids.
- Place 2D decor on yellow shelves using the overlay.
- If load size hurts Chromebooks, Draco-compress the GLB and add DRACOLoader.
- If we ever want camera orbit of the room, replace the painting with a 3D cave. The Pogo pose API can stay.
