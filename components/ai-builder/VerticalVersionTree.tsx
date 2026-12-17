'use client'

import React, { useMemo, useState } from 'react'
import {
  BranchColor,
  ProjectState,
  VersionBranch,
  VersionNode,
  VersionSource
} from './types'
import {
  getActiveBranch,
  getCurrentVersionNode,
  isAtBranchTip
} from './versionTree'
import { SitePreviewCanvas } from './SitePreviewCanvas'
import {
  Columns2,
  GitBranch,
  History,
  Layers,
  MessageSquare,
  Pencil,
  Redo2,
  RotateCcw,
  TreePine,
  Undo2,
  X
} from 'lucide-react'

interface VerticalVersionTreeProps {
  project: ProjectState
  canUndo?: boolean
  canRedo?: boolean
  onUndo?: () => void
  onRedo?: () => void
  onSelectVersion: (versionId: string) => void
  onForkFromCurrent: () => void
  onToggleCompareMode: () => void
  onDeleteBranch: (branchId: string) => void
}

const BRANCH_HEX: Record<BranchColor, { stroke: string; badge: string; dot: string }> = {
  violet: {
    stroke: '#1c1917',
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    dot: 'bg-stone-900'
  },
  orange: {
    stroke: '#d97706',
    badge: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-600'
  },
  emerald: {
    stroke: '#059669',
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    dot: 'bg-emerald-600'
  },
  sky: {
    stroke: '#0284c7',
    badge: 'bg-sky-50 text-sky-900 border-sky-200',
    dot: 'bg-sky-600'
  },
  rose: {
    stroke: '#e11d48',
    badge: 'bg-rose-50 text-rose-900 border-rose-200',
    dot: 'bg-rose-600'
  }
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

interface TreePositionedNode {
  node: VersionNode
  branch: VersionBranch
  laneXPercent: number
  rowIndex: number
  isMain: boolean
}

const SVG_WIDTH = 280
const ROW_STEP = 74
const CARD_HEIGHT = 48
const TOP_PADDING = 20

/**
 * Renders the version history as an actual vertical top-to-bottom tree:
 * root v1 grows downward along the main trunk, while alternative branches
 * curve visually out to left and right tree limbs.
 */
export const VerticalVersionTree: React.FC<VerticalVersionTreeProps> = ({
  project,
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

  const [hoveredState, setHoveredState] = useState<{
    node: VersionNode
    branchName: string
    left: number
    top: number
  } | null>(null)

  const hasMultipleBranches = project.branches.length > 1
  const hasLeftAndRight = project.branches.length >= 3

  // Assign visual tree lanes: main stays on central trunk (or left-center if 2 branches),
  // odd forked branches grow LEFT, even forked branches grow RIGHT.
  const branchLaneMap = useMemo(() => {
    const map = new Map<string, number>()
    if (!hasMultipleBranches) {
      map.set('main', 50)
      return map
    }
    if (!hasLeftAndRight) {
      // 2 branches total: Main runs left-trunk (30%), Fork grows right limb (72%)
      project.branches.forEach((b) => {
        map.set(b.id, b.id === 'main' ? 28 : 72)
      })
      return map
    }
    // 3+ branches: Main center trunk (50%), branches alternate LEFT (19%) & RIGHT (81%)
    let nonMainIdx = 0
    project.branches.forEach((b) => {
      if (b.id === 'main') {
        map.set(b.id, 50)
      } else {
        nonMainIdx++
        map.set(b.id, nonMainIdx % 2 === 1 ? 18 : 82)
      }
    })
    return map
  }, [project.branches, hasMultipleBranches, hasLeftAndRight])

  // Top-to-bottom chronological nodes matching actual project order
  const positionedNodes: TreePositionedNode[] = useMemo(() => {
    const orderedIds = project.versionOrder.filter((id) => Boolean(project.versions[id]))
    // Topological sort safety: ensure parent row always precedes child row
    const result: TreePositionedNode[] = []
    orderedIds.forEach((id, idx) => {
      const node = project.versions[id]
      const branch =
        project.branches.find((b) => b.id === node.branchId) || project.branches[0]
      if (!node || !branch) return
      const laneXPercent = branchLaneMap.get(branch.id) ?? 50
      result.push({
        node,
        branch,
        laneXPercent,
        rowIndex: idx,
        isMain: branch.id === 'main'
      })
    })
    return result
  }, [project.versionOrder, project.versions, project.branches, branchLaneMap])

  const posById = useMemo(() => {
    const m = new Map<string, TreePositionedNode>()
    positionedNodes.forEach((p) => m.set(p.node.id, p))
    return m
  }, [positionedNodes])

  const svgTotalHeight = Math.max(220, TOP_PADDING + positionedNodes.length * ROW_STEP + 24)
  const cardWidthPx = hasLeftAndRight ? 104 : hasMultipleBranches ? 132 : 226

  const handleMouseEnterNode = (
    e: React.MouseEvent<HTMLButtonElement>,
    node: VersionNode,
    branchName: string
  ) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const cardWidth = 284
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const preferredLeft = rect.right + 12
    const clampedLeft =
      preferredLeft + cardWidth <= vw - 12 ? preferredLeft : Math.max(12, rect.left - cardWidth - 12)
    const clampedTop = Math.min(Math.max(12, rect.top - 20), Math.max(12, vh - 310))

    setHoveredState({
      node,
      branchName,
      left: clampedLeft,
      top: clampedTop
    })
  }

  return (
    <div
      data-gaze-zone="left"
      className="bg-white rounded-2xl border border-stone-200 p-3.5 shadow-2xs flex flex-col h-full space-y-3"
    >
      {/* Tree Header */}
      <div className="space-y-2 pb-2.5 border-b border-stone-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <TreePine className="w-4 h-4 text-stone-700 shrink-0" />
            <h2 className="text-xs font-bold text-stone-900 truncate">
              Árbol de versiones
            </h2>
          </div>

          <div className="flex items-center gap-1">
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 disabled:opacity-35 transition cursor-pointer disabled:cursor-default"
                title="Deshacer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 disabled:opacity-35 transition cursor-pointer disabled:cursor-default"
                title="Rehacer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Branch quick actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onForkFromCurrent}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-800 text-[11px] font-semibold transition cursor-pointer"
            title={`Abrir rama alternativa desde v${currentNode.seq}`}
          >
            <GitBranch className="w-3 h-3 text-amber-600" />
            Nueva rama
          </button>

          {project.branches.length >= 2 && (
            <button
              type="button"
              onClick={onToggleCompareMode}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold transition cursor-pointer"
            >
              <Columns2 className="w-3 h-3" />
              Comparar
            </button>
          )}
        </div>

        {/* Branch legend */}
        {project.branches.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {project.branches.map((br) => {
              const st = BRANCH_HEX[br.color] || BRANCH_HEX.violet
              const isAct = br.id === project.activeBranchId
              return (
                <div
                  key={br.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                    isAct ? st.badge : 'bg-white border-stone-200 text-stone-500'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                  <span className="truncate max-w-[78px]">{br.name}</span>
                  {br.id !== 'main' && project.branches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteBranch(br.id)}
                      className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                      title={`Eliminar ${br.name}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {!atTip && branchHeadNode && (
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-950 space-y-1.5">
            <p className="leading-snug">
              Viendo <strong>v{currentNode.seq}</strong>. Si editas aquí, nacerá una nueva rama sin perder hasta <strong>v{branchHeadNode.seq}</strong>.
            </p>
            <button
              type="button"
              onClick={() => onSelectVersion(branchHeadNode.id)}
              className="w-full py-1 px-2 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Ir a la última (v{branchHeadNode.seq})
            </button>
          </div>
        )}
      </div>

      {/* Organic Top-to-Bottom Branching Tree Canvas */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pr-0.5 max-h-[600px]">
        <div
          className="relative mx-auto select-none"
          style={{ width: SVG_WIDTH, height: svgTotalHeight }}
        >
          {/* SVG Organic Branches & Trunk Connectors */}
          <svg
            width={SVG_WIDTH}
            height={svgTotalHeight}
            viewBox={`0 0 ${SVG_WIDTH} ${svgTotalHeight}`}
            className="absolute inset-0 pointer-events-none"
          >
            {positionedNodes.map((item) => {
              if (!item.node.parentId) return null
              const parentPos = posById.get(item.node.parentId)
              if (!parentPos) return null

              const x1 = (parentPos.laneXPercent / 100) * SVG_WIDTH
              const y1 = TOP_PADDING + parentPos.rowIndex * ROW_STEP + CARD_HEIGHT
              const x2 = (item.laneXPercent / 100) * SVG_WIDTH
              const y2 = TOP_PADDING + item.rowIndex * ROW_STEP
              const midY = y1 + (y2 - y1) * 0.52

              const color = (BRANCH_HEX[item.branch.color] || BRANCH_HEX.violet).stroke
              const isForkEdge = parentPos.branch.id !== item.branch.id

              return (
                <path
                  key={`edge-${parentPos.node.id}-${item.node.id}`}
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={isForkEdge ? 2.2 : 2.5}
                  strokeDasharray={isForkEdge ? '4 3' : undefined}
                  strokeLinecap="round"
                  opacity={item.node.id === currentNode.id ? 0.95 : 0.45}
                />
              )
            })}
          </svg>

          {/* Version Milestone Nodes growing top-to-bottom along trunk and left/right limbs */}
          {positionedNodes.map((item) => {
            const { node, branch, laneXPercent, rowIndex } = item
            const isActive = node.id === currentNode.id
            const branchHead = branch.headVersionId === node.id
            const st = BRANCH_HEX[branch.color] || BRANCH_HEX.violet
            const centerX = (laneXPercent / 100) * SVG_WIDTH
            const topY = TOP_PADDING + rowIndex * ROW_STEP

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onSelectVersion(node.id)}
                onMouseEnter={(e) => handleMouseEnterNode(e, node, branch.name)}
                onMouseLeave={() => setHoveredState(null)}
                style={{
                  left: Math.min(Math.max(4, centerX - cardWidthPx / 2), SVG_WIDTH - cardWidthPx - 4),
                  top: topY,
                  width: cardWidthPx,
                  height: CARD_HEIGHT
                }}
                className={`absolute rounded-xl border px-2 py-1.5 text-left transition flex flex-col justify-center cursor-pointer ${
                  isActive
                    ? 'bg-stone-900 text-white border-stone-900 shadow-md ring-2 ring-stone-900/15 z-10'
                    : branchHead
                    ? 'bg-white text-stone-900 border-stone-300 hover:border-stone-500 shadow-2xs'
                    : 'bg-stone-50/90 text-stone-700 border-stone-200 hover:bg-white hover:border-stone-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold">
                    {renderSourceIcon(node.source, isActive)}
                    v{node.seq}
                  </span>
                  <div className="flex items-center gap-1">
                    {(node.editCount || 1) > 1 && (
                      <span
                        className={`text-[9px] px-1 rounded font-semibold ${
                          isActive ? 'bg-white/20 text-white' : 'bg-stone-200/70 text-stone-600'
                        }`}
                      >
                        ×{node.editCount}
                      </span>
                    )}
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isActive ? 'bg-emerald-400' : st.dot
                      }`}
                    />
                  </div>
                </div>
                <span className="text-[10px] font-medium truncate leading-tight mt-0.5">
                  {node.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Interactive Floating Hover Live Miniature Preview */}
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

          <div className="w-[262px] h-[148px] overflow-hidden rounded-lg border border-stone-200 bg-stone-50 relative">
            <div
              className="origin-top-left pointer-events-none select-none"
              style={{
                width: 600,
                transform: 'scale(0.436)'
              }}
            >
              <SitePreviewCanvas site={hoveredState.node.snapshot} compact />
            </div>
          </div>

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
              Clic para volver · Rama {hoveredState.branchName}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
