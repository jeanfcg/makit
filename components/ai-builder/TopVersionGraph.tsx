'use client'

import React, { useState } from 'react'
import {
  BranchColor,
  BranchSiteState,
  ProjectState,
  VersionBranch,
  VersionNode,
  VersionSource
} from './types'
import {
  getActiveBranch,
  getBranchVersions,
  getCurrentVersionNode,
  isAtBranchTip
} from './versionTree'
import { SitePreviewCanvas } from './SitePreviewCanvas'
import {
  ChevronRight,
  Columns2,
  GitBranch,
  History,
  Layers,
  MessageSquare,
  Pencil,
  Redo2,
  RotateCcw,
  Undo2,
  X
} from 'lucide-react'

interface TopVersionGraphProps {
  project: ProjectState
  activeSite: BranchSiteState
  domainDisplay: string
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  onSelectVersion: (versionId: string) => void
  onForkFromCurrent: () => void
  onToggleCompareMode: () => void
  onDeleteBranch: (branchId: string) => void
}

const BRANCH_DOTS: Record<BranchColor, { dot: string; subtle: string; text: string }> = {
  violet: { dot: 'bg-indigo-600', subtle: 'bg-indigo-50 border-indigo-200', text: 'text-indigo-800' },
  orange: { dot: 'bg-amber-600', subtle: 'bg-amber-50 border-amber-200', text: 'text-amber-800' },
  emerald: { dot: 'bg-emerald-600', subtle: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-800' },
  sky: { dot: 'bg-sky-600', subtle: 'bg-sky-50 border-sky-200', text: 'text-sky-800' },
  rose: { dot: 'bg-rose-600', subtle: 'bg-rose-50 border-rose-200', text: 'text-rose-800' }
}

function renderSourceIcon(source: VersionSource, isActive: boolean) {
  const cls = `w-3 h-3 shrink-0 ${isActive ? 'text-white/90' : 'text-stone-400'}`
  if (source === 'ai-chat') return <MessageSquare className={cls} />
  if (source === 'ai-action') return <Layers className={cls} />
  if (source === 'manual') return <Pencil className={cls} />
  if (source === 'branch') return <GitBranch className={cls} />
  return <History className={cls} />
}

function formatTimeShort(ts: number): string {
  if (!ts) return 'Inicio'
  try {
    return new Date(ts).toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return ''
  }
}

export const TopVersionGraph: React.FC<TopVersionGraphProps> = ({
  project,
  activeSite,
  domainDisplay,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onSelectVersion,
  onForkFromCurrent,
  onToggleCompareMode,
  onDeleteBranch
}) => {
  const activeBranch = getActiveBranch(project)
  const currentNode = getCurrentVersionNode(project)
  const atTip = isAtBranchTip(project)
  const branchHeadNode = project.versions[activeBranch.headVersionId]
  const activeDot = BRANCH_DOTS[activeBranch.color] || BRANCH_DOTS.violet

  const [hoveredState, setHoveredState] = useState<{
    node: VersionNode
    branchName: string
    left: number
    top: number
  } | null>(null)

  const handleMouseEnterNode = (
    e: React.MouseEvent<HTMLButtonElement>,
    node: VersionNode,
    branchName: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const cardWidth = 284
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1200
    const clampedLeft = Math.min(
      Math.max(12, rect.left + rect.width / 2 - cardWidth / 2),
      Math.max(12, viewportWidth - cardWidth - 12)
    )
    setHoveredState({
      node,
      branchName,
      left: clampedLeft,
      top: rect.bottom + 8
    })
  }

  const renderBranchRow = (branch: VersionBranch, rowIndex: number) => {
    const nodes = getBranchVersions(project, branch.id)
    if (nodes.length === 0) return null

    const dotStyle = BRANCH_DOTS[branch.color] || BRANCH_DOTS.violet
    const isCurrentBranch = branch.id === project.activeBranchId
    const originNode = branch.originVersionId ? project.versions[branch.originVersionId] : null
    const currentIdxInBranch = nodes.findIndex((n) => n.id === currentNode.id)

    return (
      <div
        key={branch.id}
        className={`flex items-center gap-2 py-1 px-2 rounded-lg transition-colors ${
          isCurrentBranch ? 'bg-stone-50/90' : 'opacity-80 hover:opacity-100'
        }`}
      >
        {/* Branch indicator */}
        <div className="flex items-center gap-1.5 shrink-0 min-w-[118px]">
          {rowIndex > 0 && (
            <span className="text-[11px] font-mono text-stone-400 select-none">└</span>
          )}
          <div
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
              isCurrentBranch
                ? `${dotStyle.subtle} ${dotStyle.text}`
                : 'bg-white border-stone-200 text-stone-600'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${dotStyle.dot}`} />
            <span className="truncate max-w-[82px]">{branch.name}</span>
            {originNode && (
              <span className="text-[10px] opacity-65">←v{originNode.seq}</span>
            )}
            {branch.id !== 'main' && project.branches.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDeleteBranch(branch.id)
                }}
                className="ml-0.5 p-0.5 rounded hover:bg-black/10 transition cursor-pointer"
                title={`Eliminar ${branch.name}`}
                aria-label={`Eliminar ${branch.name}`}
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>
        </div>

        {/* Grouped semantic milestones */}
        <div className="flex items-center gap-1">
          {nodes.map((node, idx) => {
            const isActive = node.id === currentNode.id
            const isFuture =
              isCurrentBranch && currentIdxInBranch >= 0 && idx > currentIdxInBranch
            const groupedCount = node.editCount || 1

            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => onSelectVersion(node.id)}
                  onMouseEnter={(e) => handleMouseEnterNode(e, node, branch.name)}
                  onMouseLeave={() => setHoveredState(null)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] border transition whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-stone-900 text-white border-stone-900 font-semibold shadow-2xs'
                      : isFuture
                      ? 'bg-white text-stone-400 border-dashed border-stone-300 hover:border-stone-500 hover:text-stone-700 font-medium'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400 hover:bg-stone-50 font-medium'
                  }`}
                >
                  {renderSourceIcon(node.source, isActive)}
                  <span className="font-bold opacity-80">v{node.seq}</span>
                  <span className="max-w-[148px] truncate">{node.label}</span>
                  {groupedCount > 1 && (
                    <span
                      className={`text-[10px] px-1 rounded font-semibold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                      title={`${groupedCount} ajustes agrupados en este hito`}
                    >
                      ×{groupedCount}
                    </span>
                  )}
                </button>

                {idx < nodes.length - 1 && (
                  <ChevronRight className="w-3 h-3 shrink-0 text-stone-300" />
                )}
              </React.Fragment>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div
      data-gaze-zone="top"
      className="bg-white rounded-xl border border-stone-200 px-3.5 py-2.5 shadow-2xs space-y-2 relative"
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-stone-800">
            <History className="w-3.5 h-3.5 text-stone-500" />
            <h2 className="text-xs font-bold tracking-tight">Línea del tiempo</h2>
          </div>

          {activeSite.businessName.trim() && (
            <span className="text-xs font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
              {activeSite.businessName}
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-md border ${activeDot.subtle} ${activeDot.text}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${activeDot.dot}`} />
            {activeBranch.name} · v{currentNode.seq}
          </span>

          {project.isPublished && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {domainDisplay}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onUndo && (
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-[11px] font-medium disabled:opacity-35 transition cursor-pointer disabled:cursor-default"
              title='Deshacer (también por voz: "deshacer")'
            >
              <Undo2 className="w-3 h-3" />
              <span className="hidden sm:inline">Atrás</span>
            </button>
          )}
          {onRedo && (
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-[11px] font-medium disabled:opacity-35 transition cursor-pointer disabled:cursor-default"
              title='Rehacer (también por voz: "rehacer")'
            >
              <Redo2 className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={onForkFromCurrent}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-[11px] font-semibold transition cursor-pointer"
            title={`Probar otra idea sin perder hasta v${currentNode.seq}`}
          >
            <GitBranch className="w-3 h-3 text-stone-600" />
            Nueva rama
          </button>

          {project.branches.length >= 2 && (
            <button
              type="button"
              onClick={onToggleCompareMode}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                project.compareMode
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              {project.compareMode ? 'Cerrar comparación' : 'Comparar'}
            </button>
          )}
        </div>
      </div>

      {/* Historical inspection notice */}
      {!atTip && branchHeadNode && (
        <div className="px-3 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200 text-[11px] text-amber-950 flex flex-wrap items-center justify-between gap-2 animate-fadeIn">
          <span>
            Revisando <strong>v{currentNode.seq}</strong> ({currentNode.label}). Si pides un cambio aquí, se abrirá una nueva rama sin perder hasta{' '}
            <strong>v{branchHeadNode.seq}</strong>.
          </span>
          <button
            type="button"
            onClick={() => onSelectVersion(branchHeadNode.id)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-semibold text-[11px] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Volver a última (v{branchHeadNode.seq})
          </button>
        </div>
      )}

      {/* Interactive Timeline */}
      <div className="overflow-x-auto pb-0.5 space-y-1">
        {project.branches.map((branch, idx) => renderBranchRow(branch, idx))}
      </div>

      {/* Interactive Hover Live Miniature Preview Card */}
      {hoveredState && (
        <div
          style={{ left: hoveredState.left, top: hoveredState.top }}
          className="fixed z-50 w-[284px] rounded-xl border border-stone-200 bg-white shadow-2xl p-2.5 pointer-events-none animate-fadeIn space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] border-b border-stone-100 pb-1.5">
            <div className="font-bold text-stone-900 truncate">
              v{hoveredState.node.seq} · {hoveredState.node.label}
            </div>
            <span className="text-[10px] text-stone-400 shrink-0">
              {formatTimeShort(hoveredState.node.createdAt)}
            </span>
          </div>

          {/* Scaled live visual snapshot */}
          <div className="w-[262px] h-[148px] overflow-hidden rounded-lg border border-stone-200 bg-stone-50 relative">
            <div
              className="origin-top-left pointer-events-none select-none"
              style={{
                width: 595,
                transform: 'scale(0.44)'
              }}
            >
              <SitePreviewCanvas site={hoveredState.node.snapshot} compact />
            </div>
          </div>

          {/* Informative change summary */}
          <div className="space-y-1">
            {hoveredState.node.changes && hoveredState.node.changes.length > 0 ? (
              <ul className="space-y-0.5">
                {hoveredState.node.changes.slice(0, 3).map((ch, i) => (
                  <li
                    key={i}
                    className="text-[10px] text-stone-600 flex items-start gap-1.5 leading-snug"
                  >
                    <span className="text-stone-400 mt-0.5">•</span>
                    <span className="truncate">{ch}</span>
                  </li>
                ))}
              </ul>
            ) : (
              hoveredState.node.summary && (
                <p className="text-[10px] text-stone-600 line-clamp-2">
                  {hoveredState.node.summary}
                </p>
              )
            )}
            <p className="text-[10px] font-medium text-stone-400 pt-0.5">
              Clic para volver a este punto · {hoveredState.branchName}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
