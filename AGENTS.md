# AGENTS.md

Instructions for AI agents and humans working on WARUNG 24.

## Project in one line

First-person, PSX-style browser game about running an Indonesian Madura-style
neighborhood grocery store (warung kelontong). Vite + React + TypeScript +
Three.js + Tailwind.

## Ground rules

- Work sequentially. One agent, one task at a time. No parallel coding agents.
- Small verifiable steps: `npm run typecheck` and `npm run build` must pass
  before a phase is considered done.
- No unnecessary dependencies. Every new package needs a one-line reason in the
  commit or PR description.
- Three.js is used natively. Do not add a React renderer abstraction
  (react-three-fiber etc.) unless a demonstrated need appears.
- No WebAssembly, no Rust, no backend, no Docker for the prototype.
- Never run local LLM inference, never launch Blender GUI, never run heavy
  renders on the dev VPS.

## Environment constraints (dev VPS)

- 1 vCPU, ~2 GB RAM, 2 GB swap (swap size is fixed by the host setup; do not
  change it), ~22 GB free disk.
- The VPS also hosts unrelated services (LLM gateway, matrix, tunnels). Do not
  touch them, do not stop them, do not bind their ports.
- Dev server must bind `127.0.0.1` only. Never expose a dev port publicly.
- Use `--max-old-space-size=768` for builds if the machine is under load.

## Code conventions

- TypeScript strict mode. No `any` without a comment explaining why.
- Components in `src/components/` are UI. Three.js world code lives in
  `src/game/` and must not import React.
- Game state: one small store (`src/game/state.ts`) with plain functions.
  No state library until there is a real reason.
- Every material/texture is created once and reused. See
  `docs/PERFORMANCE_BUDGET.md`.
- Fictional brands only. Never use a real Indonesian brand name or logo.

## Definition of done for a phase

1. Typecheck clean.
2. Production build clean.
3. Bundle sizes recorded in `docs/PERFORMANCE_BUDGET.md` if they changed
   materially.
4. Short note in the README changelog or the final report explaining what
   changed and what is still unverified.

## Honesty rule

Never write a performance number that was not measured. If FPS, draw calls or
mobile behaviour have not been measured on real hardware, say "not verified"
and explain how to verify it.
