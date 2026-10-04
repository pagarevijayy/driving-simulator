// Three vehicle-relative views: RHD driver, car-aligned top, and rear camera.

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'


export function FollowCamera() {
  const { camera } = useThree()
  const desired = useRef(new THREE.Vector3())
  const lookAt = useRef(new THREE.Vector3())

  useFrame((_, dt) => {
    const mode = useUI.getState().camera
    const v = sim.vehicle

    if (mode === 'driver') {
      const perspective = camera as THREE.PerspectiveCamera
      if (perspective.fov !== 68) {
        perspective.fov = 68
        perspective.updateProjectionMatrix()
      }
      const driverX = INDIAN_HATCHBACK.driverSeatPosition.x
      const eyeY = INDIAN_HATCHBACK.driverSeatPosition.y + 0.28
      // Sit behind the steering wheel, with the wheel/dash in the lower view
      // and the forward sightline clear through the windshield.
      desired.current.copy(vehiclePoint(v.x, v.z, v.heading, driverX, eyeY, INDIAN_HATCHBACK.driverSeatPosition.z))
      lookAt.current.copy(vehiclePoint(v.x, v.z, v.heading, driverX, eyeY - 0.18, -INDIAN_HATCHBACK.length * 3))
      camera.position.lerp(desired.current, 1 - Math.pow(0.001, Math.min(dt, 0.1)))
      camera.up.set(0, 1, 0)
      camera.lookAt(lookAt.current)
      return
    }

    if (mode === 'reverse') {
      const perspective = camera as THREE.PerspectiveCamera
      if (perspective.fov !== 88) {
        perspective.fov = 88
        perspective.updateProjectionMatrix()
      }
      const cameraY = Math.max(1.15, INDIAN_HATCHBACK.height * 0.72)
      desired.current.copy(vehiclePoint(v.x, v.z, v.heading, 0, cameraY, INDIAN_HATCHBACK.length * 0.48))
      lookAt.current.copy(vehiclePoint(v.x, v.z, v.heading, 0, 0.42, INDIAN_HATCHBACK.length * 0.48 + 9))
      camera.position.lerp(desired.current, 1 - Math.pow(0.001, Math.min(dt, 0.1)))
      camera.up.set(0, 1, 0)
      camera.lookAt(lookAt.current)
      return
    }

    if (mode === 'chase') {
      const perspective = camera as THREE.PerspectiveCamera
      if (perspective.fov !== 55) {
        perspective.fov = 55
        perspective.updateProjectionMatrix()
      }
      const s = Math.sin(v.heading)
      const c = Math.cos(v.heading)
      desired.current.set(v.x + 6.5 * s, v.y + 4.2, v.z + 6.5 * c)
      camera.position.lerp(desired.current, 1 - Math.pow(0.001, Math.min(dt, 0.1)))
      camera.up.set(0, 1, 0)
      lookAt.current.set(v.x - s * 1.2, v.y + 0.8, v.z - c * 1.2)
      camera.lookAt(lookAt.current)
      return
    }

    const perspective = camera as THREE.PerspectiveCamera

    // Forward vector (world, XZ) = (-sin(heading), -cos(heading)).
    // Behind vector = opposite of forward = (+sin(heading), +cos(heading)).
    // Top view remains aligned with the vehicle's forward axis.
    const s = Math.sin(v.heading)
    const c = Math.cos(v.heading)
    // High overhead framing keeps straight lane markings parallel on screen
    // while retaining the complete vehicle footprint and nearby road context.
    const oy = 28
    const oz = 0.01

    const wx = v.x + oz * s
    const wz = v.z + oz * c
    desired.current.set(wx, v.y + oy, wz)

    const lerp = 1 - Math.pow(0.001, Math.min(dt, 0.1))
    camera.position.lerp(desired.current, lerp)

    camera.up.set(-s, 0, -c)
    lookAt.current.set(v.x, 0, v.z)

    camera.lookAt(lookAt.current)
    // Use an orthographic projection for Top View. This prevents straight
    // lane markings and curbs from fanning across the frame as perspective
    // depth changes, which made correctly aligned segments look stacked.
    const aspect = perspective.aspect || 1
    const halfHeight = 12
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
