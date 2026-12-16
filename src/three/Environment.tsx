// Shared lighting plus urban training ground scenery or the streamed Free Drive world.

import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import {
  ROAD_WIDTH,
  ROAD_LENGTH,
  ROAD_EDGE_LINE_X,
  CENTER_DIVIDER_X,
  LANE_DASH_LENGTH,
  LANE_DASH_PERIOD,
  CURB_CENTER_X,
  CURB_WIDTH,
  SHOULDER_WIDTH,
} from '../sim/road'
import { StreamingRoadWorld } from './StreamingRoadWorld'

const CURB_HEIGHT = 0.14
const FIXED_TREE_POSITIONS = [-1, 1].flatMap((side) =>
  Array.from({ length: 10 }, (_, index) => ({ x: side * 8.4, z: -90 + index * 20 })),
)

export function Environment() {
  const revision = useUI((state) => state.sceneRevision)
  void revision
  const isFreeDrive = sim.drillId === 'free-drive'
  const isHillStart = sim.drillId === 'hill-start'

  return (
    <group>
      <ambientLight intensity={0.62} color="#ffffff" />
      <FollowingDirectionalLight />
      <hemisphereLight args={['#cfe8ff', '#4b5540', 0.45]} />
      <fog attach="fog" args={['#c8d4e2', 55, 165]} />
      {isFreeDrive ? <StreamingRoadWorld /> : <FixedDrillEnvironment isHillStart={isHillStart} />}
    </group>
  )
}

function FollowingDirectionalLight() {
  const light = useRef<THREE.DirectionalLight>(null!)
  useFrame(() => {
    const target = sim.vehicle
    light.current.position.set(target.x + 22, 34, target.z + 14)
    light.current.target.position.set(target.x, 0, target.z)
    light.current.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={light}
      position={[22, 34, 14]}
      intensity={1.35}
      castShadow
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-camera-near={1}
      shadow-camera-far={95}
      shadow-camera-left={-35}
      shadow-camera-right={35}
      shadow-camera-top={35}
      shadow-camera-bottom={-35}
      shadow-bias={-0.0005}
      color="#fff8ea"
    />
  )
}

function FixedDrillEnvironment({ isHillStart }: { isHillStart: boolean }) {
  const isBayDrill = sim.drillId === 'reverse-bay-parking' || sim.drillId === 'forward-bay-parking' || sim.drillId === 'angled-parking'
  const roadWidth = isBayDrill ? 10.4 : ROAD_WIDTH

  const laneDashes = useMemo(() => {
    const dashes: number[] = []
    for (let z = -ROAD_LENGTH / 2 + LANE_DASH_LENGTH / 2; z <= ROAD_LENGTH / 2 - LANE_DASH_LENGTH / 2; z += LANE_DASH_PERIOD) {
      dashes.push(z)
    }
    return dashes
  }, [])

  return (
    <group>
      {/* Grass surrounds */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[280, 420]} />
        <meshStandardMaterial color="#576d44" roughness={0.98} />
      </mesh>

      {/* Sidewalks / shoulders */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[side * (roadWidth / 2 + CURB_WIDTH + SHOULDER_WIDTH / 2 + 0.4), 0.015, 0]} receiveShadow>
            <planeGeometry args={[SHOULDER_WIDTH + 1.2, ROAD_LENGTH]} />
            <meshStandardMaterial color="#949699" roughness={0.92} />
          </mesh>
        </group>
      ))}

      <group visible={!isHillStart}>
        {/* Crisp urban asphalt */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[roadWidth, ROAD_LENGTH]} />
          <meshStandardMaterial color="#353a40" roughness={0.92} />
        </mesh>

        {/* Center lane dashes (only on standard two-lane roads, not open bay aisles) */}
        {!isBayDrill && (
          <group position={[CENTER_DIVIDER_X, 0.006, 0]}>
            {laneDashes.map((z) => (
              <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]}>
                <planeGeometry args={[0.13, LANE_DASH_LENGTH]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
            ))}
          </group>
        )}

        {/* Crisp white road edge lines */}
        {!isBayDrill && [-ROAD_EDGE_LINE_X, ROAD_EDGE_LINE_X].map((x) => (
          <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.006, 0]}>
            <planeGeometry args={[0.14, ROAD_LENGTH]} />
            <meshBasicMaterial color="#f1f5f9" />
          </mesh>
        ))}

        {/* Concrete curbs */}
        {!isBayDrill && (
          <>
            <Curb x={-CURB_CENTER_X} />
            <Curb x={CURB_CENTER_X} />
          </>
        )}

        <StreetLamps roadHalf={roadWidth / 2} />
        <RoadsideTrees />
        <UrbanBuildings />

        {/* Crosswalk further down the road for visual depth */}
        {!isBayDrill && (
          <group position={[0, 0.008, -24]}>
            {Array.from({ length: 8 }, (_, index) => (
              <mesh key={index} rotation={[-Math.PI / 2, 0, 0]} position={[-2.45 + index * 0.7, 0, 0]}>
                <planeGeometry args={[0.38, 2.4]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
            ))}
          </group>
        )}
      </group>

      {isHillStart && <HillRamp />}
    </group>
  )
}

function Curb({ x }: { x: number }) {
  return (
    <mesh position={[x, CURB_HEIGHT / 2, 0]} receiveShadow castShadow>
      <boxGeometry args={[CURB_WIDTH, CURB_HEIGHT, ROAD_LENGTH]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.82} />
    </mesh>
  )
}

function StreetLamps({ roadHalf }: { roadHalf: number }) {
  const posts = useMemo(
    () => [-1, 1].flatMap((side) => [-48, -16, 16, 48].map((z) => ({ side, x: side * (roadHalf + 1.1), z }))),
    [roadHalf],
  )
  return (
    <group>
      {posts.map((p, idx) => (
        <group key={idx} position={[p.x, 0, p.z]}>
          <mesh position={[0, 2.3, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 4.6, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[-p.side * 0.45, 4.55, 0]}>
            <boxGeometry args={[0.95, 0.08, 0.16]} />
            <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[-p.side * 0.8, 4.49, 0]}>
            <boxGeometry args={[0.24, 0.04, 0.14]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fef08a" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function RoadsideTrees() {
  const trunks = useRef<THREE.InstancedMesh>(null!)
  const crownsLower = useRef<THREE.InstancedMesh>(null!)
  const crownsUpper = useRef<THREE.InstancedMesh>(null!)

  useLayoutEffect(() => {
    const transform = new THREE.Object3D()
    for (const [index, tree] of FIXED_TREE_POSITIONS.entries()) {
      transform.position.set(tree.x, 1.15, tree.z)
      transform.scale.set(1, 1, 1)
      transform.updateMatrix()
      trunks.current.setMatrixAt(index, transform.matrix)

      transform.position.set(tree.x, 2.75, tree.z)
      transform.scale.set(1.25, 1.0, 1.25)
      transform.updateMatrix()
      crownsLower.current.setMatrixAt(index, transform.matrix)

      transform.position.set(tree.x + 0.15, 3.55, tree.z - 0.1)
      transform.scale.set(0.95, 0.85, 0.95)
      transform.updateMatrix()
      crownsUpper.current.setMatrixAt(index, transform.matrix)
    }
    trunks.current.instanceMatrix.needsUpdate = true
    crownsLower.current.instanceMatrix.needsUpdate = true
    crownsUpper.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <cylinderGeometry args={[0.12, 0.19, 2.3, 8]} />
        <meshStandardMaterial color="#6b4f35" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crownsLower} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.15, 1]} />
        <meshStandardMaterial color="#4c7a41" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={crownsUpper} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial color="#5d8f4f" roughness={0.88} />
      </instancedMesh>
    </>
  )
}

function UrbanBuildings() {
  const buildings = useMemo(
    () => [
      { x: -19, z: -48, w: 12, h: 9.5, d: 14, color: '#d6d3cb' },
      { x: -20, z: -18, w: 11, h: 7.5, d: 12, color: '#c8cfd6' },
      { x: -19, z: 16, w: 12, h: 10.5, d: 14, color: '#dcd7cc' },
      { x: -20, z: 48, w: 11, h: 8.0, d: 12, color: '#ced4da' },
      { x: 19, z: -45, w: 12, h: 8.5, d: 13, color: '#cfd5dc' },
      { x: 20, z: -12, w: 11, h: 10.0, d: 13, color: '#d9d3c7' },
      { x: 19, z: 22, w: 12, h: 7.8, d: 12, color: '#c9d1d8' },
      { x: 20, z: 52, w: 11, h: 9.2, d: 14, color: '#d7d2c9' },
    ],
    [],
  )
  return (
    <group>
      {buildings.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={b.color} roughness={0.9} />
          </mesh>
          <mesh position={[0, b.h + 0.18, 0]}>
            <boxGeometry args={[b.w + 0.3, 0.36, b.d + 0.3]} />
            <meshStandardMaterial color="#8c96a0" roughness={0.85} />
          </mesh>
          {/* Window bands facing the road */}
          {[2.2, 4.6, 7.0].filter((y) => y < b.h - 1).map((y) => (
            <mesh key={y} position={[b.x < 0 ? b.w / 2 + 0.02 : -b.w / 2 - 0.02, y, 0]}>
              <boxGeometry args={[0.04, 1.05, b.d * 0.72]} />
              <meshStandardMaterial color="#476078" metalness={0.3} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function HillRamp() {
  const angle = Math.atan(sim.roadGrade)
  return (
    <group position={[0, sim.gradeOriginY, sim.gradeOriginZ]} rotation={[angle, 0, 0]}>
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[ROAD_WIDTH, 0.12, 20]} />
        <meshStandardMaterial color="#353a40" roughness={0.92} />
      </mesh>
      {[-ROAD_WIDTH / 2 + 0.15, ROAD_WIDTH / 2 - 0.15].map((x) => (
        <mesh key={x} position={[x, 0.012, 0]}>
          <boxGeometry args={[0.12, 0.02, 20]} />
          <meshBasicMaterial color="#f1f5f9" />
        </mesh>
      ))}
    </group>
  )
}
