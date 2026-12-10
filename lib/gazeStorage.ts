export type GazeSource = 'eyetracking' | 'cursor' | 'click'

export type GazeZone = 'top' | 'left' | 'center' | 'right' | 'other'

export interface GazePoint {
  xPercent: number
  yPercent: number
  step: number
  timestamp: number
  source: GazeSource
  sessionId: string
  zone?: GazeZone
}

export interface GazeSession {
  sessionId: string
  startedAt: number
  label: string
  calibrated: boolean
  viewportWidth: number
  viewportHeight: number
}

const POINTS_KEY = 'makit_gaze_points_v1'
const SESSIONS_KEY = 'makit_gaze_sessions_v1'
const ACTIVE_SESSION_KEY = 'makit_gaze_active_session_v1'
const MAX_STORED_POINTS = 8000

let memoryPointsBuffer: GazePoint[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

export function loadGazePoints(): GazePoint[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(POINTS_KEY)
    const parsed = raw ? (JSON.parse(raw) as GazePoint[]) : []
    const safeStored = Array.isArray(parsed) ? parsed : []
    return memoryPointsBuffer.length > 0 ? [...safeStored, ...memoryPointsBuffer] : safeStored
  } catch {
    return []
  }
}

export function loadGazeSessions(): GazeSession[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY)
    const parsed = raw ? (JSON.parse(raw) as GazeSession[]) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveGazeSessions(sessions: GazeSession[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(-30)))
  } catch (err) {
    console.warn('Could not save gaze sessions:', err)
  }
}

export function getOrCreateActiveSession(): GazeSession {
  if (typeof window === 'undefined') {
    return {
      sessionId: 'ssr',
      startedAt: 0,
      label: 'Sesión SSR',
      calibrated: false,
      viewportWidth: 1280,
      viewportHeight: 720
    }
  }

  try {
    const existingId = window.sessionStorage.getItem(ACTIVE_SESSION_KEY)
    const sessions = loadGazeSessions()
    if (existingId) {
      const found = sessions.find((s) => s.sessionId === existingId)
      if (found) return found
    }
  } catch {
    // ignore storage errors
  }

  return startNewGazeSession(false)
}

export function startNewGazeSession(clearOldPoints = false): GazeSession {
  const now = Date.now()
  const sessionId = `ses_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`
  const dateStr = new Date(now).toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })

  const newSession: GazeSession = {
    sessionId,
    startedAt: now,
    label: `Prueba ${dateStr}`,
    calibrated: false,
    viewportWidth: typeof window !== 'undefined' ? window.innerWidth : 1280,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight : 720
  }

  if (typeof window !== 'undefined') {
    if (clearOldPoints) {
      memoryPointsBuffer = []
      try {
        window.localStorage.removeItem(POINTS_KEY)
        window.localStorage.removeItem(SESSIONS_KEY)
      } catch {
        // ignore
      }
    }
    const existing = clearOldPoints ? [] : loadGazeSessions()
    saveGazeSessions([...existing, newSession])
    try {
      window.sessionStorage.setItem(ACTIVE_SESSION_KEY, sessionId)
    } catch {
      // ignore
    }
  }

  return newSession
}

export function markSessionCalibrated(sessionId: string): void {
  if (typeof window === 'undefined') return
  const sessions = loadGazeSessions()
  const updated = sessions.map((s) =>
    s.sessionId === sessionId ? { ...s, calibrated: true } : s
  )
  saveGazeSessions(updated)
}

export function flushGazeBuffer(): void {
  if (typeof window === 'undefined' || memoryPointsBuffer.length === 0) return
  const toWrite = memoryPointsBuffer
  memoryPointsBuffer = []

  try {
    const raw = window.localStorage.getItem(POINTS_KEY)
    const existing: GazePoint[] = raw ? JSON.parse(raw) : []
    const combined = [...(Array.isArray(existing) ? existing : []), ...toWrite]
    const trimmed =
      combined.length > MAX_STORED_POINTS
        ? combined.slice(combined.length - MAX_STORED_POINTS)
        : combined

    try {
      window.localStorage.setItem(POINTS_KEY, JSON.stringify(trimmed))
    } catch {
      // If quota exceeded, keep the most recent 2500 points
      const fallback = trimmed.slice(Math.max(0, trimmed.length - 2500))
      window.localStorage.setItem(POINTS_KEY, JSON.stringify(fallback))
    }
  } catch {
    // ignore storage failures silently
  }
}

export function appendGazePoint(point: GazePoint, immediate = false): void {
  if (typeof window === 'undefined') return
  const normalized: GazePoint = {
    xPercent: round2(Math.min(100, Math.max(0, point.xPercent))),
    yPercent: round2(Math.min(100, Math.max(0, point.yPercent))),
    step: point.step,
    timestamp: point.timestamp,
    source: point.source,
    sessionId: point.sessionId,
    zone: point.zone || 'other'
  }

  memoryPointsBuffer.push(normalized)

  if (immediate || memoryPointsBuffer.length >= 15) {
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
    flushGazeBuffer()
  } else if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null
      flushGazeBuffer()
    }, 450)
  }
}

export function clearAllGazeData(): GazeSession {
  return startNewGazeSession(true)
}

export function exportGazePointsAsCSV(points: GazePoint[]): string {
  const header = 'sessionId,step,source,zone,xPercent,yPercent,timestamp,isoTime'
  const rows = points.map((p) => {
    const iso = new Date(p.timestamp).toISOString()
    return [
      p.sessionId,
      p.step,
      p.source,
      p.zone || 'other',
      p.xPercent,
      p.yPercent,
      p.timestamp,
      iso
    ].join(',')
  })
  return [header, ...rows].join('\n')
}
