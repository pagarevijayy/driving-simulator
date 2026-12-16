// Shared pixel layout for all in-car PiP displays (Left/Center/Right mirrors,
// 360 Top Minimap, and Reverse Camera) so WebGL viewports and DOM labels stay synced.

import type { CameraId } from './store'
import type { AidsConfig } from './config'
import type { Gear } from './vehicle'

export type PipId = 'leftMirror' | 'centerMirror' | 'rightMirror' | 'topMinimap' | 'reverseCam'
export type MovablePanelId = PipId | 'instructionPanel' | 'stepsPanel'

export interface PanelOffset {
  dx: number
  dy: number
}

export type HudLayoutOffsets = Partial<Record<MovablePanelId, PanelOffset>>

export interface PipRect {
  id: PipId
  label: string
  x: number
  y: number
  w: number
  h: number
  mirrored: boolean
}

export interface PipLayoutInput {
  width: number
  height: number
  camera: CameraId
  gear: Gear
  mode: 'practice' | 'exam'
  aids: AidsConfig
  offsets?: HudLayoutOffsets
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

export function clampOffsetToViewport(
  defaultX: number,
  defaultY: number,
  panelW: number,
  panelH: number,
  offset: PanelOffset,
  viewportW: number,
  viewportH: number,
  margin = 8,
): PanelOffset {
  const minX = margin
  const maxX = Math.max(margin, viewportW - panelW - margin)
  const minY = margin
  const maxY = Math.max(margin, viewportH - panelH - margin)
  const clampedX = clamp(defaultX + offset.dx, minX, maxX)
  const clampedY = clamp(defaultY + offset.dy, minY, maxY)
  return {
    dx: Math.round(clampedX - defaultX),
    dy: Math.round(clampedY - defaultY),
  }
}

export function computePipLayout({
  width,
  height,
  camera,
  gear,
  mode,
  aids,
  offsets,
}: PipLayoutInput): PipRect[] {
  const rects: PipRect[] = []
  const isDriver = camera === 'driver'
  const isPractice = mode === 'practice'
  const isMobile = width < 768

  if (isDriver) {
    if (isMobile) {
      const gap = 6
      const pad = 8
      const mw = Math.floor((width - pad * 2 - gap * 2) / 3)
      const mh = Math.min(60, Math.round(mw * 0.56))
      rects.push(
        { id: 'leftMirror', label: 'Left Mirror', x: pad, y: 8, w: mw, h: mh, mirrored: true },
        { id: 'centerMirror', label: 'Rearview', x: pad + mw + gap, y: 8, w: mw, h: mh, mirrored: true },
        { id: 'rightMirror', label: 'Right Mirror', x: pad + (mw + gap) * 2, y: 8, w: mw, h: mh, mirrored: true },
      )
    } else {
      const mw = Math.round(Math.min(256, Math.max(175, width * 0.185)))
      const mh = Math.round(mw * 9 / 16)
      const pad = 16
      const topY = 12
      rects.push(
        { id: 'leftMirror', label: 'Left Mirror', x: pad, y: topY, w: mw, h: mh, mirrored: true },
        { id: 'rightMirror', label: 'Right Mirror', x: width - pad - mw, y: topY, w: mw, h: mh, mirrored: true },
      )

      const showMinimap = isPractice && aids.topMinimap
      const cw = Math.round(Math.min(236, Math.max(165, width * 0.17)))
      const ch = Math.round(cw * 0.38)
      if (showMinimap) {
        const tw = Math.round(Math.min(208, Math.max(150, width * 0.15)))
        const th = Math.round(tw * 0.62)
        const total = cw + 14 + tw
        const startX = Math.round((width - total) / 2)
        rects.push(
          { id: 'centerMirror', label: 'Rearview', x: startX, y: topY, w: cw, h: ch, mirrored: true },
          { id: 'topMinimap', label: '360° Top', x: startX + cw + 14, y: topY, w: tw, h: th, mirrored: false },
        )
      } else {
        rects.push({
          id: 'centerMirror',
          label: 'Rearview',
          x: Math.round((width - cw) / 2),
          y: topY,
          w: cw,
          h: ch,
          mirrored: true,
        })
      }
    }
  }

  const showReverse = gear === 'R' && isPractice && aids.reverseCamera && camera !== 'reverse'
  if (showReverse) {
    if (isMobile) {
      const rw = Math.round(Math.min(148, width * 0.38))
      const rh = Math.round(rw * 0.625)
      rects.push({
        id: 'reverseCam',
        label: 'Reverse Cam',
        x: width - rw - 8,
        y: isDriver ? 196 : 138,
        w: rw,
        h: rh,
        mirrored: false,
      })
    } else {
      const rw = Math.round(Math.min(296, Math.max(210, width * 0.21)))
      const rh = Math.round(rw * 0.625)
      rects.push({
        id: 'reverseCam',
        label: 'Reverse Camera',
        x: width - rw - 16,
        y: height - rh - 16,
        w: rw,
        h: rh,
        mirrored: false,
      })
    }
  }

  if (offsets) {
    const margin = isMobile ? 4 : 8
    for (const rect of rects) {
      const off = offsets[rect.id]
      if (!off) continue
      const clamped = clampOffsetToViewport(rect.x, rect.y, rect.w, rect.h, off, width, height, margin)
      rect.x = Math.round(rect.x + clamped.dx)
      rect.y = Math.round(rect.y + clamped.dy)
    }
  }

  return rects
}
