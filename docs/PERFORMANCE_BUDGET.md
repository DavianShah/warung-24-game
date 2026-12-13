# WARUNG 24 — Performance Budget

## 1. Hardware targets

| Target | Assumption |
|---|---|
| Dev VPS (build only) | 1 vCPU, 2 GB RAM, no GPU |
| Desktop (mid) | integrated GPU, 1080p |
| Android mid-range | ~2019-2022 phone, Chrome |
| iOS Safari | iPhone SE 2+ / any recent iPhone |

The game targets **60 FPS on desktop**, **30 FPS minimum on mobile**, with an
adaptive resolution scaler that trades pixels for frame rate.

## 2. Budget targets (goals, not measurements)

| Metric | Desktop | Mobile |
|---|---|---|
| Draw calls | <= 80 | <= 60 |
| Triangles | <= 60k | <= 40k |
| Materials | <= 30 | <= 30 |
| Textures | <= 40, all <= 256x256 | same |
| Lights (non-ambient) | 3 | 2-3 |
| Shadow maps | 0 | 0 |
| Internal render scale | 0.75-1.0 | 0.5-0.75 |
| JS bundle (gzip) | <= 350 KB | same |
| Initial load | <= 3 s on broadband | <= 6 s on 4G |

## 3. Techniques

- InstancedMesh for repeated products.
- Shared material cache (one material per surface type).
- Merged static geometry where instancing does not fit.
- No shadow maps; fake contact shadows.
- Nearest-filtered small textures.
- Adaptive resolution: measure a rolling average frame time and clamp the
  render scale between 0.5 and 1.0.
- Frustum culling (Three.js default) + small scene graph.
- Avoid per-frame allocations (reuse vectors in the loop).

## 4. Measurements

Record only real numbers here, with how they were obtained.

### 2026-12-12 initial build (first measurement after Milestone 1)

| Item | Value | How |
|---|---|---|
| dev VPS RAM before npm install | ~176 MB free, 684 MB available, 855 MB swap used | `free -h` |
| dev VPS disk free | 22 GB | `df -h /` |
| node_modules / dist on disk | 148 MB / 760 KB | `du -sh` |
| Production JS bundle | 738.87 KB raw, **201.9 KB gzip** | `npm run build`, `gzip -c` |
| Production CSS bundle | 22.13 KB raw, 4.8 KB gzip | same |
| Runtime dependencies | 3 (react, react-dom, three) | `package.json` |
| Scene meshes | 98 (17 of them InstancedMesh) | scene traversal in the browser |
| Scene triangles | 2,094 total | geometry index counts x instances |
| Draw calls (spawn view) | **43** | `renderer.info.render.calls` |
| Triangles drawn (spawn view) | 846 | `renderer.info.render.triangles` |
| Unique materials / geometries | 46 / 19 | scene traversal |
| Lights | 4 (1 hemisphere + 3 point) | scene traversal |
| Render scale | 1.0 (adaptive, starts max) | `renderScale` |
| Desktop FPS | **not verified** | needs a real browser on a GPU |
| Mobile FPS | **not verified** | needs a real device |

### 2026-12-12 polish pass (dithering, street, lighting, fan)

| Item | Value | How |
|---|---|---|
| Scene meshes | 134 (17 InstancedMesh) | scene traversal |
| Scene triangles | 2,702 total | geometry index counts x instances |
| Draw calls (spawn view) | **47** | `renderer.info.render.calls` |
| Triangles drawn (spawn view) | 938 | `renderer.info.render.triangles` |
| Unique materials / geometries | 64 / 28 | scene traversal |
| Lights | 5 (1 hemisphere + 4 point) | scene traversal |
| Shader programs | 7 | `renderer.info.programs.length` |
| Post-process | 1 fullscreen quad (dither + quantise + vignette) into a render target | `DitherPass` |
| Ceiling fan | 1 animated object (rotation only) | `animations` |

### 2026-12-12 Iteration 2 (warm palette, NPCs, audio, physical stock)

| Item | Value | How |
|---|---|---|
| Scene meshes | 210 (18 InstancedMesh) | scene traversal |
| Scene triangles | 4,238 total | geometry index counts x instances |
| Draw calls (spawn view) | **70** | `renderer.info.render.calls` |
| Triangles drawn (spawn view) | 2,102 | `renderer.info.render.triangles` |
| Unique materials / geometries | 115 / 48 | scene traversal |
| Lights | 5 (1 hemisphere + 4 point) | scene traversal |
| Shader programs | 15 | `renderer.info.programs.length` |
| Cost of one customer NPC | +7 draw calls, +84 triangles | measured with 2 active vs 0 |
| Max concurrent customers | 2 | `CustomerSystem` |
| Audio | Web Audio synthesis only, 0 audio files | `AudioSystem` |
| Production JS | 764.72 kB (210.98 kB gzip) | `npm run build` |
| Production CSS | 22.77 kB (5.04 kB gzip) | `npm run build` |
| `dist/` total | 784 KB | `du -sh` |
| Desktop FPS | **not verified** | needs a real browser on a GPU |
| Mobile FPS | **not verified** | needs a real device |

Notes:
- Product meshes are persistent InstancedMesh slots (one draw call per
  product per fixture) with capacity pre-allocated, so restocking and selling
  never reallocate geometry or materials.
- Material count rose from 64 to 115 because every product on every fixture
  is its own instanced slot; they share the cached per-product material, so
  the rise is from new props (baskets, LPG, gallons), not duplicates.
- FPS still cannot be measured on this VPS (headless, software rendering,
  hidden-page throttling). The owner must check on a real device.

Note on the JS bundle: Three.js is ~600 KB of the 765 KB raw size. Splitting
the Three.js chunk (manualChunks) or lazy-loading the game after the start
screen are the obvious next wins if load time matters on 4G.

## 5. How to measure (owner's laptop)

1. Run `npm run dev -- --host 127.0.0.1` on the VPS, tunnel port 5173.
2. Open the game, press F3 (debug overlay) to see FPS / draw calls / triangles.
3. Throttle to "4x CPU slowdown" in Chrome DevTools to estimate a mid phone.
4. On a phone: same LAN or deploy to a static host, open in Chrome/Safari,
   use the on-screen debug overlay.
