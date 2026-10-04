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
      lookAt.current.set(v.x, 0, v.z)
    } else {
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
