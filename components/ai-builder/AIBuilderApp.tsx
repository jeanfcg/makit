'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  BranchSiteState,
  CatalogItem,
  ChatMessage,
  DeviceViewport,
  PreviewMode,
  ProjectState,
  SectionKey,
  SelectedElementKey,
  WorkspaceTab
} from './types'
import {
  appendMessagesToBranch,
  cloneBranchSite,
  commitVersion,
  createInitialProjectState,
  deleteBranch,
  deserializeProjectFromStorage,
  forkBranch,
  getActiveBranch,
  getCurrentVersionNode,
  getNextChildInBranch,
  isAtBranchTip,
  isSameSiteContent,
  promoteBranchToMain,
  selectVersion,
  serializeProjectForStorage
} from './versionTree'
import {
  buildCatalogWhatsAppBroadcast,
  slugifyBusinessName
} from './utils'
import {
  GeminiNotConfiguredError,
  TimelineVoiceAction,
  chatWithMakitAI,
  getSelectedElementDisplayLabel,
  hasGeminiApiKey,
  parseInstantVoiceCommand
} from '@/lib/geminiService'
import { useFreeHandsVoice } from './useFreeHandsVoice'
import { VerticalVersionTree } from './VerticalVersionTree'
import { FloatingChatPopup } from './FloatingChatPopup'
import { CenterWizardPanel } from './CenterWizardPanel'
import { RightLivePreview } from './RightLivePreview'
import { PrintCatalogModal } from './PrintCatalogModal'
import { GeminiKeyModal } from './GeminiKeyModal'
import { CompareBranchesModal } from './CompareBranchesModal'
import { Eye, KeyRound, RotateCcw, TreePine, X } from 'lucide-react'

const STORAGE_KEY_V5 = 'makit_project_state_v5'
const LEGACY_STORAGE_KEY_V4 = 'makit_project_state_v4'

const TAB_TO_GAZE_STEP: Record<WorkspaceTab, number> = {
  chat: 1,
  catalog: 2,
  design: 3,
  publish: 5
}

export const AIBuilderApp: React.FC = () => {
  const [project, setProject] = useState<ProjectState>(() =>
    createInitialProjectState(0)
  )
  const [draftSite, setDraftSite] = useState<BranchSiteState>(() =>
    cloneBranchSite(getCurrentVersionNode(createInitialProjectState(0)).snapshot)
  )
  const [isHydrated, setIsHydrated] = useState(false)
  const [slugEditedManually, setSlugEditedManually] = useState(false)

  // UI-only transient states
  const [deviceView, setDeviceView] = useState<DeviceViewport>('desktop')
  const [previewMode, setPreviewMode] = useState<PreviewMode>('edit')
  const [selectedElement, setSelectedElement] = useState<SelectedElementKey | null>(null)
  const [compareLayout, setCompareLayout] = useState<'split' | 'single'>('split')
  const [showPrintModal, setShowPrintModal] = useState(false)
  const [showKeyModal, setShowKeyModal] = useState(false)
  const [hasAIKey, setHasAIKey] = useState(false)
  const [aiBusyLabel, setAiBusyLabel] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [isAIBuilding, setIsAIBuilding] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [showTreePanel, setShowTreePanel] = useState(true)
  const [studioDrawerTab, setStudioDrawerTab] = useState<'catalog' | 'design' | 'publish' | null>(null)
  const [mobileTab, setMobileTab] = useState<'tree' | 'preview'>('preview')
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [focusChatTick, setFocusChatTick] = useState<number>(0)

  // Forward version navigation stack (for Redo after stepping back)
  const [forwardVersionStack, setForwardVersionStack] = useState<string[]>([])

  // Pulse feedback tracker
  const [lastEditedTarget, setLastEditedTarget] = useState<SelectedElementKey | null>(null)
  const [lastEditedTick, setLastEditedTick] = useState<number>(0)

  const projectRef = useRef(project)
  projectRef.current = project
  const draftSiteRef = useRef(draftSite)
  draftSiteRef.current = draftSite
  const pendingDraftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const autoHideChatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearPendingDraftTimer = useCallback(() => {
    if (pendingDraftTimerRef.current) {
      clearTimeout(pendingDraftTimerRef.current)
      pendingDraftTimerRef.current = null
    }
  }, [])

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const t = setTimeout(() => setToastMessage(null), 3400)
    return () => clearTimeout(t)
  }, [toastMessage])

  useEffect(() => {
    setHasAIKey(hasGeminiApiKey())
  }, [])

  // Load saved state v5 (or migrate v4) from localStorage
  useEffect(() => {
    try {
      const rawV5 = window.localStorage.getItem(STORAGE_KEY_V5)
      const rawV4 = window.localStorage.getItem(LEGACY_STORAGE_KEY_V4)
      const restored = deserializeProjectFromStorage(rawV5, rawV4)
      if (restored) {
        setProject(restored)
        const node = getCurrentVersionNode(restored)
        setDraftSite(cloneBranchSite(node.snapshot))
        if (restored.activeTab === 'publish' && restored.isPublished) {
          setPreviewMode('customer')
        }
      }
    } catch (err) {
      console.warn('Could not restore saved project state:', err)
    } finally {
      setIsHydrated(true)
    }
  }, [])

  // Persist project state cleanly with media deduplication
  useEffect(() => {
    if (!isHydrated) return
    try {
      const serialized = serializeProjectForStorage(project)
      window.localStorage.setItem(STORAGE_KEY_V5, serialized)
    } catch (err) {
      console.warn('Could not persist project state:', err)
    }
  }, [project, isHydrated])

  // Notify gaze tracker of active workspace area
  useEffect(() => {
    if (typeof window === 'undefined') return
    const stepNum = project.compareMode ? 4 : TAB_TO_GAZE_STEP[project.activeTab] || 1
    window.dispatchEvent(
      new CustomEvent('makit:gaze-step', { detail: { step: stepNum } })
    )
  }, [project.activeTab, project.compareMode])

  useEffect(() => {
    return () => {
      clearPendingDraftTimer()
      if (autoHideChatTimerRef.current) clearTimeout(autoHideChatTimerRef.current)
    }
  }, [clearPendingDraftTimer])

  const triggerPulse = useCallback((target?: SelectedElementKey) => {
    if (!target) return
    setLastEditedTarget(target)
    setLastEditedTick((t) => t + 1)
  }, [])

  const activeBranch = getActiveBranch(project)
  const currentVersionNode = getCurrentVersionNode(project)

  const resolvedSlug =
    project.customSlug || slugifyBusinessName(draftSite.businessName)
  const fullDomain = `${resolvedSlug}${project.domainExtension}`

  // Core version-committing helper
  const commitSiteVersion = useCallback(
    (
      nextSite: BranchSiteState,
      meta: {
        label: string
        summary?: string
        source: 'ai-chat' | 'ai-action' | 'manual'
        target?: SelectedElementKey | 'wholePage'
        coalesceInPlace?: boolean
        extraMessages?: ChatMessage[]
        pulseTarget?: SelectedElementKey
      }
    ) => {
      clearPendingDraftTimer()
      const currentProj = projectRef.current
      const currentNode = getCurrentVersionNode(currentProj)
      if (
        !meta.extraMessages &&
        isSameSiteContent(nextSite, currentNode.snapshot)
      ) {
        return null
      }

      const result = commitVersion(currentProj, nextSite, {
        label: meta.label,
        summary: meta.summary,
        source: meta.source,
        targetElement: meta.target,
        coalesceInPlace: meta.coalesceInPlace,
        extraMessages: meta.extraMessages,
        slugEditedManually
      })

      projectRef.current = result.project
      draftSiteRef.current = cloneBranchSite(result.committedNode.snapshot)
      setProject(result.project)
      setDraftSite(draftSiteRef.current)
      setForwardVersionStack([])

      if (meta.pulseTarget) {
        triggerPulse(meta.pulseTarget)
      } else if (meta.target && meta.target !== 'wholePage') {
        triggerPulse(meta.target)
      }

      if (result.forkedBranch && result.forkedFromSeq) {
        showToast(
          `🌿 Nueva rama "${result.forkedBranch.name}" creada desde v${result.forkedFromSeq} (original conservada)`
        )
      }

      return result
    },
    [clearPendingDraftTimer, slugEditedManually, triggerPulse, showToast]
  )

  const handleCommitDraft = useCallback(
    (label: string, target?: SelectedElementKey | 'wholePage') => {
      clearPendingDraftTimer()
      const currentNode = getCurrentVersionNode(projectRef.current)
      if (isSameSiteContent(draftSiteRef.current, currentNode.snapshot)) return
      commitSiteVersion(draftSiteRef.current, {
        label,
        source: 'manual',
        target
      })
    },
    [clearPendingDraftTimer, commitSiteVersion]
  )

  const handleUpdateDraftFields = useCallback(
    (updates: Partial<BranchSiteState>, commitLabel?: string) => {
      const next = cloneBranchSite({ ...draftSiteRef.current, ...updates })
      draftSiteRef.current = next
      setDraftSite(next)

      if (commitLabel) {
        commitSiteVersion(next, {
          label: commitLabel,
          source: 'manual',
          target: selectedElement || 'wholePage'
        })
      } else {
        clearPendingDraftTimer()
        pendingDraftTimerRef.current = setTimeout(() => {
          const cur = getCurrentVersionNode(projectRef.current)
          if (!isSameSiteContent(draftSiteRef.current, cur.snapshot)) {
            commitSiteVersion(draftSiteRef.current, {
              label: 'Edición manual',
              source: 'manual',
              target: selectedElement || 'wholePage',
              coalesceInPlace: true
            })
          }
        }, 1600)
      }
    },
    [clearPendingDraftTimer, commitSiteVersion, selectedElement]
  )

  const handleUpdateDesignDirect = useCallback(
    (designUpdates: Partial<BranchSiteState['design']>, label?: string) => {
      const prev = draftSiteRef.current
      const next: BranchSiteState = cloneBranchSite({
        ...prev,
        design: { ...prev.design, ...designUpdates }
      })
      draftSiteRef.current = next
      setDraftSite(next)
      commitSiteVersion(next, {
        label: label || 'Cambio de diseño',
        source: 'manual',
        target: selectedElement || 'heroTitle',
        coalesceInPlace: true,
        pulseTarget: selectedElement || 'heroTitle'
      })
    },
    [commitSiteVersion, selectedElement]
  )

  // Version tree navigation
  const handleSelectVersion = useCallback(
    (versionId: string) => {
      clearPendingDraftTimer()
      const nextProj = selectVersion(projectRef.current, versionId)
      const targetNode = getCurrentVersionNode(nextProj)
      const nextSnap = cloneBranchSite(targetNode.snapshot)
      projectRef.current = nextProj
      draftSiteRef.current = nextSnap
      setProject(nextProj)
      setDraftSite(nextSnap)
      setSelectedElement(null)
    },
    [clearPendingDraftTimer]
  )

  const canUndo = Boolean(
    currentVersionNode.parentId && project.versions[currentVersionNode.parentId]
  )
  const nextChildNode = getNextChildInBranch(project, currentVersionNode.id)
  const canRedo = forwardVersionStack.length > 0 || Boolean(nextChildNode)

  const handleUndo = useCallback(() => {
    const curNode = getCurrentVersionNode(projectRef.current)
    if (!curNode.parentId || !projectRef.current.versions[curNode.parentId]) return
    clearPendingDraftTimer()
    const parentId = curNode.parentId
    setForwardVersionStack((prev) => [...prev, curNode.id])
    const nextProj = selectVersion(projectRef.current, parentId)
    const targetNode = getCurrentVersionNode(nextProj)
    const nextSnap = cloneBranchSite(targetNode.snapshot)
    projectRef.current = nextProj
    draftSiteRef.current = nextSnap
    setProject(nextProj)
    setDraftSite(nextSnap)
    showToast(`↶ Viendo v${targetNode.seq} (${targetNode.label})`)
  }, [clearPendingDraftTimer, showToast])

  const handleRedo = useCallback(() => {
    const curNode = getCurrentVersionNode(projectRef.current)
    let targetId: string | null = null
    if (forwardVersionStack.length > 0) {
      targetId = forwardVersionStack[forwardVersionStack.length - 1]
      setForwardVersionStack((prev) => prev.slice(0, -1))
    } else {
      const child = getNextChildInBranch(projectRef.current, curNode.id)
      if (child) targetId = child.id
    }
    if (!targetId || !projectRef.current.versions[targetId]) return
    clearPendingDraftTimer()
    const nextProj = selectVersion(projectRef.current, targetId)
    const targetNode = getCurrentVersionNode(nextProj)
    const nextSnap = cloneBranchSite(targetNode.snapshot)
    projectRef.current = nextProj
    draftSiteRef.current = nextSnap
    setProject(nextProj)
    setDraftSite(nextSnap)
    showToast(`↷ Viendo v${targetNode.seq} (${targetNode.label})`)
  }, [clearPendingDraftTimer, forwardVersionStack, showToast])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (canUndo) {
          e.preventDefault()
          handleUndo()
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        if (canRedo) {
          e.preventDefault()
          handleRedo()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo, canUndo, canRedo])

  // Explicit fork from current version node
  const handleForkFromCurrent = useCallback(() => {
    clearPendingDraftTimer()
    const currentProj = projectRef.current
    const curNode = getCurrentVersionNode(currentProj)
    const forked = forkBranch(currentProj, {
      fromVersionId: curNode.id,
      customSite: draftSiteRef.current,
      label: `Rama desde v${curNode.seq}`
    })
    const nextSnap = cloneBranchSite(forked.newNode.snapshot)
    projectRef.current = forked.project
    draftSiteRef.current = nextSnap
    setProject(forked.project)
    setDraftSite(nextSnap)
    setForwardVersionStack([])
    showToast(`🌿 Nueva rama "${forked.newBranch.name}" creada desde v${curNode.seq}`)
  }, [clearPendingDraftTimer, showToast])

  const handleForkWithAISite = useCallback(
    (customSite: BranchSiteState, reason: string) => {
      clearPendingDraftTimer()
      const currentProj = projectRef.current
      const curNode = getCurrentVersionNode(currentProj)
      const forked = forkBranch(currentProj, {
        fromVersionId: curNode.id,
        customSite,
        label: 'Propuesta IA',
        summary: reason,
        source: 'ai-action'
      })
      const nextProj: ProjectState = {
        ...forked.project,
        compareMode: true,
        compareBranchIds: [currentProj.activeBranchId, forked.newBranch.id]
      }
      const nextSnap = cloneBranchSite(forked.newNode.snapshot)
      projectRef.current = nextProj
      draftSiteRef.current = nextSnap
      setProject(nextProj)
      setDraftSite(nextSnap)
      setForwardVersionStack([])
      showToast(`${forked.newBranch.name} creada para comparar`)
    },
    [clearPendingDraftTimer, showToast]
  )

  const handleSwitchBranch = useCallback(
    (branchId: string) => {
      clearPendingDraftTimer()
      const branch = projectRef.current.branches.find((b) => b.id === branchId)
      if (!branch) return
      const nextProj = selectVersion(projectRef.current, branch.headVersionId)
      const headNode = getCurrentVersionNode(nextProj)
      const nextSnap = cloneBranchSite(headNode.snapshot)
      projectRef.current = nextProj
      draftSiteRef.current = nextSnap
      setProject(nextProj)
      setDraftSite(nextSnap)
      setSelectedElement(null)
      setForwardVersionStack([])
      showToast(`🌿 Viendo ${branch.name} (v${headNode.seq})`)
    },
    [clearPendingDraftTimer, showToast]
  )

  const handleDeleteBranch = useCallback(
    (branchId: string) => {
      const target = projectRef.current.branches.find((b) => b.id === branchId)
      if (!target || target.id === 'main') return
      const confirmed = window.confirm(
        `¿Eliminar la rama "${target.name}"? La rama Principal se mantendrá intacta.`
      )
      if (!confirmed) return
      clearPendingDraftTimer()
      const nextProj = deleteBranch(projectRef.current, branchId)
      const node = getCurrentVersionNode(nextProj)
      const nextSnap = cloneBranchSite(node.snapshot)
      projectRef.current = nextProj
      draftSiteRef.current = nextSnap
      setProject(nextProj)
      setDraftSite(nextSnap)
      setForwardVersionStack([])
      showToast(`🗑️ Rama "${target.name}" eliminada`)
    },
    [clearPendingDraftTimer, showToast]
  )

  const handlePromoteBranchToMain = useCallback(
    (branchId: string) => {
      clearPendingDraftTimer()
      const nextProj = promoteBranchToMain(projectRef.current, branchId)
      const node = getCurrentVersionNode(nextProj)
      const nextSnap = cloneBranchSite(node.snapshot)
      projectRef.current = nextProj
      draftSiteRef.current = nextSnap
      setProject(nextProj)
      setDraftSite(nextSnap)
      setForwardVersionStack([])
      showToast('✓ ¡Versión elegida guardada en Principal!')
    },
    [clearPendingDraftTimer, showToast]
  )

  const handleToggleCompareMode = useCallback(() => {
    setProject((prev) => {
      if (prev.branches.length < 2) return prev
      const nextMode = !prev.compareMode
      const other =
        prev.branches.find((b) => b.id !== prev.activeBranchId) || prev.branches[1]
      const defaultPair: [string, string] = [
        prev.branches[0].id,
        other.id === prev.branches[0].id ? prev.branches[1].id : other.id
      ]
      return {
        ...prev,
        compareMode: nextMode,
        compareBranchIds: prev.compareBranchIds || defaultPair
      }
    })
  }, [])

  const speakReplyRef = useRef<(text: string, opts?: { force?: boolean }) => void>(() => {})

  const executeTimelineVoiceAction = useCallback(
    (action: TimelineVoiceAction): string | null => {
      switch (action.type) {
        case 'undo':
          handleUndo()
          return 'Regresé al punto anterior'
        case 'redo':
          handleRedo()
          return 'Avancé al siguiente punto'
        case 'goto_version': {
          const seq = action.versionSeq
          if (!seq) return null
          const targetNode = Object.values(projectRef.current.versions).find(
            (n) => n.seq === seq
          )
          if (!targetNode) {
            showToast(`No existe v${seq} en tu línea del tiempo`)
            return `No encontré la versión ${seq}`
          }
          handleSelectVersion(targetNode.id)
          showToast(`Cargando v${seq} (${targetNode.label})`)
          return `Volví a la versión ${seq}, ${targetNode.label}`
        }
        case 'fork_branch':
          handleForkFromCurrent()
          return 'Abrí una nueva rama desde aquí'
        case 'compare':
          if (projectRef.current.branches.length < 2) {
            showToast('Crea primero una segunda rama para comparar')
            return 'Necesitas al menos dos ramas para comparar'
          }
          handleToggleCompareMode()
          return projectRef.current.compareMode
            ? 'Cerré la comparación'
            : 'Mostrando comparación de ramas'
        case 'show_mobile':
          setDeviceView('mobile')
          showToast('Vista de celular activada')
          return 'Mostrando vista de celular'
        case 'show_desktop':
          setDeviceView('desktop')
          showToast('Vista de computadora activada')
          return 'Mostrando vista de computadora'
        case 'open_catalog':
          setProject((prev) => ({ ...prev, activeTab: 'catalog', compareMode: false }))
          setStudioDrawerTab('catalog')
          return 'Abriendo catálogo'
        case 'open_publish':
          setProject((prev) => ({ ...prev, activeTab: 'publish', compareMode: false }))
          setStudioDrawerTab('publish')
          return 'Abriendo opciones para compartir'
        default:
          return null
      }
    },
    [
      handleUndo,
      handleRedo,
      handleSelectVersion,
      handleForkFromCurrent,
      handleToggleCompareMode,
      showToast
    ]
  )

  // Conversational companion connected to Gemini (supports click + Manos Libres voice)
  const handleSendChatMessage = useCallback(
    async (
      text: string,
      options?: { overrideTarget?: SelectedElementKey | null; viaVoice?: boolean }
    ): Promise<boolean> => {
      const trimmed = text.trim()
      if (!trimmed) return false
      clearPendingDraftTimer()

      const currentProj = projectRef.current
      const curBranch = getActiveBranch(currentProj)
      const curNode = getCurrentVersionNode(currentProj)
      const atTip = isAtBranchTip(currentProj)
      const baseSite = cloneBranchSite(draftSiteRef.current)
      const targetAtSend =
        options?.overrideTarget !== undefined ? options.overrideTarget : selectedElement

      const historyForAI = atTip
        ? curBranch.messages
        : curBranch.messages.filter((m) => m.createdAt <= curNode.createdAt)

      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now().toString(36)}`,
        role: 'user',
        text: trimmed,
        createdAt: Date.now(),
        targetElement: targetAtSend || 'wholePage'
      }

      setAiError(null)
      setAiBusyLabel(options?.viaVoice ? 'Interpretando tu voz en vivo...' : 'Aplicando ajuste en vivo...')
      setIsAIBuilding(true)

      try {
        const res = await chatWithMakitAI({
          userMessage: trimmed,
          branch: baseSite,
          selectedElement: targetAtSend,
          chatHistory: historyForAI,
          viaVoice: options?.viaVoice
        })

        if (res.selectedTarget) {
          setSelectedElement(res.selectedTarget)
        }

        if (res.timelineAction) {
          executeTimelineVoiceAction(res.timelineAction)
        }

        const effectiveTarget =
          res.selectedTarget || targetAtSend || 'wholePage'

        const assistantMsg: ChatMessage = {
          id: `msg-a-${Date.now().toString(36)}`,
          role: 'assistant',
          text: res.reply,
          learningNote: res.learningNote,
          reusableActionLabel: res.reusableActionLabel,
          createdAt: Date.now(),
          targetElement: effectiveTarget,
          appliedChanges: res.appliedLabels,
          suggestions: res.suggestions
        }

        const siteChanged =
          res.appliedTools.length > 0 || !isSameSiteContent(baseSite, res.branch)

        if (siteChanged) {
          const commitRes = commitSiteVersion(res.branch, {
            label: res.versionLabel,
            summary: res.appliedLabels.join(', '),
            source: 'ai-chat',
            target: effectiveTarget,
            extraMessages: [userMsg, assistantMsg],
            pulseTarget: res.pulseTarget
          })

          if (commitRes && !commitRes.forkedBranch) {
            showToast(
              res.appliedLabels.length > 0
                ? `Actualizado: ${res.appliedLabels.join(', ')}`
                : 'Cambios aplicados en vivo'
            )
          }
        } else {
          setProject((prev) => {
            const nextProj = appendMessagesToBranch(prev, curBranch.id, [
              userMsg,
              assistantMsg
            ])
            projectRef.current = nextProj
            return nextProj
          })
        }

        // Speak assistant reply aloud whenever AI voice responses are enabled (works for voice & tap interactions)
        const spokenSummary = res.learningNote
          ? `${res.reply} ${res.learningNote}`
          : res.reply
        speakReplyRef.current(spokenSummary)

        // Automatically collapse floating chat after applying a visible change so focus stays on the live preview
        if (siteChanged || Boolean(res.timelineAction)) {
          if (autoHideChatTimerRef.current) clearTimeout(autoHideChatTimerRef.current)
          autoHideChatTimerRef.current = setTimeout(() => {
            setIsChatOpen(false)
          }, 650)
        }
        return true
      } catch (err) {
        if (err instanceof GeminiNotConfiguredError) {
          setShowKeyModal(true)
        } else {
          setAiError(err instanceof Error ? err.message : 'Ocurrió un problema al aplicar el ajuste.')
        }
        return false
      } finally {
        setAiBusyLabel(null)
        setIsAIBuilding(false)
      }
    },
    [
      clearPendingDraftTimer,
      selectedElement,
      commitSiteVersion,
      executeTimelineVoiceAction,
      showToast
    ]
  )

  const handleVoiceFinalTranscript = useCallback(
    async (spokenText: string) => {
      const parsed = parseInstantVoiceCommand(spokenText, draftSiteRef.current)

      if (parsed.timelineAction) {
        if (parsed.timelineAction.type === 'stop_voice') {
          freeHandsStopRef.current()
          showToast('Manos Libres pausado')
          return
        }
        const spokenFeedback = executeTimelineVoiceAction(parsed.timelineAction)
        if (spokenFeedback) {
          speakReplyRef.current(spokenFeedback)
        }
        return
      }

      if (parsed.selectionOnlyTarget) {
        setSelectedElement(parsed.selectionOnlyTarget)
        setLastEditedTarget(parsed.selectionOnlyTarget)
        setLastEditedTick((t) => t + 1)
        const label = getSelectedElementDisplayLabel(
          parsed.selectionOnlyTarget,
          draftSiteRef.current
        )
        showToast(`Enfocado: ${label}`)
        speakReplyRef.current(`Seleccionado ${label}. ¿Qué deseas cambiar?`)
        return
      }

      if (parsed.compoundTargetHint) {
        setSelectedElement(parsed.compoundTargetHint)
      }

      setProject((prev) => ({ ...prev, activeTab: 'chat', compareMode: false }))
      await handleSendChatMessage(spokenText, {
        overrideTarget: parsed.compoundTargetHint || selectedElement,
        viaVoice: true
      })
    },
    [executeTimelineVoiceAction, handleSendChatMessage, selectedElement, showToast]
  )

  const freeHands = useFreeHandsVoice({
    isBusy: Boolean(aiBusyLabel),
    onFinalTranscript: handleVoiceFinalTranscript
  })

  const freeHandsStopRef = useRef<() => void>(() => {})
  useEffect(() => {
    speakReplyRef.current = freeHands.speakShortConfirmation
    freeHandsStopRef.current = freeHands.stopFreeHands
  }, [freeHands.speakShortConfirmation, freeHands.stopFreeHands])

  // Catalog CRUD
  const handleAddCatalogItem = useCallback(
    (prefill?: Partial<CatalogItem>): string => {
      const prev = draftSiteRef.current
      const nextIdx = prev.items.length + 1
      const singular = prev.itemSingular || 'producto'

      const newItem: CatalogItem = {
        id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: prefill?.name || `Nuevo ${singular} ${nextIdx}`,
        price: prefill?.price ?? 0,
        wholesalePrice: null,
        wholesaleLabel: '',
        description: prefill?.description || '',
        image: prefill?.image || 'emoji:✨',
        category: prefill?.category || prev.categories[0] || 'General',
        isFeatured: Boolean(prefill?.isFeatured)
      }

      const next = cloneBranchSite({ ...prev, items: [...prev.items, newItem] })
      draftSiteRef.current = next
      setDraftSite(next)
      commitSiteVersion(next, {
        label: `+ ${newItem.name.slice(0, 20)}`,
        source: 'manual',
        target: `item:${newItem.id}`,
        pulseTarget: `item:${newItem.id}`
      })
      showToast(`➕ ${singular} agregado`)
      return newItem.id
    },
    [commitSiteVersion, showToast]
  )

  const handleAddBlankItemFromCanvas = () => {
    const newId = handleAddCatalogItem()
    setSelectedElement(`item:${newId}`)
  }

  const handleUpdateCatalogItem = useCallback(
    (
      index: number,
      updates: Partial<CatalogItem>,
      commitNow = false,
      commitLabel?: string
    ) => {
      const prev = draftSiteRef.current
      const nextItems = [...prev.items]
      if (!nextItems[index]) return
      nextItems[index] = { ...nextItems[index], ...updates }
      const next = cloneBranchSite({ ...prev, items: nextItems })
      draftSiteRef.current = next
      setDraftSite(next)

      if (commitNow) {
        commitSiteVersion(next, {
          label: commitLabel || `Editado: ${nextItems[index].name.slice(0, 18)}`,
          source: 'manual',
          target: `item:${nextItems[index].id}`
        })
      }
    },
    [commitSiteVersion]
  )

  const handleDeleteCatalogItem = useCallback(
    (index: number) => {
      const prev = draftSiteRef.current
      const removed = prev.items[index]
      const next = cloneBranchSite({
        ...prev,
        items: prev.items.filter((_, idx) => idx !== index)
      })
      draftSiteRef.current = next
      setDraftSite(next)
      commitSiteVersion(next, {
        label: removed ? `Quitado: ${removed.name.slice(0, 16)}` : 'Ítem quitado',
        source: 'manual',
        target: 'catalogSection'
      })
      showToast('🗑️ Ítem quitado')
    },
    [commitSiteVersion, showToast]
  )

  const handleDeleteItemFromCanvas = (itemId: string) => {
    const idx = draftSiteRef.current.items.findIndex((i) => i.id === itemId)
    if (idx >= 0) {
      handleDeleteCatalogItem(idx)
      if (selectedElement === `item:${itemId}`) {
        setSelectedElement(null)
      }
    }
  }

  const handleMoveCatalogItem = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1
    const prev = draftSiteRef.current
    if (targetIdx < 0 || targetIdx >= prev.items.length) return
    const copy = [...prev.items]
    const [moved] = copy.splice(index, 1)
    copy.splice(targetIdx, 0, moved)
    const next = cloneBranchSite({ ...prev, items: copy })
    draftSiteRef.current = next
    setDraftSite(next)
    commitSiteVersion(next, {
      label: 'Orden de catálogo',
      source: 'manual',
      target: 'catalogSection'
    })
  }

  const handleToggleFeaturedItem = (itemId: string) => {
    const prev = draftSiteRef.current
    const targetItem = prev.items.find((i) => i.id === itemId)
    const next = cloneBranchSite({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              isFeatured: !item.isFeatured,
              badge: !item.isFeatured ? prev.featuredBadge : undefined
            }
          : item
      )
    })
    draftSiteRef.current = next
    setDraftSite(next)
    commitSiteVersion(next, {
      label: targetItem ? `Destacado: ${targetItem.name.slice(0, 16)}` : 'Destacado',
      source: 'manual',
      target: `item:${itemId}`,
      pulseTarget: `item:${itemId}`
    })
    showToast('⭐ Destacado actualizado')
  }

  const handleAddOrShowSection = (sec: SectionKey) => {
    const prev = draftSiteRef.current
    const order: SectionKey[] = prev.sectionOrder.includes(sec)
      ? [...prev.sectionOrder]
      : sec === 'promoBanner'
      ? [sec, ...prev.sectionOrder]
      : [...prev.sectionOrder.filter((s) => s !== 'contact'), sec, 'contact']
    const next = cloneBranchSite({
      ...prev,
      sectionOrder: order,
      hiddenSections: prev.hiddenSections.filter((s) => s !== sec)
    })
    draftSiteRef.current = next
    setDraftSite(next)

    const mapKey: Record<SectionKey, SelectedElementKey> = {
      promoBanner: 'promoBanner',
      hero: 'heroSection',
      highlights: 'highlightsSection',
      catalog: 'catalogSection',
      story: 'storySection',
      testimonials: 'testimonialsSection',
      contact: 'contactSection'
    }
    const target = mapKey[sec]
    commitSiteVersion(next, {
      label: '+ Sección agregada',
      source: 'manual',
      target,
      pulseTarget: target
    })
    setSelectedElement(target)
    showToast('✓ Sección agregada a tu web')
  }

  const handleDirectPreviewUpdate = (
    updates: Partial<BranchSiteState>,
    target?: SelectedElementKey
  ) => {
    const next = cloneBranchSite({ ...draftSiteRef.current, ...updates })
    draftSiteRef.current = next
    setDraftSite(next)
    commitSiteVersion(next, {
      label: 'Edición directa',
      source: 'manual',
      target: target || 'wholePage',
      pulseTarget: target
    })
  }

  const handleSelectPreviewElement = (el: SelectedElementKey | null) => {
    setSelectedElement(el)
  }

  const handleOpenChatForElement = (el: SelectedElementKey) => {
    setSelectedElement(el)
    setStudioDrawerTab(null)
    setIsChatOpen(true)
    setProject((prev) => ({ ...prev, activeTab: 'chat', compareMode: false }))
    setFocusChatTick((t) => t + 1)
  }

  const handleSwitchTab = (tab: WorkspaceTab) => {
    if (tab === 'chat') {
      setStudioDrawerTab(null)
      setIsChatOpen(true)
      setProject((prev) => ({ ...prev, activeTab: 'chat', compareMode: false }))
      return
    }
    setProject((prev) => ({
      ...prev,
      activeTab: tab,
      compareMode: false
    }))
    setStudioDrawerTab(tab)
    if (tab === 'design') {
      setPreviewMode('edit')
    } else if (tab === 'publish' && project.isPublished) {
      setPreviewMode('customer')
    }
  }

  const handlePublishWeb = () => {
    setProject((prev) => ({
      ...prev,
      isPublished: true,
      publishedAt: new Date().toISOString()
    }))
    setPreviewMode('customer')
    setSelectedElement(null)

    if (typeof window !== 'undefined') {
      try {
        confetti({
          particleCount: 85,
          spread: 70,
          origin: { y: 0.6 }
        })
      } catch {
        // ignore
      }
    }
    showToast(`🚀 ¡Web lista en ${fullDomain}!`)
  }

  const handleCopyCatalogWhatsApp = async (): Promise<boolean> => {
    const text = buildCatalogWhatsAppBroadcast(draftSite, fullDomain)
    try {
      await navigator.clipboard.writeText(text)
      showToast('📋 Catálogo copiado para WhatsApp')
      return true
    } catch {
      showToast('No se pudo copiar automáticamente al portapapeles')
      return false
    }
  }

  const handleResetProject = () => {
    const confirmed = window.confirm(
      '¿Seguro que deseas empezar un negocio nuevo? Se limpiará tu historial de versiones, chat y catálogo actuales.'
    )
    if (!confirmed) return

    clearPendingDraftTimer()
    try {
      window.localStorage.removeItem(STORAGE_KEY_V5)
      window.localStorage.removeItem(LEGACY_STORAGE_KEY_V4)
    } catch {
      // ignore
    }
    const fresh = createInitialProjectState(Date.now())
    setForwardVersionStack([])
    setSlugEditedManually(false)
    setSelectedElement(null)
    setPreviewMode('edit')
    setAiError(null)
    setProject(fresh)
    setDraftSite(cloneBranchSite(getCurrentVersionNode(fresh).snapshot))
    showToast('✨ Lienzo limpio para tu nuevo negocio')
  }

  // Resolve branch pair for side-by-side comparison
  const resolvedCompareIds: [string, string] = (() => {
    if (project.branches.length < 2) return ['main', 'main']
    if (
      project.compareBranchIds &&
      project.branches.some((b) => b.id === project.compareBranchIds![0]) &&
      project.branches.some((b) => b.id === project.compareBranchIds![1])
    ) {
      return project.compareBranchIds
    }
    return [project.branches[0].id, project.branches[1].id]
  })()

  const comparePair =
    project.branches.length >= 2
      ? (() => {
          const bL =
            project.branches.find((b) => b.id === resolvedCompareIds[0]) ||
            project.branches[0]
          const bR =
            project.branches.find((b) => b.id === resolvedCompareIds[1]) ||
            project.branches[1]
          return {
            left: {
              branch: bL,
              site:
                bL.id === activeBranch.id
                  ? draftSite
                  : project.versions[bL.headVersionId]?.snapshot || draftSite
            },
            right: {
              branch: bR,
              site:
                bR.id === activeBranch.id
                  ? draftSite
                  : project.versions[bR.headVersionId]?.snapshot || draftSite
            }
          }
        })()
      : null

  return (
    <div className="min-h-screen bg-[#f5f4f0] text-stone-900 flex flex-col font-sans pb-16 lg:pb-0">
      <header className="bg-white/95 backdrop-blur-xs border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-stone-900 flex items-center justify-center text-white text-sm font-black tracking-tight">
              M
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-stone-900 block">
                Makit Studio
              </span>
              <p className="text-[11px] text-stone-500 hidden sm:block">
                Edita directo tocando cualquier sección de tu web, ramifica versiones o usa el chat con voz
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTreePanel((v) => !v)}
              className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                showTreePanel
                  ? 'bg-stone-100 border-stone-300 text-stone-900'
                  : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
              }`}
            >
              <TreePine className="w-3.5 h-3.5" />
              <span>{showTreePanel ? 'Ocultar árbol' : 'Ver árbol'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                hasAIKey
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{hasAIKey ? 'Conectado' : 'Activar clave'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetProject}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 hover:text-stone-900 text-xs font-medium transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nuevo lienzo</span>
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div className="fixed top-14 right-6 z-50 animate-fadeIn">
          <div className="bg-stone-900 text-white text-xs font-medium px-3.5 py-2 rounded-lg shadow-xl flex items-center gap-2 border border-stone-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {toastMessage}
          </div>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE: VERTICAL BRANCHING TREE (LEFT) + FULL-STAGE LIVE PREVIEW (CENTER) */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 sm:p-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {showTreePanel && (
            <div
              className={`lg:col-span-3 ${
                mobileTab === 'tree' ? 'block' : 'hidden lg:block'
              }`}
            >
              <VerticalVersionTree
                project={project}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onSelectVersion={handleSelectVersion}
                onForkFromCurrent={handleForkFromCurrent}
                onToggleCompareMode={handleToggleCompareMode}
                onDeleteBranch={handleDeleteBranch}
              />
            </div>
          )}

          <div
            className={`${showTreePanel ? 'lg:col-span-9' : 'lg:col-span-12'} ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <RightLivePreview
              activeBranchMeta={activeBranch}
              activeBranchState={draftSite}
              currentVersionSeq={currentVersionNode.seq}
              compareMode={false}
              compareLayout={compareLayout}
              comparePair={comparePair}
              fullDomain={fullDomain}
              isPublished={project.isPublished}
              deviceView={deviceView}
              previewMode={previewMode}
              selectedElement={selectedElement}
              lastEditedTarget={lastEditedTarget}
              lastEditedTick={lastEditedTick}
              isAIBuilding={isAIBuilding}
              onSetDeviceView={setDeviceView}
              onTogglePreviewMode={setPreviewMode}
              onSelectElement={handleSelectPreviewElement}
              onOpenChatForElement={handleOpenChatForElement}
              onDirectUpdate={handleDirectPreviewUpdate}
              onCommitSiteVersion={commitSiteVersion}
              onOpenStudioDrawer={(tab) => handleSwitchTab(tab)}
              onAddBlankItemFromCanvas={handleAddBlankItemFromCanvas}
              onDeleteItemFromCanvas={handleDeleteItemFromCanvas}
              onToggleFeaturedItem={handleToggleFeaturedItem}
              onAddOrShowSection={handleAddOrShowSection}
              onSwitchBranch={handleSwitchBranch}
              onOpenKeyModal={() => setShowKeyModal(true)}
              onShowToast={showToast}
            />
          </div>
        </div>
      </main>

      {/* FLOATING RIGHT-SIDE EXPANDABLE CHAT & VOICE POP-UP */}
      <FloatingChatPopup
        isOpen={isChatOpen}
        onToggleOpen={() => setIsChatOpen((o) => !o)}
        site={draftSite}
        messages={activeBranch.messages}
        selectedElement={selectedElement}
        isPublished={project.isPublished}
        branchCount={project.branches.length}
        hasAIKey={hasAIKey}
        aiBusyLabel={aiBusyLabel}
        aiError={aiError}
        focusChatTick={focusChatTick}
        freeHands={{
          isSupported: freeHands.isSupported,
          isActive: freeHands.isActive,
          status: freeHands.status,
          liveTranscript: freeHands.liveTranscript,
          silenceCountdownSec: freeHands.silenceCountdownSec,
          errorMessage: freeHands.errorMessage,
          speakFeedback: freeHands.speakFeedback,
          onToggle: freeHands.toggleFreeHands,
          onToggleSpeakFeedback: () =>
            freeHands.setSpeakFeedback((v) => !v),
          onFlushNow: freeHands.flushNow,
          onClearBuffer: freeHands.clearBuffer,
          onSpeakText: freeHands.speakShortConfirmation,
          onStopSpeaking: freeHands.stopSpeaking
        }}
        onSetAIError={setAiError}
        onOpenKeyModal={() => setShowKeyModal(true)}
        onSendChatMessage={handleSendChatMessage}
        onSelectElement={handleSelectPreviewElement}
        onSelectVersion={handleSelectVersion}
        onOpenDrawer={(tab) => handleSwitchTab(tab)}
        onOpenCompare={() =>
          setProject((prev) => ({ ...prev, compareMode: true }))
        }
        onShowToast={showToast}
      />

      {/* OPTIONAL STUDIO DRAWER POP-UP FOR CATALOG / STYLE / PUBLISH & QR */}
      {studioDrawerTab && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setStudioDrawerTab(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl shadow-2xl relative animate-fadeIn bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setStudioDrawerTab(null)}
              className="absolute top-3.5 right-3.5 z-10 p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
              aria-label="Cerrar panel"
            >
              <X className="w-4 h-4" />
            </button>
            <CenterWizardPanel
              project={{ ...project, activeTab: studioDrawerTab }}
              activeSite={draftSite}
              selectedElement={selectedElement}
              fullDomain={fullDomain}
              hasAIKey={hasAIKey}
              aiBusyLabel={aiBusyLabel}
              aiError={aiError}
              focusChatTick={focusChatTick}
              freeHands={{
                isSupported: freeHands.isSupported,
                isActive: freeHands.isActive,
                status: freeHands.status,
                liveTranscript: freeHands.liveTranscript,
                silenceCountdownSec: freeHands.silenceCountdownSec,
                errorMessage: freeHands.errorMessage,
                speakFeedback: freeHands.speakFeedback,
                onToggle: freeHands.toggleFreeHands,
                onToggleSpeakFeedback: () =>
                  freeHands.setSpeakFeedback((v) => !v),
                onFlushNow: freeHands.flushNow,
                onClearBuffer: freeHands.clearBuffer,
                onSpeakText: freeHands.speakShortConfirmation,
                onStopSpeaking: freeHands.stopSpeaking
              }}
              onSetAIError={setAiError}
              onSetAIBusyLabel={setAiBusyLabel}
              onSetAIBuilding={setIsAIBuilding}
              onOpenKeyModal={() => setShowKeyModal(true)}
              onSwitchTab={handleSwitchTab}
              onSendChatMessage={handleSendChatMessage}
              onUpdateDraftFields={handleUpdateDraftFields}
              onCommitDraft={handleCommitDraft}
              onUpdateDesignDirect={handleUpdateDesignDirect}
              onCommitSiteVersion={commitSiteVersion}
              onAddCatalogItem={handleAddCatalogItem}
              onUpdateCatalogItem={handleUpdateCatalogItem}
              onDeleteCatalogItem={handleDeleteCatalogItem}
              onMoveCatalogItem={handleMoveCatalogItem}
              onSelectElement={handleSelectPreviewElement}
              onSelectVersion={handleSelectVersion}
              onForkWithAISite={handleForkWithAISite}
              onSetCompareMode={(enabled) =>
                setProject((prev) => ({ ...prev, compareMode: enabled }))
              }
              onSetDomainExtension={(ext) =>
                setProject((prev) => ({ ...prev, domainExtension: ext }))
              }
              onSetCustomSlug={(slug) => {
                setSlugEditedManually(true)
                setProject((prev) => ({ ...prev, customSlug: slug }))
              }}
              onPublishWeb={handlePublishWeb}
              onCopyCatalogWhatsApp={handleCopyCatalogWhatsApp}
              onOpenPrintModal={() => setShowPrintModal(true)}
              onShowToast={showToast}
            />
          </div>
        </div>
      )}

      {/* Mobile bottom switcher */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white border-t border-stone-200 px-4 py-2 flex gap-2 shadow-lg">
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === 'preview'
              ? 'bg-stone-900 text-white shadow-xs'
              : 'bg-stone-100 text-stone-700'
          }`}
        >
          <Eye className="w-4 h-4" />
          Vista previa
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('tree')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === 'tree'
              ? 'bg-stone-900 text-white shadow-xs'
              : 'bg-stone-100 text-stone-700'
          }`}
        >
          <TreePine className="w-4 h-4" />
          Árbol de versiones
        </button>
      </div>

      <footer className="bg-white border-t border-stone-200 py-2.5 px-6 text-center text-[11px] text-stone-500">
        <p>Makit Studio · Vista previa en vivo, árbol de versiones y chat con voz</p>
      </footer>

      <PrintCatalogModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        branch={draftSite}
        fullDomain={fullDomain}
      />

      <GeminiKeyModal
        isOpen={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        onSaved={() => setHasAIKey(hasGeminiApiKey())}
      />

      <CompareBranchesModal
        isOpen={project.compareMode}
        project={project}
        hasAIKey={hasAIKey}
        onClose={() => setProject((prev) => ({ ...prev, compareMode: false }))}
        onSwitchBranch={handleSwitchBranch}
        onPromoteBranchToMain={handlePromoteBranchToMain}
        onSelectVersion={handleSelectVersion}
        onOpenKeyModal={() => setShowKeyModal(true)}
      />
    </div>
  )
}
