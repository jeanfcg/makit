'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  GazePoint,
  GazeSession,
  GazeSource,
  GazeZone,
  clearAllGazeData,
  exportGazePointsAsCSV,
  loadGazePoints,
  loadGazeSessions
} from '@/lib/gazeStorage'
import {
  ArrowLeft,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  Filter,
  Flame,
  LayoutGrid,
  MousePointerClick,
  RefreshCw,
  Trash2
} from 'lucide-react'

type StepFilter = 'all' | 1 | 2 | 3 | 4 | 5 | 6 | 7
type SourceFilter = 'combined' | 'eyetracking' | 'click' | 'cursor'

const CANVAS_W = 1280
const CANVAS_H = 760

// Build 256-entry thermal RGBA colormap: blue -> cyan -> green -> yellow -> red
function buildThermalLUT(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 4)
  const stops = [
    { pos: 0.0, r: 0, g: 0, b: 255, a: 0 },
    { pos: 0.18, r: 29, g: 78, b: 216, a: 155 }, // Blue
    { pos: 0.4, r: 6, g: 182, b: 212, a: 185 }, // Cyan
    { pos: 0.62, r: 34, g: 197, b: 94, a: 210 }, // Green
    { pos: 0.82, r: 234, g: 179, b: 8, a: 230 }, // Yellow
    { pos: 1.0, r: 239, g: 68, b: 68, a: 248 } // Red
  ]

  for (let i = 0; i < 256; i++) {
    const t = i / 255
    let s0 = stops[0]
    let s1 = stops[stops.length - 1]
    for (let k = 0; k < stops.length - 1; k++) {
      if (t >= stops[k].pos && t <= stops[k + 1].pos) {
        s0 = stops[k]
        s1 = stops[k + 1]
        break
      }
    }
    const localT = s1.pos === s0.pos ? 0 : (t - s0.pos) / (s1.pos - s0.pos)
    lut[i * 4 + 0] = Math.round(s0.r + (s1.r - s0.r) * localT)
    lut[i * 4 + 1] = Math.round(s0.g + (s1.g - s0.g) * localT)
    lut[i * 4 + 2] = Math.round(s0.b + (s1.b - s0.b) * localT)
    lut[i * 4 + 3] = Math.round(s0.a + (s1.a - s0.a) * localT)
  }
  return lut
}

const THERMAL_LUT = buildThermalLUT()

function resolvePointZone(p: GazePoint): GazeZone {
  if (p.zone && p.zone !== 'other') return p.zone
  if (p.yPercent < 22) return 'top'
  if (p.xPercent < 28) return 'left'
  if (p.xPercent < 66) return 'center'
  return 'right'
}

export const HeatmapDashboard: React.FC = () => {
  const [points, setPoints] = useState<GazePoint[]>([])
  const [sessions, setSessions] = useState<GazeSession[]>([])
  const [stepFilter, setStepFilter] = useState<StepFilter>('all')
  const [sessionFilter, setSessionFilter] = useState<string>('all')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('combined')
  const [showLayoutGuide, setShowLayoutGuide] = useState<boolean>(true)
  const [showClickMarkers, setShowClickMarkers] = useState<boolean>(true)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('')

  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const refreshData = useCallback(() => {
    setPoints(loadGazePoints())
    setSessions(loadGazeSessions())
    setLastRefreshedAt(
      new Date().toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    )
  }, [])

  useEffect(() => {
    refreshData()
    const onStorage = () => refreshData()
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refreshData])

  const filteredPoints = useMemo(() => {
    return points.filter((p) => {
      if (stepFilter !== 'all' && p.step !== stepFilter) return false
      if (sessionFilter !== 'all' && p.sessionId !== sessionFilter) return false
      if (sourceFilter !== 'combined' && p.source !== sourceFilter) return false
      return true
    })
  }, [points, stepFilter, sessionFilter, sourceFilter])

  const stats = useMemo(() => {
    const total = filteredPoints.length
    const zones: Record<GazeZone, number> = {
      top: 0,
      left: 0,
      center: 0,
      right: 0,
      other: 0
    }
    const sources: Record<GazeSource, number> = {
      eyetracking: 0,
      cursor: 0,
      click: 0
    }
    const byStep: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 }

    for (const p of filteredPoints) {
      const z = resolvePointZone(p)
      zones[z] = (zones[z] || 0) + 1
      sources[p.source] = (sources[p.source] || 0) + 1
      if (p.step >= 1 && p.step <= 7) byStep[p.step]++
    }

    const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10)
    const columnsTotal = zones.left + zones.center + zones.right
    const colPct = (n: number) =>
      columnsTotal === 0 ? 0 : Math.round((n / columnsTotal) * 1000) / 10

    return {
      total,
      zones,
      sources,
      byStep,
      zonePct: {
        top: pct(zones.top),
        left: pct(zones.left),
        center: pct(zones.center),
        right: pct(zones.right)
      },
      colOnlyPct: {
        left: colPct(zones.left),
        center: colPct(zones.center),
        right: colPct(zones.right)
      }
    }
  }, [filteredPoints])

  // Render high-resolution thermal heatmap canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H)

    // Base background
    ctx.fillStyle = '#f8fafc'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

    // Optional schematic 3-column layout guide
    if (showLayoutGuide) {
      const padX = 28
      const topY = 20
      const topH = 122
      const mainY = topY + topH + 18
      const mainH = CANVAS_H - mainY - 24
      const innerW = CANVAS_W - padX * 2
      const gap = 18

      const leftW = Math.round((innerW - gap * 2) * 0.25)
      const centerW = Math.round((innerW - gap * 2) * 0.42)
      const rightW = innerW - gap * 2 - leftW - centerW

      const leftX = padX
      const centerX = leftX + leftW + gap
      const rightX = centerX + centerW + gap

      const drawZoneBox = (
        x: number,
        y: number,
        w: number,
        h: number,
        title: string,
        pctText: string,
        strokeColor: string,
        fillColor: string
      ) => {
        ctx.save()
        ctx.fillStyle = fillColor
        ctx.strokeStyle = strokeColor
        ctx.lineWidth = 2
        ctx.setLineDash([8, 6])
        ctx.beginPath()
        ctx.roundRect(x, y, w, h, 16)
        ctx.fill()
        ctx.stroke()
        ctx.setLineDash([])

        // Title pill
        ctx.fillStyle = '#0f172a'
        ctx.font = 'bold 14px system-ui, sans-serif'
        ctx.fillText(title, x + 16, y + 28)

        ctx.fillStyle = '#475569'
        ctx.font = 'bold 13px system-ui, sans-serif'
        ctx.fillText(pctText, x + 16, y + 49)
        ctx.restore()
      }

      drawZoneBox(
        padX,
        topY,
        innerW,
        topH,
        'Cabecera y Mapa de Versiones (Superior)',
        `${stats.zonePct.top}% de atención total (${stats.zones.top} pts)`,
        '#cbd5e1',
        '#ffffff'
      )

      drawZoneBox(
        leftX,
        mainY,
        leftW,
        mainH,
        'Árbol de Versiones (Izq. 25%)',
        `${stats.zonePct.left}% total · ${stats.colOnlyPct.left}% entre paneles`,
        '#a78bfa',
        '#f5f3ff'
      )

      drawZoneBox(
        centerX,
        mainY,
        centerW,
        mainH,
        'Asistente Central (Centro 42%)',
        `${stats.zonePct.center}% total · ${stats.colOnlyPct.center}% entre paneles`,
        '#fbbf24',
        '#fffbeb'
      )

      drawZoneBox(
        rightX,
        mainY,
        rightW,
        mainH,
        'Vista Previa en Vivo (Der. 33%)',
        `${stats.zonePct.right}% total · ${stats.colOnlyPct.right}% entre paneles`,
        '#38bdf8',
        '#f0f9ff'
      )
    }

    if (filteredPoints.length === 0) return

    // Step 2: Offscreen grayscale alpha density accumulation
    const offscreen = document.createElement('canvas')
    offscreen.width = CANVAS_W
    offscreen.height = CANVAS_H
    const octx = offscreen.getContext('2d')
    if (!octx) return

    const radius = filteredPoints.length > 400 ? 38 : 48
    const baseWeight =
      filteredPoints.length > 600 ? 0.14 : filteredPoints.length > 150 ? 0.22 : 0.34

    for (const p of filteredPoints) {
      const cx = (p.xPercent / 100) * CANVAS_W
      const cy = (p.yPercent / 100) * CANVAS_H
      const weight = p.source === 'click' ? Math.min(0.55, baseWeight * 1.45) : baseWeight

      const grad = octx.createRadialGradient(cx, cy, 0, cx, cy, radius)
      grad.addColorStop(0, `rgba(0, 0, 0, ${weight})`)
      grad.addColorStop(0.5, `rgba(0, 0, 0, ${weight * 0.45})`)
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)')

      octx.fillStyle = grad
      octx.beginPath()
      octx.arc(cx, cy, radius, 0, Math.PI * 2)
      octx.fill()
    }

    // Step 3: Colorize normalized alpha density via LUT
    const imgData = octx.getImageData(0, 0, CANVAS_W, CANVAS_H)
    const pixels = imgData.data

    let maxAlpha = 1
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > maxAlpha) maxAlpha = pixels[i]
    }
    const normMax = Math.max(maxAlpha, 55)

    for (let i = 0; i < pixels.length; i += 4) {
      const a = pixels[i + 3]
      if (a < 4) {
        pixels[i + 3] = 0
        continue
      }
      const lutIdx = Math.min(255, Math.round((a / normMax) * 255)) * 4
      pixels[i + 0] = THERMAL_LUT[lutIdx + 0]
      pixels[i + 1] = THERMAL_LUT[lutIdx + 1]
      pixels[i + 2] = THERMAL_LUT[lutIdx + 2]
      pixels[i + 3] = THERMAL_LUT[lutIdx + 3]
    }

    octx.putImageData(imgData, 0, 0)
    ctx.drawImage(offscreen, 0, 0)

    // Step 4: Optional subtle click markers
    if (showClickMarkers) {
      for (const p of filteredPoints) {
        if (p.source !== 'click') continue
        const cx = (p.xPercent / 100) * CANVAS_W
        const cy = (p.yPercent / 100) * CANVAS_H
        ctx.save()
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)'
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.restore()
      }
    }
  }, [filteredPoints, showLayoutGuide, showClickMarkers, stats])

  const handleDownloadPNG = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.download = `makit-heatmap-${stepFilter === 'all' ? 'todos' : `paso-${stepFilter}`}.png`
    link.href = url
    link.click()
  }

  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(filteredPoints, null, 2)], {
      type: 'application/json'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = `makit-gaze-data-${Date.now()}.json`
    link.href = url
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleDownloadCSV = () => {
    const csv = exportGazePointsAsCSV(filteredPoints)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = `makit-gaze-data-${Date.now()}.csv`
    link.href = url
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleClearAndNewSession = () => {
    const ok = window.confirm(
      '¿Limpiar todos los puntos guardados y comenzar una nueva sesión limpia de prueba?'
    )
    if (!ok) return
    clearAllGazeData()
    setStepFilter('all')
    setSessionFilter('all')
    setSourceFilter('combined')
    refreshData()
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver al Creador
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500" />
                Analítica de Atención Visual (Eye-Tracking & Mapa de Calor)
              </h1>
              <p className="text-xs text-slate-500">
                Vista exclusiva para el evaluador IHC · Última lectura: {lastRefreshedAt || '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualizar
            </button>

            <button
              type="button"
              onClick={handleDownloadPNG}
              disabled={filteredPoints.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar Mapa de Calor (PNG)
            </button>

            <button
              type="button"
              onClick={handleDownloadJSON}
              disabled={filteredPoints.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-amber-600" />
              JSON
            </button>

            <button
              type="button"
              onClick={handleDownloadCSV}
              disabled={filteredPoints.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              CSV
            </button>

            <button
              type="button"
              onClick={handleClearAndNewSession}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpiar / Nueva Sesión de Prueba
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Filters Bar */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          {/* Step Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1.5 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5 text-violet-600" />
              Paso del asistente
            </label>
            <select
              value={String(stepFilter)}
              onChange={(e) =>
                setStepFilter(
                  e.target.value === 'all' ? 'all' : (Number(e.target.value) as StepFilter)
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="all">Todos los pasos (1 al 7)</option>
              {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                <option key={s} value={String(s)}>
                  Paso {s}
                </option>
              ))}
            </select>
          </div>

          {/* Session Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
              Sesión registrada
            </label>
            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="all">Todas las sesiones ({sessions.length})</option>
              {sessions.map((ses) => (
                <option key={ses.sessionId} value={ses.sessionId}>
                  {ses.label} {ses.calibrated ? '(Calibrada)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Source Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
              Fuente de captura
            </label>
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-500"
            >
              <option value="combined">Combinado (Eye + Cursor + Clics)</option>
              <option value="eyetracking">Solo Eye-Tracking (WebGazer)</option>
              <option value="click">Solo Clics</option>
              <option value="cursor">Solo Fijaciones de Cursor</option>
            </select>
          </div>

          {/* Overlay toggles */}
          <div className="flex flex-col gap-1.5">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showLayoutGuide}
                onChange={(e) => setShowLayoutGuide(e.target.checked)}
                className="w-4 h-4 accent-violet-600 cursor-pointer"
              />
              <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
              Guía esquemática de 3 columnas
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showClickMarkers}
                onChange={(e) => setShowClickMarkers(e.target.checked)}
                className="w-4 h-4 accent-slate-800 cursor-pointer"
              />
              <MousePointerClick className="w-3.5 h-3.5 text-slate-500" />
              Mostrar marcadores de clic
            </label>
          </div>
        </section>

        {/* Main Content Grid: Canvas (8 cols) + Quantitative Analytics (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Canvas Card */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-800">
                Mapa Térmico ({filteredPoints.length} puntos mostrados)
              </div>

              {/* Thermal Legend */}
              <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                <span>Baja densidad</span>
                <div
                  className="w-28 h-2.5 rounded-full border border-slate-200"
                  style={{
                    background:
                      'linear-gradient(90deg, #1d4ed8 0%, #06b6d4 25%, #22c55e 50%, #eab308 75%, #ef4444 100%)'
                  }}
                />
                <span>Alta densidad</span>
              </div>
            </div>

            <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="w-full h-auto block"
              />

              {filteredPoints.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white/75 backdrop-blur-[1px]">
                  <Eye className="w-10 h-10 text-slate-400 mb-2" />
                  <h3 className="text-sm font-extrabold text-slate-800">
                    No hay puntos registrados para estos filtros
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mt-1 leading-relaxed">
                    Interactúa en la ruta principal (<code className="bg-slate-100 px-1.5 py-0.5 rounded">/</code>) para capturar clics y fijaciones automáticamente, o abre{' '}
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded">/?calibrate=1</code> (o presiona{' '}
                    <kbd className="bg-slate-100 px-1.5 py-0.5 rounded border">Ctrl+Shift+K</kbd>) para calibrar WebGazer con cámara web.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Quantitative Zone Metrics */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Attention by 3-Column Zones */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Atención por Zona del Layout
              </h2>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    label: 'Árbol de Versiones (Izquierda)',
                    pct: stats.zonePct.left,
                    count: stats.zones.left,
                    barClass: 'bg-violet-600'
                  },
                  {
                    label: 'Asistente Central',
                    pct: stats.zonePct.center,
                    count: stats.zones.center,
                    barClass: 'bg-amber-500'
                  },
                  {
                    label: 'Vista Previa en Vivo (Derecha)',
                    pct: stats.zonePct.right,
                    count: stats.zones.right,
                    barClass: 'bg-sky-600'
                  },
                  {
                    label: 'Mapa Superior / Cabecera',
                    pct: stats.zonePct.top,
                    count: stats.zones.top,
                    barClass: 'bg-slate-600'
                  }
                ].map((z) => (
                  <div key={z.label} className="space-y-1">
                    <div className="flex items-center justify-between font-bold text-slate-700">
                      <span>{z.label}</span>
                      <span>
                        {z.pct}% ({z.count})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${z.barClass}`}
                        style={{ width: `${Math.min(100, z.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Capture Source Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Desglose por Fuente
              </h2>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200">
                  <div className="text-base font-black text-violet-900">
                    {stats.sources.eyetracking}
                  </div>
                  <div className="text-[10px] font-bold text-violet-700">Eye-Tracking</div>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                  <div className="text-base font-black text-sky-900">
                    {stats.sources.cursor}
                  </div>
                  <div className="text-[10px] font-bold text-sky-700">Cursor Dwell</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-base font-black text-emerald-900">
                    {stats.sources.click}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-700">Clics</div>
                </div>
              </div>
            </div>

            {/* Attention by Wizard Step */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-2.5">
              <h2 className="text-sm font-extrabold text-slate-900">
                Puntos por Paso (1 al 7)
              </h2>
              <div className="space-y-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((s) => {
                  const count = stats.byStep[s] || 0
                  const pct =
                    stats.total === 0 ? 0 : Math.round((count / stats.total) * 100)
                  return (
                    <div key={s} className="flex items-center gap-2 text-xs">
                      <span className="w-12 font-bold text-slate-600">Paso {s}</span>
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-14 text-right font-bold text-slate-700">
                        {count}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}
