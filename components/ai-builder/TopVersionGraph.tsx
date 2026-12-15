'use client'

import React from 'react'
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
import {
  ArrowRight,
  Columns2,
  GitBranch,
  History,
  MessageSquare,
  Pencil,
  Sparkles,
  Star,
  X
} from 'lucide-react'

interface TopVersionGraphProps {
  project: ProjectState
  activeSite: BranchSiteState
  domainDisplay: string
  onSelectVersion: (versionId: string) => void
  onForkFromCurrent: () => void
  onToggleCompareMode: () => void
  onDeleteBranch: (branchId: string) => void
}

const BRANCH_STYLES: Record<
  BranchColor,
  {
    badge: string
    activeNode: string
    pastNode: string
    futureNode: string
    connector: string
    dot: string
  }
> = {
  violet: {
    badge: 'bg-violet-50 text-violet-800 border-violet-200',
    activeNode: 'bg-violet-600 text-white border-violet-700 ring-2 ring-violet-200 shadow-xs',
    pastNode: 'bg-violet-50/70 text-violet-950 border-violet-200 hover:bg-violet-100/80',
    futureNode:
      'bg-white text-slate-500 border-dashed border-violet-300 hover:border-violet-500 hover:text-violet-900',
    connector: 'text-violet-300',
    dot: 'bg-violet-600'
  },
  orange: {
    badge: 'bg-orange-50 text-orange-900 border-orange-300',
    activeNode: 'bg-orange-500 text-white border-orange-600 ring-2 ring-orange-200 shadow-xs',
    pastNode: 'bg-orange-50/70 text-orange-950 border-orange-200 hover:bg-orange-100/80',
    futureNode:
      'bg-white text-slate-500 border-dashed border-orange-300 hover:border-orange-500 hover:text-orange-900',
    connector: 'text-orange-300',
    dot: 'bg-orange-500'
  },
  emerald: {
    badge: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    activeNode: 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-200 shadow-xs',
    pastNode: 'bg-emerald-50/70 text-emerald-950 border-emerald-200 hover:bg-emerald-100/80',
    futureNode:
      'bg-white text-slate-500 border-dashed border-emerald-300 hover:border-emerald-500 hover:text-emerald-900',
    connector: 'text-emerald-300',
    dot: 'bg-emerald-600'
  },
  sky: {
    badge: 'bg-sky-50 text-sky-900 border-sky-300',
    activeNode: 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-200 shadow-xs',
    pastNode: 'bg-sky-50/70 text-sky-950 border-sky-200 hover:bg-sky-100/80',
    futureNode:
      'bg-white text-slate-500 border-dashed border-sky-300 hover:border-sky-500 hover:text-sky-900',
    connector: 'text-sky-300',
    dot: 'bg-sky-600'
  },
  rose: {
    badge: 'bg-rose-50 text-rose-900 border-rose-300',
    activeNode: 'bg-rose-600 text-white border-rose-700 ring-2 ring-rose-200 shadow-xs',
    pastNode: 'bg-rose-50/70 text-rose-950 border-rose-200 hover:bg-rose-100/80',
    futureNode:
      'bg-white text-slate-500 border-dashed border-rose-300 hover:border-rose-500 hover:text-rose-900',
    connector: 'text-rose-300',
    dot: 'bg-rose-600'
  }
}

function renderSourceIcon(source: VersionSource, isActive: boolean) {
  const cls = `w-3 h-3 shrink-0 ${isActive ? 'opacity-95' : 'opacity-70'}`
  if (source === 'ai-chat') return <MessageSquare className={cls} />
  if (source === 'ai-action') return <Sparkles className={cls} />
  if (source === 'manual') return <Pencil className={cls} />
  if (source === 'branch') return <GitBranch className={cls} />
  return <Star className={cls} />
}

export const TopVersionGraph: React.FC<TopVersionGraphProps> = ({
  project,
  activeSite,
  domainDisplay,
  onSelectVersion,
  onForkFromCurrent,
  onToggleCompareMode,
  onDeleteBranch
}) => {
  const activeBranch = getActiveBranch(project)
  const currentNode = getCurrentVersionNode(project)
  const atTip = isAtBranchTip(project)
  const branchHeadNode = project.versions[activeBranch.headVersionId]
  const activeStyle = BRANCH_STYLES[activeBranch.color] || BRANCH_STYLES.violet

  const renderBranchRow = (branch: VersionBranch, branchIdx: number) => {
    const nodes: VersionNode[] = getBranchVersions(project, branch.id)
    const style = BRANCH_STYLES[branch.color] || BRANCH_STYLES.violet
    const originNode = branch.originVersionId ? project.versions[branch.originVersionId] : null
    const isCurrentBranch = branch.id === activeBranch.id
    const currentIdxInBranch = isCurrentBranch
      ? nodes.findIndex((n) => n.id === currentNode.id)
      : -1

    return (
      <div
        key={branch.id}
        className={`flex items-center gap-2 min-w-max ${
          branchIdx > 0 ? 'pl-4 sm:pl-8 pt-1.5' : ''
        }`}
      >
        {/* Branch Tag */}
        <div className="flex items-center gap-1.5 shrink-0">
          {branchIdx > 0 && (
            <span className="inline-block w-4 h-3.5 border-l-2 border-b-2 border-dashed border-slate-300 rounded-bl-md -mt-2" />
          )}

          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
              isCurrentBranch ? `${style.badge} ring-1 ring-inset ring-current/20` : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${style.dot}`} />
            <span>{branch.name}</span>
            {originNode && (
              <span className="text-[10px] font-semibold opacity-75">
                (desde v{originNode.seq})
              </span>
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

        {/* Chronological Version Nodes in Branch */}
        <div className="flex items-center gap-1">
          {nodes.map((node, idx) => {
            const isActive = node.id === currentNode.id
            const isFuture =
              isCurrentBranch && currentIdxInBranch >= 0 && idx > currentIdxInBranch

            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => onSelectVersion(node.id)}
                  title={`${node.label}${node.summary ? ` · ${node.summary}` : ''}${
                    isFuture ? ' (versión posterior conservada)' : ''
                  }`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition whitespace-nowrap cursor-pointer ${
                    isActive
                      ? style.activeNode
                      : isFuture
                      ? style.futureNode
                      : style.pastNode
                  }`}
                >
                  {renderSourceIcon(node.source, isActive)}
                  <span className="font-black">v{node.seq}</span>
                  <span className="max-w-[130px] truncate font-semibold opacity-95">
                    {node.label}
                  </span>
                </button>

                {idx < nodes.length - 1 && (
                  <ArrowRight className={`w-3 h-3 shrink-0 ${style.connector}`} />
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
      className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 sm:px-5 sm:py-3.5 shadow-xs transition-all duration-300 space-y-2.5"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="p-1.5 bg-violet-100 rounded-lg text-violet-700">
            <History className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">
            Línea de Versiones
          </h2>
          {activeSite.businessName.trim() && (
            <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
              {activeSite.businessName}
            </span>
          )}
          <span
            className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${activeStyle.badge}`}
          >
            {activeBranch.name} · v{currentNode.seq}
          </span>
          {project.isPublished && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {domainDisplay}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onForkFromCurrent}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-900 text-xs font-extrabold transition cursor-pointer"
            title={`Crear una nueva rama paralela partiendo de v${currentNode.seq}`}
          >
            <GitBranch className="w-3.5 h-3.5 text-orange-600" />
            Ramificar desde v{currentNode.seq}
          </button>

          {project.branches.length >= 2 && (
            <button
              type="button"
              onClick={onToggleCompareMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold transition cursor-pointer ${
                project.compareMode
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              {project.compareMode ? 'Cerrar comparación' : 'Comparar ramas'}
            </button>
          )}
        </div>
      </div>

      {/* Time-travel helper banner when viewing an older version on a branch */}
      {!atTip && branchHeadNode && (
        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 animate-fadeIn">
          <div className="flex items-center gap-2">
            <History className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>
              Viendo punto anterior <strong>v{currentNode.seq}</strong> de{' '}
              <strong>{activeBranch.name}</strong>. Si modificas algo o chateas aquí, se creará una{' '}
              <strong>nueva rama</strong> sin perder hasta <strong>v{branchHeadNode.seq}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectVersion(branchHeadNode.id)}
              className="px-2.5 py-1 rounded-lg bg-white border border-amber-400 hover:bg-amber-100 text-amber-950 font-extrabold text-[11px] cursor-pointer"
            >
              Volver a última (v{branchHeadNode.seq})
            </button>
          </div>
        </div>
      )}

      {/* Multi-Branch Timeline Tree */}
      <div className="overflow-x-auto pb-1 space-y-1">
        {project.branches.map((branch, idx) => renderBranchRow(branch, idx))}
      </div>
    </div>
  )
}
