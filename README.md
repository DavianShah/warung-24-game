# WARUNG 24

A first-person, PSX-style browser game about running an Indonesian
Madura-style neighborhood grocery store (warung kelontong).

- Stack: Vite + React + TypeScript + Three.js + Tailwind CSS
- Target: desktop browsers, Android Chrome, iOS Safari (landscape)
- Status: Iteration 3 — serving system + kertas bon UI identity (see changelog)

## Quick start

```bash
cd ~/projects/warung-24
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

Then on the dev VPS:

```bash
ssh -L 5173:127.0.0.1:5173 root@<vps>
```

and open http://localhost:5173 on your laptop.

Other scripts:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # production build into dist/
npm run preview     # serve dist/ locally on 127.0.0.1:4173
```

## Controls

Desktop: WASD / arrow keys to move, mouse look (pointer locks on start),
Shift to sprint, left click or E to interact with the crosshair target,
Q / Esc to close a panel (closing with X or Q re-locks the pointer; after
Esc, click "Klik untuk lanjut"), M to mute, [ and ] to change volume,
F3 for the performance overlay. There is no cursor mode.

Mobile: left virtual joystick to move, drag on the right half to look,
tap the E button to interact. Landscape orientation recommended.

## Gameplay

- Walk to a shelf, fridge, glass display or the counter and press E.
- Restock shelves from the warehouse (Gudang) in the panel.
- Customers walk in, buy only what is on a shelf, and pay at the counter.
- Cash, sales history and low-stock warnings are on the counter panel.

## Documents

- `docs/GDD.md` — game design document
- `docs/ART_BIBLE.md` — visual rules and Indonesian reference language
- `docs/TECH_ARCHITECTURE.md` — code structure and engine decisions
- `docs/PERFORMANCE_BUDGET.md` — measurable targets and real measurements
- `docs/ROADMAP.md` — milestones
- `AGENTS.md` — rules for agents working on this repo

## Privacy / security

No backend, no analytics, no network calls at runtime. Progress is stored in
`localStorage` only.

## Changelog

### fix/ui-design-audit
- Bugs: E presses no longer queue behind panels and reopen them; keys clear
  on window blur / pointer-lock loss; returning goods to a full shelf no
  longer deletes them; fridge rows no longer triple their visual stock;
  packets sit on shelf boards instead of sinking into them; sale toast
  lists the whole order; queue slots cannot duplicate while a customer
  leaves; customer order/name sequence is seeded per session; saved player
  pose is clamped inside the shop.
- UI: kertas bon identity — receipt-paper panels and order ticket (always
  visible, red-pen ticks), cardboard interaction tag, chalkboard cash/audio,
  Warung Green sign-board start screen. Cash/audio moved clear of the touch
  joystick and AMBIL button. Front-order patience/phase refresh live.
- Design: fictional brands per brief (Dodonmi, Gaqwat, Kopi Ngebut,
  CuciWangi, Biskuit Rame, Sawit Emas, Padi Makmur…), shelf facings span
  their segment, sachet curtain frames the opening, plastic chairs outside,
  cat asleep on the rice sacks, NPC headwear by archetype (hijab/peci/cap),
  night-blue fog with fluorescent-green interior light.
- Verified: `npm run typecheck` and `npm run build` pass. FPS and on-device
  mobile behaviour: not verified — needs a real browser/device.

### UI v2 — reference-photo redesign
- Packaging redrawn with Indonesian pack grammar (bold colour field, huge
  outlined brand, food/mascot medallion, variant pill, PROMO starburst,
  fake small print + barcode) — all brands/mascots/layouts fictional, no
  real logo or trade dress copied.
- Shop density from reference photos: green painted cubby shelves, renceng
  snack bunches hanging from the ceiling, printed carton wall (GAQWAT
  48 CUP, DODONMI 40 BUNGKUS…), rice bins with handwritten price signs,
  cigarette-pack grid in the etalase.
- UI: spanduk start screen with hanging sachet strips and brand chips,
  yellow price-tag prompt/cash, red plastic-basket hotbar, packet icons in
  panels. Build: JS 798.47 kB / 220.58 kB gzip, CSS 28.25 kB / 6.23 kB gzip.

### Revision v3 — density, cursor, kampung, day/night, people
- Store no longer reads empty: centre gondola with horizontal product piles,
  back-wall cubbies, ceiling beams with hanging sachet rows, floor stock
  (galon rows, crates, sacks) filling the 5x9 m room.
- Cursor/pointer adaptation: C or Tab toggles free-cursor mode; in cursor
  mode clicking a shelf/counter opens it, clicking empty space re-captures
  pointer look in one click. HUD shows the current mode.
  (Superseded by seamless mouse handling: cursor mode removed, click = E,
  panels re-lock on close, "Klik untuk lanjut" overlay after Esc.)
- Floor glitching fixed: mipmaps + anisotropy on floor/wall/asphalt,
  raised decals/contact shadows with render order (no more z-fight crawl).
- More realistic, still pixelated: ACES tone mapping, sun shadows, painted
  faces, cloth patterns (batik/daster/sarung plaid), house facades.
- Outside is a living kampung the player can walk into: road with markings,
  neighbouring houses, warteg stall with cook, mosque silhouette, trees,
  poles/wires, street lamps, parked + passing motorcycles with riders,
  pedestrians, chickens.
- Day/night cycle (starts 09:00, full day 8 minutes): gradient sky, sun and
  moon arcs, stars, drifting clouds, lamps/headlamps at night, HUD clock.
- People redesigned from daily Indonesian dress (researched): ibu in hijab +
  daster with tote bag, bapak in peci + baju koko/batik + sarung, mas in
  tee/cap/jeans, dik in school uniform; proportioned bodies, painted faces,
  skin-tone variation, sandals. Procedural, no external 3D asset.
- Build: JS 824.32 kB / 229.26 kB gzip, CSS 28.25 kB / 6.23 kB gzip.
  Typecheck + build pass. FPS/mobile/visuals: not verified on real hardware.

### Playtest fixes (screenshots, 2026-12-13)
- Hijab no longer swallows the face: partial cap/drape with a real face
  opening. Speech bubbles smaller; HUD clock moved clear of the order ticket.
- Motorcycle rider sits on the seat instead of floating standing on the bike;
  bike gains floorboard + rear box so it reads as a motor, not a cart.
- Shop exterior rebuilt so it reads as a building from the road: solid
  exterior walls with green stripe, facade pillars, parapet with full-width
  sign, pitched roof, corrugated awning (kanopi) on poles over the queue
  forecourt, banner, warm bulbs, foundation step, AC unit. Trees smaller,
  neighbour houses closer, street lamps brighter.

### Playtest fixes 2 (street screenshot)
- "Random boxes in the road" were warteg stools: solid cubes placed on the
  asphalt. Now real legged stools on the sidewalk; chickens got legs/beak/
  tail and moved off the road.
- Signs clipped ("ARUNG", "ENGKAP-BU", "RTEG BAROK"): sign/banner textures
  are now wide canvases matching their plane aspect with text fitted to the
  canvas, so nothing is cut off or stretched.
- Daster skirt and sarung now sway with the walk cycle (waist pivot) and
  legs take shorter steps under cloth, so feet no longer poke out of a
  frozen garment.

### Customer pacing
- Customers now come one by one: the next arrival is scheduled only after
  the previous customer has fully left, with a random 7-22 s quiet gap
  (first customer after 3-9 s). Arrival position and walking speed vary.

### Shop layout (classic warung Madura)
- Continuous etalase row across the front serves as the counter (centre
  segment = kasir); customers order from outside across the glass.
- Narrow access door at the right end of the row; kulkas outside at the
  front-right corner beside the door, glass facing the street.
- Shelves tidy along side/back walls, clear aisle, no centre gondola or
  floor clutter. Player spawns behind the etalase facing the customer.

### Sidewalk and NPC paths
- Near sidewalk widened to 3.0 (road shifted to z 7.5-12.1, far houses and
  poles moved back); clear pedestrian lane z 6.95 and far lane z 12.7,
  both at least 1.2 wide and free of props.
- Pedestrians and customers follow lane waypoints; customers approach the
  etalase from the lane and leave along it.
- F3 toggles a debug view: red collider boxes, green path lines/waypoints.

### Characters (CC0 rigged glTF)
- Quaternius Ultimate Modular Men/Women (CC0 1.0, see
  public/models/LICENSE.txt), stripped to Idle+Walk, meshopt-compressed:
  character-male 191 KB, character-female 192 KB (base64-encoded in repo).
- 10 Indonesian configs from 2 base bodies: height/build/skin/hair/clothing
  recolor plus peci, sarung, hijab, daster, school uniform, batik and ojek
  accessories on Head/Hips bones. No two identical configs on screen.
- Primitive people remain as instant load fallback; motorcycle riders stay
  primitive until a seated pose exists (Task 4).

### Motorcycles
- Original rounded underbone (bebek) build: curved leg shield, step-through
  floorboard, spoked wheels (12 spokes, spinning in traffic), twin front
  fork, handlebars with mirrors, long seat, tapered exhaust, fenders,
  indicators. No brand logos or model replica. Parked bikes lean on a side
  stand.

### Product packaging (shared atlas)
- All 10 fictional brands drawn into one shared 1024x768 texture atlas
  (4x3 cells); each product material samples its cell. Original invented
  brands/colors/logos/layouts only, big brand type readable from 2 m.
- Category shapes: wide noodle pouch, tall oil refill pouch, small coffee
  sachet, pillow packets, bottles, box, sack, tray.

### Bug fixes: characters + pouch
- Character GLBs re-exported without palette merging (named materials
  preserved), metalness 0 / roughness 1, per-material recolor.
- Head/hip accessories placed from measured mesh bounds.
- Pouch is a subdivided pillow box with crimped seals, not a sphere.

Rider pose: CC0 pack has no sitting clip, so riders are posed once in code from MOTOR_ANCHORS (seat/footrests/grips), no mixer while riding, helmet always. Debug: open with ?debugRider=1 for a stationary rider + anchor markers on the forecourt.
