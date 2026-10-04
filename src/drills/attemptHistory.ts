import type { DrivingResult } from './DrivingDrill'

export interface AttemptRecord {
  id: string
  drillId: string
  drillName: string
  mode: 'practice' | 'exam'
  recordedAt: number
  result: DrivingResult
}

const STORAGE_KEY = 'practice-parking-attempts-v1'
const MAX_ATTEMPTS = 100

export function loadAttempts(): AttemptRecord[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    if (!Array.isArray(value)) return []
    return value.filter((attempt): attempt is AttemptRecord =>
      typeof attempt?.id === 'string' &&
      typeof attempt?.drillId === 'string' &&
      typeof attempt?.recordedAt === 'number' &&
      typeof attempt?.result?.passed === 'boolean',
    )
  } catch {
    return []
  }
}

export function saveAttempt(attempt: AttemptRecord): AttemptRecord[] {
  const attempts = [attempt, ...loadAttempts()].slice(0, MAX_ATTEMPTS)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts))
  } catch {
    return loadAttempts()
  }
  return attempts
}