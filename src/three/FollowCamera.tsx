// Chase camera: follows behind and above the car, with a subtle lag.
// Top camera: bird's eye view directly above.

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
      if (perspective.fov !== 76) {
        perspective.fov = 76
        perspective.updateProjectionMatrix()
      }
      const driverX = INDIAN_HATCHBACK.width * 0.22
      const eyeY = INDIAN_HATCHBACK.height * 0.83
      desired.current.copy(vehiclePoint(v.x, v.z, v.heading, driverX, eyeY, 0.02))
      lookAt.current.copy(vehiclePoint(v.x, v.z, v.heading, driverX, eyeY - 0.02, -INDIAN_HATCHBACK.length * 1.75))
      camera.position.lerp(desired.current, 1 - Math.pow(0.001, Math.min(dt, 0.1)))
      camera.up.set(0, 1, 0)
      camera.lookAt(lookAt.current)
      return
    }

    const perspective = camera as THREE.PerspectiveCamera
    if (perspective.fov !== 55) {
      perspective.fov = 55
      perspective.updateProjectionMatrix()
    }

    // Forward vector (world, XZ) = (-sin(heading), -cos(heading)).
    // Behind vector = opposite of forward = (+sin(heading), +cos(heading)).
    // The chase camera sits BEHIND the car, so it uses the behind vector.
    const s = Math.sin(v.heading)
    const c = Math.cos(v.heading)
    const oy = mode === 'chase' ? 4.2 : 22
    const oz = mode === 'chase' ? 6.5 : 0.01

    const wx = v.x + oz * s
    const wz = v.z + oz * c
    desired.current.set(wx, v.y + oy, wz)

    const lerp = 1 - Math.pow(0.001, Math.min(dt, 0.1))
    camera.position.lerp(desired.current, lerp)

    if (mode === 'top') {
      camera.up.set(0, 0, -1)
      lookAt.current.set(v.x, 0, v.z)
    } else {
      camera.up.set(0, 1, 0)
      // Look AHEAD of the car along the forward vector.
      const lookForward = 1.2
      lookAt.current.set(
        v.x + -Math.sin(v.heading) * lookForward,
        v.y + 0.8,
        v.z + -Math.cos(v.heading) * lookForward,
      )
    }

    camera.lookAt(lookAt.current)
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
