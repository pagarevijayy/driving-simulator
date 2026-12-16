// Cached procedural CanvasTextures for crisp 2026 road, terrain, foliage,
// and modern building facades without any external network asset dependencies.

import * as THREE from 'three'

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  return [canvas, ctx]
}

function seededRandom(seedStart: number): () => number {
  let s = seedStart >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

let cachedAsphaltBase: HTMLCanvasElement | null = null
export function createAsphaltTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  if (!cachedAsphaltBase) {
    const [canvas, ctx] = makeCanvas(256, 256)
    const rand = seededRandom(104729)
    ctx.fillStyle = '#2c3036'
    ctx.fillRect(0, 0, 256, 256)

    // Fine mineral aggregate speckle
    for (let i = 0; i < 9500; i += 1) {
      const x = rand() * 256
      const y = rand() * 256
      const v = Math.floor(34 + rand() * 34)
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`
      ctx.fillRect(x, y, 1.5, 1.5)
    }

    // Subtle longitudinal tire-polish sheen bands
    const grad = ctx.createLinearGradient(0, 0, 256, 0)
    grad.addColorStop(0, 'rgba(0,0,0,0.08)')
    grad.addColorStop(0.28, 'rgba(255,255,255,0.04)')
    grad.addColorStop(0.5, 'rgba(0,0,0,0.06)')
    grad.addColorStop(0.72, 'rgba(255,255,255,0.04)')
    grad.addColorStop(1, 'rgba(0,0,0,0.08)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 256, 256)
    cachedAsphaltBase = canvas
  }
  return finalizeTexture(cachedAsphaltBase, repeatX, repeatY)
}

let cachedGrassBase: HTMLCanvasElement | null = null
export function createGrassTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  if (!cachedGrassBase) {
    const [canvas, ctx] = makeCanvas(256, 256)
    const rand = seededRandom(22993)
    ctx.fillStyle = '#5a7445'
    ctx.fillRect(0, 0, 256, 256)

    // Soft mowing stripes
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'
      ctx.fillRect(x, 0, 32, 256)
    }

    // Organic turf patches & blades
    for (let i = 0; i < 6500; i += 1) {
      const x = rand() * 256
      const y = rand() * 256
      const shade = rand()
      ctx.fillStyle =
        shade < 0.35
          ? 'rgba(71, 97, 52, 0.45)'
          : shade < 0.75
            ? 'rgba(108, 134, 78, 0.38)'
            : 'rgba(130, 125, 84, 0.25)'
      ctx.fillRect(x, y, 2, 3)
    }
    cachedGrassBase = canvas
  }
  return finalizeTexture(cachedGrassBase, repeatX, repeatY)
}

let cachedPaverBase: HTMLCanvasElement | null = null
export function createSidewalkTexture(repeatX: number, repeatY: number): THREE.CanvasTexture {
  if (!cachedPaverBase) {
    const [canvas, ctx] = makeCanvas(256, 256)
    const rand = seededRandom(7731)
    ctx.fillStyle = '#9aa0a6'
    ctx.fillRect(0, 0, 256, 256)

    const tileW = 32
    const tileH = 32
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const offset = row % 2 === 0 ? 0 : tileW / 2
        const x = (col * tileW + offset) % 256
        const y = row * tileH
        const tone = Math.floor(146 + rand() * 22)
        ctx.fillStyle = `rgb(${tone},${tone + 1},${tone + 3})`
        ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2)
      }
    }
    ctx.strokeStyle = 'rgba(55, 62, 70, 0.38)'
    ctx.lineWidth = 1.5
    for (let y = 0; y <= 256; y += tileH) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(256, y)
      ctx.stroke()
    }
    cachedPaverBase = canvas
  }
  return finalizeTexture(cachedPaverBase, repeatX, repeatY)
}

let cachedFoliageBase: HTMLCanvasElement | null = null
export function createFoliageTexture(): THREE.CanvasTexture {
  if (!cachedFoliageBase) {
    const [canvas, ctx] = makeCanvas(128, 128)
    const rand = seededRandom(5519)
    ctx.fillStyle = '#476e3b'
    ctx.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 1600; i += 1) {
      const x = rand() * 128
      const y = rand() * 128
      const r = 1.5 + rand() * 3.5
      ctx.fillStyle =
        rand() < 0.45
          ? 'rgba(56, 94, 46, 0.55)'
          : rand() < 0.85
            ? 'rgba(96, 138, 72, 0.5)'
            : 'rgba(128, 164, 92, 0.35)'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    cachedFoliageBase = canvas
  }
  return finalizeTexture(cachedFoliageBase, 1, 1)
}

const cachedFacades = new Map<number, HTMLCanvasElement>()
export function createBuildingFacadeTexture(variant = 0): THREE.CanvasTexture {
  const key = variant % 3
  if (!cachedFacades.has(key)) {
    const [canvas, ctx] = makeCanvas(256, 256)
    const rand = seededRandom(9001 + key * 131)
    const palettes = [
      { wall: '#d8d4cb', trim: '#b8b3a8', glass: '#2c465e', lit: '#f3d99d' },
      { wall: '#c7cfd8', trim: '#9aa5b1', glass: '#263f57', lit: '#fde68a' },
      { wall: '#ddd5c7', trim: '#baa995', glass: '#314c63', lit: '#f5d08a' },
    ]
    const pal = palettes[key]

    ctx.fillStyle = pal.wall
    ctx.fillRect(0, 0, 256, 256)

    // Subtle concrete cladding bands
    ctx.fillStyle = pal.trim
    for (let y = 0; y < 256; y += 42) {
      ctx.fillRect(0, y, 256, 4)
    }

    // Architectural window grid with reflective glass & occasional warm interior light
    const cols = 4
    const rows = 5
    const padX = 12
    const padY = 10
    const winW = (256 - padX * (cols + 1)) / cols
    const winH = (256 - padY * (rows + 1)) / rows

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = padX + c * (winW + padX)
        const y = padY + r * (winH + padY)
        // Frame recess
        ctx.fillStyle = '#475569'
        ctx.fillRect(x - 2, y - 2, winW + 4, winH + 4)

        const isLit = rand() < 0.22
        const g = ctx.createLinearGradient(x, y, x, y + winH)
        if (isLit) {
          g.addColorStop(0, '#45647f')
          g.addColorStop(1, pal.lit)
        } else {
          g.addColorStop(0, '#5a82a6')
          g.addColorStop(0.55, pal.glass)
          g.addColorStop(1, '#1a2c3d')
        }
        ctx.fillStyle = g
        ctx.fillRect(x, y, winW, winH)

        // Mullion divider
        ctx.fillStyle = 'rgba(203, 213, 225, 0.35)'
        ctx.fillRect(x + winW * 0.5 - 1, y, 2, winH)
      }
    }
    cachedFacades.set(key, canvas)
  }
  return finalizeTexture(cachedFacades.get(key)!, 1, 1)
}
