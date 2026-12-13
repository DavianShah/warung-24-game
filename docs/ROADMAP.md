# WARUNG 24 — Roadmap

## Milestone 0 — Foundation
- [x] Environment inspection (VPS specs, toolchain, disk)
- [x] Project docs (GDD, Art Bible, architecture, budget)
- [x] Git init with safe .gitignore

## Milestone 1 — Playable vertical slice  (done, pending owner review)
- [x] Vite + React + TS + Three.js + Tailwind scaffold
- [x] Procedural pixel textures
- [x] Shop interior blockout: shelves, fridge, display counter, checkout,
      boxes, hanging sachets, fluorescent lights, tiled floor, posters
- [x] First-person controller, desktop (WASD + pointer lock)
- [x] Mobile controls (joystick + look drag + tap)
- [x] Raycast interaction (shelf / fridge / counter)
- [x] Inventory panel: inspect, change quantity, restock
- [x] localStorage persistence
- [x] Visual polish: dither post-process, street scene outside, ceiling fan,
      cigarette display, wall clock, neon sign, price tags, richer lighting
- [ ] Owner verification on laptop + phone
- [ ] Adaptive resolution tuning on real devices

## Milestone 2 — Lively warung  (Iteration 2, done pending owner review)
- [x] Warm Indonesian palette and balanced fluorescent lighting
- [x] Everyday props: gallons, LPG 3 kg, noodle cartons, baskets, mats,
      sachet strips, desk fan, calendars, door bell
- [x] Physical product placement synced with shelf stock
- [x] Customer NPCs (walk cycle, browse, pay, leave; max 2 at once)
- [x] Checkout: cash, cost vs price, sales log, low-stock hints
- [x] Ambient audio (synthesised: hum, fan, street, radio) + mute/volume
- [ ] Owner verification on laptop + phone
- [ ] Adaptive resolution tuning on real devices

## Milestone 3 — Traditional serving system  (Iteration 3, done pending owner review)
- [x] Customers queue at the counter instead of self-service
- [x] Explicit transaction states (ARRIVING..CANCELLED)
- [x] Random orders with speech bubbles (only products in stock)
- [x] Serving basket separate from shelf stock and from the order
- [x] Manual collection from shelves, 3D pile on the counter tray
- [x] Checkout: exact-match validation, atomic multi-product sale
- [x] Patience timer and cancellation
- [x] Queue of up to 3, next customer steps forward
- [ ] Owner verification on laptop + phone

## Milestone 4 — Day / night & stock ordering
- Time of day, supplier ordering, purchasing costs.
- Night atmosphere (the "24 jam" identity).

## Milestone 5 — Content
- More products, more shelf types, back room, street outside.
- Recorded audio if a licensed source becomes available.

## Milestone 6 — Persistence & polish
- Optional backend/cloud saves (deferred decision).
- Settings menu, accessibility, localization (ID/EN).

## Deferred ideas
- Blender-authored assets (procedural, via Python) for hero props.
- Multiplayer co-op shop keeping (far future, not planned).
