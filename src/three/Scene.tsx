// Main Three.js scene: sky + environment + car + cameras + sim loop.

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Environment } from './Environment'
import { Hatchback } from './Hatchback'
import { FollowCamera } from './FollowCamera'
import { Obstacles } from './Obstacles'
import { CollisionOverlays, ParkingSpaceOverlay } from './CollisionOverlays'
import { SimulationLoop } from '../sim/SimulationLoop'
import { sim, useUI } from '../sim/store'
import { INDIAN_HATCHBACK } from '../sim/vehicle'

export function Scene() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{
        position: [0, 5, 8],
        fov: 55,
        near: 0.1,
        far: 300,
      }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#c8d4e2']} />
      <Sky
        distance={450000}
        sunPosition={[80, 40, 20]}
        turbidity={6}
        rayleigh={1.2}
        mieCoefficient={0.005}
        mieDirectionalG={0.8}
      />
      <Environment />
      <Obstacles />
      <ParkingSpaceOverlay />
      <Hatchback />
      <CollisionOverlays />
      <FollowCamera />
      <DriverMirrorTiles />
      <SimulationLoop />
    </Canvas>
  )
}

/** Three live rectangular mirror views shown only from the Driver camera. */
function DriverMirrorTiles() {
  const { gl, scene, camera } = useThree()
  const overlay = useMemo(() => new THREE.Group(), [])
  const dragOverlay = useRef<THREE.Group>(null!)
  const targets = useMemo(() => [0, 1, 2].map(() => new THREE.WebGLRenderTarget(128, 64, { depthBuffer: true })), [])
  const mirrorCameras = useMemo(() => [0, 1, 2].map(() => new THREE.PerspectiveCamera(68, 2, 0.1, 100)), [])
  const renderTimer = useRef(0)
  const [positions, setPositions] = useState(() => [-0.48, 0, 0.48].map((x) => ({ x, y: 0.40 })))
  const drag = useRef<{ index: number; startX: number; startY: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const geometry = new THREE.PlaneGeometry(0.42, 0.22)
    positions.forEach(({ x, y }, index) => {
      const material = new THREE.MeshBasicMaterial({
        map: targets[index].texture,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      const tile = new THREE.Mesh(geometry, material)
      tile.position.set(x, y, -1.22)
      tile.renderOrder = 1000
      overlay.add(tile)
    })
    return () => {
      overlay.clear()
      geometry.dispose()
      targets.forEach((target) => target.dispose())
    }
  }, [overlay, targets])

  useEffect(() => {
    positions.forEach((position, index) => {
      const tile = overlay.children[index]
      if (tile) tile.position.set(position.x, position.y, -1.22)
    })
  }, [overlay, positions])

  // Keep the WebGL tiles draggable without introducing a second DOM mirror implementation.
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const active = drag.current
      if (!active) return
      const nextX = Math.max(-0.95, Math.min(0.95, active.x + (event.clientX - active.startX) / 520))
      const nextY = Math.max(0.08, Math.min(0.82, active.y - (event.clientY - active.startY) / 520))
      setPositions((current) => current.map((position, index) => index === active.index ? { x: nextX, y: nextY } : position))
    }
    const up = () => { drag.current = null }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  useFrame((_, delta) => {
    const active = useUI.getState().camera === 'driver'
    overlay.visible = active
    dragOverlay.current.visible = active
    dragOverlay.current.position.copy(camera.position)
    dragOverlay.current.quaternion.copy(camera.quaternion)
    if (!active) return

    overlay.position.copy(camera.position)
    overlay.quaternion.copy(camera.quaternion)
    renderTimer.current += delta
    if (renderTimer.current < 0.2) return
    renderTimer.current = 0
    const vehicle = sim.vehicle
    const views = [
      { x: -INDIAN_HATCHBACK.width * 0.48, targetX: -INDIAN_HATCHBACK.width * 1.35 },
      { x: 0, targetX: 0 },
      { x: INDIAN_HATCHBACK.width * 0.48, targetX: INDIAN_HATCHBACK.width * 1.35 },
    ]
    const wasVisible = overlay.visible
    overlay.visible = false
    try {
      views.forEach((view, index) => {
        const mirrorCamera = mirrorCameras[index]
        const position = vehiclePoint(vehicle.x, vehicle.z, vehicle.heading, view.x, vehicle.y + INDIAN_HATCHBACK.height * 0.84, 0.18)
        const target = vehiclePoint(vehicle.x, vehicle.z, vehicle.heading, view.targetX, vehicle.y + 0.75, 8.5)
        mirrorCamera.position.copy(position)
        mirrorCamera.lookAt(target)
        mirrorCamera.updateProjectionMatrix()
        gl.setRenderTarget(targets[index])
        gl.clear()
        gl.render(scene, mirrorCamera)
      })
    } finally {
      gl.setRenderTarget(null)
      overlay.visible = wasVisible
    }
  })

  return (
    <>
      <primitive object={overlay} />
      <group ref={dragOverlay}>
        {positions.map((position, index) => (
          <mesh
            key={`mirror-drag-${index}`}
            position={[position.x, position.y, -1.22]}
            onPointerDown={(event) => {
              if (useUI.getState().camera !== 'driver') return
              event.stopPropagation()
              drag.current = { index, startX: event.clientX, startY: event.clientY, x: position.x, y: position.y }
            }}
          >
            <planeGeometry args={[0.42, 0.22]} />
            <meshBasicMaterial transparent opacity={0} depthTest={false} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  )
}

function vehiclePoint(x: number, z: number, heading: number, localX: number, y: number, localZ: number): THREE.Vector3 {
  const c = Math.cos(heading)
  const s = Math.sin(heading)
  return new THREE.Vector3(x + localX * c + localZ * s, y, z - localX * s + localZ * c)
}
