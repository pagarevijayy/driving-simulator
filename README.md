# Practice Parking

India-first 3D driving and parking practice simulator.

Free Drive plus nine parking and manoeuvre drills with an RHD hatchback,
left-side traffic, metric units, Practice/Exam modes, and keyboard/touch input.
The landing page includes share metadata and a local Open Graph preview image.

## Stack

- React 18 + TypeScript
- Vite 5
- Three.js 0.160 + React Three Fiber 8 + Drei 9
- Zustand 4
- TailwindCSS 3

## Verification checklist

- [x] RHD vehicle (driver seat + steering wheel on the right)
- [x] Left-side traffic orientation
- [x] Forward and reverse acceleration with W / Arrow Up in the selected gear
- [x] R toggles Drive / Reverse when stopped or moving below 1 km/h
- [x] Steering (A / D or Arrow Left / Right)
- [x] Braking (Space or S)
- [x] Recycled Free Drive road/scenery tiles for long-distance driving
- [x] RHD driver, top, chase, and reverse-only cameras
- [x] Top View as the first camera for new sessions
- [x] Live Driver View mirror tiles and reflective side/rear mirrors
- [x] SVG steering-wheel HUD with progressive drag response
- [x] Expandable collision/correction driving stats
- [x] Open Graph, Twitter card, canonical and JSON-LD metadata
- [x] Reset (`T` or Reset button) without overlapping Reverse (`R`)
- [x] TypeScript `tsc --noEmit` clean
- [x] No console/page errors in browser smoke test

## Controls

| Key                    | Action                  |
| ---------------------- | ----------------------- |
| `W` / `↑`              | Accelerate              |
| `S` / `↓`              | Brake                   |
| `A` / `←`              | Steer left              |
| `D` / `→`              | Steer right             |
| `Space`                | Brake                   |
| `R`                    | Toggle Drive / Reverse (safe low speed only) |
| `T`                    | Reset current drill     |
| `C`                    | Cycle Driver/Top/Chase; Reverse appears while in R |
| Gear selector          | Select P / R / N / D (safe low speed only) |

New sessions open in **Top View** so the complete vehicle and road geometry are immediately visible. Free Drive starts in **D**. Press `R` to select Reverse, then use `W` / `↑` to reverse. Press `R` again to return to Drive. Shifts are accepted below 1 km/h.
Press `T` to reset the current drill.

## Architecture

```
src/
  sim/           Traffic, vehicle, physics, shared road geometry, store
  three/         R3F scene, hatchback, environment, camera
  drills/        Shared drill contract, scoring, scenarios, and attempt history
  ui/            Landing page, Simulator shell, HUD, keyboard controls
```

`src/sim/road.ts` is the shared source for road width, lane centers, divider,
edge lines, curbs, and shoulders; the divider is paint and has no collision mesh.
Free Drive recycles a bounded ring of 96 m tiles with deterministic trees and
buildings; parking drills keep their world geometry fixed. Streamed markings are
batched into explicit white and yellow dash geometry under one shared tile group.
The simulation loop runs inside `useFrame`, owns vehicle and collision updates,
and mutates a shared `sim` object. The HUD subscribes to Zustand updates at
~10 Hz. Every manoeuvre uses the same vehicle, collision, coaching, measurement,
and scoring contracts.

## Remaining Work

- Manoeuvre-specific coaching phases and reachable, collision-checked ideal paths.
- Unit coverage for coordinate transforms, SAT, curb distance, scoring, and moves.
- A full attempt-history view, gamepad/i18n support, and region-specific rules.
- More precise contact/curb geometry, mobile performance work, and a licensed
  production vehicle asset.

## Run

```
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm run build
```

### Smoke test

A headless browser test verifies app load, driving inputs, distinct Reverse/reset
keys, Free Drive curb contact, Driver/Top/Reverse camera cycle and overlays, parking contact/results,
Exam freeze/retry, Hill Start rollback, and mobile touch controls.

```bash
npm run dev          # start dev server in one terminal
node smoke.mjs       # run smoke test in another
```

Uses `puppeteer-core` against the installed Brave/Chrome browser. Set
`APP_URL`, `BROWSER_EXECUTABLE`, and `OUT_DIR` env vars to override defaults.

Screenshots land in `.smoke/` by default.

## Notes

- The vehicle is a procedural, bevelled primitive hatchback with a rendered
  driver-view rear mirror, not a production GLTF asset.
- Physics is a bicycle model with arcade-style constants, not a full
  physics engine. Turning radius, speed, and collisions are geometrically
  correct so the learner can actually fail at parking.
- Traffic configuration is a core object (`TrafficConfiguration` in
  `src/sim/config.ts`) so other countries can be added later without
  rewriting the vehicle system.
