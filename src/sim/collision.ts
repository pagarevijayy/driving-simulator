// Collision detection using 2D OBB (oriented bounding box) SAT, exact curb
// edge distance, contact point localization, and 6-zone ultrasonic sensors.

import type { VehicleProfile, VehicleState } from './vehicle'
import type { Obstacle } from './obstacles'
import { carCorners } from './obstacles'

export interface CollisionContact {
  x: number
  z: number
  obstacleId: string
}

export interface UltrasonicZones {
  frontLeft: number
  frontCenter: number
  frontRight: number
  rearLeft: number
  rearCenter: number
  rearRight: number
  minAll: number
}

export interface CollisionResult {
  contacts: CollisionContact[]
  hasContact: boolean
  curbDist: number
  sensors: UltrasonicZones
}

const SENSOR_MAX_RANGE = 2.5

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

function obstacleAsObb(ob: Obstacle): { x: number; z: number; hx: number; hz: number; yaw: number } {
  if (ob.kind === 'curb') {
    return {
      x: ob.x,
      z: (ob.zMin + ob.zMax) / 2,
      hx: ob.width / 2,
      hz: (ob.zMax - ob.zMin) / 2,
      yaw: 0,
    }
  }
  return ob
}

/** SAT overlap test between two OBBs. Returns true if they intersect. */
function obbIntersect(a: { x: number; z: number }[], b: { x: number; z: number }[]): boolean {
  const axes = [...edges(a), ...edges(b)]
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
    out.push({ x: -ez / len, z: ex / len })
  }
  return out
}

/** Exact distance from a world point (px, pz) to an OBB. */
function pointToObbDistance(
  px: number,
  pz: number,
  ob: { x: number; z: number; hx: number; hz: number; yaw: number },
): number {
  const dx = px - ob.x
  const dz = pz - ob.z
  const c = Math.cos(ob.yaw)
  const s = Math.sin(ob.yaw)
  // Inverse rotation of (x' = x*c + z*s, z' = -x*s + z*c)
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const qx = Math.max(0, Math.abs(lx) - ob.hx)
  const qz = Math.max(0, Math.abs(lz) - ob.hz)
  return Math.hypot(qx, qz)
}

/** Closest point on an OBB to a world point, plus distance. */
function closestPointOnObb(
  px: number,
  pz: number,
  ob: { x: number; z: number; hx: number; hz: number; yaw: number },
): { x: number; z: number; dist: number } {
  const dx = px - ob.x
  const dz = pz - ob.z
  const c = Math.cos(ob.yaw)
  const s = Math.sin(ob.yaw)
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const cx = Math.max(-ob.hx, Math.min(ob.hx, lx))
  const cz = Math.max(-ob.hz, Math.min(ob.hz, lz))
  const dist = Math.hypot(lx - cx, lz - cz)
  return {
    x: ob.x + cx * c + cz * s,
    z: ob.z - cx * s + cz * c,
    dist,
  }
}

/** Exact minimum distance between the 4 rotated vehicle corners/edges and curb segment. */
function curbDistance(
  car: { x: number; z: number }[],
  curb: { x: number; zMin: number; zMax: number; width: number },
): number {
  const ob = {
    x: curb.x,
    z: (curb.zMin + curb.zMax) / 2,
    hx: curb.width / 2,
    hz: (curb.zMax - curb.zMin) / 2,
    yaw: 0,
  }
  if (obbIntersect(car, obbCorners(ob))) return 0
  let min = Infinity
  for (const pt of car) {
    min = Math.min(min, pointToObbDistance(pt.x, pt.z, ob))
  }
  return min
}

function vehiclePointXZ(
  x: number,
  z: number,
  heading: number,
  localX: number,
  localZ: number,
): { x: number; z: number } {
  const c = Math.cos(heading)
  const s = Math.sin(heading)
  return {
    x: x + localX * c + localZ * s,
    z: z - localX * s + localZ * c,
  }
}

/** Compute 6 bumper sensor distances (fl, fc, fr, rl, rc, rr) to nearby obstacles. */
function computeSensors(
  vehicle: VehicleState,
  profile: VehicleProfile,
  obstacles: Obstacle[],
): UltrasonicZones {
  const hw = profile.width * 0.42
  const hl = profile.length * 0.5
  const probes = {
    frontLeft: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, -hw, -hl),
    frontCenter: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, 0, -hl),
    frontRight: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, hw, -hl),
    rearLeft: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, -hw, hl),
    rearCenter: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, 0, hl),
    rearRight: vehiclePointXZ(vehicle.x, vehicle.z, vehicle.heading, hw, hl),
  }

  const out: UltrasonicZones = {
    frontLeft: SENSOR_MAX_RANGE,
    frontCenter: SENSOR_MAX_RANGE,
    frontRight: SENSOR_MAX_RANGE,
    rearLeft: SENSOR_MAX_RANGE,
    rearCenter: SENSOR_MAX_RANGE,
    rearRight: SENSOR_MAX_RANGE,
    minAll: SENSOR_MAX_RANGE,
  }

  for (const ob of obstacles) {
    const obb = obstacleAsObb(ob)
    for (const key of ['frontLeft', 'frontCenter', 'frontRight', 'rearLeft', 'rearCenter', 'rearRight'] as const) {
      const p = probes[key]
      const d = pointToObbDistance(p.x, p.z, obb)
      if (d < out[key]) out[key] = d
      if (d < out.minAll) out.minAll = d
    }
  }
  return out
}

/**
 * Compute collisions for the current vehicle state against all obstacles.
 * Returns contact points, exact curb distance, and 6-zone sensor readings.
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
    const obb = obstacleAsObb(ob)
    const obCorners = obbCorners(obb)
    if (obbIntersect(carCornersArr, obCorners)) {
      // Find the closest corner of the vehicle to this obstacle for an accurate contact marker.
      let best = { x: obb.x, z: obb.z, dist: Infinity }
      for (const corner of carCornersArr) {
        const hit = closestPointOnObb(corner.x, corner.z, obb)
        if (hit.dist < best.dist) best = hit
      }
      contacts.push({
        x: best.x,
        z: best.z,
        obstacleId: ob.id,
      })
    }
  }

  return {
    contacts,
    hasContact: contacts.length > 0,
    curbDist: minCurb,
    sensors: computeSensors(vehicle, profile, obstacles),
  }
}
