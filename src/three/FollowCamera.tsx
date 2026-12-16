// Vehicle-relative cameras: RHD/LHD driver cockpit (with head-look),
// orthographic top-down, perspective chase, and rear reverse camera.

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI, type CameraId } from '../sim/store'
import { getActiveVehicleProfile } from '../sim/vehicle'

export function FollowCamera() {
  const { camera } = useThree()
  const desired = useRef(new THREE.Vector3())
  const lookAt = useRef(new THREE.Vector3())
  const lastMode = useRef<CameraId | null>(null)
  const lastRevision = useRef(-1)

  useFrame((_, dt) => {
    const ui = useUI.getState()
    const mode = ui.camera
    const v = sim.vehicle
    const profile = getActiveVehicleProfile()
    const perspective = camera as THREE.PerspectiveCamera
    const switchedMode = lastMode.current !== mode
    const resetOccurred = lastRevision.current !== ui.sceneRevision
    lastMode.current = mode
    lastRevision.current = ui.sceneRevision

    // Restore perspective projection whenever leaving Top View (which overwrites
    // projectionMatrix with an orthographic matrix without changing .fov).
    const ensurePerspective = (fov: number) => {
      if (switchedMode || resetOccurred || Math.abs(perspective.fov - fov) > 0.01) {
        perspective.fov = fov
        perspective.updateProjectionMatrix()
      }
    }

    const alpha = switchedMode || resetOccurred
      ? 1
      : 1 - Math.pow(0.001, Math.min(dt, 0.1))

    if (mode === 'driver') {
      ensurePerspective(68)
      const sideSign = sim.traffic.steeringSide === 'RIGHT' ? 1 : -1
      const driverX = sideSign * Math.abs(profile.driverSeatPosition.x)
      const eyeY = v.y + profile.driverSeatPosition.y + 0.14
      const seatZ = profile.driverSeatPosition.z
      desired.current.copy(vehiclePoint(v.x, v.z, v.heading, driverX, eyeY, seatZ))

      // Support hold-to-look-around in cockpit view; decays smoothly when released.
      const headYaw = sim.headLookYaw
      const headPitch = sim.headLookPitch
      const lookDist = 14
      const localLookX = driverX - Math.sin(headYaw) * lookDist
      const localLookZ = seatZ - Math.cos(headYaw) * lookDist
      const localLookY = eyeY - 0.35 + Math.sin(headPitch) * 4
      lookAt.current.copy(vehiclePoint(v.x, v.z, v.heading, localLookX, localLookY, localLookZ))

      camera.position.lerp(desired.current, alpha)
      camera.up.set(0, 1, 0)
      camera.lookAt(lookAt.current)
      return
    }

    if (mode === 'reverse') {
      ensurePerspective(92)
      const cameraY = v.y + Math.max(1.05, profile.height * 0.68)
      desired.current.copy(vehiclePoint(v.x, v.z, v.heading, 0, cameraY, profile.length * 0.49))
      lookAt.current.copy(vehiclePoint(v.x, v.z, v.heading, 0, v.y + 0.35, profile.length * 0.49 + 8.5))
      camera.position.lerp(desired.current, alpha)
      camera.up.set(0, 1, 0)
      camera.lookAt(lookAt.current)
      return
    }

    if (mode === 'chase') {
      ensurePerspective(55)
      const s = Math.sin(v.heading)
      const c = Math.cos(v.heading)
      desired.current.set(v.x + 6.5 * s, v.y + 3.8, v.z + 6.5 * c)
      camera.position.lerp(desired.current, alpha)
      camera.up.set(0, 1, 0)
      lookAt.current.set(v.x - s * 1.4, v.y + 0.75, v.z - c * 1.4)
      camera.lookAt(lookAt.current)
      return
    }

    // Top View (orthographic bird's-eye aligned with vehicle forward axis)
    const s = Math.sin(v.heading)
    const c = Math.cos(v.heading)
    const oy = 28
    const oz = 0.01
    desired.current.set(v.x + oz * s, v.y + oy, v.z + oz * c)
    camera.position.lerp(desired.current, alpha)
    camera.up.set(-s, 0, -c)
    lookAt.current.set(v.x, v.y, v.z)
    camera.lookAt(lookAt.current)

    const aspect = perspective.aspect || 1
    const halfHeight = 11.5
    const halfWidth = halfHeight * aspect
    perspective.projectionMatrix.makeOrthographic(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.1, 300)
    perspective.projectionMatrixInverse.copy(perspective.projectionMatrix).invert()
  })

  return null
}

function vehiclePoint(
  x: number,
  z: number,
  heading: number,
  localX: number,
  y: number,
  localZ: number,
): THREE.Vector3 {
  const c = Math.cos(heading)
  const s = Math.sin(heading)
  return new THREE.Vector3(
    x + localX * c + localZ * s,
    y,
    z - localX * s + localZ * c,
  )
}
