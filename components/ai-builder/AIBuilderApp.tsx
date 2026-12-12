'use client'

import React, { useCallback, useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ActiveBranch,
  BranchSiteState,
  CatalogItem,
  DeviceViewport,
  PreviewMode,
  ProjectState,
  SectionKey,
  SelectedElementKey,
  StepNumber
} from './types'
import { createBlankBranchState } from './rubroConfig'
import {
  buildCatalogWhatsAppBroadcast,
  slugifyBusinessName
} from './utils'
import { hasGeminiApiKey } from '@/lib/geminiService'
import { TopVersionGraph } from './TopVersionGraph'
import { CenterWizardPanel } from './CenterWizardPanel'
import { RightLivePreview } from './RightLivePreview'
import { PrintCatalogModal } from './PrintCatalogModal'
import { GeminiKeyModal } from './GeminiKeyModal'
import { Eye, KeyRound, RotateCcw, Sparkles, Wand2 } from 'lucide-react'

const STORAGE_KEY = 'makit_project_state_v4'

function createInitialProjectState(): ProjectState {
  return {
    version: 4,
    currentStep: 1,
    activeBranch: 'principal',
    hasAlternativeBranch: false,
    branches: {
      principal: createBlankBranchState(),
      alternativa: null
    },
    domainExtension: '.mak-it.app',
    customSlug: 'mi-negocio',
    isPublished: false
  }
}

function cloneBranch(branch: BranchSiteState): BranchSiteState {
  return {
    ...branch,
    design: { ...branch.design },
    sectionOrder: [...branch.sectionOrder],
    hiddenSections: [...branch.hiddenSections],
    categories: [...branch.categories],
    paymentMethods: [...branch.paymentMethods],
    highlights: branch.highlights.map((h) => ({ ...h })),
    testimonials: branch.testimonials.map((t) => ({ ...t })),
    items: branch.items.map((item) => ({ ...item }))
  }
}

export const AIBuilderApp: React.FC = () => {
  const [project, setProject] = useState<ProjectState>(createInitialProjectState)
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
  const [isAIBuilding, setIsAIBuilding] = useState(false)
  const [mobileTab, setMobileTab] = useState<'companion' | 'preview'>('companion')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<BranchSiteState[]>([])
  const [redoStack, setRedoStack] = useState<BranchSiteState[]>([])

  // Pulse feedback tracker
  const [lastEditedTarget, setLastEditedTarget] = useState<SelectedElementKey | null>(null)
  const [lastEditedTick, setLastEditedTick] = useState<number>(0)

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const t = setTimeout(() => setToastMessage(null), 3200)
    return () => clearTimeout(t)
  }, [toastMessage])

  useEffect(() => {
    setHasAIKey(hasGeminiApiKey())
  }, [])

  // Load saved state v4 from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as ProjectState
        if (parsed && parsed.version === 4 && parsed.branches?.principal) {
          setProject(parsed)
          if (parsed.currentStep === 5 && parsed.isPublished) {
            setPreviewMode('customer')
          }
        }
      }
    } catch (err) {
      console.warn('Could not restore saved project state:', err)
    } finally {
      setIsHydrated(true)
    }
  }, [])

  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
    } catch (err) {
      console.warn('Could not persist project state:', err)
    }
  }, [project, isHydrated])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.dispatchEvent(
      new CustomEvent('makit:gaze-step', { detail: { step: project.currentStep } })
    )
  }, [project.currentStep])

  const activeBranchState: BranchSiteState =
    project.activeBranch === 'alternativa' && project.branches.alternativa
      ? project.branches.alternativa
      : project.branches.principal

  const resolvedSlug = project.customSlug || slugifyBusinessName(activeBranchState.businessName)
  const fullDomain = `${resolvedSlug}${project.domainExtension}`

  const triggerPulse = (target?: SelectedElementKey) => {
    if (!target) return
    setLastEditedTarget(target)
    setLastEditedTick((t) => t + 1)
  }

  const updateActiveBranchState = useCallback(
    (
      updater: (prev: BranchSiteState) => BranchSiteState,
      options?: { recordUndo?: boolean; pulseTarget?: SelectedElementKey }
    ) => {
      setProject((prev) => {
        const isAlt = prev.activeBranch === 'alternativa' && prev.branches.alternativa
        const currentBranch = isAlt ? prev.branches.alternativa! : prev.branches.principal
        const updatedBranch = updater(cloneBranch(currentBranch))

        if (options?.recordUndo) {
          setUndoStack((u) => [...u.slice(-29), cloneBranch(currentBranch)])
          setRedoStack([])
        }

        const nextSlug =
          !slugEditedManually && updatedBranch.businessName !== currentBranch.businessName
            ? slugifyBusinessName(updatedBranch.businessName)
            : prev.customSlug

        return {
          ...prev,
          customSlug: nextSlug,
          branches: {
            principal: isAlt ? prev.branches.principal : updatedBranch,
            alternativa: isAlt ? updatedBranch : prev.branches.alternativa
          }
        }
      })

      if (options?.pulseTarget) {
        triggerPulse(options.pulseTarget)
      }
    },
    [slugEditedManually]
  )

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return
    const previousSnapshot = undoStack[undoStack.length - 1]
    setUndoStack((u) => u.slice(0, -1))
    setRedoStack((r) => [...r, cloneBranch(activeBranchState)])

    setProject((prev) => {
      const isAlt = prev.activeBranch === 'alternativa' && prev.branches.alternativa
      return {
        ...prev,
        branches: {
          principal: isAlt ? prev.branches.principal : cloneBranch(previousSnapshot),
          alternativa: isAlt ? cloneBranch(previousSnapshot) : prev.branches.alternativa
        }
      }
    })
    showToast('↶ Cambio deshecho')
  }, [undoStack, activeBranchState, showToast])

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return
    const nextSnapshot = redoStack[redoStack.length - 1]
    setRedoStack((r) => r.slice(0, -1))
    setUndoStack((u) => [...u.slice(-29), cloneBranch(activeBranchState)])

    setProject((prev) => {
      const isAlt = prev.activeBranch === 'alternativa' && prev.branches.alternativa
      return {
        ...prev,
        branches: {
          principal: isAlt ? prev.branches.principal : cloneBranch(nextSnapshot),
          alternativa: isAlt ? cloneBranch(nextSnapshot) : prev.branches.alternativa
        }
      }
    })
    showToast('↷ Cambio rehecho')
  }, [redoStack, activeBranchState, showToast])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (undoStack.length > 0) {
          e.preventDefault()
          handleUndo()
        }
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        if (redoStack.length > 0) {
          e.preventDefault()
          handleRedo()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo, undoStack.length, redoStack.length])

  // Replace entire active branch (after Gemini tool loop runs)
  const handleReplaceActiveBranch = (
    nextBranch: BranchSiteState,
    pulseTarget?: SelectedElementKey
  ) => {
    updateActiveBranchState(() => cloneBranch(nextBranch), {
      recordUndo: true,
      pulseTarget
    })
  }

  // Catalog CRUD (no canned starter items!)
  const handleAddCatalogItem = (prefill?: Partial<CatalogItem>) => {
    const nextIdx = activeBranchState.items.length + 1
    const singular = activeBranchState.itemSingular || 'producto'

    const newItem: CatalogItem = {
      id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: prefill?.name || `Nuevo ${singular} ${nextIdx}`,
      price: prefill?.price ?? 0,
      wholesalePrice: null,
      wholesaleLabel: '',
      description: prefill?.description || '',
      image: prefill?.image || 'emoji:✨',
      category: prefill?.category || activeBranchState.categories[0] || 'General',
      isFeatured: Boolean(prefill?.isFeatured)
    }

    updateActiveBranchState(
      (prev) => ({ ...prev, items: [...prev.items, newItem] }),
      { recordUndo: true, pulseTarget: `item:${newItem.id}` }
    )
    showToast(`➕ ${singular} agregado`)
    return newItem.id
  }

  const handleAddBlankItemFromCanvas = () => {
    const newId = handleAddCatalogItem()
    setSelectedElement(`item:${newId}`)
    if (project.currentStep !== 2 && project.currentStep !== 3) {
      setProject((prev) => ({ ...prev, currentStep: 3 }))
    }
  }

  const handleUpdateCatalogItem = (
    index: number,
    updates: Partial<CatalogItem>,
    recordUndo = false
  ) => {
    updateActiveBranchState(
      (prev) => {
        const nextItems = [...prev.items]
        if (nextItems[index]) {
          nextItems[index] = { ...nextItems[index], ...updates }
        }
        return { ...prev, items: nextItems }
      },
      { recordUndo }
    )
  }

  const handleDeleteCatalogItem = (index: number) => {
    updateActiveBranchState(
      (prev) => ({
        ...prev,
        items: prev.items.filter((_, idx) => idx !== index)
      }),
      { recordUndo: true }
    )
    showToast('🗑️ Ítem quitado')
  }

  const handleDeleteItemFromCanvas = (itemId: string) => {
    const idx = activeBranchState.items.findIndex((i) => i.id === itemId)
    if (idx >= 0) {
      handleDeleteCatalogItem(idx)
      if (selectedElement === `item:${itemId}`) {
        setSelectedElement(null)
      }
    }
  }

  const handleMoveCatalogItem = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1
    updateActiveBranchState(
      (prev) => {
        if (targetIdx < 0 || targetIdx >= prev.items.length) return prev
        const copy = [...prev.items]
        const [moved] = copy.splice(index, 1)
        copy.splice(targetIdx, 0, moved)
        return { ...prev, items: copy }
      },
      { recordUndo: true }
    )
  }

  const handleDirectUpdate = (
    updates: Partial<BranchSiteState>,
    target?: SelectedElementKey,
    recordUndo = true
  ) => {
    updateActiveBranchState(
      (prev) => ({ ...prev, ...updates }),
      { recordUndo, pulseTarget: target }
    )
  }

  const handleUpdateDesignDirect = (
    designUpdates: Partial<BranchSiteState['design']>,
    recordUndo = true
  ) => {
    updateActiveBranchState(
      (prev) => ({
        ...prev,
        design: { ...prev.design, ...designUpdates }
      }),
      { recordUndo, pulseTarget: selectedElement || 'heroTitle' }
    )
  }

  const handleToggleFeaturedItem = (itemId: string) => {
    updateActiveBranchState(
      (prev) => ({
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
      }),
      { recordUndo: true, pulseTarget: `item:${itemId}` }
    )
    showToast('⭐ Destacado actualizado')
  }

  const handleAddOrShowSection = (sec: SectionKey) => {
    updateActiveBranchState(
      (prev) => {
        const order: SectionKey[] = prev.sectionOrder.includes(sec)
          ? [...prev.sectionOrder]
          : sec === 'promoBanner'
          ? [sec, ...prev.sectionOrder]
          : [...prev.sectionOrder.filter((s) => s !== 'contact'), sec, 'contact']
        return {
          ...prev,
          sectionOrder: order,
          hiddenSections: prev.hiddenSections.filter((s) => s !== sec)
        }
      },
      { recordUndo: true }
    )
    const mapKey: Record<SectionKey, SelectedElementKey> = {
      promoBanner: 'promoBanner',
      hero: 'heroSection',
      highlights: 'highlightsSection',
      catalog: 'catalogSection',
      story: 'storySection',
      testimonials: 'testimonialsSection',
      contact: 'contactSection'
    }
    setSelectedElement(mapKey[sec])
    setProject((prev) => ({ ...prev, currentStep: 3 }))
    showToast('✓ Sección agregada a tu web')
  }

  const handleSelectPreviewElement = (el: SelectedElementKey | null) => {
    setSelectedElement(el)
    if (el !== null && project.currentStep < 3) {
      setProject((prev) => ({ ...prev, currentStep: 3 }))
    }
  }

  const handleOpenAlternativeBranch = (
    customBranch?: BranchSiteState,
    reason?: string
  ) => {
    const nextAlt = customBranch
      ? cloneBranch(customBranch)
      : cloneBranch(project.branches.principal)

    setUndoStack([])
    setRedoStack([])
    setProject((prev) => ({
      ...prev,
      currentStep: 4,
      hasAlternativeBranch: true,
      activeBranch: 'alternativa',
      branches: {
        ...prev.branches,
        alternativa: nextAlt
      }
    }))
    showToast(reason ? '🌿 Rama Alternativa moldeada con IA' : '🌿 Rama Alternativa abierta')
  }

  const handlePromoteAlternativeToPrincipal = () => {
    if (!project.branches.alternativa) return
    const winningAlt = cloneBranch(project.branches.alternativa)
    const previousPrincipal = cloneBranch(project.branches.principal)

    setUndoStack([])
    setRedoStack([])
    setProject((prev) => ({
      ...prev,
      activeBranch: 'principal',
      branches: {
        principal: winningAlt,
        alternativa: previousPrincipal
      }
    }))
    showToast('✓ ¡Versión ganadora movida a Rama Principal!')
  }

  const handleSwitchBranch = (branch: ActiveBranch) => {
    if (branch === 'alternativa' && !project.branches.alternativa) {
      handleGoToStep(4)
      return
    }
    setUndoStack([])
    setRedoStack([])
    setSelectedElement(null)
    setProject((prev) => ({ ...prev, activeBranch: branch }))
    showToast(
      branch === 'alternativa'
        ? '🌿 Viendo Rama Alternativa'
        : '🟣 Viendo Rama Principal'
    )
  }

  const handleGoToStep = (step: StepNumber) => {
    if (step !== 3) setSelectedElement(null)
    setProject((prev) => ({
      ...prev,
      currentStep: step
    }))

    if (step === 3) {
      setPreviewMode('edit')
    } else if (step === 5 && project.isPublished) {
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
    const text = buildCatalogWhatsAppBroadcast(activeBranchState, fullDomain)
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
      '¿Seguro que deseas empezar un negocio nuevo? Se limpiará tu diseño y catálogo actuales.'
    )
    if (!confirmed) return

    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
    setUndoStack([])
    setRedoStack([])
    setSlugEditedManually(false)
    setSelectedElement(null)
    setPreviewMode('edit')
    setProject(createInitialProjectState())
    showToast('✨ Lienzo limpio para tu nuevo negocio')
  }

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-900 flex flex-col font-sans pb-16 lg:pb-0">
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 block">
                Makit · Tu Página Web con IA
              </span>
              <p className="text-xs text-slate-500 hidden sm:block">
                Sin plantillas rígidas ni prompts · La IA moldea el diseño contigo en tiempo real
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                hasAIKey
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{hasAIKey ? 'Gemini IA Conectada' : 'Conectar Gemini IA'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetProject}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Empezar de cero</span>
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div className="fixed top-16 right-6 z-50 animate-fadeIn">
          <div className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {toastMessage}
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        <TopVersionGraph
          currentStep={project.currentStep}
          activeBranch={project.activeBranch}
          hasAlternativeBranch={project.hasAlternativeBranch}
          principalBranch={project.branches.principal}
          alternativeBranch={project.branches.alternativa}
          domainDisplay={fullDomain}
          isPublished={project.isPublished}
          onSelectStep={handleGoToStep}
          onSwitchBranch={handleSwitchBranch}
          onOpenAlternativeBranch={() => {
            if (!project.hasAlternativeBranch) {
              handleGoToStep(4)
            } else {
              handleSwitchBranch('alternativa')
            }
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div
            className={`lg:col-span-5 ${
              mobileTab === 'companion' ? 'block' : 'hidden lg:block'
            }`}
          >
            <CenterWizardPanel
              currentStep={project.currentStep}
              activeBranch={project.activeBranch}
              hasAlternativeBranch={project.hasAlternativeBranch}
              activeBranchState={activeBranchState}
              principalBranch={project.branches.principal}
              alternativeBranch={project.branches.alternativa}
              previewMode={previewMode}
              selectedElement={selectedElement}
              compareLayout={compareLayout}
              domainExtension={project.domainExtension}
              customSlug={resolvedSlug}
              fullDomain={fullDomain}
              isPublished={project.isPublished}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              undoCount={undoStack.length}
              redoCount={redoStack.length}
              hasAIKey={hasAIKey}
              onOpenKeyModal={() => setShowKeyModal(true)}
              onUpdateBaseFields={(updates) =>
                updateActiveBranchState((prev) => ({ ...prev, ...updates }))
              }
              onReplaceActiveBranch={handleReplaceActiveBranch}
              onAddCatalogItem={handleAddCatalogItem}
              onUpdateCatalogItem={handleUpdateCatalogItem}
              onDeleteCatalogItem={handleDeleteCatalogItem}
              onMoveCatalogItem={handleMoveCatalogItem}
              onUpdateBranchDirect={(updates, recordUndo = true) =>
                handleDirectUpdate(updates, selectedElement || 'heroTitle', recordUndo)
              }
              onUpdateDesignDirect={handleUpdateDesignDirect}
              onSelectElement={handleSelectPreviewElement}
              onTogglePreviewMode={setPreviewMode}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onOpenAlternativeBranch={handleOpenAlternativeBranch}
              onSwitchBranch={handleSwitchBranch}
              onPromoteAlternativeToPrincipal={handlePromoteAlternativeToPrincipal}
              onSetCompareLayout={setCompareLayout}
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
              onGoToStep={handleGoToStep}
              onShowToast={showToast}
              onSetAIBuilding={setIsAIBuilding}
            />
          </div>

          <div
            className={`lg:col-span-7 ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <RightLivePreview
              currentStep={project.currentStep}
              activeBranch={project.activeBranch}
              hasAlternativeBranch={project.hasAlternativeBranch}
              activeBranchState={activeBranchState}
              principalBranch={project.branches.principal}
              alternativeBranch={project.branches.alternativa}
              fullDomain={fullDomain}
              isPublished={project.isPublished}
              deviceView={deviceView}
              previewMode={previewMode}
              selectedElement={selectedElement}
              compareLayout={compareLayout}
              lastEditedTarget={lastEditedTarget}
              lastEditedTick={lastEditedTick}
              isAIBuilding={isAIBuilding}
              onSetDeviceView={setDeviceView}
              onTogglePreviewMode={setPreviewMode}
              onSelectElement={handleSelectPreviewElement}
              onDirectUpdate={(updates, target) =>
                handleDirectUpdate(updates, target, true)
              }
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

      {/* Mobile bottom switcher */}
      <div className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white border-t border-slate-200 px-4 py-2 flex gap-2 shadow-lg">
        <button
          type="button"
          onClick={() => setMobileTab('companion')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === 'companion'
              ? 'bg-violet-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          <Wand2 className="w-4 h-4" />
          Guía IA
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            mobileTab === 'preview'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-slate-100 text-slate-700'
          }`}
        >
          <Eye className="w-4 h-4" />
          Ver mi Web
        </button>
      </div>

      <footer className="bg-white border-t border-slate-200/80 py-3 px-6 text-center text-xs text-slate-500">
        <p>Makit · Diseño visual libre moldeado por IA · Guardado automático</p>
      </footer>

      <PrintCatalogModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        branch={activeBranchState}
        fullDomain={fullDomain}
      />

      <GeminiKeyModal
        isOpen={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        onSaved={() => setHasAIKey(hasGeminiApiKey())}
      />
    </div>
  )
}
