'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  GazeZone,
  appendGazePoint,
  flushGazeBuffer,
  getOrCreateActiveSession,
  markSessionCalibrated
} from '@/lib/gazeStorage'

interface WebGazerAPI {
  setRegression?: (type: string) => WebGazerAPI
  setGazeListener: (
    cb: (data: { x: number; y: number } | null, elapsedTime: number) => void
  ) => WebGazerAPI
  showVideoPreview: (val: boolean) => WebGazerAPI
  showPredictionPoints: (val: boolean) => WebGazerAPI
  showFaceOverlay: (val: boolean) => WebGazerAPI
  showFaceFeedbackBox: (val: boolean) => WebGazerAPI
  applyKalmanFilter?: (val: boolean) => WebGazerAPI
  recordScreenPosition?: (x: number, y: number, eventType?: string) => void
  begin: () => Promise<WebGazerAPI>
  pause?: () => void
  resume?: () => void
  end?: () => void
}

declare global {
  interface Window {
    webgazer?: WebGazerAPI
  }
}

const WEBGAZER_CDN_URL = 'https://cdn.jsdelivr.net/npm/webgazer@2.1.0/dist/webgazer.js'

const CALIBRATION_POINTS: { id: number; xPct: number; yPct: number }[] = [
  { id: 1, xPct: 10, yPct: 12 },
  { id: 2, xPct: 50, yPct: 12 },
  { id: 3, xPct: 90, yPct: 12 },
  { id: 4, xPct: 10, yPct: 50 },
  { id: 5, xPct: 50, yPct: 50 },
  { id: 6, xPct: 90, yPct: 50 },
  { id: 7, xPct: 10, yPct: 88 },
  { id: 8, xPct: 50, yPct: 88 },
  { id: 9, xPct: 90, yPct: 88 }
]

const CLICKS_PER_POINT = 3

function detectZoneAtClientXY(clientX: number, clientY: number): GazeZone {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 'other'
  try {
    const el = document.elementFromPoint(clientX, clientY)
    const zoned = el?.closest('[data-gaze-zone]') as HTMLElement | null
    const attr = zoned?.getAttribute('data-gaze-zone')
    if (attr === 'top' || attr === 'left' || attr === 'center' || attr === 'right') {
      return attr
    }
  } catch {
    // ignore DOM lookup errors
  }

  const w = Math.max(1, window.innerWidth)
  const h = Math.max(1, window.innerHeight)
  const xPct = (clientX / w) * 100
  const yPct = (clientY / h) * 100
  if (yPct < 24) return 'top'
  if (xPct < 28) return 'left'
  if (xPct < 66) return 'center'
  return 'right'
}

function hideWebGazerChrome(wg: WebGazerAPI) {
  try {
    wg.showVideoPreview(false)
      .showPredictionPoints(false)
      .showFaceOverlay(false)
      .showFaceFeedbackBox(false)
  } catch {
    // ignore
  }
}

export const GazeTrackerProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const pathname = usePathname()
  const isHeatmapRoute = Boolean(pathname && pathname.includes('/heatmap'))

  const [isCalibrating, setIsCalibrating] = useState(false)
  const [calibrationCounts, setCalibrationCounts] = useState<Record<number, number>>({})
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'starting' | 'ready' | 'fallback'>('idle')
  const [calibrationCompleteMsg, setCalibrationCompleteMsg] = useState(false)

  const sessionIdRef = useRef<string>('default')
  const currentStepRef = useRef<number>(1)
  const isCalibratingRef = useRef<boolean>(false)
  const webGazerActiveRef = useRef<boolean>(false)
  const lastValidGazeTimestampRef = useRef<number>(0)
  const lastGazeSampleRef = useRef<number>(0)
  const webGazerInitPromiseRef = useRef<Promise<boolean> | null>(null)

  useEffect(() => {
    isCalibratingRef.current = isCalibrating
  }, [isCalibrating])

  // Track current wizard step seamlessly without coupling UI
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const saved = window.localStorage.getItem('makit_project_state_v2')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (parsed?.currentStep >= 1 && parsed?.currentStep <= 7) {
          currentStepRef.current = parsed.currentStep
        }
      }
    } catch {
      // ignore
    }

    const onStepChange = (e: Event) => {
      const custom = e as CustomEvent<{ step?: number }>
      if (custom.detail?.step) {
        currentStepRef.current = custom.detail.step
      }
    }
    window.addEventListener('makit:gaze-step', onStepChange)
    return () => window.removeEventListener('makit:gaze-step', onStepChange)
  }, [])

  // Dynamically load WebGazer script from CDN & start silently
  const initWebGazerSilent = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || isHeatmapRoute) return false
    if (webGazerActiveRef.current) return true
    if (webGazerInitPromiseRef.current) return webGazerInitPromiseRef.current

    const promise = (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCameraStatus('fallback')
          return false
        }

        const devices = await navigator.mediaDevices.enumerateDevices()
        const hasVideoInput = devices.some((d) => d.kind === 'videoinput')
        if (!hasVideoInput) {
          setCameraStatus('fallback')
          return false
        }

        setCameraStatus('starting')

        if (!window.webgazer) {
          await new Promise<void>((resolve, reject) => {
            const existing = document.querySelector(`script[src="${WEBGAZER_CDN_URL}"]`)
            if (existing) {
              existing.addEventListener('load', () => resolve(), { once: true })
              existing.addEventListener('error', () => reject(new Error('WebGazer load error')), {
                once: true
              })
              return
            }
            const script = document.createElement('script')
            script.src = WEBGAZER_CDN_URL
            script.async = true
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('WebGazer script error'))
            document.head.appendChild(script)
          })
        }

        const wg = window.webgazer
        if (!wg) {
          setCameraStatus('fallback')
          return false
        }

        hideWebGazerChrome(wg)
        if (wg.applyKalmanFilter) wg.applyKalmanFilter(true)

        wg.setGazeListener((data) => {
          if (!data || isCalibratingRef.current || isHeatmapRoute) return
          const now = Date.now()
          if (now - lastGazeSampleRef.current < 180) return
          lastGazeSampleRef.current = now
          lastValidGazeTimestampRef.current = now

          const w = Math.max(1, window.innerWidth)
          const h = Math.max(1, window.innerHeight)
          const x = Math.min(w, Math.max(0, data.x))
          const y = Math.min(h, Math.max(0, data.y))

          appendGazePoint({
            xPercent: (x / w) * 100,
            yPercent: (y / h) * 100,
            step: currentStepRef.current,
            timestamp: now,
            source: 'eyetracking',
            sessionId: sessionIdRef.current,
            zone: detectZoneAtClientXY(x, y)
          })
        })

        await wg.begin()
        hideWebGazerChrome(wg)
        webGazerActiveRef.current = true
        setCameraStatus('ready')
        return true
      } catch {
        webGazerActiveRef.current = false
        setCameraStatus('fallback')
        return false
      }
    })()

    webGazerInitPromiseRef.current = promise
    return promise
  }, [isHeatmapRoute])

  // Check ?calibrate=1 on mount + hidden shortcut Ctrl+Shift+K
  useEffect(() => {
    if (typeof window === 'undefined' || isHeatmapRoute) return

    const session = getOrCreateActiveSession()
    sessionIdRef.current = session.sessionId

    const params = new URLSearchParams(window.location.search)
    if (params.get('calibrate') === '1') {
      setCalibrationCounts({})
      setCalibrationCompleteMsg(false)
      setIsCalibrating(true)
      initWebGazerSilent()
    } else {
      // Attempt silent start only if camera permission is already granted or device exists
      navigator.permissions
        ?.query({ name: 'camera' as PermissionName })
        .then((perm) => {
          if (perm.state !== 'denied') {
            initWebGazerSilent()
          } else {
            setCameraStatus('fallback')
          }
        })
        .catch(() => {
          initWebGazerSilent()
        })
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCalibrationCounts({})
        setCalibrationCompleteMsg(false)
        setIsCalibrating((prev) => {
          const next = !prev
          if (next) initWebGazerSilent()
          return next
        })
      } else if (e.key === 'Escape' && isCalibratingRef.current) {
        setIsCalibrating(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isHeatmapRoute, initWebGazerSilent])

  // Silent Click & Cursor Dwell (> 150ms) Fallback Capture
  useEffect(() => {
    if (typeof window === 'undefined' || isHeatmapRoute) return

    let dwellTimer: ReturnType<typeof setTimeout> | null = null
    let lastAnchorX = -999
    let lastAnchorY = -999
    let lastDwellRecordedAt = 0

    const recordCursorDwell = (x: number, y: number) => {
      if (isCalibratingRef.current) return
      const now = Date.now()
      // Only skip cursor proxy if WebGazer emitted real eyetracking within last 1000ms
      const hasFreshEyeTracking =
        webGazerActiveRef.current && now - lastValidGazeTimestampRef.current < 1000
      if (hasFreshEyeTracking) return
      if (now - lastDwellRecordedAt < 250) return

      lastDwellRecordedAt = now
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)

      appendGazePoint({
        xPercent: (x / w) * 100,
        yPercent: (y / h) * 100,
        step: currentStepRef.current,
        timestamp: now,
        source: 'cursor',
        sessionId: sessionIdRef.current,
        zone: detectZoneAtClientXY(x, y)
      })
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isCalibratingRef.current) return
      const dx = e.clientX - lastAnchorX
      const dy = e.clientY - lastAnchorY
      const dist = Math.hypot(dx, dy)

      if (dist > 18) {
        lastAnchorX = e.clientX
        lastAnchorY = e.clientY
        if (dwellTimer) clearTimeout(dwellTimer)
        dwellTimer = setTimeout(() => {
          recordCursorDwell(e.clientX, e.clientY)
        }, 160) // dwell > 150ms
      }
    }

    const onClick = (e: MouseEvent) => {
      if (isCalibratingRef.current) return
      const now = Date.now()
      const w = Math.max(1, window.innerWidth)
      const h = Math.max(1, window.innerHeight)

      appendGazePoint(
        {
          xPercent: (e.clientX / w) * 100,
          yPercent: (e.clientY / h) * 100,
          step: currentStepRef.current,
          timestamp: now,
          source: 'click',
          sessionId: sessionIdRef.current,
          zone: detectZoneAtClientXY(e.clientX, e.clientY)
        },
        true
      )
    }

    const onFlush = () => flushGazeBuffer()

    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('click', onClick, { passive: true })
    window.addEventListener('beforeunload', onFlush)
    document.addEventListener('visibilitychange', onFlush)

    return () => {
      if (dwellTimer) clearTimeout(dwellTimer)
      flushGazeBuffer()
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('click', onClick)
      window.removeEventListener('beforeunload', onFlush)
      document.removeEventListener('visibilitychange', onFlush)
    }
  }, [isHeatmapRoute])

  const handleCalibrationDotClick = (
    pointId: number,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    try {
      window.webgazer?.recordScreenPosition?.(e.clientX, e.clientY, 'click')
    } catch {
      // ignore if fallback
    }

    setCalibrationCounts((prev) => {
      const nextCount = Math.min(CLICKS_PER_POINT, (prev[pointId] || 0) + 1)
      const updated = { ...prev, [pointId]: nextCount }

      const allDone = CALIBRATION_POINTS.every(
        (pt) => (updated[pt.id] || 0) >= CLICKS_PER_POINT
      )
      if (allDone) {
        markSessionCalibrated(sessionIdRef.current)
        setCalibrationCompleteMsg(true)
        if (typeof window !== 'undefined' && window.location.search.includes('calibrate=1')) {
          const url = new URL(window.location.href)
          url.searchParams.delete('calibrate')
          window.history.replaceState({}, '', url.toString())
        }
        setTimeout(() => {
          setIsCalibrating(false)
          setCalibrationCompleteMsg(false)
        }, 550)
      }

      return updated
    })
  }

  return (
    <>
      {children}

      {/* HIDDEN 9-POINT CALIBRATION OVERLAY (Only visible via ?calibrate=1 or Ctrl+Shift+K) */}
      {!isHeatmapRoute && isCalibrating && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/92 backdrop-blur-sm text-white select-none"
          role="dialog"
          aria-modal="true"
          aria-label="Calibración de seguimiento ocular"
        >
          {/* Top bar instructions */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 max-w-lg w-[92%] bg-slate-900/95 border border-slate-700 rounded-2xl px-5 py-3.5 text-center shadow-2xl space-y-1.5 z-10">
            <h2 className="text-sm font-extrabold text-white">
              Calibración rápida de 9 puntos (Modo Evaluador)
            </h2>
            <p className="text-xs text-slate-300">
              {calibrationCompleteMsg
                ? '✓ ¡Calibración completada! Iniciando captura silenciosa...'
                : `Mira fijamente cada círculo y haz clic ${CLICKS_PER_POINT} veces hasta que cambie a verde.`}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1 text-[11px]">
              <span
                className={`px-2 py-0.5 rounded-full font-bold ${
                  cameraStatus === 'ready'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : cameraStatus === 'starting'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-800 text-slate-300 border border-slate-600'
                }`}
              >
                {cameraStatus === 'ready'
                  ? '● Cámara WebGazer activa (oculta)'
                  : cameraStatus === 'starting'
                  ? '● Iniciando cámara...'
                  : '● Modo respaldo (cursor + clics)'}
              </span>
              <button
                type="button"
                onClick={() => setIsCalibrating(false)}
                className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-slate-600 transition cursor-pointer"
              >
                Omitir / Cerrar (Esc)
              </button>
            </div>
          </div>

          {/* 9 Calibration Dots */}
          {CALIBRATION_POINTS.map((pt) => {
            const count = calibrationCounts[pt.id] || 0
            const done = count >= CLICKS_PER_POINT
            return (
              <button
                key={pt.id}
                type="button"
                onClick={(e) => handleCalibrationDotClick(pt.id, e)}
                style={{
                  left: `${pt.xPct}%`,
                  top: `${pt.yPct}%`
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center font-extrabold text-xs transition-all cursor-pointer shadow-lg border-2 ${
                  done
                    ? 'bg-emerald-500 border-emerald-200 text-white scale-95'
                    : count > 0
                    ? 'bg-amber-400 border-white text-slate-950 scale-105'
                    : 'bg-rose-500 border-white text-white hover:scale-110'
                }`}
                aria-label={`Punto de calibración ${pt.id}`}
              >
                {done ? '✓' : `${count}/${CLICKS_PER_POINT}`}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}
