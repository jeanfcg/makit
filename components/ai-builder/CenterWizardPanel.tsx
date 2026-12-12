'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  ActiveBranch,
  BranchSiteState,
  BusinessType,
  CatalogItem,
  PersonalityTone,
  PreviewMode,
  SectionKey,
  SelectedElementKey,
  StepNumber,
  StyleTheme
} from './types'
import {
  ACCENT_SWATCHES,
  PERSONALITY_OPTIONS,
  QUICK_NICHE_CHIPS,
  RUBRO_TEMPLATES,
  STYLE_THEME_PRESETS
} from './rubroConfig'
import { CatalogIllustration } from './CatalogIllustration'
import { PriceCalculator } from './PriceCalculator'
import {
  computeDynamicAudit,
  formatPEN,
  formatWhatsAppDisplay,
  resizeImageFileToDataUrl,
  sanitizeWhatsappDigits
} from './utils'
import {
  GeminiNotConfiguredError,
  analyzeProductImageWithAI,
  completeMissingAuditWithAI,
  generateAlternativeBranchWithAI,
  generateElementSuggestionsWithAI,
  generateInitialSiteWithAI,
  generateWhatsAppLaunchMessageWithAI,
  improveProductWithAI,
  suggestMoreCatalogItemsWithAI
} from '@/lib/geminiService'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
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
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Upload,
  UtensilsCrossed,
  Wand2
} from 'lucide-react'

interface CenterWizardPanelProps {
  currentStep: StepNumber
  businessType: BusinessType | null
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
  onSelectBusinessType: (type: BusinessType) => void
  onUpdateBaseFields: (updates: Partial<BranchSiteState>) => void
  onApplyAIGeneratedSite: (updates: Partial<BranchSiteState>, items?: CatalogItem[]) => void
  onSelectStyleTheme: (theme: StyleTheme) => void
  onAddCatalogItem: (prefill?: Partial<CatalogItem>) => void
  onUpdateCatalogItem: (index: number, updates: Partial<CatalogItem>, recordUndo?: boolean) => void
  onDeleteCatalogItem: (index: number) => void
  onMoveCatalogItem: (index: number, direction: 'up' | 'down') => void
  onUpdateBranchDirect: (updates: Partial<BranchSiteState>, recordUndo?: boolean) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onTogglePreviewMode: (mode: PreviewMode) => void
  onUndo: () => void
  onRedo: () => void
  onOpenAlternativeBranchWithAI: (customBranch?: Partial<BranchSiteState>, reason?: string) => void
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
}

export const CenterWizardPanel: React.FC<CenterWizardPanelProps> = ({
  currentStep,
  businessType,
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
  onSelectBusinessType,
  onUpdateBaseFields,
  onApplyAIGeneratedSite,
  onSelectStyleTheme,
  onAddCatalogItem,
  onUpdateCatalogItem,
  onDeleteCatalogItem,
  onMoveCatalogItem,
  onUpdateBranchDirect,
  onSelectElement,
  onTogglePreviewMode,
  onUndo,
  onRedo,
  onOpenAlternativeBranchWithAI,
  onSwitchBranch,
  onPromoteAlternativeToPrincipal,
  onSetCompareLayout,
  onSetDomainExtension,
  onSetCustomSlug,
  onPublishWeb,
  onCopyCatalogWhatsApp,
  onOpenPrintModal,
  onGoToStep,
  onShowToast
}) => {
  const [activeItemIndex, setActiveItemIndex] = useState(0)
  const [showWholesaleFields, setShowWholesaleFields] = useState(false)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false)
  const [showAdvancedBlocks, setShowAdvancedBlocks] = useState(false)
  const [copiedBroadcast, setCopiedBroadcast] = useState(false)
  const [customCategoryInput, setCustomCategoryInput] = useState('')

  // AI loading & result states
  const [aiBusyLabel, setAiBusyLabel] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [elementAISuggestions, setElementAISuggestions] = useState<string[]>([])
  const [catalogAISuggestions, setCatalogAISuggestions] = useState<
    { name: string; price: number; description: string; category: string; imageKey: string }[]
  >([])
  const [branchAIReason, setBranchAIReason] = useState<string | null>(null)
  const [aiLaunchMessage, setAiLaunchMessage] = useState<string | null>(null)

  // Local text draft for debounced Undo in Direct Manipulation
  const [directDraft, setDirectDraft] = useState<string>('')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)

  const resolvedType: BusinessType = businessType || 'restaurante'
  const tpl = RUBRO_TEMPLATES[resolvedType]
  const items = activeBranchState.items
  const safeIndex = Math.min(activeItemIndex, Math.max(0, items.length - 1))
  const currentItem = items[safeIndex]

  // Keep directDraft synced with whichever preview element is selected
  useEffect(() => {
    setElementAISuggestions([])
    if (selectedElement === 'brand') {
      setDirectDraft(activeBranchState.businessName)
    } else if (selectedElement === 'heroTitle') {
      setDirectDraft(activeBranchState.heroTitle)
    } else if (selectedElement === 'heroSubtitle') {
      setDirectDraft(activeBranchState.heroSubtitle)
    } else if (selectedElement === 'ctaButton') {
      setDirectDraft(activeBranchState.buttonText)
    }
  }, [
    selectedElement,
    activeBranchState.businessName,
    activeBranchState.heroTitle,
    activeBranchState.heroSubtitle,
    activeBranchState.buttonText
  ])

  const selectedCatalogItemIndex =
    selectedElement && selectedElement.startsWith('item:')
      ? items.findIndex((i) => i.id === selectedElement.replace('item:', ''))
      : -1
  const selectedCatalogItem =
    selectedCatalogItemIndex >= 0 ? items[selectedCatalogItemIndex] : null

  const runAIAction = async (label: string, task: () => Promise<void>) => {
    setAiError(null)
    setAiBusyLabel(label)
    try {
      await task()
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        const msg = err instanceof Error ? err.message : 'Ocurrió un problema con la IA.'
        setAiError(msg)
      }
    } finally {
      setAiBusyLabel(null)
    }
  }

  // --- REAL GEMINI ACTIONS (ALL ZERO-PROMPT) ---

  const handleBuildInitialSiteWithAI = () => {
    const type: BusinessType = businessType || 'restaurante'
    if (!businessType) onSelectBusinessType(type)

    runAIAction('Diseñando tu portada y catálogo personalizado...', async () => {
      const payload = await generateInitialSiteWithAI({
        businessType: type,
        businessName: activeBranchState.businessName,
        businessConcept: activeBranchState.businessConcept,
        personalityTone: activeBranchState.personalityTone
      })

      const themePreset = STYLE_THEME_PRESETS[payload.recommendedTheme] || STYLE_THEME_PRESETS.moderno
      const validGallery = RUBRO_TEMPLATES[type].galleryOptions.map((g) =>
        g.image.replace('illustration:', '')
      )

      const generatedItems: CatalogItem[] = (payload.items || []).map((it, idx) => {
        const safeKey = validGallery.includes(it.imageKey)
          ? it.imageKey
          : validGallery[idx % validGallery.length] || 'lomo-saltado'
        return {
          id: `ai-item-${Date.now().toString(36)}-${idx}`,
          name: it.name,
          price: Math.max(1, Number(it.price) || 25),
          wholesalePrice: type === 'tienda' ? Math.max(1, Math.round((Number(it.price) || 25) * 0.82)) : null,
          wholesaleLabel: type === 'tienda' ? 'x 6+ und' : '',
          description: it.description,
          image: `illustration:${safeKey}`,
          category: it.category || RUBRO_TEMPLATES[type].defaultCategories[0],
          isFeatured: Boolean(it.isFeatured),
          badge: it.isFeatured ? RUBRO_TEMPLATES[type].terms.featuredBadge : undefined
        }
      })

      onApplyAIGeneratedSite(
        {
          styleTheme: payload.recommendedTheme || activeBranchState.styleTheme,
          accentColor: themePreset.accentColor,
          buttonBgColor: themePreset.buttonBgColor,
          brandColor: themePreset.brandColor,
          titleColor: themePreset.titleColor,
          fontFamily: themePreset.fontFamily,
          heroTitle: payload.heroTitle || activeBranchState.heroTitle,
          slogan: payload.slogan || activeBranchState.slogan,
          heroSubtitle: payload.slogan || activeBranchState.heroSubtitle,
          buttonText: payload.buttonText || activeBranchState.buttonText
        },
        generatedItems.length > 0 ? generatedItems : undefined
      )
      onShowToast('✨ Web generada con Gemini IA en tiempo real')
      onGoToStep(2)
    })
  }

  const handleGenerateElementSuggestions = (intent: string) => {
    if (!selectedElement) return
    runAIAction(`Creando opciones con tono "${intent}"...`, async () => {
      const options = await generateElementSuggestionsWithAI({
        element: selectedElement,
        intent,
        branch: activeBranchState,
        businessType: resolvedType
      })
      setElementAISuggestions(options)
    })
  }

  const handleImproveItemWithAI = (index: number, item: CatalogItem, intent: string) => {
    runAIAction('Mejorando texto de tu producto con IA...', async () => {
      const improved = await improveProductWithAI({
        item,
        intent,
        branch: activeBranchState,
        businessType: resolvedType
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
      onShowToast('✨ Producto mejorado con IA')
    })
  }

  const handleAnalyzePhotoWithAI = (index: number, imageDataUrl: string) => {
    if (!imageDataUrl.startsWith('data:image/')) return
    runAIAction('Analizando tu foto con IA...', async () => {
      const detected = await analyzeProductImageWithAI({
        imageDataUrl,
        branch: activeBranchState,
        businessType: resolvedType
      })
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
      onShowToast('📸 ¡Foto analizada! Nombre, precio y descripción listos')
    })
  }

  const handleSuggestMoreItems = () => {
    runAIAction('Buscando ideas que combinen con tu catálogo...', async () => {
      const ideas = await suggestMoreCatalogItemsWithAI({
        branch: activeBranchState,
        businessType: resolvedType
      })
      setCatalogAISuggestions(ideas)
    })
  }

  const handleCreateAlternativeWithAI = (direction: 'elegante' | 'promocional' | 'cercano') => {
    runAIAction('Creando versión alternativa en el Árbol de Versiones...', async () => {
      const alt = await generateAlternativeBranchWithAI({
        principalBranch,
        direction,
        businessType: resolvedType
      })
      const preset = STYLE_THEME_PRESETS[alt.styleTheme] || STYLE_THEME_PRESETS.rustico
      setBranchAIReason(alt.reason)
      onOpenAlternativeBranchWithAI(
        {
          styleTheme: alt.styleTheme,
          accentColor: preset.accentColor,
          buttonBgColor: preset.buttonBgColor,
          brandColor: preset.brandColor,
          titleColor: preset.titleColor,
          fontFamily: preset.fontFamily,
          heroTitle: alt.heroTitle,
          heroSubtitle: alt.heroSubtitle,
          slogan: alt.heroSubtitle,
          buttonText: alt.buttonText
        },
        alt.reason
      )
    })
  }

  const handleAutoCompleteAudit = () => {
    runAIAction('Completando textos faltantes con IA...', async () => {
      const fixed = await completeMissingAuditWithAI({
        branch: activeBranchState,
        businessType: resolvedType
      })
      const updatedItems = activeBranchState.items.map((item) => {
        const found = fixed.itemDescriptions?.find((d) => d.id === item.id)
        return found && !item.description.trim()
          ? { ...item, description: found.description }
          : item
      })
      onUpdateBranchDirect(
        {
          slogan: activeBranchState.slogan.trim() || fixed.slogan || tpl.defaultSlogan,
          heroSubtitle:
            activeBranchState.heroSubtitle.trim() || fixed.slogan || tpl.defaultSlogan,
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
        businessType: resolvedType,
        fullDomain
      })
      setAiLaunchMessage(msg)
    })
  }

  const handleLocalFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    autoAnalyze: boolean
  ) => {
    const file = e.target.files?.[0]
    if (!file || !currentItem) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 640, 0.78)
      onUpdateCatalogItem(safeIndex, { image: dataUrl }, true)
      setShowGalleryPicker(false)
      if (autoAnalyze && hasAIKey) {
        handleAnalyzePhotoWithAI(safeIndex, dataUrl)
      }
    } catch (err) {
      console.error('Upload error:', err)
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 280, 0.82)
      onUpdateBranchDirect({ logoDataUrl: dataUrl }, true)
      onShowToast('✓ Logo actualizado')
    } catch (err) {
      console.error('Logo upload error:', err)
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = ''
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

  const sectionLabels: Record<SectionKey, string> = {
    hero: 'Portada principal (Título y Botón)',
    catalog: `${tpl.terms.catalogTitle}`,
    contact: 'Bloque de WhatsApp y Horario'
  }

  const auditChecks = computeDynamicAudit(activeBranchState, businessType)
  const hasAutoFixableAudit = auditChecks.some((c) => !c.ok && c.canAutoFixWithAI)
  const slugBase = customSlug || 'mi-negocio'
  const domainPe = `${slugBase}.pe`
  const domainFree = `${slugBase}.mak-it.app`

  // Prevent illegible dark-on-dark accent swatches when Urbano theme is active
  const availableSwatches = ACCENT_SWATCHES.filter((sw) =>
    activeBranchState.styleTheme === 'urbano' ? sw.id !== 'carbon' : true
  )

  const commitDirectDraft = () => {
    if (!selectedElement) return
    if (selectedElement === 'brand' && directDraft !== activeBranchState.businessName) {
      onUpdateBranchDirect({ businessName: directDraft }, true)
    } else if (selectedElement === 'heroTitle' && directDraft !== activeBranchState.heroTitle) {
      onUpdateBranchDirect({ heroTitle: directDraft }, true)
    } else if (
      selectedElement === 'heroSubtitle' &&
      directDraft !== activeBranchState.heroSubtitle
    ) {
      onUpdateBranchDirect({ heroSubtitle: directDraft, slogan: directDraft }, true)
    } else if (selectedElement === 'ctaButton' && directDraft !== activeBranchState.buttonText) {
      onUpdateBranchDirect({ buttonText: directDraft }, true)
    }
  }

  return (
    <div
      data-gaze-zone="center"
      className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between h-full"
    >
      <div className="space-y-5">
        {/* COMPANION HEADER: AI Status + Undo/Redo */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900">Asistente Makit IA</span>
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
                  {hasAIKey ? 'Gemini Activo' : 'Conectar IA'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Elige opciones o toca tu web a la derecha · cero prompts necesarios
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

        {/* AI Busy / Error Feedback Banner */}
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
            STAGE 1: DESCUBRIR TU NEGOCIO (ACOMPAÑAMIENTO GUIADO)
           ============================================================ */}
        {currentStep === 1 && (
          <div className="space-y-4 animate-fadeIn">
            {/* Conversational Greeting Bubble */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-50/90 to-indigo-50/60 border border-violet-200/80 space-y-1">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                ¡Hola! Armemos la web de tu negocio juntos
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                No necesitas saber de diseño ni escribir instrucciones raras. Responde estas 3 preguntas rápidas y yo preparo tu primera versión en vivo.
              </p>
            </div>

            {/* Question 1: Business Type + Plain-language concept */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  ¿Qué tipo de negocio tienes?
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectBusinessType('restaurante')}
                  className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    businessType === 'restaurante'
                      ? 'border-amber-500 bg-amber-50/80 shadow-sm ring-2 ring-amber-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 mb-2">
                    <UtensilsCrossed className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">Comida / Restaurante</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                    Carta, menú del día o postres.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectBusinessType('tienda')}
                  className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    businessType === 'tienda'
                      ? 'border-violet-600 bg-violet-50/70 shadow-sm ring-2 ring-violet-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 mb-2">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">Tienda / Productos</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                    Ropa, bodega, artesanías o regalos.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectBusinessType('servicios')}
                  className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    businessType === 'servicios'
                      ? 'border-blue-600 bg-blue-50/70 shadow-sm ring-2 ring-blue-200'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 mb-2">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">Servicios / Oficio</h3>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                    Taller, estética, clases o asesoría.
                  </p>
                </button>
              </div>

              {/* Guided niche chips + free friendly phrase */}
              {businessType && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5 animate-fadeIn">
                  <span className="block text-xs font-bold text-slate-700">
                    ¿Cuál se parece más a lo que haces? (toca uno o descríbelo breve)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_NICHE_CHIPS[businessType].map((chip) => {
                      const isSel = activeBranchState.businessConcept === chip
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => onUpdateBaseFields({ businessConcept: chip })}
                          className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                            isSel
                              ? 'bg-violet-600 text-white border-violet-700 shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                          }`}
                        >
                          {chip}
                        </button>
                      )
                    })}
                  </div>
                  <input
                    type="text"
                    value={activeBranchState.businessConcept}
                    onChange={(e) => onUpdateBaseFields({ businessConcept: e.target.value })}
                    placeholder="O cuéntame con tus palabras: Ej. Vendo tortas personalizadas y bocaditos..."
                    className="w-full px-3.5 py-2 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>
              )}
            </div>

            {/* Question 2: Personality / Feel */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  2
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  ¿Cómo quieres que te sientan tus clientes?
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {PERSONALITY_OPTIONS.map((opt) => {
                  const isSel = activeBranchState.personalityTone === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onUpdateBaseFields({ personalityTone: opt.id })
                        onSelectStyleTheme(opt.recommendedTheme)
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                        isSel
                          ? 'border-violet-600 bg-violet-50/70 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-slate-900">
                        <span>{opt.emoji}</span>
                        <span>{opt.label}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">{opt.hint}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Question 3: Name, WhatsApp & Optional Logo */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-violet-600 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  3
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  ¿Cómo se llama tu negocio y a qué WhatsApp te escriben?
                </span>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nombre de tu negocio
                    </label>
                    <input
                      type="text"
                      value={activeBranchState.businessName}
                      onChange={(e) => onUpdateBaseFields({ businessName: e.target.value })}
                      placeholder={tpl.terms.namePlaceholder}
                      className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      WhatsApp para pedidos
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

                {/* Optional address/schedule + logo upload */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <div className="flex-1 min-w-[200px]">
                    <input
                      type="text"
                      value={activeBranchState.addressOrHours}
                      onChange={(e) => onUpdateBaseFields({ addressOrHours: e.target.value })}
                      placeholder="Opcional: Horario o zona (Ej: Lun–Sáb 9am–8pm · Delivery)"
                      className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>

                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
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
            </div>

            {/* Primary AI Magic Action */}
            <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={Boolean(aiBusyLabel)}
                onClick={handleBuildInitialSiteWithAI}
                className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {hasAIKey
                  ? 'Armar mi web personalizada con IA'
                  : 'Conectar Gemini y armar mi web con IA'}
              </button>
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 2: CATÁLOGO INTELIGENTE (FOTOS + IA SIN PROMPTS)
           ============================================================ */}
        {currentStep === 2 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Tu catálogo de {tpl.terms.itemPlural}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Sube una foto para que la IA lo describa por ti, o agrega los tuyos en segundos.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={Boolean(aiBusyLabel)}
                  onClick={handleSuggestMoreItems}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-bold transition cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-violet-600" />
                  Sugerir 3 con IA
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddCatalogItem()
                    setActiveItemIndex(items.length)
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold shadow-xs transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nuevo
                </button>
              </div>
            </div>

            {/* AI Complementary Item Suggestions */}
            {catalogAISuggestions.length > 0 && (
              <div className="p-3.5 rounded-2xl border border-violet-200 bg-violet-50/70 space-y-2.5 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-violet-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    Ideas de la IA para vender más (clic para agregar):
                  </span>
                  <button
                    type="button"
                    onClick={() => setCatalogAISuggestions([])}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Ocultar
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
                            image: `illustration:${sug.imageKey}`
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

            {items.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 text-center space-y-2.5 bg-slate-50">
                <p className="text-sm font-bold text-slate-700">
                  Aún no tienes {tpl.terms.itemPlural} en tu catálogo.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onAddCatalogItem()
                    setActiveItemIndex(0)
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Crear primer {tpl.terms.itemSingular}
                </button>
              </div>
            ) : (
              <>
                {/* Visual Scannable Summary Grid */}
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

                {/* Active Item Editor */}
                {currentItem && (
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <span className="text-xs font-extrabold text-slate-800">
                        Editando: {currentItem.name || `${tpl.terms.itemSingular} ${safeIndex + 1}`}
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
                      {/* Left 8 cols */}
                      <div className="sm:col-span-8 space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Nombre del {tpl.terms.itemSingular}
                          </label>
                          <input
                            type="text"
                            value={currentItem.name}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { name: e.target.value })
                            }
                            placeholder={`Ej: ${tpl.starterItems[0]?.name || 'Nombre'}`}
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
                                tpl.defaultCategories.includes(currentItem.category)
                                  ? currentItem.category
                                  : '__custom__'
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__custom__') {
                                  onUpdateCatalogItem(safeIndex, { category: e.target.value })
                                } else {
                                  setCustomCategoryInput(currentItem.category || 'Otros')
                                }
                              }}
                              className="w-full text-xs font-semibold px-2.5 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                            >
                              {tpl.defaultCategories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                              <option value="__custom__">Otra categoría...</option>
                            </select>
                            {!tpl.defaultCategories.includes(currentItem.category) && (
                              <input
                                type="text"
                                value={currentItem.category || customCategoryInput}
                                onChange={(e) => {
                                  setCustomCategoryInput(e.target.value)
                                  onUpdateCatalogItem(safeIndex, { category: e.target.value })
                                }}
                                placeholder="Escribe categoría"
                                className="mt-1.5 w-full text-xs px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                              />
                            )}
                          </div>
                        </div>

                        {/* Description + Zero-Prompt AI buttons */}
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <label className="text-xs font-bold text-slate-700">
                              Descripción breve
                            </label>
                            <div className="flex flex-wrap gap-1">
                              {[
                                { label: '✨ Redactar atractiva', intent: 'Descripción atractiva y apetitosa/vendedora' },
                                { label: '🔥 Resaltar oferta', intent: 'Enfocar en beneficio, calidad y por qué comprarlo hoy' },
                                { label: '✂️ Más corta', intent: 'Versión muy corta y directa de máximo 12 palabras' }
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
                            placeholder="Describe tamaño, material, ingredientes o qué incluye..."
                            className="w-full text-left text-xs sm:text-sm font-medium px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                          />
                        </div>

                        {/* Wholesale price */}
                        {(resolvedType === 'tienda' ||
                          showWholesaleFields ||
                          (currentItem.wholesalePrice && currentItem.wholesalePrice > 0)) ? (
                          <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-emerald-900">
                                Precio al por mayor (opcional)
                              </span>
                              {resolvedType !== 'tienda' && (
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
                              )}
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
                                Destacar como más vendido
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Sube al inicio de tu catálogo automáticamente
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
                                  badge: e.target.checked ? tpl.terms.featuredBadge : undefined
                                },
                                true
                              )
                            }
                            className="w-4 h-4 accent-amber-500 cursor-pointer"
                          />
                        </label>
                      </div>

                      {/* Right 4 cols: Photo + AI Vision Detection */}
                      <div className="sm:col-span-4 flex flex-col items-center p-3 rounded-xl border border-slate-200 bg-white text-center space-y-2.5">
                        <span className="text-xs font-bold text-slate-700">
                          Foto del {tpl.terms.itemSingular}
                        </span>

                        <CatalogIllustration
                          image={currentItem.image}
                          alt={currentItem.name}
                          className="w-24 h-24"
                        />

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleLocalFileChange(e, true)}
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
                            Describir foto con IA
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
                          <div className="w-full grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100">
                            {tpl.galleryOptions.map((opt) => (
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
              </>
            )}
          </div>
        )}

        {/* ============================================================
            STAGE 3: MANIPULACIÓN DIRECTA + GUÍA CONTEXTUAL DE IA
           ============================================================ */}
        {currentStep === 3 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Toca cualquier parte de tu web para personalizarla
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Selecciona un texto, botón o producto en la vista previa de la derecha. Yo te acompaño con sugerencias listas en un clic.
              </p>
            </div>

            {/* Quick element selector synchronized with RightLivePreview */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'brand', label: 'Marca / Logo' },
                  { key: 'heroTitle', label: 'Título Principal' },
                  { key: 'heroSubtitle', label: 'Subtítulo' },
                  { key: 'ctaButton', label: 'Botón Principal' },
                  { key: 'catalogSection', label: tpl.terms.catalogTitle },
                  { key: 'contactSection', label: 'Contacto / Horario' }
                ] as { key: SelectedElementKey; label: string }[]
              ).map((el) => (
                <button
                  key={el.key}
                  type="button"
                  onClick={() => {
                    onTogglePreviewMode('edit')
                    onSelectElement(el.key)
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    selectedElement === el.key
                      ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  {el.label}
                </button>
              ))}
            </div>

            {/* CONTEXTUAL COMPANION CARD BASED ON WHAT WAS CLICKED ON THE RIGHT */}
            {!selectedElement ? (
              <div className="p-4 rounded-2xl border-2 border-dashed border-blue-300 bg-blue-50/50 space-y-3">
                <div className="flex items-start gap-2.5">
                  <MousePointerClick className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Haz clic en cualquier elemento a la derecha
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Al tocar un título, botón, tarjeta de producto o bloque en tu vista previa, aquí aparecerán opciones guiadas por IA para cambiarlo al instante.
                    </p>
                  </div>
                </div>

                {/* General Style Theme Switcher */}
                <div className="pt-2 border-t border-blue-200/70 space-y-2">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-violet-600" />
                    O cambia el estilo visual completo:
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['moderno', 'rustico', 'urbano'] as StyleTheme[]).map((themeId) => {
                      const preset = STYLE_THEME_PRESETS[themeId]
                      const isSel = activeBranchState.styleTheme === themeId
                      return (
                        <button
                          key={themeId}
                          type="button"
                          onClick={() => onSelectStyleTheme(themeId)}
                          className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                            isSel
                              ? 'border-violet-600 bg-white shadow-xs ring-2 ring-violet-100'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div
                            className={`w-full h-9 rounded-lg border flex items-center justify-center mb-1.5 ${preset.swatchBg} ${preset.swatchBorder}`}
                          >
                            <span className={`text-sm font-bold ${preset.swatchText}`}>Aa</span>
                          </div>
                          <div className="text-xs font-extrabold text-slate-900">
                            {preset.shortName}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : selectedCatalogItem && selectedCatalogItemIndex >= 0 ? (
              /* SELECTED PRODUCT CARD IN RIGHT PREVIEW */
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600" />
                    Seleccionaste un {tpl.terms.itemSingular}: {selectedCatalogItem.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Listo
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
                      className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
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
                      className="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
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
                    className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
                  />
                </div>

                {/* Zero-Prompt AI Actions for Selected Card */}
                <div className="space-y-1.5 pt-1">
                  <span className="text-xs font-bold text-violet-900 flex items-center gap-1">
                    <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                    ¿Cómo quieres mejorar este {tpl.terms.itemSingular} con IA?
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '✨ Más tentador y vendedor', intent: 'Hacer el nombre y descripción mucho más atractivos para vender más' },
                      { label: '🤝 Más sencillo y claro', intent: 'Explicarlo en palabras simples y cotidianas' },
                      { label: '🔥 Destacar como promo', intent: 'Darle enfoque promocional y añadir badge si conviene' }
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
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 text-xs font-bold text-violet-900 transition cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* SELECTED HERO / BRAND / CTA / CONTACT / CATALOG SECTION */
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    Editando:{' '}
                    {selectedElement === 'brand'
                      ? 'Marca / Logo'
                      : selectedElement === 'heroTitle'
                      ? 'Título principal'
                      : selectedElement === 'heroSubtitle'
                      ? 'Subtítulo / Eslogan'
                      : selectedElement === 'ctaButton'
                      ? 'Botón de acción'
                      : selectedElement === 'contactSection'
                      ? 'Bloque de Contacto y Horario'
                      : tpl.terms.catalogTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Ver estilos generales
                  </button>
                </div>

                {/* Direct Editable Input for Text Elements */}
                {(selectedElement === 'brand' ||
                  selectedElement === 'heroTitle' ||
                  selectedElement === 'heroSubtitle' ||
                  selectedElement === 'ctaButton') && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Edita el texto directamente (o elige una sugerencia de IA abajo):
                      </label>
                      <input
                        type="text"
                        value={directDraft}
                        onChange={(e) => {
                          const val = e.target.value
                          setDirectDraft(val)
                          // Live preview update without polluting undo stack per keystroke
                          if (selectedElement === 'brand') {
                            onUpdateBranchDirect({ businessName: val }, false)
                          } else if (selectedElement === 'heroTitle') {
                            onUpdateBranchDirect({ heroTitle: val }, false)
                          } else if (selectedElement === 'heroSubtitle') {
                            onUpdateBranchDirect({ heroSubtitle: val, slogan: val }, false)
                          } else if (selectedElement === 'ctaButton') {
                            onUpdateBranchDirect({ buttonText: val }, false)
                          }
                        }}
                        onBlur={commitDirectDraft}
                        className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Zero-Prompt AI Intent Chips */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                        ¿Qué quieres probar aquí? La IA genera 3 ideas al instante:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: '🔥 Más vendedor', intent: 'Más persuasivo y orientado a que compren hoy' },
                          { label: '🤝 Más cercano', intent: 'Más amigable, cálido y familiar' },
                          { label: '✂️ Más corto', intent: 'Más breve, directo y fácil de leer en celular' },
                          { label: '✨ Más elegante', intent: 'Más profesional, confiable y cuidado' }
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            disabled={Boolean(aiBusyLabel)}
                            onClick={() => handleGenerateElementSuggestions(chip.intent)}
                            className="px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-200 hover:border-violet-400 text-xs font-bold text-violet-900 transition cursor-pointer"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>

                      {/* Real Gemini AI Results */}
                      {elementAISuggestions.length > 0 && (
                        <div className="space-y-1.5 pt-1 animate-fadeIn">
                          {elementAISuggestions.map((suggestion, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                if (selectedElement === 'brand') {
                                  onUpdateBranchDirect({ businessName: suggestion }, true)
                                } else if (selectedElement === 'heroSubtitle') {
                                  onUpdateBranchDirect(
                                    { heroSubtitle: suggestion, slogan: suggestion },
                                    true
                                  )
                                } else if (selectedElement === 'ctaButton') {
                                  onUpdateBranchDirect({ buttonText: suggestion }, true)
                                } else {
                                  onUpdateBranchDirect({ heroTitle: suggestion }, true)
                                }
                                setDirectDraft(suggestion)
                                onShowToast('✨ Sugerencia aplicada')
                              }}
                              className="w-full text-left px-3 py-2 rounded-xl bg-white border border-violet-300 hover:border-violet-600 hover:bg-violet-50 text-xs font-semibold text-slate-900 transition flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span>&ldquo;{suggestion}&rdquo;</span>
                              <span className="text-[11px] font-extrabold text-violet-700 shrink-0">
                                Usar esta
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {selectedElement === 'contactSection' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        Horario, dirección o zona de atención
                      </label>
                      <input
                        type="text"
                        value={activeBranchState.addressOrHours}
                        onChange={(e) =>
                          onUpdateBranchDirect({ addressOrHours: e.target.value }, false)
                        }
                        placeholder="Ej: Lun–Sáb 9am–8pm · Av. Ejercito 420 / Delivery"
                        className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        WhatsApp (+51)
                      </label>
                      <input
                        type="tel"
                        maxLength={11}
                        value={activeBranchState.whatsappNumber}
                        onChange={(e) =>
                          onUpdateBranchDirect(
                            { whatsappNumber: sanitizeWhatsappDigits(e.target.value) },
                            false
                          )
                        }
                        className="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
                      />
                    </div>
                  </div>
                )}

                {/* Visual Controls: Accent color (contrast safe) + Card/Text Size */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-blue-200/70">
                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1.5">
                      Color de botones y acentos
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {availableSwatches.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() =>
                            onUpdateBranchDirect(
                              { buttonBgColor: sw.color, accentColor: sw.color },
                              true
                            )
                          }
                          title={sw.name}
                          style={{ backgroundColor: sw.color }}
                          className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                            activeBranchState.buttonBgColor === sw.color
                              ? 'border-slate-900 scale-110 ring-2 ring-blue-300'
                              : 'border-white shadow-xs'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tamaño de lectura
                    </span>
                    <div className="flex gap-1.5">
                      {(
                        [
                          { id: 'compact', label: 'Compacto', font: 'sm' },
                          { id: 'normal', label: 'Normal', font: 'md' },
                          { id: 'large', label: 'Grande', font: 'lg' }
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onUpdateBranchDirect(
                              { cardSize: opt.id, fontSize: opt.font },
                              true
                            )
                          }
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            activeBranchState.cardSize === opt.id
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Collapsible Advanced Layout Options (kept out of the way by default) */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvancedBlocks((p) => !p)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <span>Opciones de orden y bloques (opcional)</span>
                {showAdvancedBlocks ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>

              {showAdvancedBlocks && (
                <div className="p-3 pt-0 space-y-2 border-t border-slate-100 animate-fadeIn">
                  <div className="space-y-1.5 pt-2">
                    {activeBranchState.sectionOrder.map((sec, idx) => {
                      const isHidden = activeBranchState.hiddenSections.includes(sec)
                      return (
                        <div
                          key={sec}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
                            isHidden
                              ? 'bg-slate-50 border-slate-200 opacity-65'
                              : 'bg-slate-50/70 border-slate-200'
                          }`}
                        >
                          <span className="font-semibold text-slate-700 truncate">
                            {sectionLabels[sec]}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveSection(sec, 'up')}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                              title="Subir bloque"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === activeBranchState.sectionOrder.length - 1}
                              onClick={() => handleMoveSection(sec, 'down')}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                              title="Bajar bloque"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleSectionVisibility(sec)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold border cursor-pointer ${
                                isHidden
                                  ? 'bg-white text-slate-600 border-slate-300'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {isHidden ? (
                                <>
                                  <EyeOff className="w-3 h-3" /> Oculto
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3" /> Visible
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            STAGE 4: COMPARAR VERSIONES EN EL ÁRBOL (SIN PERDER NADA)
           ============================================================ */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Compara dos versiones de tu web
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Usa el Árbol de Versiones de arriba para probar un estilo distinto con tus mismos {items.length} {tpl.terms.itemPlural}.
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
                      ¿Qué otro estilo te gustaría comparar con tu versión actual?
                    </h3>
                    <p className="text-xs text-orange-900 mt-0.5 leading-relaxed">
                      Elige una dirección y la IA creará una Rama Alternativa en el árbol manteniendo intactos tus productos y precios:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      dir: 'elegante' as const,
                      title: '✨ Elegante y confiable',
                      sub: 'Limpio, sobrio y ordenado'
                    },
                    {
                      dir: 'promocional' as const,
                      title: '🔥 Llamativo y directo',
                      sub: 'Alto contraste y ofertas'
                    },
                    {
                      dir: 'cercano' as const,
                      title: '🤝 Cálido y tradicional',
                      sub: 'Acogedor y familiar'
                    }
                  ].map((opt) => (
                    <button
                      key={opt.dir}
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
                  {/* Principal */}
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
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {STYLE_THEME_PRESETS[principalBranch.styleTheme].name}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        &ldquo;{principalBranch.heroTitle}&rdquo;
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200 text-xs font-bold">
                      <span className={activeBranch === 'principal' ? 'text-violet-700' : 'text-slate-500'}>
                        {activeBranch === 'principal' ? '✓ Seleccionada' : 'Ver esta versión'}
                      </span>
                    </div>
                  </button>

                  {/* Alternativa */}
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
                      <h3 className="text-sm font-extrabold text-orange-950">
                        {STYLE_THEME_PRESETS[alternativeBranch.styleTheme].name}
                      </h3>
                      <p className="text-xs text-orange-900 line-clamp-2">
                        &ldquo;{alternativeBranch.heroTitle}&rdquo;
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-orange-200 text-xs font-bold">
                      <span className={activeBranch === 'alternativa' ? 'text-orange-800' : 'text-slate-500'}>
                        {activeBranch === 'alternativa' ? '✓ Seleccionada' : 'Ver esta versión'}
                      </span>
                    </div>
                  </button>
                </div>

                {branchAIReason && (
                  <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/75 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-950 leading-relaxed">
                      <strong>Por qué funciona esta alternativa:</strong> {branchAIReason}
                    </p>
                  </div>
                )}

                {activeBranch === 'alternativa' && (
                  <button
                    type="button"
                    onClick={onPromoteAlternativeToPrincipal}
                    className="w-full py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
                  >
                    ✓ Me gusta más esta versión: convertirla en mi Principal
                  </button>
                )}

                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 text-xs text-slate-600">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    También puedes hacer clic en cualquier estilo en el Árbol de Versiones superior para seguir afinándola.
                  </span>
                </div>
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
                Comprueba que todo esté listo antes de compartir tu enlace con tus clientes.
              </p>
            </div>

            {/* Dynamic Audit + 1-click AI Auto-fix */}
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
                        Ir a completar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Domain Selector */}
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

            {/* Published Confirmation + Operational Tools */}
            {isPublished && (
              <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 space-y-3 animate-fadeIn">
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-950">
                    🎉 ¡Tu web ya está lista en Modo Cliente!
                  </h3>
                  <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                    Dirección: <span className="underline font-extrabold">https://{fullDomain}</span>
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Prueba hacer clic en cualquier producto a la derecha para simular un pedido real por WhatsApp.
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

                {/* AI Launch Message */}
                <div className="pt-1 space-y-2">
                  <button
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={handleGenerateWhatsAppLaunch}
                    className="w-full py-2 px-3 rounded-xl bg-white hover:bg-violet-50 border border-violet-300 text-violet-900 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                    Crear mensaje de estreno para mis estados de WhatsApp con IA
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
          <span className="text-xs text-slate-400 font-medium">
            Paso 1 de 5 · Guardado automático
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
              ? 'Continuar a Catálogo'
              : currentStep === 2
              ? 'Ir a Edición Directa'
              : currentStep === 3
              ? hasAlternativeBranch
                ? 'Comparar versiones'
                : 'Revisar o comparar'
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
