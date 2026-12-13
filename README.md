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

Desktop: WASD / arrow keys to move, mouse look (click to lock pointer),
Shift to sprint, E to interact, Esc to release the pointer, M to mute,
[ and ] to change volume, F3 for the performance overlay.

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
