# Practice Parking

India-first 3D driving and parking practice simulator.

**Phase 1 of 6.** Free drive with an RHD hatchback on a left-side-traffic
Indian road. Real kinematics, chase + top-down cameras, keyboard controls.

## Stack

- React 18 + TypeScript
- Vite 5
- Three.js 0.160 + React Three Fiber 8 + Drei 9
- Zustand 4
- TailwindCSS 3

## Phase 1 verification checklist (from §22 of the spec)

- [x] RHD vehicle (driver seat + steering wheel on the right)
- [x] Left-side traffic orientation
- [x] Forward movement (W / Arrow Up + D gear)
- [x] Reverse (S / Arrow Down + R gear)
- [x] Steering (A / D or Arrow Left / Right)
- [x] Braking (Space or S)
- [x] Chase camera + top-down camera, C to toggle
- [x] Reset (R or Reset button)
- [ ] TypeScript `tsc --noEmit` clean  — verify
- [ ] No console errors on load         — verify

## Controls

| Key                    | Action                  |
| ---------------------- | ----------------------- |
| `W` / `↑`              | Accelerate              |
| `S` / `↓`              | Brake / Reverse         |
| `A` / `←`              | Steer left              |
| `D` / `→`              | Steer right             |
| `Space`                | Brake                   |
| `R`                    | Reset vehicle           |
| `C`                    | Cycle camera            |
| `1` / `2` / `3` / `4`  | Gear P / R / N / D      |

Start in gear **P**. Press `4` for drive, `W` to go. Press `2` for reverse
then `S`.

## Architecture

```
src/
  sim/           TrafficConfiguration, vehicle state, physics, store
  three/         R3F scene, hatchback, environment, camera
  drills/        DrivingDrill interface (free-drive placeholder)
  ui/            Landing page, Simulator shell, HUD, keyboard controls
```

The simulation loop runs inside `useFrame` and mutates a shared `sim`
object. The HUD subscribes to a Zustand store that gets updated at ~10 Hz,
so React does not re-render at 60fps.

## Roadmap

- **Phase 2** — Vehicle physics polish, collision system, parallel parking
  drill, parking evaluation.
- **Phase 3** — Coaching engine, reference points, Practice Mode vs Test Mode.
- **Phase 4** — Reverse parking, reverse S, forward parking, three-point
  turn, U-turn, hill start.
- **Phase 5** — Progress, mobile controls, gamepad, i18n, performance.
- **Phase 6** — Indian road environments, AI traffic, state-specific
  configurations, user accounts.

## Run

```
npm install
npm run dev          # http://localhost:5173
npm run typecheck
npm run build
```

### Smoke test

A headless smoke test verifies the app loads, the simulator mounts, the car
accelerates, steers, brakes, and resets without console errors.

```bash
npm run dev          # start dev server in one terminal
node smoke.mjs       # run smoke test in another
```

Uses `puppeteer-core` against the installed Brave/Chrome browser. Set
`APP_URL`, `BROWSER_EXECUTABLE`, and `OUT_DIR` env vars to override defaults.

Screenshots land in `.smoke/` by default.

## Notes

- The vehicle is built from primitives (boxes, cylinders, torus) — not a
  GLTF model. Swap in a CC0 hatchback later if desired.
- Physics is a bicycle model with arcade-style constants, not a full
  physics engine. Turning radius, speed, and collisions are geometrically
  correct so the learner can actually fail at parking.
- Traffic configuration is a core object (`TrafficConfiguration` in
  `src/sim/config.ts`) so other countries can be added later without
  rewriting the vehicle system.
