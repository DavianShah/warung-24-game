# WARUNG 24 — Technical Architecture (v0.1)

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Bundler | Vite | Fast, tiny config, good Three.js story |
| UI | React + TypeScript | Menus/panels are React; the 3D world is not |
| 3D | Three.js (native) | No abstraction layer, direct control |
| Styling | Tailwind CSS | Compact game UI fast, no CSS sprawl |
| Persistence | localStorage | Prototype only |

Rejected for now: react-three-fiber (adds a reconciliation layer between React
and Three.js we do not need), WebAssembly/Rust (no demonstrated need), a state
library (the state is small), physics engines (raycast interaction is enough
for the slice).

## 2. Process split

```
React  ── owns UI: HUD, crosshair, inventory panel, touch controls
Three  ── owns the world: renderer, scene, player, interaction
```

The bridge is a tiny event/state module (`src/game/state.ts`) plus a small
game store with subscribe() so React panels can read inventory without
re-rendering the canvas. The canvas component mounts the game once
(`useEffect`) and never re-creates it.

## 3. Directory layout

```
warung-24/
  index.html
  vite.config.ts
  tailwind.config.js / postcss.config.js   (tailwind v4 uses vite plugin)
  tsconfig*.json
  docs/
  public/            textures (procedural) + audio later
  src/
    main.tsx         React entry
    App.tsx          layout: canvas + HUD + panels + touch controls
    index.css        Tailwind + base styles
    components/      React UI only
      GameCanvas.tsx
      Crosshair.tsx
      InteractPrompt.tsx
      InventoryPanel.tsx
      TouchControls.tsx
      LoadingScreen.tsx
    game/            pure Three.js / TS, imports nothing from React
      Game.ts        bootstrap: renderer, loop, resize, dispose
      Player.ts      first-person controller (desktop + touch)
      input.ts       keyboard/mouse/touch input state
      InteractionSystem.ts  raycast + interactable registry
      state.ts       inventory/player state + save/load + subscribe
      products.ts    product catalogue (fictional brands)
      world/
        Shop.ts        builds the warung interior
        materials.ts   shared material/texture cache
        textures.ts    procedural canvas textures (pixel art)
        props.ts       reusable prop builders (shelf, bottle, box...)
        Interactables.ts  shelf/fridge/counter registration
    types/
```

## 4. Rendering decisions

- `WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })`
- Internal render scale: device-independent buffer size, multiplied by an
  adaptive scale factor (0.5-1.0). PSX look + performance on mobile.
- `THREE.NearestFilter` on all textures, `colorSpace = SRGBColorSpace`.
- Materials: mostly `MeshLambertMaterial` (cheap) + a few `MeshBasicMaterial`
  for emissive fakes. Avoid `MeshStandardMaterial` in bulk.
- Lights: HemisphereLight + 2 fluorescent point lights + 1 warm point light.
  No shadow maps in the slice (fake AO quads instead).
- Repeated props via `InstancedMesh`.
- Frustum culling is on by default in Three.js; keep object counts small and
  merge static geometry where possible.
- Post-processing: a single full-screen pass (dither/quantize + vignette) via
  an `EffectComposer`-free manual quad pass, or skip it if cost is not worth
  it on mobile. Decide after measurement.

## 5. Player controller

- Own implementation (no physics engine): capsule-free, just position +
  yaw/pitch, collision against axis-aligned boxes (shelves, counters, walls).
- Desktop: `PointerLockControls`-style yaw/pitch from mouse movement, WASD
  movement with a walk speed ~2.2 m/s.
- Mobile: left joystick (touch) for movement, right-half drag for look.
- Eye height 1.6 m, headbob very subtle and optional.

## 6. Interaction

- Crosshair at screen center; every frame (or every N frames) raycast from the
  camera against a list of interactable meshes (max distance 2.5 m).
- Interactables have `userData.interactable = { id, kind, label, data }`.
- On interact: dispatch to the React panel layer via the state store.
- Mobile: tap = short raycast from the tap position; if it hits an interactable
  within range, interact (no pointer lock needed).

## 7. State & persistence

`state.ts` holds:

```ts
type GameState = {
  products: Record<ProductId, number>;   // storage stock
  shelves: Record<ShelfId, Partial<Record<ProductId, number>>>;
  player: { x: number; z: number; yaw: number; pitch: number };
  version: number;
};
```

- `subscribe(fn)` / `getState()` / `update(fn)`.
- Debounced `save()` to `localStorage['warung24.save.v1']` (~500 ms).
- Load on boot with schema version check; corrupted save falls back to default.

## 8. Performance strategy

See PERFORMANCE_BUDGET.md. Key: few draw calls (shared materials + instancing +
merged static geometry), small textures, no shadows, adaptive resolution.

## 9. Build & deployment

- `npm run build` -> `dist/` static files.
- Deploy later (Vercel or any static host, per owner). No backend.
- Dev server binds 127.0.0.1 only.

## 10. Open decisions

- Post-processing: custom shader pass vs none (measure first).
- Whether the shop geometry is authored procedurally in TS or exported from
  Blender later. Slice: procedural TS.
- Audio engine (Web Audio API directly) later.
