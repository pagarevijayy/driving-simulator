// High-resolution in-car camera suite:
//   - Left & Right ORVM mirrors (horizontally mirrored, inner ~25% shows own car flank)
//   - Center IRVM rearview mirror (horizontally mirrored)
//   - 360° Top-View Minimap (car-centered overhead view)
//   - Reverse Camera PiP (with dynamic green/yellow/red distance overlay)
// Rendered via crisp GPU WebGLRenderTargets + rounded-bezel orthographic HUD pass.

import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sim, useUI } from '../sim/store'
import { getActiveVehicleProfile } from '../sim/vehicle'
import { computePipLayout, type PipRect } from '../sim/pipLayout'

const PIP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const PIP_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uMirrorX;
  uniform vec2 uSize;
  uniform float uRadius;
  uniform float uBorder;
  uniform vec3 uBorderColor;
  varying vec2 vUv;

  float roundedBoxSDF(vec2 centerPos, vec2 size, float radius) {
    return length(max(abs(centerPos) - size + radius, 0.0)) - radius;
  }

  void main() {
    vec2 px = (vUv - 0.5) * uSize;
    vec2 halfSize = uSize * 0.5;
    float d = roundedBoxSDF(px, halfSize, uRadius);
    if (d > 0.0) discard;

    if (d > -uBorder) {
      gl_FragColor = vec4(uBorderColor, 0.95);
      return;
    }

    vec2 sampleUv = vec2(uMirrorX > 0.5 ? 1.0 - vUv.x : vUv.x, vUv.y);
    gl_FragColor = texture2D(uMap, sampleUv);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function createTarget(w: number, h: number): THREE.WebGLRenderTarget {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
  })
  return rt
}

function createPipMaterial(texture: THREE.Texture, mirrored: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PIP_VERTEX,
    fragmentShader: PIP_FRAGMENT,
    uniforms: {
      uMap: { value: texture },
      uMirrorX: { value: mirrored ? 1 : 0 },
      uSize: { value: new THREE.Vector2(256, 144) },
      uRadius: { value: 10 },
      uBorder: { value: 2.2 },
      uBorderColor: { value: new THREE.Color('#334155') },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  })
}

export function InCarCameras() {
  const { gl, scene, camera, size } = useThree()

  const resources = useMemo(() => {
    const targets = {
      leftMirror: createTarget(320, 180),
      centerMirror: createTarget(360, 140),
      rightMirror: createTarget(320, 180),
      topMinimap: createTarget(320, 200),
      reverseCam: createTarget(320, 200),
    }

    const cameras = {
      leftMirror: new THREE.PerspectiveCamera(48, 16 / 9, 0.08, 90),
      centerMirror: new THREE.PerspectiveCamera(58, 2.5, 0.1, 110),
      rightMirror: new THREE.PerspectiveCamera(48, 16 / 9, 0.08, 90),
      topMinimap: new THREE.OrthographicCamera(-6.5, 6.5, 4.1, -4.1, 0.1, 80),
      reverseCam: new THREE.PerspectiveCamera(98, 1.6, 0.08, 80),
    }

    const hudScene = new THREE.Scene()
    const hudCam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10)
    const quadGeo = new THREE.PlaneGeometry(1, 1)

    const quads: Record<PipRect['id'], THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>> = {
      leftMirror: new THREE.Mesh(quadGeo, createPipMaterial(targets.leftMirror.texture, true)),
      centerMirror: new THREE.Mesh(quadGeo, createPipMaterial(targets.centerMirror.texture, true)),
      rightMirror: new THREE.Mesh(quadGeo, createPipMaterial(targets.rightMirror.texture, true)),
      topMinimap: new THREE.Mesh(quadGeo, createPipMaterial(targets.topMinimap.texture, false)),
      reverseCam: new THREE.Mesh(quadGeo, createPipMaterial(targets.reverseCam.texture, false)),
    }
    Object.values(quads).forEach((m) => {
      m.visible = false
      hudScene.add(m)
    })

    // Crisp green / yellow / red distance zone overlay on top of Reverse Camera PiP
    const reverseOverlay = buildReverseGuideLines()
    reverseOverlay.visible = false
    hudScene.add(reverseOverlay)

    return { targets, cameras, hudScene, hudCam, quadGeo, quads, reverseOverlay }
  }, [])

  useEffect(() => () => {
    Object.values(resources.targets).forEach((rt) => rt.dispose())
    Object.values(resources.quads).forEach((q) => q.material.dispose())
    resources.quadGeo.dispose()
    resources.reverseOverlay.traverse((obj) => {
      const line = obj as THREE.LineSegments
      line.geometry?.dispose()
      if (line.material instanceof THREE.Material) line.material.dispose()
    })
  }, [resources])

  // Priority 1 gives us full control of main scene + PiP HUD composite pass.
  useFrame(() => {
    const ui = useUI.getState()
    const v = sim.vehicle
    const profile = getActiveVehicleProfile()
    const w = size.width
    const h = size.height

    const rects = computePipLayout({
      width: w,
      height: h,
      camera: ui.camera,
      gear: ui.gear,
      mode: ui.mode,
      aids: ui.aids,
    })

    const playerVehicle = scene.getObjectByName('player-vehicle')
    const playerRoof = scene.getObjectByName('player-roof')
    const playerGlass = scene.getObjectByName('player-glass')
    const prevVehicleVis = playerVehicle?.visible ?? true
    const prevRoofVis = playerRoof?.visible ?? true
    const prevGlassVis = playerGlass?.visible ?? true

    const beltY = profile.wheelRadius + (profile.id === 'suv' ? 0.62 : 0.54)

    for (const rect of rects) {
      if (rect.id === 'leftMirror' || rect.id === 'rightMirror') {
        const side = rect.id === 'leftMirror' ? -1 : 1
        // Mount camera slightly outboard of door mirror, angled slightly outward so
        // the inner ~22% of the mirrored view shows our own car's rear flank & handle.
        const camX = side * (profile.width * 0.5 + 0.14)
        const camY = v.y + beltY + 0.08
        const camZ = -profile.length * 0.16
        const targetX = side * (profile.width * 0.5 + 0.85)
        const targetY = v.y + 0.52
        const targetZ = 5.8

        const mCam = resources.cameras[rect.id]
        mCam.aspect = rect.w / rect.h
        mCam.updateProjectionMatrix()
        mCam.position.copy(vehiclePoint(v.x, v.z, v.heading, camX, camY, camZ))
        mCam.up.set(0, 1, 0)
        mCam.lookAt(vehiclePoint(v.x, v.z, v.heading, targetX, targetY, targetZ))

        if (playerVehicle) playerVehicle.visible = true
        if (playerRoof) playerRoof.visible = false
        if (playerGlass) playerGlass.visible = false
        gl.setRenderTarget(resources.targets[rect.id])
        gl.clear()
        gl.render(scene, mCam)
      } else if (rect.id === 'centerMirror') {
        const mCam = resources.cameras.centerMirror
        mCam.aspect = rect.w / rect.h
        mCam.updateProjectionMatrix()
        const camY = v.y + profile.height - 0.15
        const camZ = profile.length * 0.25
        mCam.position.copy(vehiclePoint(v.x, v.z, v.heading, 0, camY, camZ))
        mCam.up.set(0, 1, 0)
        mCam.lookAt(vehiclePoint(v.x, v.z, v.heading, 0, v.y + 0.65, camZ + 14))

        if (playerVehicle) playerVehicle.visible = false
        gl.setRenderTarget(resources.targets.centerMirror)
        gl.clear()
        gl.render(scene, mCam)
      } else if (rect.id === 'topMinimap') {
        const mCam = resources.cameras.topMinimap
        const aspect = rect.w / rect.h
        const halfH = 5.4
        const halfW = halfH * aspect
        mCam.left = -halfW
        mCam.right = halfW
        mCam.top = halfH
        mCam.bottom = -halfH
        mCam.updateProjectionMatrix()
        const s = Math.sin(v.heading)
        const c = Math.cos(v.heading)
        mCam.position.set(v.x, v.y + 22, v.z)
        mCam.up.set(-s, 0, -c)
        mCam.lookAt(v.x, v.y, v.z)

        if (playerVehicle) playerVehicle.visible = true
        if (playerRoof) playerRoof.visible = true
        if (playerGlass) playerGlass.visible = true
        gl.setRenderTarget(resources.targets.topMinimap)
        gl.clear()
        gl.render(scene, mCam)
      } else if (rect.id === 'reverseCam') {
        const mCam = resources.cameras.reverseCam
        mCam.aspect = rect.w / rect.h
        mCam.updateProjectionMatrix()
        const camY = v.y + Math.max(0.95, profile.height * 0.62)
        const camZ = profile.length * 0.50
        mCam.position.copy(vehiclePoint(v.x, v.z, v.heading, 0, camY, camZ))
        mCam.up.set(0, 1, 0)
        mCam.lookAt(vehiclePoint(v.x, v.z, v.heading, 0, v.y + 0.2, camZ + 5.6))

        if (playerVehicle) playerVehicle.visible = false
        gl.setRenderTarget(resources.targets.reverseCam)
        gl.clear()
        gl.render(scene, mCam)
      }
    }

    // Restore player visibility before main render
    if (playerVehicle) playerVehicle.visible = prevVehicleVis
    if (playerRoof) playerRoof.visible = prevRoofVis
    if (playerGlass) playerGlass.visible = prevGlassVis

    // Render main scene
    gl.setRenderTarget(null)
    gl.render(scene, camera)

    if (rects.length === 0) return

    // Update HUD orthographic camera in CSS pixel space (0..w, 0..h, Y-up)
    resources.hudCam.left = 0
    resources.hudCam.right = w
    resources.hudCam.top = h
    resources.hudCam.bottom = 0
    resources.hudCam.updateProjectionMatrix()

    Object.values(resources.quads).forEach((q) => {
      q.visible = false
    })
    resources.reverseOverlay.visible = false

    for (const rect of rects) {
      const quad = resources.quads[rect.id]
      quad.visible = true
      quad.position.set(rect.x + rect.w / 2, h - rect.y - rect.h / 2, 0)
      quad.scale.set(rect.w, rect.h, 1)
      quad.material.uniforms.uSize.value.set(rect.w, rect.h)
      quad.material.uniforms.uRadius.value = w < 768 ? 6 : 10
      quad.material.uniforms.uBorder.value = w < 768 ? 1.5 : 2.2
      quad.material.uniforms.uBorderColor.value.set(
        rect.id === 'reverseCam' ? '#0ea5e9' : rect.id === 'topMinimap' ? '#10b981' : '#334155',
      )

      if (rect.id === 'reverseCam') {
        resources.reverseOverlay.visible = true
        resources.reverseOverlay.position.set(rect.x, h - rect.y - rect.h, 1)
        resources.reverseOverlay.scale.set(rect.w, rect.h, 1)
      }
    }

    gl.autoClear = false
    gl.clearDepth()
    gl.render(resources.hudScene, resources.hudCam)
    gl.autoClear = true
  }, 1)

  return null
}

/** Green / yellow / red parking trapezoid overlay in normalized [0..1]x[0..1] space. */
function buildReverseGuideLines(): THREE.Group {
  const group = new THREE.Group()
  const addSegments = (pts: number[], color: string) => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false })
    group.add(new THREE.LineSegments(geo, mat))
  }
  // Red zone (0..0.35m from bumper, bottom of screen)
  addSegments([
    0.16, 0.08, 0, 0.84, 0.08, 0,
    0.16, 0.08, 0, 0.24, 0.30, 0,
    0.84, 0.08, 0, 0.76, 0.30, 0,
    0.26, 0.30, 0, 0.74, 0.30, 0,
  ], '#ef4444')
  // Yellow zone (0.35..1.0m)
  addSegments([
    0.24, 0.30, 0, 0.31, 0.56, 0,
    0.76, 0.30, 0, 0.69, 0.56, 0,
    0.34, 0.56, 0, 0.66, 0.56, 0,
  ], '#facc15')
  // Green zone (1.0..2.0m)
  addSegments([
    0.31, 0.56, 0, 0.36, 0.78, 0,
    0.69, 0.56, 0, 0.64, 0.78, 0,
    0.38, 0.78, 0, 0.62, 0.78, 0,
  ], '#22c55e')
  return group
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
