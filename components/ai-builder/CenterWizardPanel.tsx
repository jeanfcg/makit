'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ActiveBranch,
  BranchSiteState,
  CardRadius,
  CardStyle,
  CatalogItem,
  CatalogLayout,
  FontStyle,
  HeroLayout,
  PreviewMode,
  SectionKey,
  SelectedElementKey,
  StepNumber
} from './types'
import {
  CURATED_COLORS,
  DEFAULT_PAYMENT_OPTIONS,
  GALLERY_ICONS,
  INSPIRATION_CHIPS,
  PERSONALITY_VIBES
} from './rubroConfig'
import { CatalogIllustration } from './CatalogIllustration'
import { PriceCalculator } from './PriceCalculator'
import {
  computeDynamicAudit,
  formatPEN,
  resizeImageFileToDataUrl,
  sanitizeWhatsappDigits
} from './utils'
import {
  GeminiNotConfiguredError,
  analyzeProductImageWithAI,
  compareBranchesWithAI,
  completeMissingAuditWithAI,
  generateAlternativeBranchWithAI,
  generateElementSuggestionsWithAI,
  generateWhatsAppLaunchMessageWithAI,
  improveAllCatalogItemsWithAI,
  improveProductWithAI,
  moldElementOrStyleWithAI,
  moldInitialSiteWithAI,
  suggestBusinessNamesWithAI,
  suggestMoreCatalogItemsWithAI
} from '@/lib/geminiService'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  Copy,
  GitBranch,
  Globe,
  ImagePlus,
  KeyRound,
  Lightbulb,
  Loader2,
  MapPin,
  MousePointerClick,
  Palette,
  Plus,
  Printer,
  Redo2,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Upload,
  Wand2
} from 'lucide-react'

interface CenterWizardPanelProps {
  currentStep: StepNumber
  activeBranch: ActiveBranch
  hasAlternativeBranch: boolean
  activeBranchState: BranchSiteState
  principalBranch: BranchSiteState
  alternativeBranch: BranchSiteState | null
  previewMode: PreviewMode
  selectedElement: SelectedElementKey | null
  compareLayout: 'split' | 'single'
  domainExtension: '.pe' | '.mak-it.app'
  customSlug: string
  fullDomain: string
  isPublished: boolean
  canUndo: boolean
  canRedo: boolean
  undoCount: number
  redoCount: number
  hasAIKey: boolean
  onOpenKeyModal: () => void
  onUpdateBaseFields: (updates: Partial<BranchSiteState>) => void
  onReplaceActiveBranch: (nextBranch: BranchSiteState, pulseTarget?: SelectedElementKey) => void
  onAddCatalogItem: (prefill?: Partial<CatalogItem>) => void
  onUpdateCatalogItem: (index: number, updates: Partial<CatalogItem>, recordUndo?: boolean) => void
  onDeleteCatalogItem: (index: number) => void
  onMoveCatalogItem: (index: number, direction: 'up' | 'down') => void
  onUpdateBranchDirect: (updates: Partial<BranchSiteState>, recordUndo?: boolean) => void
  onUpdateDesignDirect: (updates: Partial<BranchSiteState['design']>, recordUndo?: boolean) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onTogglePreviewMode: (mode: PreviewMode) => void
  onUndo: () => void
  onRedo: () => void
  onOpenAlternativeBranch: (customBranch?: BranchSiteState, reason?: string) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onPromoteAlternativeToPrincipal: () => void
  onSetCompareLayout: (layout: 'split' | 'single') => void
  onSetDomainExtension: (ext: '.pe' | '.mak-it.app') => void
  onSetCustomSlug: (slug: string) => void
  onPublishWeb: () => void
  onCopyCatalogWhatsApp: () => Promise<boolean>
  onOpenPrintModal: () => void
  onGoToStep: (step: StepNumber) => void
  onShowToast: (msg: string) => void
  onSetAIBuilding: (busy: boolean) => void
}

export const CenterWizardPanel: React.FC<CenterWizardPanelProps> = ({
  currentStep,
  activeBranch,
  hasAlternativeBranch,
  activeBranchState,
  principalBranch,
  alternativeBranch,
  selectedElement,
  compareLayout,
  domainExtension,
  customSlug,
  fullDomain,
  isPublished,
  canUndo,
  canRedo,
  undoCount,
  redoCount,
  hasAIKey,
  onOpenKeyModal,
  onUpdateBaseFields,
  onReplaceActiveBranch,
  onAddCatalogItem,
  onUpdateCatalogItem,
  onDeleteCatalogItem,
  onMoveCatalogItem,
  onUpdateBranchDirect,
  onUpdateDesignDirect,
  onSelectElement,
  onUndo,
  onRedo,
  onOpenAlternativeBranch,
  onSwitchBranch,
  onPromoteAlternativeToPrincipal,
  onSetCompareLayout,
  onSetDomainExtension,
  onSetCustomSlug,
  onPublishWeb,
  onCopyCatalogWhatsApp,
  onOpenPrintModal,
  onGoToStep,
  onShowToast,
  onSetAIBuilding
}) => {
  const [activeItemIndex, setActiveItemIndex] = useState(0)
  const [showWholesaleFields, setShowWholesaleFields] = useState(false)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false)
  const [copiedBroadcast, setCopiedBroadcast] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  // AI loading & result states
  const [aiBusyLabel, setAiBusyLabel] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [nameSuggestions, setNameSuggestions] = useState<string[]>([])
  const [elementAISuggestions, setElementAISuggestions] = useState<string[]>([])
  const [catalogAISuggestions, setCatalogAISuggestions] = useState<
    { name: string; price: number; description: string; category: string; emoji: string }[]
  >([])
  const [branchAIReason, setBranchAIReason] = useState<string | null>(null)
  const [compareVerdict, setCompareVerdict] = useState<{
    recommended: 'principal' | 'alternativa'
    headline: string
    reason: string
  } | null>(null)
  const [aiLaunchMessage, setAiLaunchMessage] = useState<string | null>(null)

  const [directDraft, setDirectDraft] = useState<string>('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const heroPhotoInputRef = useRef<HTMLInputElement | null>(null)
  const storyPhotoInputRef = useRef<HTMLInputElement | null>(null)

  const items = activeBranchState.items
  const safeIndex = Math.min(activeItemIndex, Math.max(0, items.length - 1))
  const currentItem = items[safeIndex]

  // Keep activeItemIndex synced when clicking an item or adding one
  useEffect(() => {
    if (selectedElement && selectedElement.startsWith('item:')) {
      const id = selectedElement.replace('item:', '')
      const idx = items.findIndex((i) => i.id === id)
      if (idx >= 0) setActiveItemIndex(idx)
    }
  }, [selectedElement, items])

  useEffect(() => {
    setElementAISuggestions([])
    if (selectedElement === 'brand') {
      setDirectDraft(activeBranchState.businessName)
    } else if (selectedElement === 'promoBanner') {
      setDirectDraft(activeBranchState.promoText)
    } else if (selectedElement === 'heroBadge') {
      setDirectDraft(activeBranchState.heroBadge)
    } else if (selectedElement === 'heroTitle') {
      setDirectDraft(activeBranchState.heroTitle)
    } else if (selectedElement === 'heroSubtitle') {
      setDirectDraft(activeBranchState.heroSubtitle)
    } else if (selectedElement === 'ctaButton') {
      setDirectDraft(activeBranchState.buttonText)
    } else if (selectedElement === 'catalogSection') {
      setDirectDraft(activeBranchState.catalogTitle)
    }
  }, [
    selectedElement,
    activeBranchState.businessName,
    activeBranchState.promoText,
    activeBranchState.heroBadge,
    activeBranchState.heroTitle,
    activeBranchState.heroSubtitle,
    activeBranchState.buttonText,
    activeBranchState.catalogTitle
  ])

  const selectedCatalogItemIndex =
    selectedElement && selectedElement.startsWith('item:')
      ? items.findIndex((i) => i.id === selectedElement.replace('item:', ''))
      : -1
  const selectedCatalogItem =
    selectedCatalogItemIndex >= 0 ? items[selectedCatalogItemIndex] : null

  const runAIAction = async (
    label: string,
    task: () => Promise<void>,
    showCanvasOverlay = false
  ) => {
    setAiError(null)
    setAiBusyLabel(label)
    if (showCanvasOverlay) onSetAIBuilding(true)
    try {
      await task()
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        setAiError(err instanceof Error ? err.message : 'Ocurrió un problema con la IA.')
      }
    } finally {
      setAiBusyLabel(null)
      if (showCanvasOverlay) onSetAIBuilding(false)
    }
  }

  // --- REAL GEMINI ACTIONS WITH TOOL CALLING ---

  const handleMoldInitialSite = () => {
    runAIAction(
      'Moldeando paleta, diseño y estructura con herramientas de IA...',
      async () => {
        const res = await moldInitialSiteWithAI(activeBranchState)
        onReplaceActiveBranch(res.branch, 'heroTitle')
        onShowToast('✨ Página moldeada con IA · Ahora agrega tus productos')
        onGoToStep(2)
      },
      true
    )
  }

  const handleSuggestNames = () => {
    runAIAction('Pensando nombres memorables para tu negocio...', async () => {
      const names = await suggestBusinessNamesWithAI({
        businessConcept: activeBranchState.businessConcept,
        personalityMood: activeBranchState.personalityMood
      })
      setNameSuggestions(names)
    })
  }

  const handleMoldElementOrPage = (
    target: SelectedElementKey | 'wholePage',
    intent: string
  ) => {
    runAIAction(
      `Aplicando herramientas de IA: "${intent}"...`,
      async () => {
        const res = await moldElementOrStyleWithAI({
          branch: activeBranchState,
          element: target,
          intent
        })
        onReplaceActiveBranch(
          res.branch,
          target === 'wholePage' ? 'heroTitle' : target
        )
        onShowToast(
          res.appliedLabels.length > 0
            ? `✨ IA actualizó: ${res.appliedLabels.join(', ')}`
            : '✨ Diseño actualizado con IA'
        )
      },
      target === 'wholePage'
    )
  }

  const handleGenerateElementSuggestions = (intent: string) => {
    if (!selectedElement) return
    runAIAction(`Generando 3 opciones con tono "${intent}"...`, async () => {
      const options = await generateElementSuggestionsWithAI({
        element: selectedElement,
        intent,
        branch: activeBranchState
      })
      setElementAISuggestions(options)
    })
  }

  const handleImproveItemWithAI = (index: number, item: CatalogItem, intent: string) => {
    runAIAction('Mejorando texto de tu producto con IA...', async () => {
      const improved = await improveProductWithAI({
        item,
        intent,
        branch: activeBranchState
      })
      onUpdateCatalogItem(
        index,
        {
          name: improved.name || item.name,
          description: improved.description || item.description,
          badge: improved.badge ? improved.badge : item.badge
        },
        true
      )
      onShowToast('✨ Ítem mejorado con IA')
    })
  }

  const handleImproveAllItemsWithAI = () => {
    runAIAction('Puliendo descripciones de todo tu catálogo...', async () => {
      const updates = await improveAllCatalogItemsWithAI(activeBranchState)
      if (updates.length > 0) {
        const nextItems = activeBranchState.items.map((it) => {
          const found = updates.find((u) => u.id === it.id)
          return found ? { ...it, description: found.description } : it
        })
        onUpdateBranchDirect({ items: nextItems }, true)
        onShowToast('✨ Todo tu catálogo fue mejorado con IA')
      }
    })
  }

  const handleAnalyzePhotoWithAI = (index: number, imageDataUrl: string) => {
    if (!imageDataUrl.startsWith('data:image/')) return
    runAIAction('Observando tu foto con IA para redactar los datos...', async () => {
      const detected = await analyzeProductImageWithAI({
        imageDataUrl,
        branch: activeBranchState
      })
      const nextCats = activeBranchState.categories.includes(detected.category)
        ? activeBranchState.categories
        : [...activeBranchState.categories, detected.category]
      onUpdateBranchDirect({ categories: nextCats }, false)
      onUpdateCatalogItem(
        index,
        {
          name: detected.name,
          description: detected.description,
          category: detected.category,
          price: Math.max(1, Number(detected.suggestedPrice) || 25)
        },
        true
      )
      onShowToast('📸 ¡Foto analizada! Nombre, precio y descripción completados')
    })
  }

  const handleSuggestMoreItems = () => {
    runAIAction('Buscando ideas opcionales para inspirarte...', async () => {
      const ideas = await suggestMoreCatalogItemsWithAI(activeBranchState)
      setCatalogAISuggestions(ideas)
    })
  }

  const handleCreateAlternativeWithAI = (direction: string) => {
    runAIAction(
      'Creando Rama Alternativa con las herramientas de diseño IA...',
      async () => {
        const alt = await generateAlternativeBranchWithAI({
          principalBranch,
          direction
        })
        setBranchAIReason(alt.reason)
        setCompareVerdict(null)
        onOpenAlternativeBranch(alt.branch, alt.reason)
      },
      true
    )
  }

  const handleCompareBranchesWithAI = () => {
    if (!alternativeBranch) return
    runAIAction('Analizando ambas versiones con Gemini IA...', async () => {
      const verdict = await compareBranchesWithAI({
        principalBranch,
        alternativeBranch
      })
      setCompareVerdict(verdict)
    })
  }

  const handleAutoCompleteAudit = () => {
    runAIAction('Completando textos faltantes con IA...', async () => {
      const fixed = await completeMissingAuditWithAI(activeBranchState)
      const updatedItems = activeBranchState.items.map((item) => {
        const found = fixed.itemDescriptions?.find((d) => d.id === item.id)
        return found && !item.description.trim()
          ? { ...item, description: found.description }
          : item
      })
      onUpdateBranchDirect(
        {
          heroSubtitle:
            activeBranchState.heroSubtitle.trim() || fixed.heroSubtitle || '',
          items: updatedItems
        },
        true
      )
      onShowToast('✨ Faltantes completados con IA')
    })
  }

  const handleGenerateWhatsAppLaunch = () => {
    runAIAction('Redactando mensaje de lanzamiento...', async () => {
      const msg = await generateWhatsAppLaunchMessageWithAI({
        branch: activeBranchState,
        fullDomain
      })
      setAiLaunchMessage(msg)
    })
  }

  const handleLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !currentItem) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 640, 0.78)
      onUpdateCatalogItem(safeIndex, { image: dataUrl }, true)
      setShowGalleryPicker(false)
      if (hasAIKey) {
        handleAnalyzePhotoWithAI(safeIndex, dataUrl)
      }
    } catch (err) {
      console.error('Upload error:', err)
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleSingleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'heroImageDataUrl' | 'storyImageDataUrl'
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, field === 'logoDataUrl' ? 280 : 720, 0.8)
      onUpdateBranchDirect({ [field]: dataUrl }, true)
      onShowToast('✓ Imagen actualizada en vivo')
    } catch (err) {
      console.error('Image upload error:', err)
    } finally {
      e.target.value = ''
    }
  }

  const commitDirectDraft = () => {
    if (!selectedElement) return
    if (selectedElement === 'brand' && directDraft !== activeBranchState.businessName) {
      onUpdateBranchDirect({ businessName: directDraft }, true)
    } else if (selectedElement === 'promoBanner' && directDraft !== activeBranchState.promoText) {
      onUpdateBranchDirect({ promoText: directDraft }, true)
    } else if (selectedElement === 'heroBadge' && directDraft !== activeBranchState.heroBadge) {
      onUpdateBranchDirect({ heroBadge: directDraft }, true)
    } else if (selectedElement === 'heroTitle' && directDraft !== activeBranchState.heroTitle) {
      onUpdateBranchDirect({ heroTitle: directDraft }, true)
    } else if (
      selectedElement === 'heroSubtitle' &&
      directDraft !== activeBranchState.heroSubtitle
    ) {
      onUpdateBranchDirect({ heroSubtitle: directDraft }, true)
    } else if (selectedElement === 'ctaButton' && directDraft !== activeBranchState.buttonText) {
      onUpdateBranchDirect({ buttonText: directDraft }, true)
    } else if (
      selectedElement === 'catalogSection' &&
      directDraft !== activeBranchState.catalogTitle
    ) {
      onUpdateBranchDirect({ catalogTitle: directDraft }, true)
    }
  }

  const handleToggleSectionVisibility = (sec: SectionKey) => {
    const isHidden = activeBranchState.hiddenSections.includes(sec)
    const nextHidden = isHidden
      ? activeBranchState.hiddenSections.filter((s) => s !== sec)
      : [...activeBranchState.hiddenSections, sec]
    onUpdateBranchDirect({ hiddenSections: nextHidden }, true)
  }

  const handleMoveSection = (sec: SectionKey, dir: 'up' | 'down') => {
    const order = [...activeBranchState.sectionOrder]
    const idx = order.indexOf(sec)
    if (idx === -1) return
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= order.length) return
    const [moved] = order.splice(idx, 1)
    order.splice(targetIdx, 0, moved)
    onUpdateBranchDirect({ sectionOrder: order }, true)
  }

  const auditChecks = computeDynamicAudit(activeBranchState)
  const hasAutoFixableAudit = auditChecks.some((c) => !c.ok && c.canAutoFixWithAI)
  const slugBase = customSlug || 'mi-negocio'
  const domainPe = `${slugBase}.pe`
  const domainFree = `${slugBase}.mak-it.app`
  const d = activeBranchState.design

  return (
    <div
      data-gaze-zone="center"
      className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between h-full"
    >
      <div className="space-y-5">
        {/* COMPANION HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900">Guía Creativa IA</span>
                <button
                  type="button"
                  onClick={onOpenKeyModal}
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border transition cursor-pointer ${
                    hasAIKey
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  {hasAIKey ? 'Gemini Activo' : 'Conectar Gemini'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                La IA moldea el diseño por ti mientras tú armas y tocas tu web en vivo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
              title="Deshacer (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Deshacer</span>
              {undoCount > 0 && <span className="text-[10px] opacity-70">({undoCount})</span>}
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
              title="Rehacer (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
              {redoCount > 0 && <span className="text-[10px] opacity-70">({redoCount})</span>}
            </button>
          </div>
        </div>

        {/* AI Busy / Error Feedback */}
        {aiBusyLabel && (
          <div className="p-3 rounded-xl bg-violet-50 border border-violet-200 text-violet-900 text-xs font-bold flex items-center gap-2.5 animate-fadeIn">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600 shrink-0" />
            <span>{aiBusyLabel}</span>
          </div>
        )}

        {aiError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-start justify-between gap-2 animate-fadeIn">
            <span>{aiError}</span>
            <button
              type="button"
              onClick={() => setAiError(null)}
              className="font-bold text-rose-700 hover:underline shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* ============================================================
            STAGE 1: IDEA E IDENTIDAD (SIN RUBROS FIJOS NI MENÚ PRECANSADO)
           ============================================================ */}
        {currentStep === 1 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-50/90 to-indigo-50/60 border border-violet-200/80 space-y-1.5">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                ¡Hola! Cuéntame sobre tu negocio
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                No hay plantillas cerradas ni listas prearmadas: dime qué ofreces y la IA moldeará colores, estructura y textos a tu medida. Luego tú agregas tus propios {activeBranchState.itemPlural}.
              </p>
            </div>

            {!hasAIKey && (
              <div className="p-3.5 rounded-2xl border border-amber-300 bg-amber-50/80 flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-xs text-amber-950">
                  <strong>Paso previo rápido:</strong> conecta tu clave de Gemini para que la IA pueda moldear tu web desde aquí.
                </div>
                <button
                  type="button"
                  onClick={onOpenKeyModal}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Conectar Gemini ahora
                </button>
              </div>
            )}

            {/* Open Question 1: What do you offer? */}
            <div className="space-y-2.5">
              <label className="block text-sm font-extrabold text-slate-900">
                1. ¿Qué vas a vender o qué servicio ofreces?
              </label>
              <input
                type="text"
                value={activeBranchState.businessConcept}
                onChange={(e) => onUpdateBaseFields({ businessConcept: e.target.value })}
                placeholder="Ej: Tortas artesanales, Barbería moderna, Ropa deportiva, Consultorio..."
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <div className="flex flex-wrap gap-1.5">
                {INSPIRATION_CHIPS.map((idea) => {
                  const active = activeBranchState.businessConcept === idea
                  return (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => onUpdateBaseFields({ businessConcept: idea })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-violet-600 text-white border-violet-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-violet-300 hover:text-slate-900'
                      }`}
                    >
                      {idea}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Open Question 2: Vibe / Personality */}
            <div className="space-y-2">
              <span className="block text-sm font-extrabold text-slate-900">
                2. ¿Qué sensación quieres transmitir?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {PERSONALITY_VIBES.map((vibe) => {
                  const isSel = activeBranchState.personalityMood === vibe.id
                  return (
                    <button
                      key={vibe.id}
                      type="button"
                      onClick={() => onUpdateBaseFields({ personalityMood: vibe.id })}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                        isSel
                          ? 'border-violet-600 bg-violet-50/70 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
                        <span>{vibe.emoji}</span>
                        <span>{vibe.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{vibe.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Open Question 3: Name, AI Name Ideas, WhatsApp, Hours & Logo */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Nombre de tu negocio
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={handleSuggestNames}
                      className="text-[11px] font-bold text-violet-700 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Sugerir ideas
                    </button>
                  </div>
                  <input
                    type="text"
                    value={activeBranchState.businessName}
                    onChange={(e) => onUpdateBaseFields({ businessName: e.target.value })}
                    placeholder="Ej: Dulce Encanto, Barbería Leo..."
                    className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    WhatsApp para pedidos o citas
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-violet-500">
                    <span className="px-2.5 py-2 bg-emerald-50 text-emerald-800 font-extrabold text-xs border-r border-slate-200 select-none">
                      🇵🇪 +51
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      value={activeBranchState.whatsappNumber}
                      onChange={(e) =>
                        onUpdateBaseFields({
                          whatsappNumber: sanitizeWhatsappDigits(e.target.value)
                        })
                      }
                      placeholder="987654321"
                      className="w-full px-3 py-2 text-xs sm:text-sm font-bold text-slate-800 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {nameSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 animate-fadeIn">
                  <span className="text-[11px] font-bold text-violet-900">Ideas IA:</span>
                  {nameSuggestions.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        onUpdateBaseFields({ businessName: n })
                        setNameSuggestions([])
                      }}
                      className="px-2.5 py-1 rounded-full bg-violet-100 hover:bg-violet-200 text-violet-900 text-xs font-bold cursor-pointer"
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={activeBranchState.addressOrHours}
                  onChange={(e) => onUpdateBaseFields({ addressOrHours: e.target.value })}
                  placeholder="Opcional: Horario o zona (Ej: Lun–Sáb 9am–8pm · Delivery)"
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleSingleImageUpload(e, 'logoDataUrl')}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {activeBranchState.logoDataUrl ? 'Cambiar logo' : 'Subir logo (opc.)'}
                </button>
              </div>
            </div>

            {/* AI Tool-Calling Entry CTA */}
            <button
              type="button"
              disabled={Boolean(aiBusyLabel)}
              onClick={handleMoldInitialSite}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Moldear mi página web con IA
            </button>
          </div>
        )}

        {/* ============================================================
            STAGE 2: TUS PRODUCTOS (CONSTRUCCIÓN PROPIA DEL USUARIO)
           ============================================================ */}
        {currentStep === 2 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Arma tu lista de {activeBranchState.itemPlural}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Agrega tus {activeBranchState.itemPlural} reales. Si subes una foto, la IA puede redactar el nombre y descripción por ti.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {items.length >= 2 && (
                  <button
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={handleImproveAllItemsWithAI}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                    Pulir textos
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onAddCatalogItem()
                    setActiveItemIndex(items.length)
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold shadow-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar {activeBranchState.itemSingular}
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 text-center space-y-3 bg-slate-50/80">
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-slate-800">
                    Tu catálogo empieza limpio, listo para tus propios {activeBranchState.itemPlural}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Crea uno desde cero o sube una foto de lo que vendes para que la IA te ayude a describirlo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onAddCatalogItem()
                      setActiveItemIndex(0)
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Crear mi primer {activeBranchState.itemSingular}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={handleSuggestMoreItems}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-violet-800 text-xs font-bold cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-violet-600" />
                    Pedir ideas de ejemplo a la IA
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {items.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveItemIndex(idx)}
                      className={`p-2 rounded-xl border text-left transition flex items-center gap-2 cursor-pointer ${
                        safeIndex === idx
                          ? 'bg-violet-50 border-violet-500 ring-2 ring-violet-200 shadow-2xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <CatalogIllustration
                        image={item.image}
                        alt={item.name}
                        className="w-9 h-9 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                          {item.isFeatured && (
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500 shrink-0" />
                          )}
                          <span className="truncate">{item.name || 'Sin nombre'}</span>
                        </div>
                        <div className="text-[11px] font-bold text-violet-700">
                          {formatPEN(item.price)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {currentItem && (
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <span className="text-xs font-extrabold text-slate-800">
                        Editando: {currentItem.name || `Nuevo ${activeBranchState.itemSingular}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={safeIndex === 0}
                          onClick={() => {
                            onMoveCatalogItem(safeIndex, 'up')
                            setActiveItemIndex(Math.max(0, safeIndex - 1))
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                          title="Mover antes"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={safeIndex === items.length - 1}
                          onClick={() => {
                            onMoveCatalogItem(safeIndex, 'down')
                            setActiveItemIndex(Math.min(items.length - 1, safeIndex + 1))
                          }}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                          title="Mover después"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteCatalogItem(safeIndex)
                            setActiveItemIndex(Math.max(0, safeIndex - 1))
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer ml-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Quitar
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      <div className="sm:col-span-8 space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nombre del {activeBranchState.itemSingular}
                          </label>
                          <input
                            type="text"
                            value={currentItem.name}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { name: e.target.value })
                            }
                            placeholder={`Ej: Torta de chocolate, Corte clásico...`}
                            className="w-full text-xs sm:text-sm font-semibold px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Precio unitario
                            </label>
                            <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-violet-400">
                              <span className="px-2.5 py-2 bg-slate-100 text-slate-700 font-extrabold text-xs border-r border-slate-200 select-none">
                                S/.
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={currentItem.price || ''}
                                onChange={(e) =>
                                  onUpdateCatalogItem(safeIndex, {
                                    price: Math.max(0, parseFloat(e.target.value) || 0)
                                  })
                                }
                                placeholder="0.00"
                                className="w-full px-2.5 py-2 text-xs sm:text-sm font-bold text-slate-900 focus:outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Categoría
                            </label>
                            <select
                              value={
                                activeBranchState.categories.includes(currentItem.category)
                                  ? currentItem.category
                                  : '__new__'
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__new__') {
                                  onUpdateCatalogItem(safeIndex, { category: e.target.value })
                                } else {
                                  setNewCategoryName('')
                                  onUpdateCatalogItem(safeIndex, { category: 'Nueva' })
                                }
                              }}
                              className="w-full text-xs font-semibold px-2.5 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                            >
                              {activeBranchState.categories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                              <option value="__new__">+ Crear categoría...</option>
                            </select>
                            {!activeBranchState.categories.includes(currentItem.category) && (
                              <div className="flex gap-1 mt-1.5">
                                <input
                                  type="text"
                                  value={newCategoryName || currentItem.category}
                                  onChange={(e) => {
                                    setNewCategoryName(e.target.value)
                                    onUpdateCatalogItem(safeIndex, { category: e.target.value })
                                  }}
                                  placeholder="Nombre de categoría"
                                  className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const cat = (newCategoryName || currentItem.category).trim()
                                    if (cat && !activeBranchState.categories.includes(cat)) {
                                      onUpdateBranchDirect({
                                        categories: [...activeBranchState.categories, cat]
                                      })
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg bg-violet-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  OK
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <label className="text-xs font-bold text-slate-700">
                              Descripción breve
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: '✨ Redactar con IA', intent: 'Descripción atractiva y clara para vender' },
                                { label: '🔥 Resaltar oferta', intent: 'Enfocar en valor, calidad y compra inmediata' },
                                { label: '✂️ Más corta', intent: 'Muy breve, máximo 12 palabras' }
                              ].map((chip) => (
                                <button
                                  key={chip.label}
                                  type="button"
                                  disabled={Boolean(aiBusyLabel)}
                                  onClick={() =>
                                    handleImproveItemWithAI(safeIndex, currentItem, chip.intent)
                                  }
                                  className="px-2 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-[11px] font-bold transition cursor-pointer"
                                >
                                  {chip.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={currentItem.description}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { description: e.target.value })
                            }
                            placeholder="Describe tamaño, ingredientes, qué incluye o detalles..."
                            className="w-full text-left text-xs sm:text-sm font-medium px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                          />
                        </div>

                        {(showWholesaleFields ||
                          (currentItem.wholesalePrice && currentItem.wholesalePrice > 0)) ? (
                          <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-emerald-900">
                                Precio al por mayor (opcional)
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowWholesaleFields(false)
                                  onUpdateCatalogItem(safeIndex, {
                                    wholesalePrice: null,
                                    wholesaleLabel: ''
                                  })
                                }}
                                className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                Quitar
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex items-center rounded-lg border border-emerald-200 bg-white overflow-hidden">
                                <span className="px-2 py-1.5 bg-emerald-100/70 text-emerald-900 font-bold text-xs border-r border-emerald-200">
                                  S/.
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={currentItem.wholesalePrice ?? ''}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value)
                                    onUpdateCatalogItem(safeIndex, {
                                      wholesalePrice: Number.isFinite(val) && val > 0 ? val : null
                                    })
                                  }}
                                  placeholder="Ej: 30.00"
                                  className="w-full px-2 py-1.5 text-xs font-bold text-slate-900 focus:outline-none"
                                />
                              </div>
                              <input
                                type="text"
                                value={currentItem.wholesaleLabel || ''}
                                onChange={(e) =>
                                  onUpdateCatalogItem(safeIndex, { wholesaleLabel: e.target.value })
                                }
                                placeholder="Ej: x docena (6+ und)"
                                className="text-xs px-2.5 py-1.5 bg-white border border-emerald-200 rounded-lg focus:outline-none"
                              />
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setShowWholesaleFields(true)}
                            className="text-xs font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                          >
                            + Añadir precio al por mayor (opcional)
                          </button>
                        )}

                        <PriceCalculator
                          onApplyPrice={(suggested) =>
                            onUpdateCatalogItem(safeIndex, { price: suggested }, true)
                          }
                        />

                        <label className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-white cursor-pointer hover:bg-amber-50/40 transition">
                          <div className="flex items-center gap-2">
                            <Star
                              className={`w-4 h-4 ${
                                currentItem.isFeatured
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-400'
                              }`}
                            />
                            <div>
                              <span className="text-xs font-bold text-slate-800 block">
                                Destacar como favorito
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Sube primero en tu catálogo
                              </span>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(currentItem.isFeatured)}
                            onChange={(e) =>
                              onUpdateCatalogItem(
                                safeIndex,
                                {
                                  isFeatured: e.target.checked,
                                  badge: e.target.checked ? activeBranchState.featuredBadge : undefined
                                },
                                true
                              )
                            }
                            className="w-4 h-4 accent-amber-500 cursor-pointer"
                          />
                        </label>
                      </div>

                      {/* Photo + AI Vision + Icon Picker */}
                      <div className="sm:col-span-4 flex flex-col items-center p-3 rounded-xl border border-slate-200 bg-white text-center space-y-2.5">
                        <span className="text-xs font-bold text-slate-700">Imagen</span>

                        <CatalogIllustration
                          image={currentItem.image}
                          alt={currentItem.name}
                          className="w-24 h-24"
                        />

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLocalFileChange}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="w-full py-2 px-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          Subir foto
                        </button>

                        {currentItem.image.startsWith('data:image/') && (
                          <button
                            type="button"
                            disabled={Boolean(aiBusyLabel)}
                            onClick={() => handleAnalyzePhotoWithAI(safeIndex, currentItem.image)}
                            className="w-full py-1.5 px-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-[11px] rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            Leer foto con IA
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShowGalleryPicker((p) => !p)}
                          className="w-full py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-lg transition flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          {showGalleryPicker ? 'Ocultar íconos' : 'Elegir ícono'}
                        </button>

                        {showGalleryPicker && (
                          <div className="w-full grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100 max-h-40 overflow-y-auto">
                            {GALLERY_ICONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  onUpdateCatalogItem(safeIndex, { image: opt.image }, true)
                                  setShowGalleryPicker(false)
                                }}
                                title={opt.label}
                                className={`p-1 rounded-lg border transition cursor-pointer ${
                                  currentItem.image === opt.image
                                    ? 'border-violet-600 ring-2 ring-violet-200 bg-violet-50'
                                    : 'border-slate-200 hover:border-slate-300'
                                }`}
                              >
                                <CatalogIllustration
                                  image={opt.image}
                                  alt={opt.label}
                                  className="w-full h-10"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={handleSuggestMoreItems}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:underline cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    ¿Necesitas más ideas? Sugerir 3 {activeBranchState.itemPlural} con IA
                  </button>
                </div>
              </>
            )}

            {/* Optional AI Item Suggestions */}
            {catalogAISuggestions.length > 0 && (
              <div className="p-3.5 rounded-2xl border border-violet-200 bg-violet-50/70 space-y-2.5 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-violet-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    Ideas opcionales para tu negocio (elige solo las que quieras):
                  </span>
                  <button
                    type="button"
                    onClick={() => setCatalogAISuggestions([])}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
                <div className="space-y-2">
                  {catalogAISuggestions.map((sug, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-xl bg-white border border-violet-200 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span>{sug.emoji}</span>
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {sug.name}
                          </span>
                          <span className="text-xs font-bold text-violet-700 shrink-0">
                            {formatPEN(sug.price)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-1">{sug.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onAddCatalogItem({
                            name: sug.name,
                            price: sug.price,
                            description: sug.description,
                            category: sug.category,
                            image: `emoji:${sug.emoji || '✨'}`
                          })
                          setCatalogAISuggestions((prev) => prev.filter((_, idx) => idx !== i))
                          setActiveItemIndex(items.length)
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        + Agregar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            STAGE 3: DISEÑO LIBRE + MANIPULACIÓN DIRECTA GUIADA POR IA
           ============================================================ */}
        {currentStep === 3 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Moldea tu web libremente con IA o tocando a la derecha
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Haz clic en cualquier bloque o producto de tu web para personalizarlo, o dile a la IA qué estilo probar.
              </p>
            </div>

            {!selectedElement ? (
              /* GLOBAL FREE DESIGN + AI TOOLS WHEN NOTHING SPECIFIC IS SELECTED */
              <div className="space-y-4">
                {/* Zero-prompt AI Molding Directions */}
                <div className="p-4 rounded-2xl border border-violet-200 bg-violet-50/50 space-y-2.5">
                  <span className="text-xs font-extrabold text-violet-950 flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-violet-600" />
                    Transformar apariencia completa con IA (herramientas libres):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '🎨 Nueva paleta y estilo', intent: 'Propón una paleta de colores y distribución fresca y distinta para este negocio' },
                      { label: '✨ Más elegante y boutique', intent: 'Haz que luzca elegante, sofisticada, con tipografía serif o limpia y mucho aire visual' },
                      { label: '🔥 Más llamativa y directa', intent: 'Usa alto contraste, tonos vibrantes, tarjetas destacadas y enfoque en ventas rápidas' },
                      { label: '🌿 Cálida y artesanal', intent: 'Colores suaves cálidos, acogedores y diseño cercano con historia del negocio' }
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={Boolean(aiBusyLabel)}
                        onClick={() => handleMoldElementOrPage('wholePage', chip.intent)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-violet-100 border border-violet-200 text-xs font-bold text-violet-950 transition cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Free Manual Visual Controls */}
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <Palette className="w-4 h-4 text-blue-600" />
                    Ajuste libre a tu gusto (colores, diseño y formas)
                  </div>

                  {/* Free Color Pickers + Curated Accent */}
                  <div className="grid grid-cols-3 gap-2">
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Fondo</span>
                      <input
                        type="color"
                        value={d.pageBg.startsWith('#') ? d.pageBg : '#ffffff'}
                        onChange={(e) => onUpdateDesignDirect({ pageBg: e.target.value }, true)}
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Portada</span>
                      <input
                        type="color"
                        value={d.heroBg.startsWith('#') ? d.heroBg : '#f5f3ff'}
                        onChange={(e) => onUpdateDesignDirect({ heroBg: e.target.value }, true)}
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Botones</span>
                      <input
                        type="color"
                        value={d.accentColor.startsWith('#') ? d.accentColor : '#6d28d9'}
                        onChange={(e) => onUpdateDesignDirect({ accentColor: e.target.value }, true)}
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {CURATED_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateDesignDirect({ accentColor: hex }, true)}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          d.accentColor === hex ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                        }`}
                        title={hex}
                      />
                    ))}
                  </div>

                  {/* Hero Layout */}
                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1.5">
                      Distribución de portada
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'centered', label: 'Centrada' },
                          { id: 'split-left', label: 'Con foto' },
                          { id: 'banner-card', label: 'Tarjeta' },
                          { id: 'minimal', label: 'Minimal' }
                        ] as { id: HeroLayout; label: string }[]
                      ).map((hl) => (
                        <button
                          key={hl.id}
                          type="button"
                          onClick={() => onUpdateDesignDirect({ heroLayout: hl.id }, true)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            d.heroLayout === hl.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {hl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Catalog Layout */}
                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1.5">
                      Forma de mostrar el catálogo
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'grid-2', label: '2 Col.' },
                          { id: 'list', label: 'Lista' },
                          { id: 'grid-3', label: '3 Col.' },
                          { id: 'showcase', label: 'Vitrina' }
                        ] as { id: CatalogLayout; label: string }[]
                      ).map((cl) => (
                        <button
                          key={cl.id}
                          type="button"
                          onClick={() => onUpdateDesignDirect({ catalogLayout: cl.id }, true)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            d.catalogLayout === cl.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {cl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font + Card Radius + Card Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-xs font-bold text-slate-700 mb-1">Tipografía</span>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: 'sans', label: 'Limpia' },
                            { id: 'serif', label: 'Clásica' },
                            { id: 'display', label: 'Fuerte' }
                          ] as { id: FontStyle; label: string }[]
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onUpdateDesignDirect({ fontStyle: f.id }, true)}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              d.fontStyle === f.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-bold text-slate-700 mb-1">Bordes</span>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: 'sharp', label: 'Recto' },
                            { id: 'medium', label: 'Suave' },
                            { id: 'rounded', label: 'Redondo' },
                            { id: 'pill', label: 'Cápsula' }
                          ] as { id: CardRadius; label: string }[]
                        ).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => onUpdateDesignDirect({ cardRadius: r.id }, true)}
                            className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              d.cardRadius === r.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1">Estilo de tarjetas</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'outlined', label: 'Borde' },
                          { id: 'elevated', label: 'Sombra' },
                          { id: 'soft', label: 'Suave' },
                          { id: 'minimal', label: 'Minimal' }
                        ] as { id: CardStyle; label: string }[]
                      ).map((cs) => (
                        <button
                          key={cs.id}
                          type="button"
                          onClick={() => onUpdateDesignDirect({ cardStyle: cs.id }, true)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            d.cardStyle === cs.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {cs.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Section Order */}
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-white space-y-2">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Orden de secciones de tu página
                  </span>
                  <div className="space-y-1.5">
                    {activeBranchState.sectionOrder.map((sec, idx) => {
                      const isHidden = activeBranchState.hiddenSections.includes(sec)
                      const labels: Record<SectionKey, string> = {
                        promoBanner: 'Franja de anuncio',
                        hero: 'Portada principal',
                        highlights: 'Puntos fuertes',
                        catalog: activeBranchState.catalogTitle,
                        story: 'Nuestra historia',
                        testimonials: 'Opiniones de clientes',
                        contact: 'Contacto y WhatsApp'
                      }
                      return (
                        <div
                          key={sec}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
                        >
                          <span className={`font-semibold ${isHidden ? 'opacity-50' : ''}`}>
                            {labels[sec]}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveSection(sec, 'up')}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === activeBranchState.sectionOrder.length - 1}
                              onClick={() => handleMoveSection(sec, 'down')}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSectionVisibility(sec)}
                              className={`px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
                                isHidden
                                  ? 'bg-white text-slate-500 border-slate-300'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {isHidden ? 'Oculto' : 'Visible'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center gap-2">
                  <MousePointerClick className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>
                    Tip: haz clic en cualquier parte de tu web a la derecha para editarla en detalle con la IA.
                  </span>
                </div>
              </div>
            ) : selectedCatalogItem && selectedCatalogItemIndex >= 0 ? (
              /* SELECTED PRODUCT CARD IN RIGHT PREVIEW */
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    Editando producto: {selectedCatalogItem.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← Volver a diseño general
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nombre</label>
                    <input
                      type="text"
                      value={selectedCatalogItem.name}
                      onChange={(e) =>
                        onUpdateCatalogItem(selectedCatalogItemIndex, { name: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Precio (S/.)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={selectedCatalogItem.price || ''}
                      onChange={(e) =>
                        onUpdateCatalogItem(selectedCatalogItemIndex, {
                          price: Math.max(0, parseFloat(e.target.value) || 0)
                        })
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-white border border-blue-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Descripción</label>
                  <textarea
                    rows={2}
                    value={selectedCatalogItem.description}
                    onChange={(e) =>
                      onUpdateCatalogItem(selectedCatalogItemIndex, { description: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-blue-200 rounded-xl resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-violet-900 flex items-center gap-1">
                    <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                    Mejorar este {activeBranchState.itemSingular} con IA:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '✨ Más tentador', intent: 'Hacer el nombre y descripción muy atractivos y vendedores' },
                      { label: '🤝 Más claro', intent: 'Explicarlo en palabras simples y directas' },
                      { label: '🔥 Enfoque oferta', intent: 'Darle enfoque promocional y añadir etiqueta llamativa' }
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={Boolean(aiBusyLabel)}
                        onClick={() =>
                          handleImproveItemWithAI(
                            selectedCatalogItemIndex,
                            selectedCatalogItem,
                            opt.intent
                          )
                        }
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-xs font-bold text-violet-900 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* SELECTED SPECIFIC ELEMENT / SECTION ON THE CANVAS */
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    Seleccionaste:{' '}
                    {selectedElement === 'navbar'
                      ? 'Barra superior'
                      : selectedElement === 'brand'
                      ? 'Tu Marca / Logo'
                      : selectedElement === 'promoBanner'
                      ? 'Franja de anuncio'
                      : selectedElement === 'heroSection'
                      ? 'Portada completa'
                      : selectedElement === 'heroBadge'
                      ? 'Etiqueta de portada'
                      : selectedElement === 'heroTitle'
                      ? 'Título principal'
                      : selectedElement === 'heroSubtitle'
                      ? 'Subtítulo'
                      : selectedElement === 'ctaButton'
                      ? 'Botón principal'
                      : selectedElement === 'highlightsSection'
                      ? 'Puntos fuertes'
                      : selectedElement === 'catalogSection'
                      ? 'Sección de Catálogo'
                      : selectedElement === 'storySection'
                      ? 'Nuestra historia'
                      : selectedElement === 'testimonialsSection'
                      ? 'Opiniones de clientes'
                      : 'Contacto y pagos'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← Volver a diseño general
                  </button>
                </div>

                {/* Text Input + AI 3-Option Suggestions for Text Elements */}
                {(selectedElement === 'brand' ||
                  selectedElement === 'promoBanner' ||
                  selectedElement === 'heroBadge' ||
                  selectedElement === 'heroTitle' ||
                  selectedElement === 'heroSubtitle' ||
                  selectedElement === 'ctaButton' ||
                  selectedElement === 'catalogSection') && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={directDraft}
                      onChange={(e) => {
                        const val = e.target.value
                        setDirectDraft(val)
                        if (selectedElement === 'brand') onUpdateBranchDirect({ businessName: val }, false)
                        if (selectedElement === 'promoBanner') onUpdateBranchDirect({ promoText: val }, false)
                        if (selectedElement === 'heroBadge') onUpdateBranchDirect({ heroBadge: val }, false)
                        if (selectedElement === 'heroTitle') onUpdateBranchDirect({ heroTitle: val }, false)
                        if (selectedElement === 'heroSubtitle') onUpdateBranchDirect({ heroSubtitle: val }, false)
                        if (selectedElement === 'ctaButton') onUpdateBranchDirect({ buttonText: val }, false)
                        if (selectedElement === 'catalogSection') onUpdateBranchDirect({ catalogTitle: val }, false)
                      }}
                      onBlur={commitDirectDraft}
                      className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                        Pide 3 ideas a la IA sin escribir prompts:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '🔥 Más vendedor', intent: 'Más persuasivo y orientado a compra inmediata' },
                          { label: '🤝 Más cercano', intent: 'Más cálido, amigable y familiar' },
                          { label: '✂️ Más corto', intent: 'Muy breve y directo para leer rápido' },
                          { label: '✨ Más elegante', intent: 'Más sofisticado y confiable' }
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            disabled={Boolean(aiBusyLabel)}
                            onClick={() => handleGenerateElementSuggestions(chip.intent)}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-xs font-bold text-violet-900 cursor-pointer"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      {elementAISuggestions.length > 0 && (
                        <div className="space-y-1.5 pt-1 animate-fadeIn">
                          {elementAISuggestions.map((suggestion, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                if (selectedElement === 'brand')
                                  onUpdateBranchDirect({ businessName: suggestion }, true)
                                if (selectedElement === 'promoBanner')
                                  onUpdateBranchDirect({ promoText: suggestion }, true)
                                if (selectedElement === 'heroBadge')
                                  onUpdateBranchDirect({ heroBadge: suggestion }, true)
                                if (selectedElement === 'heroTitle')
                                  onUpdateBranchDirect({ heroTitle: suggestion }, true)
                                if (selectedElement === 'heroSubtitle')
                                  onUpdateBranchDirect({ heroSubtitle: suggestion }, true)
                                if (selectedElement === 'ctaButton')
                                  onUpdateBranchDirect({ buttonText: suggestion }, true)
                                if (selectedElement === 'catalogSection')
                                  onUpdateBranchDirect({ catalogTitle: suggestion }, true)
                                setDirectDraft(suggestion)
                                onShowToast('✨ Sugerencia aplicada')
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white border border-violet-300 hover:border-violet-600 hover:bg-violet-50 text-xs font-semibold text-slate-900 transition flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span>&ldquo;{suggestion}&rdquo;</span>
                              <span className="text-[11px] font-extrabold text-violet-700 shrink-0">
                                Aplicar
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Specific Controls for Hero Section */}
                {selectedElement === 'heroSection' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-bold text-slate-700">Color de portada</span>
                        <input
                          type="color"
                          value={d.heroBg.startsWith('#') ? d.heroBg : '#f5f3ff'}
                          onChange={(e) => onUpdateDesignDirect({ heroBg: e.target.value }, true)}
                          className="w-7 h-7 rounded cursor-pointer border-0"
                        />
                      </label>
                      <div>
                        <input
                          ref={heroPhotoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleSingleImageUpload(e, 'heroImageDataUrl')}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => heroPhotoInputRef.current?.click()}
                          className="w-full h-full px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          📸 {activeBranchState.heroImageDataUrl ? 'Cambiar foto portada' : 'Subir foto portada'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() =>
                        handleMoldElementOrPage(
                          'heroSection',
                          'Renueva los colores, distribución y textos de la portada para que sorprenda'
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Rediseñar portada completa con IA
                    </button>
                  </div>
                )}

                {/* Specific Controls for Highlights */}
                {selectedElement === 'highlightsSection' && (
                  <div className="space-y-2.5">
                    {activeBranchState.highlights.map((hl, idx) => (
                      <div key={hl.id} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={hl.emoji}
                            onChange={(e) => {
                              const copy = [...activeBranchState.highlights]
                              copy[idx] = { ...copy[idx], emoji: e.target.value }
                              onUpdateBranchDirect({ highlights: copy }, false)
                            }}
                            className="w-12 px-2 py-1 text-center bg-slate-50 border border-slate-200 rounded-lg text-sm"
                          />
                          <input
                            type="text"
                            value={hl.title}
                            onChange={(e) => {
                              const copy = [...activeBranchState.highlights]
                              copy[idx] = { ...copy[idx], title: e.target.value }
                              onUpdateBranchDirect({ highlights: copy }, false)
                            }}
                            className="flex-1 px-2.5 py-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <input
                          type="text"
                          value={hl.detail}
                          onChange={(e) => {
                            const copy = [...activeBranchState.highlights]
                            copy[idx] = { ...copy[idx], detail: e.target.value }
                            onUpdateBranchDirect({ highlights: copy }, false)
                          }}
                          className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() =>
                        handleMoldElementOrPage(
                          'highlightsSection',
                          'Genera 3 beneficios de confianza concretos para este negocio'
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Adaptar puntos fuertes con IA
                    </button>
                  </div>
                )}

                {/* Specific Controls for Story */}
                {selectedElement === 'storySection' && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={activeBranchState.storyTitle}
                      onChange={(e) => onUpdateBranchDirect({ storyTitle: e.target.value }, false)}
                      className="w-full px-3 py-2 text-xs font-bold bg-white border border-blue-200 rounded-xl"
                    />
                    <textarea
                      rows={3}
                      value={activeBranchState.storyText}
                      onChange={(e) => onUpdateBranchDirect({ storyText: e.target.value }, false)}
                      className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-xl resize-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={storyPhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSingleImageUpload(e, 'storyImageDataUrl')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => storyPhotoInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold cursor-pointer"
                      >
                        📸 Foto del local / equipo
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(aiBusyLabel)}
                        onClick={() =>
                          handleMoldElementOrPage(
                            'storySection',
                            'Redacta una historia cercana y que inspire confianza sobre el dueño y su trabajo'
                          )
                        }
                        className="flex-1 py-1.5 px-3 rounded-xl bg-violet-600 text-white text-xs font-bold cursor-pointer"
                      >
                        ✨ Redactar historia con IA
                      </button>
                    </div>
                  </div>
                )}

                {/* Specific Controls for Contact Section */}
                {selectedElement === 'contactSection' && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" /> Horario o dirección
                      </label>
                      <input
                        type="text"
                        value={activeBranchState.addressOrHours}
                        onChange={(e) =>
                          onUpdateBranchDirect({ addressOrHours: e.target.value }, false)
                        }
                        placeholder="Ej: Lun–Sáb 9am–8pm · Av. Perú 340"
                        className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Medios de pago visibles
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {DEFAULT_PAYMENT_OPTIONS.map((pm) => {
                          const active = activeBranchState.paymentMethods.includes(pm)
                          return (
                            <button
                              key={pm}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? activeBranchState.paymentMethods.filter((x) => x !== pm)
                                  : [...activeBranchState.paymentMethods, pm]
                                onUpdateBranchDirect({ paymentMethods: next }, true)
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                                active
                                  ? 'bg-emerald-600 text-white border-emerald-700'
                                  : 'bg-white text-slate-600 border-slate-300'
                              }`}
                            >
                              {active ? `✓ ${pm}` : pm}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Promo Banner color */}
                {selectedElement === 'promoBanner' && (
                  <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold text-slate-700">Color de la franja</span>
                    <input
                      type="color"
                      value={activeBranchState.promoBgColor}
                      onChange={(e) =>
                        onUpdateBranchDirect({ promoBgColor: e.target.value }, true)
                      }
                      className="w-7 h-7 rounded cursor-pointer border-0"
                    />
                  </label>
                )}

                {/* Testimonials */}
                {selectedElement === 'testimonialsSection' && (
                  <div className="space-y-2">
                    {activeBranchState.testimonials.map((t, idx) => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5">
                        <input
                          type="text"
                          value={t.author}
                          onChange={(e) => {
                            const copy = [...activeBranchState.testimonials]
                            copy[idx] = { ...copy[idx], author: e.target.value }
                            onUpdateBranchDirect({ testimonials: copy }, false)
                          }}
                          placeholder="Nombre del cliente"
                          className="w-full px-2.5 py-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <textarea
                          rows={2}
                          value={t.quote}
                          onChange={(e) => {
                            const copy = [...activeBranchState.testimonials]
                            copy[idx] = { ...copy[idx], quote: e.target.value }
                            onUpdateBranchDirect({ testimonials: copy }, false)
                          }}
                          className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg resize-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            STAGE 4: COMPARAR VERSIONES EN EL ÁRBOL
           ============================================================ */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Compara dos versiones de tu web
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  La IA puede moldear una Rama Alternativa totalmente distinta manteniendo tus {items.length} {activeBranchState.itemPlural}.
                </p>
              </div>
              {hasAlternativeBranch && (
                <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
                  <button
                    type="button"
                    onClick={() => onSetCompareLayout('split')}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                      compareLayout === 'split'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Lado a Lado
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetCompareLayout('single')}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                      compareLayout === 'single'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    Grande
                  </button>
                </div>
              )}
            </div>

            {!hasAlternativeBranch || !alternativeBranch ? (
              <div className="p-5 rounded-2xl border-2 border-dashed border-orange-300 bg-orange-50/60 space-y-3.5">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                    <GitBranch className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-orange-950">
                      ¿Qué enfoque alternativo quieres que moldee la IA?
                    </h3>
                    <p className="text-xs text-orange-900 mt-0.5 leading-relaxed">
                      Tu Rama Principal quedará intacta. Elige una dirección para crear una Rama Alternativa:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      dir: 'Elegante, sobria y con mucha confianza visual',
                      title: '✨ Elegante y boutique',
                      sub: 'Tipografía clásica y aire limpio'
                    },
                    {
                      dir: 'Oscura o de alto contraste, muy llamativa y enfocada en ofertas',
                      title: '🔥 Impacto y ofertas',
                      sub: 'Colores intensos y directa'
                    },
                    {
                      dir: 'Cálida, artesanal, tonos tierra o pastel suaves y trato familiar',
                      title: '🤝 Cálida y cercana',
                      sub: 'Acogedora y tradicional'
                    }
                  ].map((opt) => (
                    <button
                      key={opt.title}
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() => handleCreateAlternativeWithAI(opt.dir)}
                      className="p-3 rounded-xl bg-white hover:bg-orange-100/70 border border-orange-300 text-left transition cursor-pointer"
                    >
                      <div className="text-xs font-extrabold text-slate-900">{opt.title}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onSwitchBranch('principal')}
                    className={`p-4 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                      activeBranch === 'principal'
                        ? 'border-violet-600 bg-violet-50/60 ring-2 ring-violet-200 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700">
                        Rama Principal
                      </span>
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">
                        &ldquo;{principalBranch.heroTitle}&rdquo;
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200 text-xs font-bold">
                      <span className={activeBranch === 'principal' ? 'text-violet-700' : 'text-slate-500'}>
                        {activeBranch === 'principal' ? '✓ Activa' : 'Elegir esta'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSwitchBranch('alternativa')}
                    className={`p-4 rounded-2xl border-2 border-dashed text-left transition flex flex-col justify-between cursor-pointer ${
                      activeBranch === 'alternativa'
                        ? 'border-orange-600 bg-orange-50/80 ring-2 ring-orange-200 shadow-xs'
                        : 'border-orange-300 bg-white hover:border-orange-400'
                    }`}
                  >
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                        <GitBranch className="w-3 h-3" /> Rama Alternativa
                      </span>
                      <p className="text-xs font-bold text-orange-950 line-clamp-2">
                        &ldquo;{alternativeBranch.heroTitle}&rdquo;
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-orange-200 text-xs font-bold">
                      <span className={activeBranch === 'alternativa' ? 'text-orange-800' : 'text-slate-500'}>
                        {activeBranch === 'alternativa' ? '✓ Activa' : 'Elegir esta'}
                      </span>
                    </div>
                  </button>
                </div>

                {branchAIReason && (
                  <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/75 text-xs text-emerald-950">
                    <strong>Propuesta de la IA:</strong> {branchAIReason}
                  </div>
                )}

                <button
                  type="button"
                  disabled={Boolean(aiBusyLabel)}
                  onClick={handleCompareBranchesWithAI}
                  className="w-full py-2.5 px-4 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  Preguntar a la IA cuál versión conviene más
                </button>

                {compareVerdict && (
                  <div className="p-3.5 rounded-xl border border-violet-300 bg-violet-50/80 space-y-1 animate-fadeIn">
                    <div className="text-xs font-extrabold text-violet-950">
                      ✨ {compareVerdict.headline}
                    </div>
                    <p className="text-xs text-violet-900">{compareVerdict.reason}</p>
                  </div>
                )}

                {activeBranch === 'alternativa' && (
                  <button
                    type="button"
                    onClick={onPromoteAlternativeToPrincipal}
                    className="w-full py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
                  >
                    ✓ Me gusta más esta: convertir en Rama Principal
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            STAGE 5: REVISIÓN INTELIGENTE Y PUBLICACIÓN
           ============================================================ */}
        {currentStep === 5 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Revisión final y publicación
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Comprueba que tu enlace y datos estén listos para tus clientes.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  Lista rápida de verificación
                </h3>
                <div className="flex items-center gap-2">
                  {hasAutoFixableAudit && (
                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={handleAutoCompleteAudit}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" /> Completar textos con IA
                    </button>
                  )}
                  <span className="text-xs font-bold text-slate-600">
                    {auditChecks.filter((c) => c.ok).length}/{auditChecks.length}
                  </span>
                </div>
              </div>

              <ul className="space-y-2">
                {auditChecks.map((check) => (
                  <li
                    key={check.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                      check.ok
                        ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {check.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-bold block">{check.label}</span>
                        <span className="text-[11px] opacity-85">{check.detail}</span>
                      </div>
                    </div>
                    {!check.ok && check.fixStep && (
                      <button
                        type="button"
                        onClick={() => onGoToStep(check.fixStep!)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-900 hover:bg-amber-100 shrink-0 cursor-pointer"
                      >
                        Completar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-violet-600" />
                  Elige tu dirección web:
                </span>
                <input
                  type="text"
                  value={customSlug}
                  onChange={(e) =>
                    onSetCustomSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                    )
                  }
                  placeholder="mi-negocio"
                  className="text-xs font-bold px-2.5 py-1 rounded-lg border border-slate-300 bg-white w-40 text-right focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSetDomainExtension('.mak-it.app')}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    domainExtension === '.mak-it.app'
                      ? 'border-violet-600 bg-violet-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    {domainFree}
                  </div>
                  <div className="text-xs text-emerald-700 font-bold mt-0.5">
                    ✓ Gratis · Enlace instantáneo
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSetDomainExtension('.pe')}
                  className={`p-3 rounded-xl border-2 text-left transition cursor-pointer ${
                    domainExtension === '.pe'
                      ? 'border-violet-600 bg-violet-50/50'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    {domainPe}
                  </div>
                  <div className="text-xs text-slate-600 font-semibold mt-0.5">
                    Dominio propio Perú (.pe)
                  </div>
                </button>
              </div>
            </div>

            {isPublished && (
              <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 space-y-3 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-950">
                    🎉 ¡Tu web ya está lista en Modo Cliente!
                  </h3>
                  <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                    Dirección: <span className="underline font-extrabold">https://{fullDomain}</span>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await onCopyCatalogWhatsApp()
                      if (ok) {
                        setCopiedBroadcast(true)
                        setTimeout(() => setCopiedBroadcast(false), 2500)
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    {copiedBroadcast ? '✓ ¡Copiado!' : 'Copiar catálogo para WhatsApp'}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPrintModal}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    Cartel con código QR
                  </button>
                </div>

                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={handleGenerateWhatsAppLaunch}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-violet-50 border border-violet-300 text-violet-900 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                    Crear mensaje de estreno para WhatsApp con IA
                  </button>

                  {aiLaunchMessage && (
                    <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2 animate-fadeIn">
                      <p className="text-xs text-slate-700 whitespace-pre-line">{aiLaunchMessage}</p>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(aiLaunchMessage)
                          onShowToast('📋 Mensaje de estreno copiado')
                        }}
                        className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Copiar este mensaje
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {currentStep === 1 ? (
          <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Sin listas prearmadas · Tú decides todo
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onGoToStep((currentStep - 1) as StepNumber)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Anterior
          </button>
        )}

        {currentStep < 5 ? (
          <button
            type="button"
            onClick={() => onGoToStep((currentStep + 1) as StepNumber)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs shadow-xs transition cursor-pointer"
          >
            {currentStep === 1
              ? 'Ir a Tus Productos'
              : currentStep === 2
              ? 'Ir a Diseño Libre'
              : currentStep === 3
              ? 'Comparar o revisar'
              : 'Ir a Publicar'}
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onPublishWeb}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {isPublished ? 'Actualizar mi web' : '🚀 Publicar mi web'}
          </button>
        )}
      </div>
    </div>
  )
}
