// Obstacle types and helpers for collision detection.
//
// Phase 2 scope: parked cars, walls, and curb segments. Cones come later
// (Phase 4's reverse-S and hill-start use them heavily).

export type Obstacle =
  | {
      id: string
      kind: 'parkedCar'
      // Centre in world XZ (metres).
      x: number
      z: number
      // Half-extents (metres). For parked cars, hx is lateral half-width and
      // hz is longitudinal half-length.
      hx: number
      hz: number
      // Yaw in radians. 0 means hx/hz are axis-aligned.
      yaw: number
    }
  | {
      id: string
      kind: 'wall'
      x: number
      z: number
      hx: number
      hz: number
      yaw: number
    }
  | {
      id: string
      kind: 'curb'
      // Curb segment runs along the Z axis. x is the lateral position
      // where the curb face sits. zMin..zMax bounds the segment.
      x: number
      zMin: number
      zMax: number
      width: number
    }

/** Compute a car's 4 world-space corners given its profile and pose. */
export function carCorners(
  x: number,
  z: number,
  heading: number,
  length: number,
  width: number,
): { x: number; z: number }[] {
  const hl = length / 2
  const hw = width / 2
  const s = Math.sin(heading)
  const c = Math.cos(heading)
  // Local corners (vehicle frame: +X = right, -Z = forward).
  const local: { x: number; z: number }[] = [
    { x: -hw, z: -hl }, // front-left
    { x: hw, z: -hl },  // front-right
    { x: hw, z: hl },   // rear-right
    { x: -hw, z: hl },  // rear-left
  ]
  // Match THREE.Object3D rotation.y: x' = x*cos + z*sin, z' = -x*sin + z*cos.
  return local.map((p) => ({
    x: x + p.x * c + p.z * s,
    z: z - p.x * s + p.z * c,
  }))
}
