// Shared lighting plus fixed drill scenery or the recycled Free Drive world.

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import { ROAD_WIDTH, ROAD_LENGTH, ROAD_EDGE_LINE_X, CENTER_DIVIDER_X, LANE_DASH_LENGTH, LANE_DASH_PERIOD, CURB_CENTER_X, CURB_WIDTH, CURB_STRIPE_COUNT, CURB_STRIPE_LENGTH, CURB_STRIPE_PERIOD, SHOULDER_CENTER_X, SHOULDER_WIDTH } from '../sim/road'
import { StreamingRoadWorld } from './StreamingRoadWorld'

const CURB_HEIGHT = 0.15
const PRACTICE_BOUNDARY_X = 15
const FIXED_TREE_POSITIONS = [-1, 1].flatMap((side) =>
  Array.from({ length: 8 }, (_, index) => ({ x: side * 12.4, z: -84 + index * 24 })),
)

export function Environment() {
  const revision = useUI((state) => state.sceneRevision)
  void revision
  const isFreeDrive = sim.drillId === 'free-drive'
  const isHillStart = sim.drillId === 'hill-start'

  return (
    <group>
      <ambientLight intensity={0.55} color="#ffffff" />
      <FollowingDirectionalLight />
      <hemisphereLight args={['#b3d9ff', '#3a2e1f', 0.4]} />
      <fog attach="fog" args={['#c9d5e0', 40, 120]} />
      {isFreeDrive ? <StreamingRoadWorld /> : <FixedDrillEnvironment isHillStart={isHillStart} />}
    </group>
  )
}

function FollowingDirectionalLight() {
  const light = useRef<THREE.DirectionalLight>(null!)
  useFrame(() => {
    const target = sim.vehicle
    light.current.position.set(target.x + 20, 30, target.z + 10)
    light.current.target.position.set(target.x, 0, target.z)
    light.current.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={light}
      position={[20, 30, 10]}
      intensity={1.25}
      castShadow
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-camera-near={1}
      shadow-camera-far={80}
      shadow-camera-left={-40}
      shadow-camera-right={40}
      shadow-camera-top={40}
      shadow-camera-bottom={-40}
      color="#fff5e0"
    />
  )
}

function FixedDrillEnvironment({ isHillStart }: { isHillStart: boolean }) {
  const laneDashes = useMemo(() => {
    const dashes: number[] = []
    for (let z = -ROAD_LENGTH / 2 + LANE_DASH_LENGTH / 2; z <= ROAD_LENGTH / 2 - LANE_DASH_LENGTH / 2; z += LANE_DASH_PERIOD) {
      dashes.push(z)
    }
    return dashes
  }, [])

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[200, 400]} />
        <meshStandardMaterial color="#6f7d50" roughness={1} />
      </mesh>

      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[side * SHOULDER_CENTER_X, 0.002, 0]} receiveShadow>
            <planeGeometry args={[SHOULDER_WIDTH, ROAD_LENGTH]} />
            <meshStandardMaterial color="#77766c" roughness={0.96} />
          </mesh>
          <mesh position={[side * PRACTICE_BOUNDARY_X, 0.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.35, 1.1, ROAD_LENGTH]} />
            <meshStandardMaterial color="#b9b5a5" roughness={0.9} />
          </mesh>
        </group>
      ))}

      <group visible={!isHillStart}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[ROAD_WIDTH, ROAD_LENGTH]} />
          <meshStandardMaterial color="#2b2d31" roughness={0.95} />
        </mesh>
        <group position={[CENTER_DIVIDER_X, 0.005, 0]}>
          {laneDashes.map((z) => (
            <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]}>
              <planeGeometry args={[0.15, LANE_DASH_LENGTH]} />
              <meshBasicMaterial color="#e8ca4a" />
            </mesh>
          ))}
        </group>
        {[-ROAD_EDGE_LINE_X, ROAD_EDGE_LINE_X].map((x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, 0]}>
            <planeGeometry args={[0.15, ROAD_LENGTH]} />
            <meshBasicMaterial color="#f0f0f0" />
          </mesh>
        ))}
        <Curb x={-CURB_CENTER_X} />
        <Curb x={CURB_CENTER_X} />
        <CurbStripes />
        <TrainingCones />
        <RoadsideTrees />
        <group position={[0, 0.008, -18]}>
          {Array.from({ length: 9 }, (_, index) => (
            <mesh key={index} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, index * 0.62]}>
              <planeGeometry args={[ROAD_WIDTH * 0.84, 0.32]} />
              <meshBasicMaterial color="#e6e4d9" />
            </mesh>
          ))}
        </group>
      </group>
      {isHillStart && <HillRamp />}
    </group>
  )
}

function Curb({ x }: { x: number }) {
  return (
    <mesh position={[x, CURB_HEIGHT / 2, 0]} receiveShadow castShadow>
      <boxGeometry args={[CURB_WIDTH, CURB_HEIGHT, ROAD_LENGTH]} />
      <meshStandardMaterial color="#d9b94a" roughness={0.8} />
    </mesh>
  )
}

function CurbStripes() {
  const stripes = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const transform = new THREE.Object3D()
    let index = 0
    for (const side of [-1, 1]) {
      for (let segment = 0; segment < CURB_STRIPE_COUNT; segment += 1) {
        const firstCenter = -ROAD_LENGTH / 2 + CURB_STRIPE_PERIOD / 2
        transform.position.set(side * CURB_CENTER_X, CURB_HEIGHT / 2, firstCenter + segment * CURB_STRIPE_PERIOD)
        transform.updateMatrix()
        stripes.current.setMatrixAt(index++, transform.matrix)
      }
    }
    stripes.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <instancedMesh ref={stripes} args={[undefined, undefined, CURB_STRIPE_COUNT * 2]} castShadow receiveShadow>
      <boxGeometry args={[CURB_WIDTH + 0.005, CURB_HEIGHT + 0.005, CURB_STRIPE_LENGTH]} />
      <meshStandardMaterial color="#26282a" roughness={0.85} />
    </instancedMesh>
  )
}

function TrainingCones() {
  const cones = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const transform = new THREE.Object3D()
    let index = 0
    for (const side of [-1, 1]) {
      for (let marker = 0; marker < 17; marker += 1) {
        transform.position.set(side * 5.25, 0.34, -88 + marker * 11)
        transform.updateMatrix()
        cones.current.setMatrixAt(index++, transform.matrix)
      }
    }
    cones.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <instancedMesh ref={cones} args={[undefined, undefined, 34]} castShadow>
      <coneGeometry args={[0.16, 0.68, 8]} />
      <meshStandardMaterial color="#ee6a36" roughness={0.58} />
    </instancedMesh>
  )
}

function RoadsideTrees() {
  const trunks = useRef<THREE.InstancedMesh>(null!)
  const crowns = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const transform = new THREE.Object3D()
    for (const [index, tree] of FIXED_TREE_POSITIONS.entries()) {
      transform.position.set(tree.x, 1.1, tree.z)
      transform.updateMatrix()
      trunks.current.setMatrixAt(index, transform.matrix)
      transform.position.set(tree.x, 2.65, tree.z)
      transform.scale.set(1.15, 1.05, 1.15)
      transform.updateMatrix()
      crowns.current.setMatrixAt(index, transform.matrix)
      transform.scale.set(1, 1, 1)
    }
    trunks.current.instanceMatrix.needsUpdate = true
    crowns.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 2.2, 7]} />
        <meshStandardMaterial color="#6b5137" roughness={0.96} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <sphereGeometry args={[1.2, 8, 6]} />
        <meshStandardMaterial color="#547246" roughness={0.92} />
      </instancedMesh>
    </>
  )
}

function HillRamp() {
  const angle = Math.atan(sim.roadGrade)
  return (
    <group position={[0, sim.gradeOriginY, sim.gradeOriginZ]} rotation={[angle, 0, 0]}>
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[ROAD_WIDTH, 0.12, 20]} />
        <meshStandardMaterial color="#292d30" roughness={0.94} />
      </mesh>
      {[-ROAD_WIDTH / 2 + 0.15, ROAD_WIDTH / 2 - 0.15].map((x) => (
        <mesh key={x} position={[x, 0.012, 0]}>
          <boxGeometry args={[0.12, 0.02, 20]} />
          <meshBasicMaterial color="#eee9d9" />
        </mesh>
      ))}
    </group>
  )
}
