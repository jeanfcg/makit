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
import { TopVersionGraph } from './TopVersionGraph'
import { LeftVersionPanel } from './LeftVersionPanel'
import { CenterWizardPanel } from './CenterWizardPanel'
import { RightLivePreview } from './RightLivePreview'
import { PrintCatalogModal } from './PrintCatalogModal'
import { RotateCcw, Sparkles } from 'lucide-react'

const STORAGE_KEY = 'makit_project_state_v2'

function createInitialProjectState(): ProjectState {
  const baseBranch = {
    ...createBranchFromRubro('restaurante', 'moderno'),
    businessName: '',
    slogan: '',
    whatsappNumber: ''
  }
  return {
    version: 2,
    currentStep: 1,
    businessType: null,
    activeBranch: 'principal',
    hasAlternativeBranch: false,
    branches: {
      principal: baseBranch,
      alternativa: null
    },
    domainExtension: '.pe',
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

  // Load saved state from localStorage on mount (SSR-safe)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as ProjectState
        if (parsed && parsed.version === 2 && parsed.branches?.principal) {
          setProject(parsed)
          if (parsed.currentStep === 7 && parsed.isPublished) {
            setPreviewMode('customer')
          } else if (parsed.currentStep === 4) {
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

  // Step 1: Select business type -> adapt all UI, preview, starter catalog & defaults
  const handleSelectBusinessType = (type: BusinessType) => {
    setUndoStack([])
    setRedoStack([])
    setSlugEditedManually(false)
    setProject((prev) => {
      const freshPrincipal = createBranchFromRubro(type, prev.branches.principal.styleTheme)
      const wasUnselected = prev.businessType === null
      const preservedName = wasUnselected && prev.branches.principal.businessName.trim()
      const preservedSlogan = wasUnselected && prev.branches.principal.slogan.trim()
      const preservedWa = wasUnselected && prev.branches.principal.whatsappNumber.trim()

      const mergedPrincipal: BranchSiteState = {
        ...freshPrincipal,
        businessName: preservedName || freshPrincipal.businessName,
        slogan: preservedSlogan || freshPrincipal.slogan,
        heroSubtitle: preservedSlogan || freshPrincipal.heroSubtitle,
        whatsappNumber: preservedWa || freshPrincipal.whatsappNumber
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
    showToast(`✨ Plantilla de ${RUBRO_TEMPLATES[type].shortLabel} lista para editar`)
  }

  const handleRestoreRubroDefaults = () => {
    const type: BusinessType = project.businessType || 'restaurante'
    const fresh = createBranchFromRubro(type, activeBranchState.styleTheme)
    updateActiveBranchState(() => fresh, { recordUndo: true })
    setSlugEditedManually(false)
    showToast(`🔄 Ejemplos de ${RUBRO_TEMPLATES[type].shortLabel} restaurados`)
  }

  // Step 2 & 5: Style selection
  const handleSelectStyleTheme = (themeId: StyleTheme) => {
    updateActiveBranchState((prev) => applyThemeToBranch(prev, themeId), {
      recordUndo: true,
      pulseTarget: 'heroTitle'
    })
    showToast(`🎨 Estilo "${STYLE_THEME_PRESETS[themeId].name}" aplicado`)
  }

  // Step 3: Catalog CRUD
  const handleAddCatalogItem = () => {
    const type: BusinessType = project.businessType || 'restaurante'
    const tpl = RUBRO_TEMPLATES[type]
    const nextIdx = activeBranchState.items.length + 1
    const defaultImg = tpl.galleryOptions[0]?.image || 'illustration:lomo-saltado'

    const newItem: CatalogItem = {
      id: `item-${Date.now().toString(36)}`,
      name: `Nuevo ${tpl.terms.itemSingular} ${nextIdx}`,
      price: 25,
      wholesalePrice: type === 'tienda' ? 20 : null,
      wholesaleLabel: type === 'tienda' ? 'x docena' : '',
      description: `Descripción breve de tu ${tpl.terms.itemSingular}. Edita este texto a tu gusto.`,
      image: defaultImg,
      category: tpl.defaultCategories[0] || 'Clásicos',
      isFeatured: false
    }

    updateActiveBranchState(
      (prev) => ({ ...prev, items: [...prev.items, newItem] }),
      { recordUndo: true }
    )
    showToast(`➕ ${tpl.terms.itemSingular} agregado`)
  }

  const handleUpdateCatalogItem = (index: number, updates: Partial<CatalogItem>) => {
    updateActiveBranchState((prev) => {
      const nextItems = [...prev.items]
      if (nextItems[index]) {
        nextItems[index] = { ...nextItems[index], ...updates }
      }
      return { ...prev, items: nextItems }
    })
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

  // Step 4: Direct manipulation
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
    showToast('⭐ Destacado actualizado (ordenado primero en la vista)')
  }

  // Step 5: Open Alternative (Orange) Branch cloning ALL real data from Principal
  const handleOpenAlternativeBranch = () => {
    if (!project.businessType) {
      const base = createBranchFromRubro('restaurante', 'moderno')
      const altTheme: StyleTheme = 'rustico'
      const altClone = applyThemeToBranch(cloneBranch(base), altTheme)
      setProject((prev) => ({
        ...prev,
        businessType: 'restaurante',
        currentStep: 5,
        hasAlternativeBranch: true,
        activeBranch: 'alternativa',
        branches: {
          principal: base,
          alternativa: altClone
        }
      }))
      showToast('🟠 Rama Naranja creada clonando todos tus datos')
      return
    }

    if (!project.hasAlternativeBranch || !project.branches.alternativa) {
      const principalSnapshot = cloneBranch(project.branches.principal)
      const altDefaultTheme: StyleTheme =
        principalSnapshot.styleTheme === 'rustico' ? 'moderno' : 'rustico'
      const clonedAlt = applyThemeToBranch(principalSnapshot, altDefaultTheme)

      setUndoStack([])
      setRedoStack([])
      setProject((prev) => ({
        ...prev,
        currentStep: 5,
        hasAlternativeBranch: true,
        activeBranch: 'alternativa',
        branches: {
          ...prev.branches,
          alternativa: clonedAlt
        }
      }))
      showToast('🟠 Rama Naranja creada con copia intacta de tus productos, fotos y precios')
    } else {
      setProject((prev) => ({
        ...prev,
        currentStep: 5,
        activeBranch: 'alternativa'
      }))
      showToast('🟠 Estás en la Rama Naranja')
    }
  }

  const handleSyncPrincipalCatalogToAlt = () => {
    if (!project.branches.alternativa) return
    setProject((prev) => ({
      ...prev,
      branches: {
        ...prev.branches,
        alternativa: prev.branches.alternativa
          ? {
              ...prev.branches.alternativa,
              businessName: prev.branches.principal.businessName,
              slogan: prev.branches.principal.slogan,
              whatsappNumber: prev.branches.principal.whatsappNumber,
              items: prev.branches.principal.items.map((i) => ({ ...i }))
            }
          : null
      }
    }))
    showToast('✓ Productos y datos actualizados desde la Rama Principal')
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
        ? '🟠 Viendo Rama Naranja (Alternativa)'
        : '🟣 Viendo Rama Principal'
    )
  }

  const handleGoToStep = (step: StepNumber) => {
    setSelectedElement(null)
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

    if (step === 4) {
      setPreviewMode('edit')
    } else if (step === 7 && project.isPublished) {
      setPreviewMode('customer')
    }
  }

  // Step 7: Final Publish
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
    showToast(`🚀 ¡Web publicada en ${fullDomain}! Modo Cliente activado`)
  }

  const handleCopyCatalogWhatsApp = async (): Promise<boolean> => {
    const text = buildCatalogWhatsAppBroadcast(
      activeBranchState,
      project.businessType,
      fullDomain
    )
    try {
      await navigator.clipboard.writeText(text)
      showToast('📋 Catálogo copiado al portapapeles para WhatsApp')
      return true
    } catch {
      showToast('No se pudo copiar automáticamente al portapapeles')
      return false
    }
  }

  const handleResetDemo = () => {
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
    showToast('🔄 Demo reiniciada para nueva prueba')
  }

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-900 flex flex-col font-sans">
      {/* GLOBAL APP HEADER */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo & Friendly Tagline */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center text-white font-extrabold shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900">
                  Makit · Tu Página Web Fácil
                </span>
                <span className="text-[11px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                  7 Pasos
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Crea y publica la web de tu negocio sin saber programar
              </p>
            </div>
          </div>

          {/* Step Jumper + Discreet Reset Demo */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <span className="text-[10px] font-bold text-slate-500 px-1.5 hidden md:inline">
                Paso:
              </span>
              {([1, 2, 3, 4, 5, 6, 7] as StepNumber[]).map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => handleGoToStep(step)}
                  className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center transition cursor-pointer ${
                    project.currentStep === step
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                  title={`Ir al Paso ${step}`}
                >
                  {step}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-[11px] font-semibold transition cursor-pointer"
              title="Limpiar progreso y reiniciar demo desde cero"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reiniciar demo</span>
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

      {/* MAIN 3-ZONE SYNCHRONIZED WORKSPACE */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* TOP VERSION MAP */}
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
          onOpenAlternativeBranch={handleOpenAlternativeBranch}
        />

        {/* 3 SYNCHRONIZED COLUMNS: Left (25%) | Center (42%) | Right (33%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-3">
            <LeftVersionPanel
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
              onOpenAlternativeBranch={handleOpenAlternativeBranch}
            />
          </div>

          <div className="lg:col-span-5">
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
              onSelectBusinessType={handleSelectBusinessType}
              onRestoreRubroDefaults={handleRestoreRubroDefaults}
              onUpdateBaseFields={(updates) =>
                updateActiveBranchState((prev) => ({ ...prev, ...updates }))
              }
              onSelectStyleTheme={handleSelectStyleTheme}
              onAddCatalogItem={handleAddCatalogItem}
              onUpdateCatalogItem={handleUpdateCatalogItem}
              onDeleteCatalogItem={handleDeleteCatalogItem}
              onMoveCatalogItem={handleMoveCatalogItem}
              onUpdateBranchDirect={(updates, recordUndo = true) =>
                handleDirectUpdate(updates, selectedElement || 'heroTitle', recordUndo)
              }
              onSelectElement={setSelectedElement}
              onTogglePreviewMode={setPreviewMode}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onOpenAlternativeBranch={handleOpenAlternativeBranch}
              onSwitchBranch={handleSwitchBranch}
              onSyncPrincipalCatalogToAlt={handleSyncPrincipalCatalogToAlt}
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
            />
          </div>

          <div className="lg:col-span-4">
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
              onSelectElement={setSelectedElement}
              onDirectUpdate={(updates, target) =>
                handleDirectUpdate(updates, target, true)
              }
              onToggleFeaturedItem={handleToggleFeaturedItem}
              onSwitchBranch={handleSwitchBranch}
              onGoToStep={handleGoToStep}
            />
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200/80 py-3 px-6 text-center text-xs text-slate-500">
        <p>Makit · Creador web para emprendedores peruanos · Guardado automático local</p>
      </footer>

      {/* PRINTABLE CATALOG WITH QR MODAL */}
      <PrintCatalogModal
        isOpen={showPrintModal}
        onClose={() => setShowPrintModal(false)}
        branch={activeBranchState}
        businessType={project.businessType}
        fullDomain={fullDomain}
      />
    </div>
  )
}
