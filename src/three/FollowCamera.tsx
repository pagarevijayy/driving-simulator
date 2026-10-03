// Chase camera: follows behind and above the car, with a subtle lag.
// Top camera: bird's eye view directly above.

import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'


export function FollowCamera() {
  const { camera } = useThree()
  const desired = useRef(new THREE.Vector3())
  const lookAt = useRef(new THREE.Vector3())

  useFrame((_, dt) => {
    const mode = useUI.getState().camera
    const v = sim.vehicle

    // Compute desired camera position from vehicle position + heading.
    // Vehicle forward in world = (-sin(heading), -cos(heading)) on XZ.
    // The chase camera sits BEHIND the car, which is the opposite of
    // forward: behind vector = (+sin(heading), +cos(heading)).
    // This keeps the camera behind the car regardless of heading.
    const s = Math.sin(v.heading)
    const c = Math.cos(v.heading)
    const oy = mode === 'chase' ? 4.2 : 22
    const oz = mode === 'chase' ? 6.5 : 0.01

    const wx = v.x + oz * s
    const wz = v.z + oz * c
    desired.current.set(wx, v.y + oy, wz)

    // Smoothly interpolate camera position.
    const lerp = 1 - Math.pow(0.001, Math.min(dt, 0.1))
    camera.position.lerp(desired.current, lerp)

    // Look slightly ahead of the car, or straight down in top mode.
    if (mode === 'top') {
      lookAt.current.set(v.x, 0, v.z)
    } else {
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
