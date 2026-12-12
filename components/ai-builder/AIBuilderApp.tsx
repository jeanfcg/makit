'use client'

import React, { useCallback, useEffect, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  ActiveBranch,
  BranchSiteState,
  BusinessType,
  CatalogItem,
  DeviceViewport,
  PreviewMode,
  ProjectState,
  SelectedElementKey,
  StepNumber,
  StyleTheme
} from './types'
import {
  RUBRO_TEMPLATES,
  STYLE_THEME_PRESETS,
  applyThemeToBranch,
  createBranchFromRubro
} from './rubroConfig'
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

const STORAGE_KEY = 'makit_project_state_v2'

function createInitialProjectState(): ProjectState {
  const baseBranch = {
    ...createBranchFromRubro('restaurante', 'moderno'),
    businessName: '',
    businessConcept: '',
    slogan: '',
    whatsappNumber: '',
    addressOrHours: ''
  }
  return {
    version: 3,
    currentStep: 1,
    businessType: null,
    activeBranch: 'principal',
    hasAlternativeBranch: false,
    branches: {
      principal: baseBranch,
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
    sectionOrder: [...branch.sectionOrder],
    hiddenSections: [...branch.hiddenSections],
    items: branch.items.map((item) => ({ ...item }))
  }
}

function normalizeLoadedBranch(raw: Partial<BranchSiteState>): BranchSiteState {
  const base = createBranchFromRubro('restaurante', raw.styleTheme || 'moderno')
  return {
    ...base,
    ...raw,
    businessConcept: raw.businessConcept ?? '',
    personalityTone: raw.personalityTone ?? 'cercano',
    addressOrHours: raw.addressOrHours ?? '',
    sectionOrder: Array.isArray(raw.sectionOrder) ? [...raw.sectionOrder] : base.sectionOrder,
    hiddenSections: Array.isArray(raw.hiddenSections) ? [...raw.hiddenSections] : [],
    items: Array.isArray(raw.items) ? raw.items.map((i) => ({ ...i })) : base.items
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
  const [mobileTab, setMobileTab] = useState<'companion' | 'preview'>('companion')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  // Real Undo / Redo stacks for active branch edits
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

  // Check Gemini API key presence on mount
  useEffect(() => {
    setHasAIKey(hasGeminiApiKey())
  }, [])

  // Load saved state from localStorage on mount (SSR-safe, migrates v2 -> v3)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ProjectState> & { currentStep?: number }
        if (parsed && parsed.branches?.principal) {
          const rawStep = Number(parsed.currentStep) || 1
          const mappedStep: StepNumber =
            parsed.version === 3
              ? (Math.min(5, Math.max(1, rawStep)) as StepNumber)
              : rawStep <= 1
              ? 1
              : rawStep <= 3
              ? 2
              : rawStep === 4
              ? 3
              : rawStep <= 6
              ? 4
              : 5

          setProject({
            version: 3,
            currentStep: mappedStep,
            businessType: parsed.businessType ?? null,
            activeBranch: parsed.activeBranch === 'alternativa' ? 'alternativa' : 'principal',
            hasAlternativeBranch: Boolean(parsed.hasAlternativeBranch && parsed.branches.alternativa),
            branches: {
              principal: normalizeLoadedBranch(parsed.branches.principal),
              alternativa: parsed.branches.alternativa
                ? normalizeLoadedBranch(parsed.branches.alternativa)
                : null
            },
            domainExtension: parsed.domainExtension === '.pe' ? '.pe' : '.mak-it.app',
            customSlug: parsed.customSlug || 'mi-negocio',
            isPublished: Boolean(parsed.isPublished),
            publishedAt: parsed.publishedAt
          })

          if (mappedStep === 5 && parsed.isPublished) {
            setPreviewMode('customer')
          } else {
            setPreviewMode('edit')
          }
        }
      }
    } catch (err) {
      console.warn('Could not restore saved project state:', err)
    } finally {
      setIsHydrated(true)
    }
  }, [])

  // Auto-save project continuously to localStorage
  useEffect(() => {
    if (!isHydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project))
    } catch (err) {
      console.warn('Could not persist project state:', err)
    }
  }, [project, isHydrated])

  // Notify silent GazeTrackerProvider whenever currentStep changes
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

  // Keyboard shortcuts for Undo/Redo when not typing inside input/textarea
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

  // Step 1: Select business type
  const handleSelectBusinessType = (type: BusinessType) => {
    setUndoStack([])
    setRedoStack([])
    setSlugEditedManually(false)
    setProject((prev) => {
      const freshPrincipal = createBranchFromRubro(type, prev.branches.principal.styleTheme)
      const wasUnselected = prev.businessType === null
      const preservedName = wasUnselected && prev.branches.principal.businessName.trim()
      const preservedConcept = wasUnselected && prev.branches.principal.businessConcept.trim()
      const preservedWa = wasUnselected && prev.branches.principal.whatsappNumber.trim()
      const preservedHours = wasUnselected && prev.branches.principal.addressOrHours.trim()

      const mergedPrincipal: BranchSiteState = {
        ...freshPrincipal,
        businessName: preservedName || freshPrincipal.businessName,
        businessConcept: preservedConcept || '',
        personalityTone: prev.branches.principal.personalityTone || 'cercano',
        whatsappNumber: preservedWa || freshPrincipal.whatsappNumber,
        addressOrHours: preservedHours || '',
        logoDataUrl: prev.branches.principal.logoDataUrl
      }

      return {
        ...prev,
        businessType: type,
        activeBranch: 'principal',
        hasAlternativeBranch: false,
        branches: {
          principal: mergedPrincipal,
          alternativa: null
        },
        customSlug: slugifyBusinessName(mergedPrincipal.businessName),
        isPublished: false
      }
    })
    showToast(`✨ Base de ${RUBRO_TEMPLATES[type].shortLabel} lista`)
  }

  const handleApplyAIGeneratedSite = (
    updates: Partial<BranchSiteState>,
    generatedItems?: CatalogItem[]
  ) => {
    updateActiveBranchState(
      (prev) => ({
        ...prev,
        ...updates,
        items: generatedItems && generatedItems.length > 0 ? generatedItems : prev.items
      }),
      { recordUndo: true, pulseTarget: 'heroTitle' }
    )
  }

  const handleSelectStyleTheme = (themeId: StyleTheme) => {
    updateActiveBranchState((prev) => applyThemeToBranch(prev, themeId), {
      recordUndo: true,
      pulseTarget: 'heroTitle'
    })
    showToast(`🎨 Estilo "${STYLE_THEME_PRESETS[themeId].name}" aplicado`)
  }

  // Catalog CRUD
  const handleAddCatalogItem = (prefill?: Partial<CatalogItem>) => {
    const type: BusinessType = project.businessType || 'restaurante'
    const tpl = RUBRO_TEMPLATES[type]
    const nextIdx = activeBranchState.items.length + 1
    const defaultImg = tpl.galleryOptions[0]?.image || 'illustration:lomo-saltado'

    const newItem: CatalogItem = {
      id: `item-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: prefill?.name || `Nuevo ${tpl.terms.itemSingular} ${nextIdx}`,
      price: prefill?.price ?? 25,
      wholesalePrice: type === 'tienda' ? 20 : null,
      wholesaleLabel: type === 'tienda' ? 'x docena' : '',
      description:
        prefill?.description ||
        `Descripción breve de tu ${tpl.terms.itemSingular}.`,
      image: prefill?.image || defaultImg,
      category: prefill?.category || tpl.defaultCategories[0] || 'Clásicos',
      isFeatured: Boolean(prefill?.isFeatured)
    }

    updateActiveBranchState(
      (prev) => ({ ...prev, items: [...prev.items, newItem] }),
      { recordUndo: true, pulseTarget: `item:${newItem.id}` }
    )
    showToast(`➕ ${tpl.terms.itemSingular} agregado`)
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
    showToast('🗑️ Ítem quitado del catálogo')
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

  const handleToggleFeaturedItem = (itemId: string) => {
    const type: BusinessType = project.businessType || 'restaurante'
    const tpl = RUBRO_TEMPLATES[type]
    updateActiveBranchState(
      (prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                isFeatured: !item.isFeatured,
                badge: !item.isFeatured ? tpl.terms.featuredBadge : undefined
              }
            : item
        )
      }),
      { recordUndo: true, pulseTarget: `item:${itemId}` }
    )
    showToast('⭐ Destacado actualizado')
  }

  // Selecting directly on the right preview syncs to Step 3 (Edición Directa + Guía IA)
  const handleSelectPreviewElement = (el: SelectedElementKey | null) => {
    setSelectedElement(el)
    if (el !== null && project.currentStep < 3) {
      setProject((prev) => ({
        ...prev,
        businessType: prev.businessType || 'restaurante',
        currentStep: 3
      }))
    }
  }

  // Version Tree Branching
  const handleOpenAlternativeBranch = (
    customUpdates?: Partial<BranchSiteState>,
    reason?: string
  ) => {
    const principalSnapshot = cloneBranch(project.branches.principal)
    const fallbackTheme: StyleTheme =
      principalSnapshot.styleTheme === 'rustico' ? 'moderno' : 'rustico'
    const baseAlt = applyThemeToBranch(
      principalSnapshot,
      customUpdates?.styleTheme || fallbackTheme
    )

    const mergedAlt: BranchSiteState = {
      ...baseAlt,
      ...customUpdates,
      items: principalSnapshot.items.map((i) => ({ ...i }))
    }

    setUndoStack([])
    setRedoStack([])
    setProject((prev) => ({
      ...prev,
      businessType: prev.businessType || 'restaurante',
      currentStep: 4,
      hasAlternativeBranch: true,
      activeBranch: 'alternativa',
      branches: {
        ...prev.branches,
        alternativa: mergedAlt
      }
    }))
    showToast(reason ? '🌿 Rama Alternativa creada con IA' : '🌿 Rama Alternativa abierta en el árbol')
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
      handleOpenAlternativeBranch()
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
    setProject((prev) => {
      if (prev.businessType === null && step > 1) {
        const defaults = createBranchFromRubro('restaurante', prev.branches.principal.styleTheme)
        const updatedPrincipal: BranchSiteState = {
          ...prev.branches.principal,
          businessName: prev.branches.principal.businessName.trim() || defaults.businessName,
          slogan: prev.branches.principal.slogan.trim() || defaults.slogan,
          heroSubtitle: prev.branches.principal.heroSubtitle.trim() || defaults.heroSubtitle,
          whatsappNumber: prev.branches.principal.whatsappNumber.trim() || defaults.whatsappNumber
        }
        return {
          ...prev,
          businessType: 'restaurante',
          currentStep: step,
          customSlug: slugifyBusinessName(updatedPrincipal.businessName),
          branches: {
            ...prev.branches,
            principal: updatedPrincipal
          }
        }
      }
      return {
        ...prev,
        currentStep: step
      }
    })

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
        // ignore confetti failures
      }
    }
    showToast(`🚀 ¡Web lista en ${fullDomain}!`)
  }

  const handleCopyCatalogWhatsApp = async (): Promise<boolean> => {
    const text = buildCatalogWhatsAppBroadcast(
      activeBranchState,
      project.businessType,
      fullDomain
    )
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
      '¿Seguro que deseas empezar un negocio nuevo? Se limpiará el avance actual de este navegador.'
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
    showToast('✨ Listo para empezar un nuevo negocio')
  }

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-900 flex flex-col font-sans pb-16 lg:pb-0">
      {/* CLEAN GLOBAL HEADER (No redundant step selector!) */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center text-white font-extrabold shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900">
                  Makit · Tu Página Web Fácil
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">
                Diseña y publica tu negocio con ayuda de la IA, sin prompts ni código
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
              title="Empezar un negocio nuevo desde cero"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nuevo negocio</span>
            </button>
          </div>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-50 animate-fadeIn">
          <div className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {toastMessage}
          </div>
        </div>
      )}

      {/* MAIN WORKSPACE: TOP VERSION TREE + 2 SYNCHRONIZED COLUMNS */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* TOP-ONLY VERSION CONTROL TREE */}
        <TopVersionGraph
          currentStep={project.currentStep}
          businessType={project.businessType}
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

        {/* 2-COLUMN WORKSPACE: Left Guided AI Companion (5/12) | Right Live Preview (7/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div
            className={`lg:col-span-5 ${
              mobileTab === 'companion' ? 'block' : 'hidden lg:block'
            }`}
          >
            <CenterWizardPanel
              currentStep={project.currentStep}
              businessType={project.businessType}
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
              onSelectBusinessType={handleSelectBusinessType}
              onUpdateBaseFields={(updates) =>
                updateActiveBranchState((prev) => ({ ...prev, ...updates }))
              }
              onApplyAIGeneratedSite={handleApplyAIGeneratedSite}
              onSelectStyleTheme={handleSelectStyleTheme}
              onAddCatalogItem={handleAddCatalogItem}
              onUpdateCatalogItem={handleUpdateCatalogItem}
              onDeleteCatalogItem={handleDeleteCatalogItem}
              onMoveCatalogItem={handleMoveCatalogItem}
              onUpdateBranchDirect={(updates, recordUndo = true) =>
                handleDirectUpdate(updates, selectedElement || 'heroTitle', recordUndo)
              }
              onSelectElement={handleSelectPreviewElement}
              onTogglePreviewMode={setPreviewMode}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onOpenAlternativeBranchWithAI={handleOpenAlternativeBranch}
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
            />
          </div>

          <div
            className={`lg:col-span-7 ${
              mobileTab === 'preview' ? 'block' : 'hidden lg:block'
            }`}
          >
            <RightLivePreview
              currentStep={project.currentStep}
              businessType={project.businessType}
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
              onSetDeviceView={setDeviceView}
              onTogglePreviewMode={setPreviewMode}
              onSelectElement={handleSelectPreviewElement}
              onDirectUpdate={(updates, target) =>
                handleDirectUpdate(updates, target, true)
              }
              onToggleFeaturedItem={handleToggleFeaturedItem}
              onSwitchBranch={handleSwitchBranch}
              onOpenKeyModal={() => setShowKeyModal(true)}
              onShowToast={showToast}
            />
          </div>
        </div>
      </main>

      {/* MOBILE BOTTOM SWITCHER (For merchants editing from their phone) */}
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
          Asistente IA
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
          Ver mi Web en vivo
        </button>
      </div>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200/80 py-3 px-6 text-center text-xs text-slate-500">
        <p>Makit · Creador web guiado por IA para pequeños comerciantes · Guardado automático</p>
      </footer>

      {/* PRINTABLE CATALOG WITH QR MODAL */}
      <PrintCatalogModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        branch={activeBranchState}
        businessType={project.businessType}
        fullDomain={fullDomain}
      />

      {/* GEMINI API KEY MODAL */}
      <GeminiKeyModal
        isOpen={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        onSaved={() => setHasAIKey(hasGeminiApiKey())}
      />
    </div>
  )
}
