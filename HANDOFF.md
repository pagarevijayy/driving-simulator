# Handoff: Practice Parking Simulator

## Goal

Build an India-first browser-based 3D driving and parking simulator with an RHD hatchback, left-side traffic, metric units, repeatable manoeuvres, useful coaching, collision-aware scoring, and attempt progress. The reference is ParkingPractice.com; this codebase is an independent implementation, not feature-complete parity.

## Repository State

- Branch: `main`; HEAD: `fdf8ace` (`v0.1 simulations in place`), parent `9903ef7` (`Fix tire roll axis`).
- `git status --short --branch` was clean. There was no working-tree diff; `git show --stat HEAD` showed the simulator work committed across 20 files (1,357 insertions, 263 deletions).
- The project README is stale: it still calls this Phase 1 of 6 and describes the old drill/camera/verification plan.

## Original Problems Found

- Physics drove forward along world `-Z`, while the model's nose was built toward local `+Z`; the RHD seat/steering wheel ended up toward the rear. Wheel cylinders, steering, and spin shared incorrect pivots, causing wobble.
- Collision geometry used a different rotation convention from Three.js. The simulation loop discarded collision results; there was no collision stop, reliable counter ownership, or submitted result flow.
- Only Free Drive and Parallel Parking were selectable. Mode, trajectory, reference-point, and result fields existed mostly as unused scaffolding. Obstacles/markings did not reliably rerender on drill changes.
- The environment was a mostly flat road and empty ground; there was no true driver camera or mobile driving input.

## Changes in HEAD

- Unified the model, physics, collision, camera, and parking geometry conventions. Wheel axle and body dimensions come from `VehicleProfile`; steering yaw and tire roll are separate pivots. The cabin has open glazing, RHD cockpit details, mirrors, lights, and alloy wheel geometry.
- Moved collision results/response and counters into `SimulationLoop`: OBB SAT, curb collision/distance, impact stop with a short binary-search movement clamp, direction-change counting, and throttled HUD metrics. `sceneRevision` updates R3F consumers when a drill resets.
- Added scenario-driven drills in `src/drills/ManeuverDrills.ts`: Reverse Bay, Forward Bay, Angled Parking, Reverse S, Three-Point Turn, U-Turn, Hill Start, and Pull Over/Reverse. Together with Parallel Parking, these are nine manoeuvres plus Free Drive. Scenarios share target-area scoring, collision, coaching, measurement, and reset infrastructure.
- Parallel Parking now uses the Altroz profile and a gap/curb layout that fits the vehicle. Finish scoring uses all four vehicle corners, target angle, stop speed, collision/correction counts, and pull-over curb distance where applicable.
- Hill Start adds a grade term to the shared longitudinal physics and a matching rendered ramp. `P` holds; on an unbraked slope gravity competes with throttle and rolling resistance.
- Added Practice/Exam controls, coaching and trajectory overlays, explicit Finish submission, result metrics, Retry/Adjust, and localStorage attempt records (including abandoned runs). Exam selects and locks the driver camera, hides coaching/path/measurements, and freezes simulation after submission.
- Improved the Indian practice-ground rendering with bounded scenery and instancing; added touch steering, pedals, gear selection, responsive HUD, and lower render/shadow budgets.
- Expanded `smoke.mjs` to exercise drill selection, reverse motion, collision stop, attempt storage, Exam lock/retry, Hill Start rollback, mobile control bounds, and touch reverse.

## Coordinate / Simulation Conventions

- Units are metres, world `Y` is up. Vehicle-local `+X` is right, `+Z` is rear, and forward is `-Z`.
- At heading `0`, forward is world `(0, 0, -1)`. Positive heading and positive steering angle are left. Vehicle/corner yaw uses the Three.js `rotation.y` transform convention.
- The body primitives are authored nose-first along local `+Z`, then placed under a child group rotated by `PI` about `Y` to face the physics `-Z` direction. That flip also maps the driver's local negative-X seat to world positive-X (RHD).
- Wheel locations use `+wheelbase/2` at the local front and `-wheelbase/2` at the rear, with profile track widths. Cylinder geometry is oriented so the axle is local X. Front wheel groups steer independently around Y; the inner wheel assembly rolls around X. `wheelSpin` integrates `velocity / wheelRadius`.
- `stepVehicle` is an arcade bicycle model: steering-rate limit, forward/reverse speed caps, braking, rolling resistance, engine braking on level ground, and a simple road-grade gravity term. It is not a tire/suspension/weight-transfer model.
- `carCorners` and obstacle OBBs use the same yaw transform. SAT currently operates in XZ; height is not part of collision tests.

## Architecture / Key Files

- `src/sim/vehicle.ts`: vehicle profile, gear and runtime state.
- `src/sim/physics.ts`: pure arcade dynamics (`stepVehicle`).
- `src/sim/obstacles.ts`, `src/sim/collision.ts`: obstacle types, transformed vehicle corners, SAT and curb clearance.
- `src/sim/store.ts`: mutable 60-fps simulation state/input, Zustand HUD state, reset/scene revision, target geometry, and grade.
- `src/sim/SimulationLoop.tsx`: drill registry and runtime owner; collision response, counters, attempt finalization on abandonment, and ~10-Hz UI updates.
- `src/drills/DrivingDrill.ts`: common drill/result/metrics contract.
- `src/drills/ManeuverDrills.ts`: scenario data/factory and shared `scoreTargetArea` scorer.
- `src/drills/ParallelParkingDrill.ts`: flagship parallel geometry/coaching, using the common scorer.
- `src/drills/attemptHistory.ts`: bounded (100) localStorage history; no server/account sync.
- `src/three/Hatchback.tsx`, `Environment.tsx`, `FollowCamera.tsx`, `Obstacles.tsx`, `CollisionOverlays.tsx`: visual model, road, cameras, obstacles, target/path/reference overlays.
- `src/ui/Simulator.tsx`, `DrillSelector.tsx`, `useKeyboardControls.ts`: mode/drill controls, HUD, touch/keyboard controls, result and history UI.
- `smoke.mjs`: Puppeteer Core browser-level smoke/E2E checks; screenshots write to `.smoke/`.

## Working vs. Partial

**Verified working:** app mount and rendering; Free Drive; selection/setup for all nine manoeuvres; keyboard and touch reverse; steering; collision stop and impact count; parallel target/curb geometry; explicit result submission; local attempt storage; Practice/Exam mode switch; Exam post-submit freeze/retry; Hill Start rollback; desktop/mobile layout bounds. Saved 1440x900 and 390x844 screenshots decoded to nonblank, varied canvas pixels.

**Partial:** scenario layouts and target poses are hand-authored. The displayed path is a 25-point quadratic Bezier between fixed start/control/target points, not a physics-generated or collision-validated ideal trajectory. Scoring is common but generic; it does not validate manoeuvre-specific phase order or local licensing rules. Coaching uses static prompts and reference points. History is only summarized (counts/best pass) and a few prior attempts are shown on a submitted result; there is no dedicated full history/progress view. The car/environment are procedural primitives, not production assets. World scenery cones are visual roadside props, not collidable drill cones. No gamepad, i18n, moving traffic, accounts, or cross-device history.

## Known Bugs / Risks

1. Reference coaching is stateless: `getCoaching` finds the first reference point whose trigger is false at the current instant. After driving past a marker, its trigger becomes false again, so coaching can return to an earlier prompt. Store monotonic per-attempt reference progress and test forward/reverse crossings.
2. Exam hides the trajectory and coaching, but `ParkingSpaceOverlay` still renders reference-point markers. Hide teaching markers in Exam while retaining required bay/space boundaries.
3. `SimulationLoop` calls `computeCollisions` a second time after applying the already-computed result and discards that return value. Remove it or deliberately use its result; collision contacts are already written earlier in the frame.
4. Curb distance uses the axis-aligned bounds of the rotated vehicle corners, not exact oriented edge-to-segment distance; it can misstate angled curb clearance. Add geometry-focused tests and use exact segment/polygon distance.
5. Contact marker is placed at obstacle centre, not the actual SAT contact point. 2D collisions ignore vertical overlap; the grade model is deliberately simple.
6. There are no unit tests for SAT, scoring thresholds, direction/correction counting, or scenario reachability. Current browser coverage selects all drills but only drives/asserts Parallel Parking and Hill Start end-to-end.
7. `npm run build` reports a minified JS chunk around 1.03 MB (>500 kB warning). The package has no lint or test script.

## Commands / Checks

```sh
npm install
npm run dev                 # Vite; defaults to port 5173, falls back if occupied
npm run typecheck           # tsc --noEmit
npm run build               # typecheck + production Vite build
APP_URL=http://127.0.0.1:5173/ node smoke.mjs
```

Smoke test browser defaults to `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser`; override with `BROWSER_EXECUTABLE`. `OUT_DIR` changes the screenshot directory. There is no `npm run lint` or `npm test` script.

Checks actually run on the committed simulator snapshot: `npm run typecheck` passed; `npm run build` passed with the bundle-size warning above; `APP_URL=http://127.0.0.1:5174/ node smoke.mjs` passed with zero browser console/page errors, all drills selectable, and desktop/mobile assertions; VS Code diagnostics reported no errors; desktop/mobile screenshots were visually inspected and PNG pixel samples were nonblank. Port 5173 was occupied, so Vite ran at 5174 during that verification.

## Next Tasks (Priority)

1. Fix monotonic reference-point progression; hide markers/path/coaching/measurements consistently in Exam and add regression checks.
2. Add focused unit tests for corner transforms, rotated OBB SAT, curb distance, collision clamping/contact counting, finish boundaries, angle/stop thresholds, and correction/move counts.
3. Replace generic scenario prompts and Bezier overlays with manoeuvre-specific state machines and physically reachable, collision-checked trajectory generation; manually complete each parking/turn flow in browser tests.
4. Improve curb-distance/contact precision and replace obstacle-centre contact markers with actual contact locations; decide and document whether mirror/body overhangs belong in collision bounds.
5. Add a dedicated attempt history/progress screen with unfinished/failed/passed filtering and per-drill trends; retain local-only persistence unless product requirements change.
6. Update `README.md` to reflect current modes, all drills, touch support, actual check status, and remaining roadmap.
7. Split the production bundle and add an explicit lint/test script if desired; recheck mobile GPU performance after asset/render changes.