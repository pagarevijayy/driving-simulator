// Obstacle types and helpers for collision detection.
//
// Obstacles are metre-based world geometry. Environment-owned objects reuse
// these bounds for collision without rendering a duplicate primitive.

import { CURB_WIDTH, getRoadLayout, type RoadLaneCount } from './road'
import { ROAD_TILE_LENGTH, ROAD_TILE_RADIUS, roadsideScenery, tileIdAt } from './roadWorld'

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

let freeDriveObstacleTile = Number.NaN
let freeDriveObstacleLanes: RoadLaneCount = 2
let freeDriveObstacleCache: Obstacle[] = []

/** Reuse collision records until the player enters a new streamed tile. */
export function freeDriveObstaclesAt(z: number, lanes: RoadLaneCount = 2): Obstacle[] {
  const centerTile = tileIdAt(z)
  if (centerTile === freeDriveObstacleTile && lanes === freeDriveObstacleLanes) return freeDriveObstacleCache
  freeDriveObstacleTile = centerTile
  freeDriveObstacleLanes = lanes
  const centerZ = centerTile * ROAD_TILE_LENGTH
  const layout = getRoadLayout(lanes)
  const scenery = Array.from(
    { length: ROAD_TILE_RADIUS * 2 + 1 },
    (_, index) => ({ tileId: centerTile + index - ROAD_TILE_RADIUS }),
  )
  const visibleTrees = scenery.flatMap(({ tileId }) =>
    roadsideScenery(tileId).trees.map((tree, index) => ({
      id: `free-drive-tree-${tileId}-${index}`,
      kind: 'wall' as const,
      x: tree.x,
      z: tileId * ROAD_TILE_LENGTH + tree.z,
      hx: 0.24 * tree.scale,
      hz: 0.24 * tree.scale,
      yaw: 0,
      renderedByEnvironment: true,
    })),
  )
  const curbReach = (ROAD_TILE_RADIUS + 2) * ROAD_TILE_LENGTH
  freeDriveObstacleCache = [
    ...visibleTrees,
    ...[-1, 1].map((side) => ({
      id: `free-drive-curb-${side}`,
      kind: 'curb' as const,
      x: side * layout.curbCenterX,
      zMin: centerZ - curbReach,
      zMax: centerZ + curbReach,
      width: CURB_WIDTH,
      renderedByEnvironment: true,
    })),
  ]
  return freeDriveObstacleCache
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
