// Obstacle types and helpers for collision detection.
//
// Obstacles are metre-based world geometry. Environment-owned objects reuse
// these bounds for collision without rendering a duplicate primitive.

import { CURB_CENTER_X, CURB_WIDTH, ROAD_LENGTH } from './road'

export type Obstacle = (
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
) & { renderedByEnvironment?: boolean }

export const PRACTICE_BOUNDARY_X = 15
export const PRACTICE_BOUNDARY_LENGTH = ROAD_LENGTH
export const PRACTICE_GROUND_TREE_POSITIONS = [-1, 1].flatMap((side) =>
  Array.from({ length: 8 }, (_, index) => ({
    x: side * 12.4,
    z: -84 + index * 24,
  })),
)

export const FREE_DRIVE_OBSTACLES: Obstacle[] = [
  ...[-1, 1].map((side) => ({
    id: `practice-boundary-${side}`,
    kind: 'wall' as const,
    x: side * PRACTICE_BOUNDARY_X,
    z: 0,
    hx: 0.175,
    hz: PRACTICE_BOUNDARY_LENGTH / 2,
    yaw: 0,
    renderedByEnvironment: true,
  })),
  ...PRACTICE_GROUND_TREE_POSITIONS.map((tree, index) => ({
    id: `practice-tree-${index}`,
    kind: 'wall' as const,
    x: tree.x,
    z: tree.z,
    hx: 0.24,
    hz: 0.24,
    yaw: 0,
    renderedByEnvironment: true,
  })),
  ...[-1, 1].map((side) => ({
    id: `practice-curb-${side}`,
    kind: 'curb' as const,
    x: side * CURB_CENTER_X,
    zMin: -ROAD_LENGTH / 2,
    zMax: ROAD_LENGTH / 2,
    width: CURB_WIDTH,
    renderedByEnvironment: true,
  })),
]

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
