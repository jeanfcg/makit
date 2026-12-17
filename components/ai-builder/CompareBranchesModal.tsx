'use client'

import React, { useEffect, useState } from 'react'
import {
  BranchComparisonVerdict,
  GeminiNotConfiguredError,
  compareBranchesWithAI
} from '@/lib/geminiService'
import { SitePreviewCanvas } from './SitePreviewCanvas'
import { BranchColor, DeviceViewport, ProjectState } from './types'
import { getBranchVersions } from './versionTree'
import {
  ArrowLeft,
  Check,
  Columns2,
  GitBranch,
  Loader2,
  Monitor,
  Scale,
  Smartphone,
  Sparkles,
  X
} from 'lucide-react'

interface CompareBranchesModalProps {
  isOpen: boolean
  project: ProjectState
  hasAIKey: boolean
  onClose: () => void
  onSwitchBranch: (branchId: string) => void
  onPromoteBranchToMain: (branchId: string) => void
  onSelectVersion: (versionId: string) => void
  onOpenKeyModal: () => void
}

const BRANCH_BADGE_STYLES: Record<BranchColor, { dot: string; border: string; pill: string }> = {
  violet: {
    dot: 'bg-indigo-600',
    border: 'border-indigo-300',
    pill: 'bg-indigo-50 text-indigo-800 border-indigo-200'
  },
  orange: {
    dot: 'bg-amber-600',
    border: 'border-amber-300',
    pill: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  emerald: {
    dot: 'bg-emerald-600',
    border: 'border-emerald-300',
    pill: 'bg-emerald-50 text-emerald-800 border-emerald-200'
  },
  sky: {
    dot: 'bg-sky-600',
    border: 'border-sky-300',
    pill: 'bg-sky-50 text-sky-800 border-sky-200'
  },
  rose: {
    dot: 'bg-rose-600',
    border: 'border-rose-300',
    pill: 'bg-rose-50 text-rose-800 border-rose-200'
  }
}

export const CompareBranchesModal: React.FC<CompareBranchesModalProps> = ({
  isOpen,
  project,
  hasAIKey,
  onClose,
  onSwitchBranch,
  onPromoteBranchToMain,
  onSelectVersion,
  onOpenKeyModal
}) => {
  const branches = project.branches
  const defaultLeftId = project.compareBranchIds?.[0] || branches[0]?.id || 'main'
  const defaultRightId =
    project.compareBranchIds?.[1] ||
    branches.find((b) => b.id !== defaultLeftId)?.id ||
    defaultLeftId

  const [leftBranchId, setLeftBranchId] = useState(defaultLeftId)
  const [rightBranchId, setRightBranchId] = useState(defaultRightId)
  const [leftVersionId, setLeftVersionId] = useState<string>('')
  const [rightVersionId, setRightVersionId] = useState<string>('')
  const [deviceView, setDeviceView] = useState<DeviceViewport>('desktop')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [verdict, setVerdict] = useState<BranchComparisonVerdict | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const brL = branches.find((b) => b.id === leftBranchId) || branches[0]
    const brR =
      branches.find((b) => b.id === rightBranchId) ||
      branches.find((b) => b.id !== brL?.id) ||
      branches[0]

    if (brL && (!leftVersionId || !project.versions[leftVersionId] || project.versions[leftVersionId].branchId !== brL.id)) {
      setLeftBranchId(brL.id)
      setLeftVersionId(brL.headVersionId)
    }
    if (brR && (!rightVersionId || !project.versions[rightVersionId] || project.versions[rightVersionId].branchId !== brR.id)) {
      setRightBranchId(brR.id)
      setRightVersionId(brR.headVersionId)
    }
  }, [isOpen, branches, leftBranchId, rightBranchId, leftVersionId, rightVersionId, project.versions])

  if (!isOpen || branches.length === 0) return null

  const branchL = branches.find((b) => b.id === leftBranchId) || branches[0]
  const branchR =
    branches.find((b) => b.id === rightBranchId) ||
    branches.find((b) => b.id !== branchL.id) ||
    branches[0]

  const versionsL = getBranchVersions(project, branchL.id)
  const versionsR = getBranchVersions(project, branchR.id)

  const nodeL =
    project.versions[leftVersionId] ||
    project.versions[branchL.headVersionId] ||
    versionsL[versionsL.length - 1]
  const nodeR =
    project.versions[rightVersionId] ||
    project.versions[branchR.headVersionId] ||
    versionsR[versionsR.length - 1]

  if (!nodeL || !nodeR) return null

  const handleAnalyzeDecision = async () => {
    if (!hasAIKey) {
      onOpenKeyModal()
      return
    }
    setIsAnalyzing(true)
    setAnalysisError(null)
    try {
      const res = await compareBranchesWithAI({
        branchA: nodeL.snapshot,
        branchB: nodeR.snapshot,
        branchAName: `${branchL.name} (v${nodeL.seq})`,
        branchBName: `${branchR.name} (v${nodeR.seq})`
      })
      setVerdict(res)
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        setAnalysisError(
          err instanceof Error ? err.message : 'No se pudo completar el análisis comparativo.'
        )
      }
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleApplyWinner = () => {
    if (!verdict) return
    const targetBranch = verdict.recommended === 'b' ? branchR : branchL
    const targetNode = verdict.recommended === 'b' ? nodeR : nodeL
    if (targetBranch.id === 'main') {
      onSelectVersion(targetNode.id)
    } else if (targetNode.id === targetBranch.headVersionId) {
      onPromoteBranchToMain(targetBranch.id)
    } else {
      onSelectVersion(targetNode.id)
    }
    onClose()
  }

  const renderColumn = (side: 'left' | 'right') => {
    const isLeft = side === 'left'
    const branch = isLeft ? branchL : branchR
    const node = isLeft ? nodeL : nodeR
    const versions = isLeft ? versionsL : versionsR
    const style = BRANCH_BADGE_STYLES[branch.color] || BRANCH_BADGE_STYLES.violet
    const isCurrentlyActive = project.activeBranchId === branch.id && project.currentVersionId === node.id
    const isRecommended =
      verdict &&
      ((isLeft && verdict.recommended === 'a') || (!isLeft && verdict.recommended === 'b'))

    return (
      <div
        className={`flex flex-col rounded-xl border bg-white overflow-hidden min-h-0 ${
          isRecommended ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-stone-200'
        }`}
      >
        {/* Column Header Controls */}
        <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 space-y-2 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${style.pill}`}
              >
                <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                {isLeft ? 'Opción A' : 'Opción B'}
              </span>

              <select
                value={branch.id}
                onChange={(e) => {
                  const newId = e.target.value
                  const targetBr = branches.find((b) => b.id === newId)
                  setVerdict(null)
                  if (isLeft) {
                    setLeftBranchId(newId)
                    setLeftVersionId(targetBr?.headVersionId || '')
                  } else {
                    setRightBranchId(newId)
                    setRightVersionId(targetBr?.headVersionId || '')
                  }
                }}
                className="px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs font-bold text-stone-900"
              >
                {branches.map((br) => (
                  <option key={br.id} value={br.id}>
                    Rama: {br.name}
                  </option>
                ))}
              </select>

              <select
                value={node.id}
                onChange={(e) => {
                  setVerdict(null)
                  if (isLeft) setLeftVersionId(e.target.value)
                  else setRightVersionId(e.target.value)
                }}
                className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 max-w-[200px]"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.seq} · {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              {isRecommended && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                  <Check className="w-3 h-3" /> Sugerida
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  if (node.id === branch.headVersionId) {
                    onSwitchBranch(branch.id)
                  } else {
                    onSelectVersion(node.id)
                  }
                  onClose()
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  isCurrentlyActive
                    ? 'bg-stone-900 text-white'
                    : 'bg-white border border-stone-300 hover:bg-stone-100 text-stone-800'
                }`}
              >
                {isCurrentlyActive ? 'Activa ahora' : 'Trabajar en esta'}
              </button>

              {branch.id !== 'main' && node.id === branch.headVersionId && (
                <button
                  type="button"
                  onClick={() => {
                    onPromoteBranchToMain(branch.id)
                    onClose()
                  }}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                >
                  Adoptar en Principal
                </button>
              )}
            </div>
          </div>

          {node.summary && (
            <p className="text-[11px] text-stone-500 truncate">
              Estado en v{node.seq}: {node.summary}
            </p>
          )}
        </div>

        {/* Full-Height Unconstrained Live Preview Viewport */}
        <div className="flex-1 overflow-y-auto bg-stone-100/80 p-3 sm:p-5 flex justify-center">
          <div
            className={`bg-white rounded-xl border border-stone-200 shadow-sm overflow-hidden transition-all h-fit ${
              deviceView === 'mobile' ? 'w-[340px]' : 'w-full'
            }`}
          >
            <SitePreviewCanvas site={node.snapshot} deviceView={deviceView} />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs p-2.5 sm:p-5 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-[#f7f7f5] rounded-2xl w-full max-w-[1440px] h-[94vh] shadow-2xl border border-stone-300 flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-5 py-3 bg-white border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-stone-900 text-white flex items-center justify-center">
              <Columns2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                Comparativa completa entre versiones y ramas
              </h2>
              <p className="text-[11px] text-stone-500">
                Revisa cada diseño completo lado a lado o pide una opinión imparcial para elegir el mejor.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Viewport toggle */}
            <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200">
              <button
                type="button"
                onClick={() => setDeviceView('desktop')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  deviceView === 'desktop' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> PC
              </button>
              <button
                type="button"
                onClick={() => setDeviceView('mobile')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  deviceView === 'mobile' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-500'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> Celular
              </button>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeDecision}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analizando ambas...
                </>
              ) : (
                <>
                  <Scale className="w-3.5 h-3.5 text-emerald-400" />
                  Analizar y ayudarme a decidir
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Volver al editor
            </button>
          </div>
        </div>

        {/* AI Decision Assistant Banner */}
        {(verdict || analysisError) && (
          <div className="px-5 py-3 bg-white border-b border-stone-200 shrink-0 animate-fadeIn">
            {analysisError ? (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-2">
                <span>{analysisError}</span>
                <button
                  type="button"
                  onClick={() => setAnalysisError(null)}
                  className="p-1 hover:bg-rose-100 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              verdict && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-0.5 flex-1 min-w-[260px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[11px] font-bold">
                          <Sparkles className="w-3 h-3" />
                          Recomendada:{' '}
                          {verdict.recommended === 'b'
                            ? `${branchR.name} (v${nodeR.seq})`
                            : `${branchL.name} (v${nodeL.seq})`}
                        </span>
                        <h3 className="text-xs sm:text-sm font-bold text-stone-900">
                          {verdict.headline}
                        </h3>
                      </div>
                      <p className="text-xs text-stone-700 leading-relaxed">
                        {verdict.reason}{' '}
                        <span className="text-stone-500">({verdict.keyDifference})</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyWinner}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      Elegir versión recomendada
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-emerald-200/70 text-[11px]">
                    <div className="space-y-0.5">
                      <span className="font-bold text-stone-800">
                        Puntos fuertes · {branchL.name} (v{nodeL.seq})
                      </span>
                      <ul className="space-y-0.5 text-stone-600">
                        {verdict.branchAStrengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-0.5">
                      <span className="font-bold text-stone-800">
                        Puntos fuertes · {branchR.name} (v{nodeR.seq})
                      </span>
                      <ul className="space-y-0.5 text-stone-600">
                        {verdict.branchBStrengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        )}

        {/* Separated Side-by-Side Comparison Panels */}
        <div className="flex-1 min-h-0 p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 relative">
          {renderColumn('left')}
          {renderColumn('right')}
        </div>
      </div>
    </div>
  )
}
