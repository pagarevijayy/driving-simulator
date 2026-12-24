# Handoff: Practice Parking Simulator

## Goal

Build an India-first browser-based 3D driving and parking simulator with an RHD hatchback, left-side traffic, metric units, repeatable manoeuvres, useful coaching, collision-aware scoring, and attempt progress. The reference is ParkingPractice.com; this codebase is an independent implementation, not feature-complete parity.

## Repository State & Hosting

- **Live Hosting:** Deployed on **Vercel** (`driving-simulator`) at `https://driving.vijaypagare.in` (301 redirect from `https://driving.technologypro.in`) and `https://driving-simulator-ivory.vercel.app`.
- **GitHub:** `https://github.com/pagarevijayy/driving-simulator` (`main` branch).
- **Recent Updates:** Upgraded cockpit to 2026 standards (continuous A-pillars/roof header, recessed aerodynamic ORVMs, wraparound dash with ambient LED & dual high-DPI screens, center console, flat-bottom wheel), upgraded exterior environment with procedural CanvasTextures + distant skyline/hills/clouds + sculpted parked cars, added progressive slow-speed steering + `F` Steering Hold mode + `,`/`.` & `Shift+A/D` (`‹0.1` / `0.1›`) exact `0.1`-turn holding (`steeringInputForTurns`), made all 5 PiP mirrors/cameras and the coaching/steps instruction panels draggable (`pp_hud_layout_v1`), added 1-click hide/show coaching banner (`G` / `✕` / `💬 Guide`) without Exam mode, swapped pedals to real-car Brake-left / Throttle-right order, wired `history.pushState`/`popstate` for browser Back & `← Home` navigation + `?drill=<id>` deep-links, expanded landing page with spacious hero + 10-drill launcher + FAQ, and added `robots.txt`, `sitemap.xml`, `llms.txt`, and `FAQPage` JSON-LD.

## Original Problems Found

- Physics drove forward along world `-Z`, while the model's nose was built toward local `+Z`; the RHD seat/steering wheel ended up toward the rear. Wheel cylinders, steering, and spin shared incorrect pivots, causing wobble.
- Collision geometry used a different rotation convention from Three.js. The simulation loop discarded collision results; there was no collision stop, reliable counter ownership, or submitted result flow.
- Only Free Drive and Parallel Parking were selectable. Mode, trajectory, reference-point, and result fields existed mostly as unused scaffolding. Obstacles/markings did not reliably rerender on drill changes.
- The environment was a mostly flat road and empty ground; there was no true driver camera or mobile driving input.

## Simulator Changes

- Unified the model, physics, collision, camera, and parking geometry conventions. Wheel axle and body dimensions come from `VehicleProfile`; steering yaw and tire roll are separate pivots. The cabin has open glazing, RHD cockpit details, mirrors, lights, and alloy wheel geometry.
- Moved collision results/response and counters into `SimulationLoop`: OBB SAT, curb collision/distance, impact stop with a short binary-search movement clamp, direction-change counting, and throttled HUD metrics. `sceneRevision` updates R3F consumers when a drill resets.
- Added scenario-driven drills in `src/drills/ManeuverDrills.ts`: Reverse Bay, Forward Bay, Angled Parking, Pulling Out of a Tight Spot, Reverse S, Three-Point Turn, U-Turn, Hill Start, and Pull Over/Reverse. Together with Parallel Parking, these are ten manoeuvres plus Free Drive. Scenarios share target-area scoring, collision, coaching, measurement, and reset infrastructure.
- Parallel Parking now uses the Altroz profile and a gap/curb layout that fits the vehicle. Finish scoring uses all four vehicle corners, target angle, stop speed, collision/correction counts, and pull-over curb distance where applicable.
- Hill Start adds a grade term to the shared longitudinal physics and a matching rendered ramp. `P` holds; on an unbraked slope gravity competes with throttle and rolling resistance.
- Added Practice/Exam controls, coaching and trajectory overlays, explicit Finish submission, result metrics, Retry/Adjust, and localStorage attempt records (including abandoned runs). Exam selects and locks the driver camera, hides coaching/path/measurements, and freezes simulation after submission.
- Fixed fixed-drill spawn geometry: Forward Bay and Angled Parking now begin fully inside the road cross-section, and Reverse S travels in the actual reverse direction through a continuous alternating corridor. The browser smoke setup audit checks every fixed drill starts stationary and within road clearance.
- Improved the Indian practice-ground rendering with deterministic roadside scenery; added touch steering, pedals, gear selection, responsive HUD, and lower render/shadow budgets.
- New sessions open in **1st-Person Cockpit** (`driver` camera) with an RHD/LHD seat eye point, continuous A-pillar/header framing, recessed aerodynamic ORVMs, and a high-res WebGL PiP suite (`src/three/InCarCameras.tsx` + `src/sim/pipLayout.ts`): Left/Right ORVMs, Center Rearview IRVM, 360° Top Minimap, and auto-activating Reverse Camera with ground-projected dynamic steering guidelines. `C` cycles `driver → top → chase` (plus `reverse` when in `R`).
- `R` shifts to Reverse / toggles `D ↔ R` below ~1.25 km/h; `W`/`↑` (and the Throttle pedal) auto-shift `P → D` when parked so users can start immediately without getting stuck in Park; `S`/`Space` brake; `P` parks and submits drills; `T`/`Backspace` resets. `useKeyboardControls` ignores `Cmd`/`Ctrl`/`Alt` combinations so browser shortcuts like `Cmd+R` work normally. Gear selector supports `P / R / D`.
- `VehicleProfile` (`src/sim/vehicle.ts`) supports 3 selectable vehicles (`hatchback` Tata Altroz, `sedan` Midsize Sedan, `suv` SUV) plus `Normal / Hard / Tight (Hell)` difficulty, `Off / Slow / Normal / Fast` auto-creep, `Metric / Imperial` units, and `Left (RHD) / Right (LHD)` traffic side via `SetupModal`.
- Free Drive streams a nine-tile road window from `src/three/StreamingRoadWorld.tsx`. A single translated tile group owns the terrain/asphalt/shoulder surfaces, curbs, scenery and explicit batched white/yellow lane dash geometry, keeping coordinates aligned while draw calls and memory stay bounded. Props are seeded by world tile, roadside tree collision records recycle on tile changes, and the road has no outer boundary wall. Fixed drill environments and parking objects do not stream.
- Road cross-section values live in `src/sim/road.ts` and drive the asphalt, dashed center paint, edge lines, curbs, shoulders, Free Drive curb collision bounds, and parallel-parking bay placement. The yellow center stripe is batched visual geometry and is not included in any drill's collision list; yellow parking-space dashes are also visual guides.
- The hatchback upper shell is a bevelled tapered planform with rounded body panels/bumpers and grille details. It remains a procedural low-poly model; collision dimensions still come from `VehicleProfile`.
- `VehicleProfile` now carries front/rear overhangs, track width, turning radius, driver-seat and steering-wheel reference positions, plus a steering-wheel ratio. Profiles are registered through `VEHICLE_PROFILES` with a default compact RHD hatchback so future vehicle selection can reuse the same simulation, collision, camera, and trajectory pipeline.
- Driver steering is now a self-contained SVG wheel control above the speed/stat area. It supplies only target input; the rendered control, simulation, front-wheel Ackermann angles, and trajectory all follow the one current `vehicle.steeringAngle`. Progressive drag sensitivity, steering interpolation rate and response curve are centralized in `STEERING_CONFIG` and the control mapping. Collision/correction/curb/time metrics are grouped into an expandable HUD panel.
- Expanded `smoke.mjs` to cover R/T separation, Free Drive curb impact, Driver/Top/Reverse camera cycle, reverse motion, parking collision stop, attempt storage, Exam lock/retry, Hill Start rollback, mobile bounds, and touch reverse.

## Coordinate / Simulation Conventions

- Units are metres, world `Y` is up. Vehicle-local `+X` is right, `+Z` is rear, and forward is `-Z`.
- At heading `0`, forward is world `(0, 0, -1)`. Positive heading and positive steering angle are left. Vehicle/corner yaw uses the Three.js `rotation.y` transform convention.
- Top-camera up is `(-sin(heading), 0, -cos(heading))`, the vehicle-forward vector; a turn rotates the road beneath the car so its nose stays screen-up. Driver camera is at local `+X` (RHD), around the seat center, and looks forward/down the road.
- `src/sim/road.ts` is the shared road cross-section: asphalt X `[-3.5, 3.5]`; painted center divider X `0` (visual-only, never an obstacle); lane centers `-1.75/+1.75`; edge lines `±3.35`; curb centers `±3.75` with width `0.5` (inner faces at `±3.5`); shoulders centered at `±4.6` with width `1.2`. Fixed drills use a 200 m road; Free Drive recycles 96 m tiles and starts at the left-lane center `x=-1.75`.
- Parallel parking target outer edge meets the curb's inner face at `x=3.5`; its center/width derive from the same curb and lane constants. Car path/finish outline remains visual-only; only parked-car and curb obstacle records participate in SAT.
- The body primitives are authored nose-first along local `+Z`, then placed under a child group rotated by `PI` about `Y` to face the physics `-Z` direction. That flip also maps the driver's local negative-X seat to world positive-X (RHD).
- Wheel locations use `+wheelbase/2` at the local front and `-wheelbase/2` at the rear, with profile track widths. Cylinder geometry is oriented so the axle is local X. Front wheel groups steer independently around Y; the inner wheel assembly rolls around X. `wheelSpin` integrates `velocity / wheelRadius`.
- `stepVehicle` is an arcade bicycle model: steering-rate limit, forward/reverse speed caps, braking, rolling resistance, engine braking on level ground, and a simple road-grade gravity term. It is not a tire/suspension/weight-transfer model.
- `carCorners` and obstacle OBBs use the same yaw transform. SAT currently operates in XZ; height is not part of collision tests.

## Architecture / Key Files

- `src/sim/vehicle.ts`: vehicle profile, gear and runtime state.
- `src/sim/road.ts`: authoritative road, lane, curb, shoulder, and marking coordinates reused by visuals, obstacles, and drills.
- `src/sim/physics.ts`: pure arcade dynamics (`stepVehicle`).
- `src/sim/obstacles.ts`, `src/sim/collision.ts`, `src/sim/roadWorld.ts`: obstacle types, transformed vehicle corners, SAT, curb clearance, and deterministic roadside props shared with the streamed environment.
- `src/sim/store.ts`: mutable 60-fps simulation state/input, Zustand HUD state, reset/scene revision, target geometry, and grade.
- `src/sim/SimulationLoop.tsx`: drill registry and runtime owner; collision response, counters, attempt finalization on abandonment, and ~10-Hz UI updates.
- `src/drills/DrivingDrill.ts`: common drill/result/metrics contract.
- `src/drills/ManeuverDrills.ts`: scenario data/factory and shared `scoreTargetArea` scorer.
- `src/drills/ParallelParkingDrill.ts`: flagship parallel geometry/coaching, using the common scorer.
- `src/drills/attemptHistory.ts`: bounded (100) localStorage history; no server/account sync.
- `src/three/Hatchback.tsx`, `Environment.tsx`, `StreamingRoadWorld.tsx`, `FollowCamera.tsx`, `Obstacles.tsx`, `CollisionOverlays.tsx`: tapered procedural vehicle, 10-Hz rear mirror capture, fixed and streamed road environments, Driver/Top/Reverse cameras, obstacles, and state-derived trajectory overlays.
- `src/ui/Simulator.tsx`, `DrillSelector.tsx`, `useKeyboardControls.ts`: mode/drill controls, HUD, touch/keyboard controls, result and history UI.
- `smoke.mjs`: Puppeteer Core browser-level smoke/E2E checks; screenshots write to `.smoke/`.

## Working vs. Partial

**Verified working:** app mount and rendering; Free Drive; selection/setup for all nine manoeuvres; safe D/R transmission controls; keyboard/touch driving; Free Drive curb collision stop/count; parallel target/curb geometry; explicit result submission; local attempt storage; Practice/Exam switch and post-submit freeze/retry; Hill Start rollback; mobile bounds; Driver/Top/Reverse camera cycle and rear mirror render without page errors. Dynamic parking guidelines are generated from vehicle steering angle, wheelbase, gear/direction and front/rear bumper position. The road cross-section and lane markings share `road.ts` coordinates; a browser check crosses the yellow center marking without collision, then verifies the roadside collision still stops the car. A 20-second straight Free Drive run passes z=-250 (multiple tiles) with zero contacts; its screenshot shows continuous terrain, asphalt, markings, curbs, and regenerated scenery. Parking reverse entry and all fixed drills still pass smoke checks.

**Partial:** scenario layouts and target poses are hand-authored. The displayed path is a 25-point quadratic Bezier between fixed start/control/target points, not a physics-generated or collision-validated ideal trajectory. Scoring is common but generic; it does not validate manoeuvre-specific phase order or local licensing rules. Coaching uses static prompts and reference points. History is only summarized (counts/best pass) and a few prior attempts are shown on a submitted result; there is no dedicated full history/progress view. The car/environment remain procedural and low-poly, not production assets. Mirror captures are intentionally low resolution to control GPU cost. Smoke does not yet drive directly into a roadside tree to assert tree collision response. No gamepad, i18n, moving traffic, accounts, or cross-device history.

## Known Bugs / Risks

1. Reference coaching is stateless: `getCoaching` finds the first reference point whose trigger is false at the current instant. After driving past a marker, its trigger becomes false again, so coaching can return to an earlier prompt. Store monotonic per-attempt reference progress and test forward/reverse crossings.
2. Exam hides the trajectory and coaching, but `ParkingSpaceOverlay` still renders reference-point markers. Hide teaching markers in Exam while retaining required bay/space boundaries.
3. `SimulationLoop` calls `computeCollisions` a second time after applying the already-computed result and discards that return value. Remove it or deliberately use its result; collision contacts are already written earlier in the frame.
4. Curb distance uses the axis-aligned bounds of the rotated vehicle corners, not exact oriented edge-to-segment distance; it can misstate angled curb clearance. Add geometry-focused tests and use exact segment/polygon distance.
5. Contact marker is placed at obstacle centre, not the actual SAT contact point. 2D collisions ignore vertical overlap; the grade model is deliberately simple.
6. There are no unit tests for SAT, scoring thresholds, direction/correction counting, or scenario reachability. Current browser coverage selects all drills but only drives/asserts Parallel Parking and Hill Start end-to-end.
7. `npm run build` reports a minified JS chunk around 1.03 MB (>500 kB warning). The package has no lint or test script.
8. The center mirror renders a 192x96 rear-facing scene at 10 Hz with the learner car hidden; side mirrors render independent low-resolution live views and the three Driver tiles refresh at 5 Hz. Verify useful rearward visibility and GPU performance on other browsers/devices.
9. Free Drive smoke covers long-distance tile recycling and curb collision response. Direct tree collision response has not yet been driven into and asserted in a browser test.

## Commands / Checks

```sh
npm install
npm run dev                 # Vite; defaults to port 5173, falls back if occupied
npm run typecheck           # tsc --noEmit
npm run build               # typecheck + production Vite build
APP_URL=http://127.0.0.1:5173/ node smoke.mjs
```

Smoke test browser defaults to `/Applications/Brave Browser.app/Contents/MacOS/Brave Browser`; override with `BROWSER_EXECUTABLE`. `OUT_DIR` changes the screenshot directory. There is no `npm run lint` or `npm test` script.

Checks run on the working tree: `npm run typecheck` and `npm run build` passed (with the existing bundle-size warning); the smoke suite covers browser console/page errors, all drills, transmission and steering controls, camera cycle, parallel collision/results, Exam freeze/retry, Hill Start rollback, and desktop/mobile touch assertions. Re-run `APP_URL=http://127.0.0.1:5175/ node smoke.mjs` after UI changes; its HUD extraction now accepts the collapsed stats summary. Driver, Top, and Reverse screenshots were previously captured; Top and Reverse visibly show the dynamically projected parking guides.

## Next Tasks (Priority)

1. Add browser checks for top-view front-up through a full U-turn, useful center-mirror rear visibility, and direct tree-trunk/compound-wall impacts; profile the mirror render target on mobile.
2. Fix monotonic reference-point progression; hide teaching markers/path/coaching/measurements consistently in Exam and add regression checks.
3. Add focused unit tests for corner transforms, rotated OBB SAT, curb distance, environment colliders, collision clamping/contact counting, finish boundaries, angle/stop thresholds, and correction/move counts.
4. Replace generic scenario prompts and Bezier overlays with manoeuvre-specific state machines and physically reachable, collision-checked trajectories; manually complete each parking/turn flow in browser tests.
5. Improve curb-distance/contact precision and replace obstacle-centre contact markers with actual contact locations; decide/document whether mirrors belong in collision bounds.
6. Add a dedicated attempt history/progress screen with unfinished/failed/passed filtering and per-drill trends; retain local-only persistence unless product requirements change.
7. Refresh the README roadmap/checklist, split the production bundle, and add an explicit lint/test script if desired.
