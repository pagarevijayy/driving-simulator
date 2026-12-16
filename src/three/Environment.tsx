// Shared atmospheric lighting, distant skyline/hills/clouds, urban training
// ground scenery with procedural textures, and streamed Free Drive world.

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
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
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createFoliageTexture,
  createGrassTexture,
  createSidewalkTexture,
} from './proceduralTextures'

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
      <ambientLight intensity={0.48} color="#f1f6fc" />
      <FollowingDirectionalLight />
      <hemisphereLight args={['#cfe6ff', '#4b5a42', 0.55]} />
      <fog attach="fog" args={['#c2d6ea', 75, 240]} />
      <DistantHorizon />
      {isFreeDrive ? <StreamingRoadWorld /> : <FixedDrillEnvironment isHillStart={isHillStart} />}
    </group>
  )
}

function FollowingDirectionalLight() {
  const light = useRef<THREE.DirectionalLight>(null!)
  useFrame(() => {
    const target = sim.vehicle
    light.current.position.set(target.x + 28, 40, target.z + 18)
    light.current.target.position.set(target.x, 0, target.z)
    light.current.target.updateMatrixWorld()
  })
  return (
    <directionalLight
      ref={light}
      position={[28, 40, 18]}
      intensity={1.55}
      castShadow
      shadow-mapSize-width={1024}
      shadow-mapSize-height={1024}
      shadow-camera-near={1}
      shadow-camera-far={110}
      shadow-camera-left={-34}
      shadow-camera-right={34}
      shadow-camera-top={34}
      shadow-camera-bottom={-34}
      shadow-bias={-0.0003}
      color="#fff6e6"
    />
  )
}

/** Layered rolling hills, distant modern city skyline, and soft clouds around the horizon. */
function DistantHorizon() {
  const group = useRef<THREE.Group>(null!)

  const skyline = useMemo(() => {
    const towers: { x: number; z: number; w: number; h: number; d: number; color: string }[] = []
    const colors = ['#9eb0c2', '#8fa3b8', '#a6b7c8', '#96a9bd']
    for (let i = 0; i < 36; i += 1) {
      const angle = ((i + 0.5) / 36) * Math.PI * 2
      const dist = 160 + (i % 3) * 16
      const x = Math.cos(angle) * dist
      const z = Math.sin(angle) * dist
      // Keep the road corridor vanishing point open so towers frame the road cleanly
      if (Math.abs(x) < 22) continue
      const h = 15 + ((i * 17) % 30)
      towers.push({
        x,
        z,
        w: 9 + ((i * 7) % 7),
        h,
        d: 9 + ((i * 11) % 7),
        color: colors[i % colors.length],
      })
    }
    return towers
  }, [])

  const hills = useMemo(() => {
    const list: { x: number; z: number; sx: number; sy: number; sz: number; rot: number }[] = []
    for (let i = 0; i < 18; i += 1) {
      const angle = ((i + 0.5) / 18) * Math.PI * 2
      const dist = 154 + (i % 2) * 16
      const x = Math.cos(angle) * dist
      const z = Math.sin(angle) * dist
      if (Math.abs(x) < 18) continue
      list.push({
        x,
        z,
        sx: 36 + (i % 4) * 10,
        sy: 6.5 + (i % 3) * 3.5,
        sz: 24 + (i % 3) * 6,
        rot: angle,
      })
    }
    return list
  }, [])

  const clouds = useMemo(() => {
    const list: { x: number; y: number; z: number; s: number }[] = []
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2 + 0.2
      const dist = 115 + (i % 3) * 28
      list.push({
        x: Math.cos(angle) * dist,
        y: 36 + (i % 4) * 6,
        z: Math.sin(angle) * dist,
        s: 1.0 + (i % 3) * 0.45,
      })
    }
    return list
  }, [])

  useFrame(() => {
    if (group.current) {
      group.current.position.z = sim.vehicle.z
    }
  })

  return (
    <group ref={group}>
      {hills.map((h, i) => (
        <mesh key={`hill-${i}`} position={[h.x, -1.5, h.z]} rotation={[0, h.rot, 0]} scale={[h.sx, h.sy, h.sz]}>
          <sphereGeometry args={[1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color="#6b8362" roughness={0.96} />
        </mesh>
      ))}
      {skyline.map((t, i) => (
        <mesh key={`sky-${i}`} position={[t.x, t.h / 2 - 1, t.z]}>
          <boxGeometry args={[t.w, t.h, t.d]} />
          <meshStandardMaterial color={t.color} roughness={0.88} />
        </mesh>
      ))}
      {clouds.map((c, i) => (
        <group key={`cloud-${i}`} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.55, c.s]}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[6.5, 10, 8]} />
            <meshBasicMaterial color="#eef5fc" transparent opacity={0.72} />
          </mesh>
          <mesh position={[5.2, -0.8, 1.5]}>
            <sphereGeometry args={[4.8, 10, 8]} />
            <meshBasicMaterial color="#eef5fc" transparent opacity={0.68} />
          </mesh>
          <mesh position={[-5.0, -1.0, -1.2]}>
            <sphereGeometry args={[4.5, 10, 8]} />
            <meshBasicMaterial color="#eef5fc" transparent opacity={0.68} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function FixedDrillEnvironment({ isHillStart }: { isHillStart: boolean }) {
  const isBayDrill = sim.drillId === 'reverse-bay-parking' || sim.drillId === 'forward-bay-parking' || sim.drillId === 'angled-parking'
  const roadWidth = isBayDrill ? 10.4 : ROAD_WIDTH

  const textures = useMemo(() => ({
    asphalt: createAsphaltTexture(2, 46),
    grass: createGrassTexture(42, 64),
    paver: createSidewalkTexture(1, 52),
  }), [])

  useEffect(() => () => {
    textures.asphalt.dispose()
    textures.grass.dispose()
    textures.paver.dispose()
  }, [textures])

  const laneDashes = useMemo(() => {
    const dashes: number[] = []
    for (let z = -ROAD_LENGTH / 2 + LANE_DASH_LENGTH / 2; z <= ROAD_LENGTH / 2 - LANE_DASH_LENGTH / 2; z += LANE_DASH_PERIOD) {
      dashes.push(z)
    }
    return dashes
  }, [])

  return (
    <group>
      {/* Textured grass surrounds */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[340, 460]} />
        <meshStandardMaterial map={textures.grass} roughness={0.96} />
      </mesh>

      {/* Interlocking-paver sidewalks / shoulders */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[side * (roadWidth / 2 + CURB_WIDTH + SHOULDER_WIDTH / 2 + 0.4), 0.015, 0]} receiveShadow>
            <planeGeometry args={[SHOULDER_WIDTH + 1.4, ROAD_LENGTH]} />
            <meshStandardMaterial map={textures.paver} roughness={0.9} />
          </mesh>
        </group>
      ))}

      <group visible={!isHillStart}>
        {/* Textured urban asphalt */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[roadWidth, ROAD_LENGTH]} />
          <meshStandardMaterial map={textures.asphalt} roughness={0.88} />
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
        <RoadsideSigns roadHalf={roadWidth / 2} />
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

      {isHillStart && <HillRamp asphaltMap={textures.asphalt} />}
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
    () => [-1, 1].flatMap((side) => [-48, -16, 16, 48].map((z) => ({ side, x: side * (roadHalf + 1.15), z }))),
    [roadHalf],
  )
  return (
    <group>
      {posts.map((p, idx) => (
        <group key={idx} position={[p.x, 0, p.z]}>
          {/* Concrete plinth */}
          <mesh position={[0, 0.16, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 0.32, 10]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.85} />
          </mesh>
          {/* Tapered pole */}
          <mesh position={[0, 2.4, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.072, 4.6, 10]} />
            <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.4} />
          </mesh>
          {/* Angled modern arm */}
          <mesh position={[-p.side * 0.45, 4.68, 0]} rotation={[0, 0, p.side * -0.12]}>
            <boxGeometry args={[0.98, 0.065, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.35} />
          </mesh>
          {/* Warm LED luminaire */}
          <mesh position={[-p.side * 0.85, 4.58, 0]}>
            <boxGeometry args={[0.28, 0.035, 0.16]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fde68a" emissiveIntensity={0.65} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function RoadsideSigns({ roadHalf }: { roadHalf: number }) {
  const signs = useMemo(
    () => [
      { x: -(roadHalf + 0.85), z: -18, color: '#0284c7' },
      { x: roadHalf + 0.85, z: 12, color: '#ef4444' },
    ],
    [roadHalf],
  )
  return (
    <group>
      {signs.map((s, idx) => (
        <group key={idx} position={[s.x, 0, s.z]}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 2.3, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.25, 0]} castShadow>
            <boxGeometry args={[0.42, 0.42, 0.04]} />
            <meshStandardMaterial color={s.color} roughness={0.45} />
          </mesh>
          <mesh position={[0, 2.25, 0.022]}>
            <boxGeometry args={[0.26, 0.26, 0.01]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function RoadsideTrees() {
  const trunks = useRef<THREE.InstancedMesh>(null!)
  const crownsMain = useRef<THREE.InstancedMesh>(null!)
  const crownsSide = useRef<THREE.InstancedMesh>(null!)
  const crownsTop = useRef<THREE.InstancedMesh>(null!)
  const shrubs = useRef<THREE.InstancedMesh>(null!)

  const foliageTex = useMemo(() => createFoliageTexture(), [])
  useEffect(() => () => foliageTex.dispose(), [foliageTex])

  useLayoutEffect(() => {
    const transform = new THREE.Object3D()
    for (const [index, tree] of FIXED_TREE_POSITIONS.entries()) {
      transform.position.set(tree.x, 1.2, tree.z)
      transform.scale.set(1, 1, 1)
      transform.updateMatrix()
      trunks.current.setMatrixAt(index, transform.matrix)

      transform.position.set(tree.x, 2.75, tree.z)
      transform.scale.set(1.22, 1.0, 1.22)
      transform.updateMatrix()
      crownsMain.current.setMatrixAt(index, transform.matrix)

      transform.position.set(tree.x + (index % 2 === 0 ? 0.55 : -0.55), 2.55, tree.z + 0.35)
      transform.scale.set(0.88, 0.78, 0.88)
      transform.updateMatrix()
      crownsSide.current.setMatrixAt(index, transform.matrix)

      transform.position.set(tree.x + 0.12, 3.62, tree.z - 0.14)
      transform.scale.set(0.92, 0.86, 0.92)
      transform.updateMatrix()
      crownsTop.current.setMatrixAt(index, transform.matrix)

      // Planter shrub near tree base
      transform.position.set(tree.x + (tree.x < 0 ? 0.95 : -0.95), 0.32, tree.z + 1.8)
      transform.scale.set(0.85, 0.55, 1.35)
      transform.updateMatrix()
      shrubs.current.setMatrixAt(index, transform.matrix)
    }
    trunks.current.instanceMatrix.needsUpdate = true
    crownsMain.current.instanceMatrix.needsUpdate = true
    crownsSide.current.instanceMatrix.needsUpdate = true
    crownsTop.current.instanceMatrix.needsUpdate = true
    shrubs.current.instanceMatrix.needsUpdate = true
  }, [])

  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <cylinderGeometry args={[0.11, 0.21, 2.4, 9]} />
        <meshStandardMaterial color="#5d432c" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crownsMain} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[1.18, 1]} />
        <meshStandardMaterial map={foliageTex} color="#4f7c43" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={crownsSide} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[0.92, 1]} />
        <meshStandardMaterial map={foliageTex} color="#456e3a" roughness={0.88} />
      </instancedMesh>
      <instancedMesh ref={crownsTop} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[0.96, 1]} />
        <meshStandardMaterial map={foliageTex} color="#639351" roughness={0.84} />
      </instancedMesh>
      <instancedMesh ref={shrubs} args={[undefined, undefined, FIXED_TREE_POSITIONS.length]} castShadow>
        <dodecahedronGeometry args={[0.58, 1]} />
        <meshStandardMaterial map={foliageTex} color="#4b753f" roughness={0.9} />
      </instancedMesh>
    </>
  )
}

function UrbanBuildings() {
  const facades = useMemo(
    () => [0, 1, 2].map((variant) => createBuildingFacadeTexture(variant)),
    [],
  )
  useEffect(() => () => facades.forEach((f) => f.dispose()), [facades])

  const buildings = useMemo(
    () => [
      { x: -19, z: -48, w: 12, h: 11.5, d: 14, variant: 0 },
      { x: -20, z: -18, w: 11, h: 8.5, d: 12, variant: 1 },
      { x: -19, z: 16, w: 12, h: 12.5, d: 14, variant: 2 },
      { x: -20, z: 48, w: 11, h: 9.0, d: 12, variant: 1 },
      { x: 19, z: -45, w: 12, h: 9.5, d: 13, variant: 2 },
      { x: 20, z: -12, w: 11, h: 12.0, d: 13, variant: 0 },
      { x: 19, z: 22, w: 12, h: 8.8, d: 12, variant: 1 },
      { x: 20, z: 52, w: 11, h: 10.2, d: 14, variant: 0 },
    ],
    [],
  )
  return (
    <group>
      {buildings.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          {/* Main tower with procedural glass/concrete facade */}
          <mesh position={[0, b.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial map={facades[b.variant]} roughness={0.78} metalness={0.12} />
          </mesh>
          {/* Ground-floor dark architectural plinth / canopy */}
          <mesh position={[0, 1.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[b.w + 0.3, 2.2, b.d + 0.3]} />
            <meshStandardMaterial color="#374151" roughness={0.85} />
          </mesh>
          {/* Roof parapet & mechanical penthouse */}
          <mesh position={[0, b.h + 0.2, 0]}>
            <boxGeometry args={[b.w + 0.36, 0.4, b.d + 0.36]} />
            <meshStandardMaterial color="#64748b" roughness={0.82} />
          </mesh>
          <mesh position={[0, b.h + 0.85, 0]} castShadow>
            <boxGeometry args={[b.w * 0.42, 0.9, b.d * 0.42]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function HillRamp({ asphaltMap }: { asphaltMap: THREE.CanvasTexture }) {
  const angle = Math.atan(sim.roadGrade)
  return (
    <group position={[0, sim.gradeOriginY, sim.gradeOriginZ]} rotation={[angle, 0, 0]}>
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[ROAD_WIDTH, 0.12, 20]} />
        <meshStandardMaterial map={asphaltMap} roughness={0.88} />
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
