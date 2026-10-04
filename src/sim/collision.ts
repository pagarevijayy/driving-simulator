// Collision detection using 2D OBB (oriented bounding box) SAT.
// Returns which obstacles the car currently touches, plus the closest
// curb distance. Pure functions — no side effects.

import type { VehicleProfile, VehicleState } from './vehicle'
import type { Obstacle } from './obstacles'
import { carCorners } from './obstacles'

export interface CollisionContact {
  x: number
  z: number
  obstacleId: string
}

export interface CollisionResult {
  contacts: CollisionContact[]
  hasContact: boolean
  curbDist: number
}

/** Project OBB corners onto an axis. Returns [min, max]. */
function projectOntoAxis(corners: { x: number; z: number }[], axis: { x: number; z: number }): [number, number] {
  let mn = Infinity
  let mx = -Infinity
  for (const c of corners) {
    const p = c.x * axis.x + c.z * axis.z
    if (p < mn) mn = p
    if (p > mx) mx = p
  }
  return [mn, mx]
}

/** Build 4 world-space corners for a 2D OBB obstacle. */
function obbCorners(ob: { x: number; z: number; hx: number; hz: number; yaw: number }): { x: number; z: number }[] {
  const c = Math.cos(ob.yaw)
  const s = Math.sin(ob.yaw)
  const local: { x: number; z: number }[] = [
    { x: -ob.hx, z: -ob.hz },
    { x: ob.hx, z: -ob.hz },
    { x: ob.hx, z: ob.hz },
    { x: -ob.hx, z: ob.hz },
  ]
  return local.map((p) => ({
    x: ob.x + p.x * c - p.z * s,
    z: ob.z + p.x * s + p.z * c,
  }))
}

/** SAT overlap test between two OBBs. Returns true if they intersect. */
function obbIntersect(a: { x: number; z: number }[], b: { x: number; z: number }[]): boolean {
  const axes = [
    { x: 1, z: 0 },
    { x: 0, z: 1 },
    // Edge normals for each box.
    ...edges(a),
    ...edges(b),
  ]
  for (const ax of axes) {
    const [minA, maxA] = projectOntoAxis(a, ax)
    const [minB, maxB] = projectOntoAxis(b, ax)
    if (maxA < minB || maxB < minA) return false
  }
  return true
}

function edges(corners: { x: number; z: number }[]): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = []
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]
    const b = corners[(i + 1) % corners.length]
    const ex = b.x - a.x
    const ez = b.z - a.z
    const len = Math.hypot(ex, ez) || 1
    // Normal: rotate edge by +90° in XZ plane (using right-hand rule
    // about +Y). (x, z) -> (-z, x).
    out.push({ x: -ez / len, z: ex / len })
  }
  return out
}

/** Point-to-curb-segment distance on the lateral (x) axis. */
function curbDistance(x: number, z: number, curb: { x: number; zMin: number; zMax: number; width: number }): number {
  // Curb face is at x = curb.x (with `width` extending inward/outward).
  // The learner car is normally on the road side, so distance is the
  // lateral gap between the car corner and the curb face.
  if (z < curb.zMin || z > curb.zMax) {
    // Not within the curb segment — use nearest endpoint distance.
    const dStart = Math.hypot(x - curb.x, z - curb.zMin)
    const dEnd = Math.hypot(x - curb.x, z - curb.zMax)
    return Math.min(dStart, dEnd)
  }
  return Math.abs(x - curb.x)
}

/**
 * Compute collisions for the current vehicle state against all obstacles.
 * Returns contact points and the minimum curb distance across all 4 corners.
 */
export function computeCollisions(
  vehicle: VehicleState,
  profile: VehicleProfile,
  obstacles: Obstacle[],
): CollisionResult {
  const carCornersArr = carCorners(
    vehicle.x,
    vehicle.z,
    vehicle.heading,
    profile.length,
    profile.width,
  )
  const contacts: CollisionContact[] = []
  let minCurb = Infinity

  for (const ob of obstacles) {
    if (ob.kind === 'curb') {
      for (const c of carCornersArr) {
        const d = curbDistance(c.x, c.z, ob)
        if (d < minCurb) minCurb = d
      }
      continue
    }
    // parkedCar and wall share OBB collision.
    const obCorners = obbCorners(ob)
    if (obbIntersect(carCornersArr, obCorners)) {
      // Report contact at obstacle centre for now.
      contacts.push({ x: ob.x, z: ob.z, obstacleId: ob.id })
    }
  }

  return {
    contacts,
    hasContact: contacts.length > 0,
    curbDist: minCurb,
  }
}
