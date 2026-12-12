# WARUNG 24

A first-person, PSX-style browser game about running an Indonesian
Madura-style neighborhood grocery store (warung kelontong).

- Stack: Vite + React + TypeScript + Three.js + Tailwind CSS
- Target: desktop browsers, Android Chrome, iOS Safari (landscape)
- Status: Milestone 1 — playable vertical slice (one shop interior)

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
Shift to sprint, E to interact, Esc to release the pointer.

Mobile: left virtual joystick to move, drag on the right half to look,
tap an interactable to interact. Landscape orientation recommended.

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
