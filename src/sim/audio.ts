// Synthesized Web Audio sound effects: ultrasonic parking sensors,
// mechanical gear shift click, soft collision thud, and coaching/pass chimes.

let ctx: AudioContext | null = null
let lastBeepAt = 0

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtor) return null
    try {
      ctx = new AudioCtor()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  endFreq?: number,
): void {
  const audio = getCtx()
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec)
  }
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(now)
  osc.stop(now + durationSec + 0.02)
}

export function playGearShiftSound(): void {
  playTone(175, 0.065, 'triangle', 0.09, 95)
}

export function playSteerPresetSound(): void {
  playTone(520, 0.035, 'sine', 0.03, 620)
}

export function playCollisionSound(): void {
  playTone(110, 0.18, 'sawtooth', 0.14, 42)
}

export function playStepAdvanceSound(): void {
  playTone(660, 0.09, 'sine', 0.055, 880)
}

export function playPassSound(): void {
  const audio = getCtx()
  if (!audio || audio.state !== 'running') return
  playTone(587.33, 0.12, 'sine', 0.07)
  window.setTimeout(() => playTone(880, 0.22, 'sine', 0.08), 110)
}

/**
 * Call from the sim loop (~10 Hz or each frame) to emit realistic ultrasonic
 * parking sensor beeps based on closest obstacle distance in the active direction.
 */
export function tickParkingSensorAudio(
  enabled: boolean,
  minDistanceM: number,
  isMovingOrInGear: boolean,
): void {
  if (!enabled || !isMovingOrInGear || minDistanceM > 1.35) return
  const nowMs = performance.now()
  let intervalMs = 620
  let freq = 1480
  let dur = 0.065
  if (minDistanceM < 0.28) {
    // Continuous urgent tone
    intervalMs = 95
    freq = 1860
    dur = 0.09
  } else if (minDistanceM < 0.55) {
    intervalMs = 170
    freq = 1680
  } else if (minDistanceM < 0.9) {
    intervalMs = 340
    freq = 1560
  }
  if (nowMs - lastBeepAt >= intervalMs) {
    lastBeepAt = nowMs
    playTone(freq, dur, 'sine', 0.045)
  }
}
