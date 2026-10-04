import type { VehicleProfile, VehicleState } from './vehicle'

export interface TrajectoryPoint {
  x: number
  z: number
  heading: number
  distance: number
}

/** Predict the centerline of the front or rear bumper from the bicycle model. */
export function projectVehiclePath(
  vehicle: VehicleState,
  profile: VehicleProfile,
  direction: 1 | -1,
  length = 9,
  steps = 30,
): TrajectoryPoint[] {
  const curvature = Math.tan(vehicle.steeringAngle) / profile.wheelbase
  const bumperOffset = profile.length / 2
  const points: TrajectoryPoint[] = []

  for (let index = 0; index <= steps; index += 1) {
    const distance = (length * index) / steps
    // Advance the vehicle center from its current pose, then project the
    // selected bumper at that future heading. This keeps sample zero exactly
    // on the current front/rear bumper instead of double-counting its offset.
    const signedDistance = direction * distance
    const heading = vehicle.heading + curvature * signedDistance
    let centerX: number
    let centerZ: number
    if (Math.abs(curvature) < 1e-5) {
      centerX = vehicle.x - Math.sin(vehicle.heading) * signedDistance
      centerZ = vehicle.z - Math.cos(vehicle.heading) * signedDistance
    } else {
      centerX = vehicle.x + (Math.cos(heading) - Math.cos(vehicle.heading)) / curvature
      centerZ = vehicle.z + (Math.sin(vehicle.heading) - Math.sin(heading)) / curvature
    }
    const forwardX = -Math.sin(heading)
    const forwardZ = -Math.cos(heading)
    points.push({
      x: centerX + direction * forwardX * bumperOffset,
      z: centerZ + direction * forwardZ * bumperOffset,
      heading,
      distance,
    })
  }
  return points
}
