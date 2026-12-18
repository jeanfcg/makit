import {
  BranchColor,
  BranchSiteState,
  ChatMessage,
  MilestoneGroup,
  ProjectState,
  SelectedElementKey,
  VersionBranch,
  VersionNode,
  VersionSource
} from './types'
import { createBlankBranchState } from './rubroConfig'
import { slugifyBusinessName } from './utils'

const BRANCH_COLORS: BranchColor[] = ['violet', 'orange', 'emerald', 'sky', 'rose']
const MAX_VERSION_NODES = 40

export function cloneBranchSite(branch: BranchSiteState): BranchSiteState {
  return {
    ...branch,
    design: {
      ...branch.design,
      sectionDimensions: branch.design.sectionDimensions
        ? { ...branch.design.sectionDimensions }
        : undefined
    },
    sectionOrder: [...branch.sectionOrder],
    hiddenSections: [...branch.hiddenSections],
    categories: [...branch.categories],
    paymentMethods: [...branch.paymentMethods],
    highlights: branch.highlights.map((h) => ({ ...h })),
    testimonials: branch.testimonials.map((t) => ({ ...t })),
    items: branch.items.map((item) => ({ ...item }))
  }
}

export function isSameSiteContent(a: BranchSiteState, b: BranchSiteState): boolean {
  const norm = (s: BranchSiteState) =>
    JSON.stringify({
      ...s,
      lastMoldedSummary: undefined
    })
  return norm(a) === norm(b)
}

export function createInitialProjectState(now = 0): ProjectState {
  const rootSnapshot = createBlankBranchState()
  const rootId = 'v-1'
  const rootNode: VersionNode = {
    id: rootId,
    seq: 1,
    parentId: null,
    branchId: 'main',
    label: 'Inicio',
    summary: 'Lienzo inicial listo para moldear',
    changes: ['Punto de partida limpio'],
    milestoneGroup: 'init',
    editCount: 1,
    source: 'init',
    snapshot: rootSnapshot,
    createdAt: now
  }

  const mainBranch: VersionBranch = {
    id: 'main',
    name: 'Principal',
    color: 'violet',
    originVersionId: null,
    headVersionId: rootId,
    messages: []
  }

  return {
    version: 5,
    activeTab: 'chat',
    activeBranchId: 'main',
    currentVersionId: rootId,
    nextSeq: 2,
    versions: { [rootId]: rootNode },
    versionOrder: [rootId],
    branches: [mainBranch],
    compareMode: false,
    compareBranchIds: null,
    domainExtension: '.mak-it.app',
    customSlug: 'mi-negocio',
    isPublished: false
  }
}

export function getActiveBranch(project: ProjectState): VersionBranch {
  return (
    project.branches.find((b) => b.id === project.activeBranchId) || project.branches[0]
  )
}

export function getCurrentVersionNode(project: ProjectState): VersionNode {
  return (
    project.versions[project.currentVersionId] ||
    project.versions[getActiveBranch(project).headVersionId] ||
    project.versions[project.versionOrder[0]]
  )
}

export function isAtBranchTip(project: ProjectState): boolean {
  const branch = getActiveBranch(project)
  return project.currentVersionId === branch.headVersionId
}

export function getBranchVersions(
  project: ProjectState,
  branchId: string
): VersionNode[] {
  const branch = project.branches.find((b) => b.id === branchId)
  if (!branch) return []

  const list: VersionNode[] = []
  const seen = new Set<string>()
  let cursor: string | null = branch.headVersionId

  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    const node = project.versions[cursor]
    if (!node || node.branchId !== branchId) break
    list.unshift(node)
    cursor = node.parentId
  }

  return list
}

export function getNextChildInBranch(
  project: ProjectState,
  versionId: string
): VersionNode | null {
  const node = project.versions[versionId]
  if (!node) return null
  const branchNodes = getBranchVersions(project, node.branchId)
  const idx = branchNodes.findIndex((n) => n.id === versionId)
  if (idx >= 0 && idx < branchNodes.length - 1) {
    return branchNodes[idx + 1]
  }
  return null
}

function nextBranchNameAndColor(branches: VersionBranch[]): {
  name: string
  color: BranchColor
} {
  const usedNames = new Set(branches.map((b) => b.name))
  const letters = 'BCDEFGHIJKLMNOPQRSTUVWXYZ'
  let name = `Rama ${branches.length + 1}`
  for (let i = 0; i < letters.length; i++) {
    const candidate = `Rama ${letters[i]}`
    if (!usedNames.has(candidate)) {
      name = candidate
      break
    }
  }
  const color = BRANCH_COLORS[branches.length % BRANCH_COLORS.length]
  return { name, color }
}

function pruneExcessNodes(project: ProjectState): ProjectState {
  if (project.versionOrder.length <= MAX_VERSION_NODES) return project

  const protectedIds = new Set<string>([project.currentVersionId])
  if (project.versionOrder[0]) protectedIds.add(project.versionOrder[0])
  for (const b of project.branches) {
    protectedIds.add(b.headVersionId)
    if (b.originVersionId) protectedIds.add(b.originVersionId)
  }

  const nextVersions = { ...project.versions }
  const nextOrder = [...project.versionOrder]

  // Only prune intermediate nodes that are neither protected nor origins of other branches
  const referencedAsOrigin = new Set<string>()
  for (const b of project.branches) {
    if (b.originVersionId) referencedAsOrigin.add(b.originVersionId)
  }

  let idx = 1
  while (nextOrder.length > MAX_VERSION_NODES && idx < nextOrder.length) {
    const candId = nextOrder[idx]
    if (protectedIds.has(candId) || referencedAsOrigin.has(candId)) {
      idx++
      continue
    }

    const cand = nextVersions[candId]
    if (!cand) {
      nextOrder.splice(idx, 1)
      continue
    }

    // Re-parent any direct children of cand to cand.parentId
    for (const key of Object.keys(nextVersions)) {
      if (nextVersions[key].parentId === candId) {
        nextVersions[key] = { ...nextVersions[key], parentId: cand.parentId }
      }
    }
    delete nextVersions[candId]
    nextOrder.splice(idx, 1)
  }

  return {
    ...project,
    versions: nextVersions,
    versionOrder: nextOrder
  }
}

export interface CommitVersionMeta {
  label: string
  summary?: string
  changes?: string[]
  source: VersionSource
  targetElement?: SelectedElementKey | 'wholePage'
  coalesceInPlace?: boolean
  forceNewMilestone?: boolean
  extraMessages?: ChatMessage[]
  slugEditedManually?: boolean
}

function classifyMilestoneGroup(
  targetElement?: SelectedElementKey | 'wholePage',
  source?: VersionSource,
  label = ''
): MilestoneGroup {
  if (source === 'init') return 'init'
  if (source === 'branch') return 'branch'
  if (targetElement) {
    if (targetElement === 'brand' || targetElement === 'navbar') return 'identity'
    if (
      targetElement === 'heroSection' ||
      targetElement === 'heroTitle' ||
      targetElement === 'heroSubtitle' ||
      targetElement === 'heroBadge' ||
      targetElement === 'ctaButton'
    ) {
      return 'hero'
    }
    if (
      targetElement === 'catalogSection' ||
      String(targetElement).startsWith('item:')
    ) {
      return 'catalog'
    }
    if (
      targetElement === 'promoBanner' ||
      targetElement === 'highlightsSection' ||
      targetElement === 'storySection' ||
      targetElement === 'testimonialsSection'
    ) {
      return 'sections'
    }
    if (targetElement === 'contactSection') return 'contact'
  }
  const lower = label.toLowerCase()
  if (/color|paleta|estilo|tipograf|diseño|borde|tarjeta/.test(lower)) return 'style'
  if (/catálogo|producto|servicio|plato|precio|ítem/.test(lower)) return 'catalog'
  if (/portada|título|botón|subtítulo/.test(lower)) return 'hero'
  if (/contacto|whatsapp|horario|pago/.test(lower)) return 'contact'
  if (/nombre|negocio|logo|identidad/.test(lower)) return 'identity'
  return 'mixed'
}

function summarizeStateChanges(
  prev: BranchSiteState,
  next: BranchSiteState,
  fallback: string
): string[] {
  const diffs: string[] = []
  if (prev.businessName !== next.businessName && next.businessName.trim()) {
    diffs.push(`Negocio: ${next.businessName.trim()}`)
  } else if (prev.businessConcept !== next.businessConcept) {
    diffs.push('Concepto actualizado')
  }
  if (
    prev.heroTitle !== next.heroTitle ||
    prev.heroSubtitle !== next.heroSubtitle ||
    prev.heroBadge !== next.heroBadge ||
    prev.buttonText !== next.buttonText
  ) {
    diffs.push('Portada y texto principal')
  }
  if (
    prev.design.pageBg !== next.design.pageBg ||
    prev.design.accentColor !== next.design.accentColor ||
    prev.design.heroBg !== next.design.heroBg ||
    prev.design.fontStyle !== next.design.fontStyle ||
    prev.design.heroLayout !== next.design.heroLayout ||
    prev.design.catalogLayout !== next.design.catalogLayout ||
    prev.design.cardRadius !== next.design.cardRadius
  ) {
    diffs.push('Colores y estilo visual')
  }
  if (prev.items.length !== next.items.length) {
    const plural = next.itemPlural || 'ítems'
    diffs.push(`Catálogo (${next.items.length} ${plural})`)
  } else if (JSON.stringify(prev.items) !== JSON.stringify(next.items)) {
    diffs.push('Ítems del catálogo editados')
  }
  if (
    prev.promoText !== next.promoText ||
    JSON.stringify(prev.hiddenSections) !== JSON.stringify(next.hiddenSections) ||
    JSON.stringify(prev.sectionOrder) !== JSON.stringify(next.sectionOrder) ||
    JSON.stringify(prev.highlights) !== JSON.stringify(next.highlights) ||
    prev.storyText !== next.storyText ||
    JSON.stringify(prev.testimonials) !== JSON.stringify(next.testimonials)
  ) {
    diffs.push('Secciones de contenido')
  }
  if (
    prev.whatsappNumber !== next.whatsappNumber ||
    prev.addressOrHours !== next.addressOrHours ||
    JSON.stringify(prev.paymentMethods) !== JSON.stringify(next.paymentMethods)
  ) {
    diffs.push('Contacto y pagos')
  }
  if (diffs.length === 0 && fallback.trim()) {
    diffs.push(fallback.trim())
  }
  return diffs.slice(0, 5)
}

function buildGroupedMilestoneLabel(
  group: MilestoneGroup,
  changes: string[],
  next: BranchSiteState,
  fallbackLabel: string,
  isGrouped: boolean
): string {
  const cleanFallback = fallbackLabel.replace(/^Cambio manual:?\s*/i, '').trim()
  if (!isGrouped && cleanFallback && cleanFallback.toLowerCase() !== 'cambio manual') {
    return cleanFallback
  }
  switch (group) {
    case 'identity':
      return next.businessName.trim()
        ? `Identidad · ${next.businessName.trim().slice(0, 22)}`
        : 'Identidad del negocio'
    case 'hero':
      return isGrouped ? `Portada afinada (${changes.length})` : cleanFallback || 'Ajuste de portada'
    case 'style':
      return isGrouped ? `Estilo visual (${changes.length})` : cleanFallback || 'Estilo y colores'
    case 'catalog':
      return `Catálogo (${next.items.length} ${next.itemPlural || 'ítems'})`
    case 'sections':
      return isGrouped ? `Secciones (${changes.length})` : cleanFallback || 'Secciones y bloques'
    case 'contact':
      return 'Contacto y entregas'
    default:
      if (cleanFallback && cleanFallback.toLowerCase() !== 'cambio manual' && !isGrouped) {
        return cleanFallback
      }
      return changes.length > 1 ? `Bloque de ajustes (${changes.length})` : changes[0] || cleanFallback || 'Avance guardado'
  }
}

export interface CommitVersionResult {
  project: ProjectState
  committedNode: VersionNode
  forkedBranch: VersionBranch | null
  forkedFromSeq: number | null
}

/**
 * Commits a new version snapshot on the active branch, or automatically forks a new branch
 * if the user stepped back to a historical version before editing.
 */
export function commitVersion(
  project: ProjectState,
  nextSite: BranchSiteState,
  meta: CommitVersionMeta
): CommitVersionResult {
  const currentNode = getCurrentVersionNode(project)
  const activeBranch = getActiveBranch(project)
  const now = Date.now()
  const clonedNext = cloneBranchSite(nextSite)

  const slugUpdate =
    !meta.slugEditedManually &&
    clonedNext.businessName.trim() &&
    clonedNext.businessName !== currentNode.snapshot.businessName
      ? slugifyBusinessName(clonedNext.businessName)
      : project.customSlug

  const nextGroup = classifyMilestoneGroup(meta.targetElement, meta.source, meta.label)
  const detectedDiffs = summarizeStateChanges(
    currentNode.snapshot,
    clonedNext,
    meta.summary || meta.label
  )
  const incomingChanges =
    meta.changes && meta.changes.length > 0 ? meta.changes : detectedDiffs

  const atTip = project.currentVersionId === activeBranch.headVersionId
  const hasForkedChild = project.branches.some((b) => b.originVersionId === currentNode.id)
  const elapsedMs = now - currentNode.createdAt
  const prevGroup =
    currentNode.milestoneGroup ||
    classifyMilestoneGroup(currentNode.targetElement, currentNode.source, currentNode.label)
  const prevEditCount = currentNode.editCount || 1

  // Group minor consecutive tweaks into one clear milestone instead of flooding the timeline
  const shouldGroupIntoTip =
    !meta.forceNewMilestone &&
    atTip &&
    !hasForkedChild &&
    currentNode.source !== 'init' &&
    currentNode.source !== 'branch' &&
    prevEditCount < 6 &&
    ((meta.coalesceInPlace &&
      currentNode.source === 'manual' &&
      elapsedMs < 45_000) ||
      (meta.source === 'manual' &&
        currentNode.source === 'manual' &&
        elapsedMs < 120_000) ||
      (meta.source === 'ai-action' &&
        currentNode.source === 'ai-action' &&
        prevGroup === nextGroup &&
        elapsedMs < 90_000))

  if (shouldGroupIntoTip) {
    const mergedChanges = Array.from(
      new Set([...(currentNode.changes || []), ...incomingChanges])
    ).slice(0, 6)
    const combinedGroup: MilestoneGroup =
      prevGroup === nextGroup ? nextGroup : 'mixed'
    const nextEditCount = prevEditCount + 1
    const groupedLabel = buildGroupedMilestoneLabel(
      combinedGroup,
      mergedChanges,
      clonedNext,
      meta.label,
      true
    )
    const updatedNode: VersionNode = {
      ...currentNode,
      label: groupedLabel,
      summary: mergedChanges.slice(0, 3).join(' · ') || meta.summary || currentNode.summary,
      changes: mergedChanges,
      milestoneGroup: combinedGroup,
      editCount: nextEditCount,
      snapshot: clonedNext,
      createdAt: now
    }
    return {
      project: {
        ...project,
        customSlug: slugUpdate,
        versions: {
          ...project.versions,
          [currentNode.id]: updatedNode
        }
      },
      committedNode: updatedNode,
      forkedBranch: null,
      forkedFromSeq: null
    }
  }

  const newSeq = project.nextSeq
  const newId = `v-${newSeq}`
  const milestoneLabel = buildGroupedMilestoneLabel(
    nextGroup,
    incomingChanges,
    clonedNext,
    meta.label,
    false
  )

  if (atTip) {
    const newNode: VersionNode = {
      id: newId,
      seq: newSeq,
      parentId: currentNode.id,
      branchId: activeBranch.id,
      label: milestoneLabel,
      summary:
        meta.summary || incomingChanges.slice(0, 3).join(' · ') || milestoneLabel,
      changes: incomingChanges,
      milestoneGroup: nextGroup,
      editCount: 1,
      source: meta.source,
      targetElement: meta.targetElement,
      snapshot: clonedNext,
      createdAt: now
    }

    const updatedMessages = meta.extraMessages
      ? [
          ...activeBranch.messages,
          ...meta.extraMessages.map((m) =>
            m.role === 'assistant' ? { ...m, versionId: newId, versionSeq: newSeq } : m
          )
        ]
      : activeBranch.messages

    const nextProject = pruneExcessNodes({
      ...project,
      customSlug: slugUpdate,
      currentVersionId: newId,
      nextSeq: newSeq + 1,
      versions: {
        ...project.versions,
        [newId]: newNode
      },
      versionOrder: [...project.versionOrder, newId],
      branches: project.branches.map((b) =>
        b.id === activeBranch.id
          ? { ...b, headVersionId: newId, messages: updatedMessages }
          : b
      )
    })

    return {
      project: nextProject,
      committedNode: newNode,
      forkedBranch: null,
      forkedFromSeq: null
    }
  }

  // User stepped back in time and made a change -> fork a new branch cleanly!
  const { name, color } = nextBranchNameAndColor(project.branches)
  const newBranchId = `branch-${now.toString(36)}-${newSeq}`

  const newNode: VersionNode = {
    id: newId,
    seq: newSeq,
    parentId: currentNode.id,
    branchId: newBranchId,
    label: milestoneLabel,
    summary: meta.summary || `Ramificado desde v${currentNode.seq} (${incomingChanges.slice(0, 2).join(' · ')})`,
    changes: incomingChanges,
    milestoneGroup: nextGroup,
    editCount: 1,
    source: meta.source,
    targetElement: meta.targetElement,
    snapshot: clonedNext,
    createdAt: now
  }

  // Inherit conversation up to the fork timestamp so the new branch starts with accurate memory
  const inheritedMessages = activeBranch.messages.filter(
    (m) => m.createdAt <= currentNode.createdAt
  )
  const finalMessages = meta.extraMessages
    ? [
        ...inheritedMessages,
        ...meta.extraMessages.map((m) =>
          m.role === 'assistant' ? { ...m, versionId: newId, versionSeq: newSeq } : m
        )
      ]
    : inheritedMessages

  const newBranch: VersionBranch = {
    id: newBranchId,
    name,
    color,
    originVersionId: currentNode.id,
    headVersionId: newId,
    messages: finalMessages
  }

  const nextProject = pruneExcessNodes({
    ...project,
    customSlug: slugUpdate,
    activeBranchId: newBranchId,
    currentVersionId: newId,
    nextSeq: newSeq + 1,
    versions: {
      ...project.versions,
      [newId]: newNode
    },
    versionOrder: [...project.versionOrder, newId],
    branches: [...project.branches, newBranch]
  })

  return {
    project: nextProject,
    committedNode: newNode,
    forkedBranch: newBranch,
    forkedFromSeq: currentNode.seq
  }
}

/**
 * Explicitly creates a new parallel branch from any version node (default: currentVersionId).
 */
export function forkBranch(
  project: ProjectState,
  options?: {
    fromVersionId?: string
    customSite?: BranchSiteState
    label?: string
    summary?: string
    branchName?: string
    source?: VersionSource
  }
): { project: ProjectState; newBranch: VersionBranch; newNode: VersionNode } {
  const originId = options?.fromVersionId || project.currentVersionId
  const originNode = project.versions[originId] || getCurrentVersionNode(project)
  const originBranch =
    project.branches.find((b) => b.id === originNode.branchId) || getActiveBranch(project)

  const now = Date.now()
  const newSeq = project.nextSeq
  const newNodeId = `v-${newSeq}`
  const { name, color } = nextBranchNameAndColor(project.branches)
  const newBranchId = `branch-${now.toString(36)}-${newSeq}`

  const newNode: VersionNode = {
    id: newNodeId,
    seq: newSeq,
    parentId: originNode.id,
    branchId: newBranchId,
    label: options?.label || `Rama desde v${originNode.seq}`,
    summary: options?.summary || `Copia libre desde v${originNode.seq} (${originBranch.name})`,
    changes: originNode.changes ? [...originNode.changes] : [`Base: ${originNode.label}`],
    milestoneGroup: 'branch',
    editCount: 1,
    source: options?.source || 'branch',
    snapshot: cloneBranchSite(options?.customSite || originNode.snapshot),
    createdAt: now
  }

  const inheritedMessages = originBranch.messages.filter(
    (m) => m.createdAt <= originNode.createdAt
  )

  const newBranch: VersionBranch = {
    id: newBranchId,
    name: options?.branchName || name,
    color,
    originVersionId: originNode.id,
    headVersionId: newNodeId,
    messages: inheritedMessages
  }

  const nextProject = pruneExcessNodes({
    ...project,
    activeBranchId: newBranchId,
    currentVersionId: newNodeId,
    nextSeq: newSeq + 1,
    versions: {
      ...project.versions,
      [newNodeId]: newNode
    },
    versionOrder: [...project.versionOrder, newNodeId],
    branches: [...project.branches, newBranch]
  })

  return { project: nextProject, newBranch, newNode }
}

export function selectVersion(project: ProjectState, versionId: string): ProjectState {
  const node = project.versions[versionId]
  if (!node) return project
  return {
    ...project,
    activeBranchId: node.branchId,
    currentVersionId: node.id
  }
}

export function appendMessagesToBranch(
  project: ProjectState,
  branchId: string,
  messages: ChatMessage[]
): ProjectState {
  return {
    ...project,
    branches: project.branches.map((b) =>
      b.id === branchId ? { ...b, messages: [...b.messages, ...messages] } : b
    )
  }
}

export function promoteBranchToMain(
  project: ProjectState,
  sourceBranchId: string
): ProjectState {
  if (sourceBranchId === 'main') return project
  const sourceBranch = project.branches.find((b) => b.id === sourceBranchId)
  const mainBranch = project.branches.find((b) => b.id === 'main')
  if (!sourceBranch || !mainBranch) return project

  const sourceHead = project.versions[sourceBranch.headVersionId]
  if (!sourceHead) return project

  const now = Date.now()
  const newSeq = project.nextSeq
  const newNodeId = `v-${newSeq}`
  const newNode: VersionNode = {
    id: newNodeId,
    seq: newSeq,
    parentId: mainBranch.headVersionId,
    branchId: 'main',
    label: `Adoptado de ${sourceBranch.name}`,
    summary: `Versión elegida desde ${sourceBranch.name} (v${sourceHead.seq})`,
    source: 'branch',
    snapshot: cloneBranchSite(sourceHead.snapshot),
    createdAt: now
  }

  return pruneExcessNodes({
    ...project,
    activeBranchId: 'main',
    currentVersionId: newNodeId,
    nextSeq: newSeq + 1,
    versions: {
      ...project.versions,
      [newNodeId]: newNode
    },
    versionOrder: [...project.versionOrder, newNodeId],
    branches: project.branches.map((b) =>
      b.id === 'main' ? { ...b, headVersionId: newNodeId } : b
    )
  })
}

export function deleteBranch(project: ProjectState, branchId: string): ProjectState {
  if (branchId === 'main' || project.branches.length <= 1) return project
  const targetBranch = project.branches.find((b) => b.id === branchId)
  if (!targetBranch) return project

  const branchNodeIds = new Set(
    getBranchVersions(project, branchId).map((n) => n.id)
  )

  const nextVersions = { ...project.versions }
  // Re-parent any child branch origins that pointed to a node in the deleted branch
  const nextBranches = project.branches
    .filter((b) => b.id !== branchId)
    .map((b) => {
      if (b.originVersionId && branchNodeIds.has(b.originVersionId)) {
        return { ...b, originVersionId: targetBranch.originVersionId }
      }
      return b
    })

  for (const key of Object.keys(nextVersions)) {
    const node = nextVersions[key]
    if (node.parentId && branchNodeIds.has(node.parentId) && !branchNodeIds.has(key)) {
      nextVersions[key] = {
        ...node,
        parentId: targetBranch.originVersionId
      }
    }
  }

  for (const id of branchNodeIds) {
    delete nextVersions[id]
  }

  const nextOrder = project.versionOrder.filter((id) => !branchNodeIds.has(id))
  const fallbackBranch = nextBranches[0]
  const nextActiveBranchId =
    project.activeBranchId === branchId ? fallbackBranch.id : project.activeBranchId
  const nextCurrentVersionId = branchNodeIds.has(project.currentVersionId)
    ? fallbackBranch.headVersionId
    : project.currentVersionId

  const nextCompareIds: [string, string] | null =
    project.compareBranchIds &&
    project.compareBranchIds.some((id) => id === branchId)
      ? null
      : project.compareBranchIds

  return {
    ...project,
    activeBranchId: nextActiveBranchId,
    currentVersionId: nextCurrentVersionId,
    versions: nextVersions,
    versionOrder: nextOrder,
    branches: nextBranches,
    compareMode: nextBranches.length >= 2 ? project.compareMode : false,
    compareBranchIds: nextCompareIds
  }
}

// =========================================================================
// LOCALSTORAGE PERSISTENCE WITH MEDIA DEDUPLICATION & V4 MIGRATION
// =========================================================================

interface PersistedV5Payload {
  version: 5
  mediaPool: Record<string, string>
  state: ProjectState
}

function hashString(str: string): string {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

export function serializeProjectForStorage(project: ProjectState): string {
  const mediaPool: Record<string, string> = {}

  const internDataUrl = (val?: string): string | undefined => {
    if (!val || !val.startsWith('data:image/') || val.length < 300) return val
    const token = `__media_${val.length}_${hashString(val.slice(0, 256) + val.slice(-128))}`
    if (!mediaPool[token]) {
      mediaPool[token] = val
    }
    return token
  }

  const compactVersions: Record<string, VersionNode> = {}
  for (const [id, node] of Object.entries(project.versions)) {
    compactVersions[id] = {
      ...node,
      snapshot: {
        ...node.snapshot,
        logoDataUrl: internDataUrl(node.snapshot.logoDataUrl),
        heroImageDataUrl: internDataUrl(node.snapshot.heroImageDataUrl),
        storyImageDataUrl: internDataUrl(node.snapshot.storyImageDataUrl),
        items: node.snapshot.items.map((it) => ({
          ...it,
          image: internDataUrl(it.image) || it.image
        }))
      }
    }
  }

  const payload: PersistedV5Payload = {
    version: 5,
    mediaPool,
    state: {
      ...project,
      versions: compactVersions
    }
  }
  return JSON.stringify(payload)
}

export function deserializeProjectFromStorage(
  rawV5: string | null,
  rawV4: string | null
): ProjectState | null {
  if (rawV5) {
    try {
      const parsed = JSON.parse(rawV5) as PersistedV5Payload | ProjectState
      if (parsed && 'state' in parsed && parsed.version === 5 && parsed.state?.versions) {
        const pool = parsed.mediaPool || {}
        const resolveToken = (val?: string): string | undefined =>
          val && val.startsWith('__media_') && pool[val] ? pool[val] : val

        const hydratedVersions: Record<string, VersionNode> = {}
        for (const [id, node] of Object.entries(parsed.state.versions)) {
          hydratedVersions[id] = {
            ...node,
            snapshot: {
              ...node.snapshot,
              logoDataUrl: resolveToken(node.snapshot.logoDataUrl),
              heroImageDataUrl: resolveToken(node.snapshot.heroImageDataUrl),
              storyImageDataUrl: resolveToken(node.snapshot.storyImageDataUrl),
              items: (node.snapshot.items || []).map((it) => ({
                ...it,
                image: resolveToken(it.image) || it.image
              }))
            }
          }
        }

        const state = parsed.state
        if (state.branches?.length > 0 && hydratedVersions[state.currentVersionId]) {
          return {
            ...state,
            versions: hydratedVersions
          }
        }
      }
    } catch (err) {
      console.warn('Could not restore v5 project state:', err)
    }
  }

  // Smooth migration from legacy v4 state
  if (rawV4) {
    try {
      const v4 = JSON.parse(rawV4) as {
        version?: number
        activeBranch?: 'principal' | 'alternativa'
        branches?: {
          principal?: BranchSiteState
          alternativa?: BranchSiteState | null
        }
        domainExtension?: '.pe' | '.mak-it.app'
        customSlug?: string
        isPublished?: boolean
        publishedAt?: string
      }
      if (v4 && v4.version === 4 && v4.branches?.principal) {
        const now = Date.now()
        const pSnap = cloneBranchSite(v4.branches.principal)
        const v1: VersionNode = {
          id: 'v-1',
          seq: 1,
          parentId: null,
          branchId: 'main',
          label: pSnap.businessName ? pSnap.businessName : 'Versión guardada',
          summary: pSnap.lastMoldedSummary || 'Migrado automáticamente',
          source: 'init',
          snapshot: pSnap,
          createdAt: now - 1000
        }

        const versions: Record<string, VersionNode> = { 'v-1': v1 }
        const versionOrder = ['v-1']
        const branches: VersionBranch[] = [
          {
            id: 'main',
            name: 'Principal',
            color: 'violet',
            originVersionId: null,
            headVersionId: 'v-1',
            messages: []
          }
        ]
        let nextSeq = 2
        let activeBranchId = 'main'
        let currentVersionId = 'v-1'

        if (v4.branches.alternativa) {
          const aSnap = cloneBranchSite(v4.branches.alternativa)
          const v2: VersionNode = {
            id: 'v-2',
            seq: 2,
            parentId: 'v-1',
            branchId: 'branch-alt',
            label: 'Rama Alternativa',
            summary: aSnap.lastMoldedSummary || 'Migrada de versión anterior',
            source: 'branch',
            snapshot: aSnap,
            createdAt: now
          }
          versions['v-2'] = v2
          versionOrder.push('v-2')
          branches.push({
            id: 'branch-alt',
            name: 'Rama B',
            color: 'orange',
            originVersionId: 'v-1',
            headVersionId: 'v-2',
            messages: []
          })
          nextSeq = 3
          if (v4.activeBranch === 'alternativa') {
            activeBranchId = 'branch-alt'
            currentVersionId = 'v-2'
          }
        }

        return {
          version: 5,
          activeTab: 'chat',
          activeBranchId,
          currentVersionId,
          nextSeq,
          versions,
          versionOrder,
          branches,
          compareMode: false,
          compareBranchIds: null,
          domainExtension: v4.domainExtension || '.mak-it.app',
          customSlug: v4.customSlug || 'mi-negocio',
          isPublished: Boolean(v4.isPublished),
          publishedAt: v4.publishedAt
        }
      }
    } catch (err) {
      console.warn('Could not migrate v4 project state:', err)
    }
  }

  return null
}
