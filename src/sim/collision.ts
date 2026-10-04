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
    x: ob.x + p.x * c + p.z * s,
    z: ob.z - p.x * s + p.z * c,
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
function curbDistance(
  car: { x: number; z: number }[],
  curb: { x: number; zMin: number; zMax: number; width: number },
): number {
  const minCarX = Math.min(...car.map((point) => point.x))
  const maxCarX = Math.max(...car.map((point) => point.x))
  const minCarZ = Math.min(...car.map((point) => point.z))
  const maxCarZ = Math.max(...car.map((point) => point.z))
  const dx = Math.max(0, curb.x - curb.width / 2 - maxCarX, minCarX - curb.x - curb.width / 2)
  const dz = Math.max(0, curb.zMin - maxCarZ, minCarZ - curb.zMax)
  return Math.hypot(dx, dz)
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
      minCurb = Math.min(minCurb, curbDistance(carCornersArr, ob))
    }
    const obCorners = ob.kind === 'curb'
      ? obbCorners({
          x: ob.x,
          z: (ob.zMin + ob.zMax) / 2,
          hx: ob.width / 2,
          hz: (ob.zMax - ob.zMin) / 2,
          yaw: 0,
        })
      : obbCorners(ob)
    if (obbIntersect(carCornersArr, obCorners)) {
      contacts.push({
        x: ob.x,
        z: ob.kind === 'curb' ? (ob.zMin + ob.zMax) / 2 : ob.z,
        obstacleId: ob.id,
      })
    }
  }

  return {
    contacts,
    hasContact: contacts.length > 0,
    curbDist: minCurb,
  }
}
