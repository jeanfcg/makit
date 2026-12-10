'use client'

import React, { useRef, useState } from 'react'
import {
  ActiveBranch,
  BranchSiteState,
  BusinessType,
  CatalogItem,
  PreviewMode,
  SectionKey,
  SelectedElementKey,
  StepNumber,
  StyleTheme
} from './types'
import {
  ACCENT_SWATCHES,
  RUBRO_TEMPLATES,
  STYLE_THEME_PRESETS,
  getContextualAIRecommendation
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
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  Globe,
  ImagePlus,
  Maximize2,
  MousePointerClick,
  Palette,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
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
  onSelectBusinessType: (type: BusinessType) => void
  onRestoreRubroDefaults: () => void
  onUpdateBaseFields: (updates: Partial<BranchSiteState>) => void
  onSelectStyleTheme: (theme: StyleTheme) => void
  onAddCatalogItem: () => void
  onUpdateCatalogItem: (index: number, updates: Partial<CatalogItem>) => void
  onDeleteCatalogItem: (index: number) => void
  onMoveCatalogItem: (index: number, direction: 'up' | 'down') => void
  onUpdateBranchDirect: (updates: Partial<BranchSiteState>, recordUndo?: boolean) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onTogglePreviewMode: (mode: PreviewMode) => void
  onUndo: () => void
  onRedo: () => void
  onOpenAlternativeBranch: () => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onSyncPrincipalCatalogToAlt: () => void
  onSetCompareLayout: (layout: 'split' | 'single') => void
  onSetDomainExtension: (ext: '.pe' | '.mak-it.app') => void
  onSetCustomSlug: (slug: string) => void
  onPublishWeb: () => void
  onCopyCatalogWhatsApp: () => Promise<boolean>
  onOpenPrintModal: () => void
  onGoToStep: (step: StepNumber) => void
}

export const CenterWizardPanel: React.FC<CenterWizardPanelProps> = ({
  currentStep,
  businessType,
  activeBranch,
  hasAlternativeBranch,
  activeBranchState,
  principalBranch,
  alternativeBranch,
  previewMode,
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
  onSelectBusinessType,
  onRestoreRubroDefaults,
  onUpdateBaseFields,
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
  onOpenAlternativeBranch,
  onSwitchBranch,
  onSyncPrincipalCatalogToAlt,
  onSetCompareLayout,
  onSetDomainExtension,
  onSetCustomSlug,
  onPublishWeb,
  onCopyCatalogWhatsApp,
  onOpenPrintModal,
  onGoToStep
}) => {
  const [activeItemIndex, setActiveItemIndex] = useState(0)
  const [showWholesaleFields, setShowWholesaleFields] = useState(false)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false)
  const [copiedBroadcast, setCopiedBroadcast] = useState(false)
  const [customCategoryInput, setCustomCategoryInput] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const resolvedType: BusinessType = businessType || 'restaurante'
  const tpl = RUBRO_TEMPLATES[resolvedType]
  const items = activeBranchState.items
  const safeIndex = Math.min(activeItemIndex, Math.max(0, items.length - 1))
  const currentItem = items[safeIndex]

  const stepperItems: { num: StepNumber; label: string }[] = [
    { num: 1, label: '1. Negocio' },
    { num: 2, label: '2. Estilo' },
    { num: 3, label: '3. Catálogo' },
    { num: 4, label: '4. Edición' },
    { num: 5, label: '5. Ramas' },
    { num: 6, label: '6. Comparar' },
    { num: 7, label: '7. Publicar' }
  ]

  const handleLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !currentItem) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 640, 0.78)
      onUpdateCatalogItem(safeIndex, { image: dataUrl })
      setShowGalleryPicker(false)
    } catch (err) {
      console.error('Upload error:', err)
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ''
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
    contact: 'Bloque de WhatsApp y Contacto'
  }

  const auditChecks = computeDynamicAudit(activeBranchState, businessType)
  const slugBase = customSlug || 'mi-negocio'
  const domainPe = `${slugBase}.pe`
  const domainFree = `${slugBase}.mak-it.app`

  const altRecommendation =
    hasAlternativeBranch && alternativeBranch
      ? getContextualAIRecommendation(
          resolvedType,
          principalBranch.styleTheme,
          alternativeBranch.styleTheme
        )
      : null

  return (
    <div
      data-gaze-zone="center"
      className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between h-full"
    >
      <div className="space-y-5">
        {/* 7-STEP COMPACT STEPPER */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 text-xs">
          {stepperItems.map((step) => {
            const isActive = currentStep === step.num
            const isDone = currentStep > step.num

            return (
              <button
                key={step.num}
                type="button"
                onClick={() => onGoToStep(step.num)}
                className={`px-2.5 py-1.5 rounded-full font-bold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-amber-400 text-slate-950 shadow-xs ring-2 ring-amber-200'
                    : isDone
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    : 'text-slate-500 bg-slate-100/70 hover:bg-slate-200/70'
                }`}
              >
                {isDone && <Check className="w-3 h-3 inline mr-1 text-emerald-700" />}
                {step.label}
              </button>
            )
          })}
        </div>

        {/* ============================================================
            STEP 1: TIPO DE NEGOCIO Y DATOS BASE
           ============================================================ */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 1: ¿Qué tipo de negocio tienes?
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Elige tu rubro y coloca tus datos básicos. Podrás editar o borrar cualquier texto cuando quieras.
              </p>
            </div>

            {/* 3 Real Rubro Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Rubro 1: Restaurante / Comida */}
              <button
                type="button"
                onClick={() => onSelectBusinessType('restaurante')}
                className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  businessType === 'restaurante'
                    ? 'border-amber-500 bg-amber-50/70 shadow-sm ring-2 ring-amber-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 mb-2.5">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Restaurante / Comida</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Platos, carta del día, destacados y reservas o delivery.
                </p>
              </button>

              {/* Rubro 2: Tienda / Confección y Artesanías */}
              <button
                type="button"
                onClick={() => onSelectBusinessType('tienda')}
                className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  businessType === 'tienda'
                    ? 'border-violet-600 bg-violet-50/60 shadow-sm ring-2 ring-violet-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 mb-2.5">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Tienda / Confección</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Mandiles, prendas, artesanías con tallas y precio por mayor.
                </p>
              </button>

              {/* Rubro 3: Landing de Servicios */}
              <button
                type="button"
                onClick={() => onSelectBusinessType('servicios')}
                className={`flex flex-col items-start text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                  businessType === 'servicios'
                    ? 'border-blue-600 bg-blue-50/60 shadow-sm ring-2 ring-blue-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 mb-2.5">
                  <Briefcase className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">Landing de Servicios</h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Asesorías, talleres, servicios a domicilio y agendar cita.
                </p>
              </button>
            </div>

            {/* Real Editable Business Base Form */}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800">
                  Datos de tu negocio {businessType ? `(${tpl.shortLabel})` : ''}
                </span>
                {businessType && (
                  <button
                    type="button"
                    onClick={onRestoreRubroDefaults}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:text-violet-900 bg-violet-50 px-2.5 py-1 rounded-lg border border-violet-200 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Cargar ejemplo de {tpl.shortLabel}
                  </button>
                )}
              </div>

              {!businessType && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                  👆 Primero elige uno de los 3 rubros arriba para cargar una plantilla editable acorde a tu negocio.
                </div>
              )}

              <div className="space-y-3">
                {/* Business Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombre de tu negocio
                  </label>
                  <input
                    type="text"
                    value={activeBranchState.businessName}
                    onChange={(e) =>
                      onUpdateBaseFields({ businessName: e.target.value })
                    }
                    placeholder={tpl.terms.namePlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                {/* Short Slogan */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Eslogan corto o frase de bienvenida
                  </label>
                  <input
                    type="text"
                    value={activeBranchState.slogan}
                    onChange={(e) =>
                      onUpdateBaseFields({
                        slogan: e.target.value,
                        heroSubtitle: e.target.value
                      })
                    }
                    placeholder={tpl.terms.sloganPlaceholder}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                </div>

                {/* WhatsApp +51 */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Número de WhatsApp para pedidos o citas
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-violet-500">
                    <span className="px-3 py-2.5 bg-emerald-50 text-emerald-800 font-extrabold text-sm border-r border-slate-200 select-none">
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
                      className="w-full px-3.5 py-2.5 text-sm font-bold text-slate-800 focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Tus clientes enviarán pedidos directos a {formatWhatsAppDisplay(activeBranchState.whatsappNumber)}.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            STEP 2: ESTILO VISUAL
           ============================================================ */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 2: {tpl.terms.step2Heading}
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Cambia colores, fondos y letra al instante en tu vista previa. Todos mantienen lectura clara.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {(['moderno', 'rustico', 'urbano'] as StyleTheme[]).map((themeId) => {
                const preset = STYLE_THEME_PRESETS[themeId]
                const isSelected = activeBranchState.styleTheme === themeId

                return (
                  <button
                    key={themeId}
                    type="button"
                    onClick={() => onSelectStyleTheme(themeId)}
                    className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all relative cursor-pointer ${
                      isSelected
                        ? 'border-violet-600 bg-violet-50/40 shadow-sm ring-2 ring-violet-200'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div
                      className={`w-full h-22 rounded-xl border flex items-center justify-center relative mb-3 ${preset.swatchBg} ${preset.swatchBorder}`}
                    >
                      <span
                        className={`text-3xl font-bold ${preset.swatchText} ${
                          preset.fontFamily === 'serif'
                            ? 'font-serif'
                            : preset.fontFamily === 'display'
                            ? 'font-black italic tracking-wider'
                            : 'font-sans'
                        }`}
                      >
                        Aa
                      </span>
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-5 h-5 bg-emerald-600 text-white rounded-full flex items-center justify-center shadow-xs">
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </div>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{preset.name}</h3>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      {preset.description}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2.5">
              <Palette className="w-4 h-4 text-violet-600 shrink-0" />
              <span>
                Estilo actual: <strong className="text-slate-900">{STYLE_THEME_PRESETS[activeBranchState.styleTheme].name}</strong> ·{' '}
                {STYLE_THEME_PRESETS[activeBranchState.styleTheme].previewLabel}.
              </span>
            </div>
          </div>
        )}

        {/* ============================================================
            STEP 3: CATÁLOGO, PRECIOS Y EXTRAS HTA
           ============================================================ */}
        {currentStep === 3 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Paso 3: {tpl.terms.step3Heading}
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Agrega, ordena o sube tus propias fotos. Los destacados suben primero automáticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onAddCatalogItem()
                  setActiveItemIndex(items.length)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs transition cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar {tpl.terms.itemSingular}
              </button>
            </div>

            {/* Item selector strip with reorder & delete */}
            {items.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 text-center space-y-2 bg-slate-50">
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
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {items.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveItemIndex(idx)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer border ${
                        safeIndex === idx
                          ? 'bg-violet-600 text-white border-violet-700 shadow-xs'
                          : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {item.isFeatured && (
                        <Star
                          className={`w-3 h-3 ${
                            safeIndex === idx
                              ? 'fill-amber-300 text-amber-300'
                              : 'fill-amber-500 text-amber-500'
                          }`}
                        />
                      )}
                      <span className="max-w-[120px] truncate">
                        {idx + 1}. {item.name || `Sin nombre`}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Active Item Editor */}
                {currentItem && (
                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3.5">
                    {/* Top item action bar: Reorder + Delete */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                      <span className="text-xs font-extrabold text-slate-800">
                        Editando {tpl.terms.itemSingular} {safeIndex + 1} de {items.length}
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
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-bold cursor-pointer ml-1"
                          title="Eliminar ítem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Quitar
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                      {/* Left 8 cols: Name, Price, Wholesale, Category, Description */}
                      <div className="sm:col-span-8 space-y-3">
                        {/* Name */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Nombre del {tpl.terms.itemSingular}
                          </label>
                          <input
                            type="text"
                            value={currentItem.name}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { name: e.target.value })
                            }
                            placeholder={`Ej: ${tpl.starterItems[0]?.name || 'Nombre'}`}
                            className="w-full text-xs font-semibold px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                          />
                        </div>

                        {/* Price + Wholesale Price */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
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
                                className="w-full px-2.5 py-2 text-xs font-bold text-slate-900 focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Category selector */}
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                              Categoría (agrupa tu catálogo)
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

                        {/* Wholesale price (Always visible for Tienda, toggleable for others) */}
                        {(resolvedType === 'tienda' ||
                          showWholesaleFields ||
                          (currentItem.wholesalePrice && currentItem.wholesalePrice > 0)) ? (
                          <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-emerald-900">
                                Precio al por mayor / docena (opcional)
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
                                  className="text-[10px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  Quitar
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div className="flex items-center rounded-lg border border-emerald-200 bg-white overflow-hidden">
                                <span className="px-2 py-1.5 bg-emerald-100/70 text-emerald-900 font-bold text-[11px] border-r border-emerald-200">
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
                            className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 underline cursor-pointer"
                          >
                            + Añadir precio al por mayor / docena (opcional)
                          </button>
                        )}

                        {/* HTA Task 1: Quick Suggested Price Calculator */}
                        <PriceCalculator
                          onApplyPrice={(suggested) =>
                            onUpdateCatalogItem(safeIndex, { price: suggested })
                          }
                        />

                        {/* HTA Task 2: Featured Toggle Switch */}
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
                                Producto más vendido / Destacado
                              </span>
                              <span className="text-[10px] text-slate-500">
                                Aparecerá primero en tu web con insignia especial
                              </span>
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            checked={Boolean(currentItem.isFeatured)}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, {
                                isFeatured: e.target.checked,
                                badge: e.target.checked ? tpl.terms.featuredBadge : undefined
                              })
                            }
                            className="w-4 h-4 accent-amber-500 cursor-pointer"
                          />
                        </label>

                        {/* Description (left-aligned) */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 mb-1">
                            Descripción (alineada a la izquierda para lectura rápida)
                          </label>
                          <textarea
                            rows={2}
                            value={currentItem.description}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { description: e.target.value })
                            }
                            placeholder="Describe tamaño, material, ingredientes o qué incluye..."
                            className="w-full text-left text-xs font-medium px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                          />
                        </div>
                      </div>

                      {/* Right 4 cols: Real Local Photo Upload + Quick Gallery */}
                      <div className="sm:col-span-4 flex flex-col items-center p-3 rounded-xl border border-slate-200 bg-white text-center space-y-2.5">
                        <span className="text-[11px] font-bold text-slate-700">
                          Foto del {tpl.terms.itemSingular}
                        </span>

                        <CatalogIllustration
                          image={currentItem.image}
                          alt={currentItem.name}
                          className="w-24 h-24"
                        />

                        {/* Hidden real file input */}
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
                          className="w-full py-2 px-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-[11px] rounded-xl transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Subir foto del dispositivo
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowGalleryPicker((p) => !p)}
                          className="w-full py-1.5 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] rounded-lg transition flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          {showGalleryPicker ? 'Ocultar galería' : 'Galería rápida'}
                        </button>

                        {showGalleryPicker && (
                          <div className="w-full grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100">
                            {tpl.galleryOptions.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  onUpdateCatalogItem(safeIndex, { image: opt.image })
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
            STEP 4: EDICIÓN DIRECTA (MANIPULACIÓN CON EL CURSOR)
           ============================================================ */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Paso 4: Toca tu web y ajústala a tu gusto
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Pasa el mouse o haz clic directo en tu web de la derecha para editar textos, colores, tamaños o bloques.
                </p>
              </div>
            </div>

            {/* Mode Switch & Undo/Redo Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50">
              {/* Edit vs Customer Mode Toggle (prevents mode errors!) */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => onTogglePreviewMode('edit')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                    previewMode === 'edit'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  ✏️ Editar
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePreviewMode('customer')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                    previewMode === 'customer'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  👀 Probar como cliente
                </button>
              </div>

              {/* Real Undo / Redo */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
                  title="Deshacer (Ctrl+Z)"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Deshacer {undoCount > 0 ? `(${undoCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={onRedo}
                  disabled={!canRedo}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
                  title="Rehacer (Ctrl+Y)"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                  Rehacer {redoCount > 0 ? `(${redoCount})` : ''}
                </button>
              </div>
            </div>

            {/* Quick element selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <MousePointerClick className="w-3.5 h-3.5 text-blue-600" />
                Elemento seleccionado para ajustar:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: 'brand', label: 'Logo / Nombre' },
                    { key: 'heroTitle', label: 'Título Principal' },
                    { key: 'heroSubtitle', label: 'Subtítulo' },
                    { key: 'ctaButton', label: 'Botón Principal' },
                    { key: 'catalogSection', label: tpl.terms.catalogTitle }
                  ] as { key: SelectedElementKey; label: string }[]
                ).map((el) => (
                  <button
                    key={el.key}
                    type="button"
                    onClick={() => {
                      onTogglePreviewMode('edit')
                      onSelectElement(el.key)
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      selectedElement === el.key
                        ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                    }`}
                  >
                    {el.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Contextual Editor for Selected Element */}
            <div className="p-3.5 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
              {/* Inline text editor for selected text element */}
              {(selectedElement === 'brand' ||
                selectedElement === 'heroTitle' ||
                selectedElement === 'heroSubtitle' ||
                selectedElement === 'ctaButton' ||
                !selectedElement) && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {selectedElement === 'brand'
                      ? 'Editar nombre / logo:'
                      : selectedElement === 'heroSubtitle'
                      ? 'Editar subtítulo:'
                      : selectedElement === 'ctaButton'
                      ? 'Editar texto del botón:'
                      : 'Editar título principal:'}
                  </label>
                  <input
                    type="text"
                    value={
                      selectedElement === 'brand'
                        ? activeBranchState.businessName
                        : selectedElement === 'heroSubtitle'
                        ? activeBranchState.heroSubtitle
                        : selectedElement === 'ctaButton'
                        ? activeBranchState.buttonText
                        : activeBranchState.heroTitle
                    }
                    onChange={(e) => {
                      const val = e.target.value
                      if (selectedElement === 'brand') {
                        onUpdateBranchDirect({ businessName: val }, true)
                      } else if (selectedElement === 'heroSubtitle') {
                        onUpdateBranchDirect({ heroSubtitle: val }, true)
                      } else if (selectedElement === 'ctaButton') {
                        onUpdateBranchDirect({ buttonText: val }, true)
                      } else {
                        onUpdateBranchDirect({ heroTitle: val }, true)
                      }
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              )}

              {/* 3 Real AI Variations adapted to Rubro */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-violet-900 flex items-center gap-1">
                  <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                  3 Variaciones IA listas para {tpl.shortLabel}:
                </span>
                <div className="grid grid-cols-1 gap-1.5">
                  {(selectedElement === 'heroSubtitle'
                    ? tpl.aiVariations.heroSubtitle
                    : selectedElement === 'ctaButton'
                    ? tpl.aiVariations.ctaButton
                    : selectedElement === 'brand'
                    ? tpl.aiVariations.brandTag
                    : tpl.aiVariations.heroTitle
                  ).map((suggestion, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        if (selectedElement === 'heroSubtitle') {
                          onUpdateBranchDirect({ heroSubtitle: suggestion }, true)
                        } else if (selectedElement === 'ctaButton') {
                          onUpdateBranchDirect({ buttonText: suggestion }, true)
                        } else if (selectedElement === 'brand') {
                          onUpdateBranchDirect({ businessName: suggestion }, true)
                        } else {
                          onUpdateBranchDirect({ heroTitle: suggestion }, true)
                        }
                      }}
                      className="text-left px-3 py-1.5 rounded-lg bg-white border border-violet-200 hover:border-violet-500 hover:bg-violet-50 text-xs font-semibold text-slate-800 transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">&ldquo;{suggestion}&rdquo;</span>
                      <span className="text-[10px] font-bold text-violet-700 shrink-0">
                        Aplicar
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Accent colors + Size + Hover Animation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-blue-200/70">
                <div>
                  <span className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Color de acento y botón
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ACCENT_SWATCHES.map((sw) => (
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
                        className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                          activeBranchState.buttonBgColor === sw.color
                            ? 'border-slate-900 scale-110 ring-2 ring-blue-300'
                            : 'border-white shadow-xs'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-bold text-slate-700 mb-1.5">
                    Tamaño de tarjetas y textos
                  </span>
                  <div className="flex gap-1">
                    {(
                      [
                        { id: 'compact', label: 'Chico', font: 'sm' },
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
                        className={`flex-1 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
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

              {/* Hover animation toggle */}
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200 cursor-pointer">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                  Animación al pasar el cursor sobre tarjetas
                </span>
                <input
                  type="checkbox"
                  checked={activeBranchState.cardElevation}
                  onChange={(e) =>
                    onUpdateBranchDirect({ cardElevation: e.target.checked }, true)
                  }
                  className="w-4 h-4 accent-violet-600 cursor-pointer"
                />
              </label>
            </div>

            {/* Section Order & Show/Hide Blocks */}
            <div className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
              <span className="text-xs font-bold text-slate-800 block">
                Mover u ocultar bloques de tu página
              </span>
              <div className="space-y-1.5">
                {activeBranchState.sectionOrder.map((sec, idx) => {
                  const isHidden = activeBranchState.hiddenSections.includes(sec)
                  return (
                    <div
                      key={sec}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
                        isHidden ? 'bg-slate-50 border-slate-200 opacity-65' : 'bg-slate-50/70 border-slate-200'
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
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border cursor-pointer ${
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
          </div>
        )}

        {/* ============================================================
            STEP 5: RAMAS ALTERNATIVAS (EXPLORAR SIN RIESGO)
           ============================================================ */}
        {currentStep === 5 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 5: Prueba otro estilo sin perder nada
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Abre una Rama Naranja para probar otros colores, letras o títulos con tus mismos {items.length} {tpl.terms.itemPlural}.
              </p>
            </div>

            {!hasAlternativeBranch || !alternativeBranch ? (
              <div className="p-5 rounded-2xl border-2 border-dashed border-orange-400 bg-orange-50/70 space-y-3 text-center">
                <div className="w-12 h-12 rounded-2xl bg-orange-500 text-white flex items-center justify-center mx-auto shadow-sm">
                  <GitBranch className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-extrabold text-orange-950">
                  Crea una copia segura para experimentar
                </h3>
                <p className="text-xs text-orange-900 max-w-md mx-auto leading-relaxed">
                  Clonaremos tus {principalBranch.items.length} {tpl.terms.itemPlural}, fotos, precios y datos en una{' '}
                  <strong>Rama Naranja</strong> aparte. Tu Rama Principal ({STYLE_THEME_PRESETS[principalBranch.styleTheme].name}) quedará intacta.
                </p>
                <button
                  type="button"
                  onClick={onOpenAlternativeBranch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-sm transition cursor-pointer"
                >
                  <GitBranch className="w-4 h-4" />
                  Probar otro estilo en rama nueva
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Switcher between Principal & Naranja */}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onSwitchBranch('principal')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      activeBranch === 'principal'
                        ? 'bg-violet-600 text-white border-violet-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Rama Principal ({STYLE_THEME_PRESETS[principalBranch.styleTheme].shortName})
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchBranch('alternativa')}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border-2 border-dashed transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeBranch === 'alternativa'
                        ? 'bg-orange-500 text-white border-orange-700 shadow-xs'
                        : 'bg-orange-50 text-orange-900 border-orange-400 hover:bg-orange-100'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    Rama Naranja ({STYLE_THEME_PRESETS[alternativeBranch.styleTheme].shortName})
                  </button>
                </div>

                {/* Controls for active branch (auto-prompts editing Naranja!) */}
                <div className="p-4 rounded-2xl border-2 border-dashed border-orange-400 bg-orange-50/50 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-orange-950 flex items-center gap-1.5">
                      <GitBranch className="w-4 h-4 text-orange-600" />
                      Personaliza la {activeBranch === 'alternativa' ? 'Rama Naranja' : 'Rama Principal'}
                    </span>
                    <button
                      type="button"
                      onClick={onSyncPrincipalCatalogToAlt}
                      className="text-[11px] font-bold text-orange-800 hover:text-orange-950 underline cursor-pointer"
                    >
                      Copiar últimos ítems desde Principal
                    </button>
                  </div>

                  {/* Style theme cards */}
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
                              ? 'border-orange-600 bg-white shadow-xs'
                              : 'border-orange-200/80 bg-white/70 hover:bg-white'
                          }`}
                        >
                          <div className={`w-full h-8 rounded-lg border flex items-center justify-center mb-1.5 ${preset.swatchBg} ${preset.swatchBorder}`}>
                            <span className={`text-sm font-bold ${preset.swatchText}`}>Aa</span>
                          </div>
                          <div className="text-[11px] font-extrabold text-slate-900 leading-tight">
                            {preset.shortName}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Palette + Typography + Copy variation for branch */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-bold text-slate-700 mb-1">
                        Color principal en esta rama
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ACCENT_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() =>
                              onUpdateBranchDirect(
                                { buttonBgColor: sw.color, accentColor: sw.color },
                                true
                              )
                            }
                            style={{ backgroundColor: sw.color }}
                            className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                              activeBranchState.buttonBgColor === sw.color
                                ? 'border-slate-900 scale-110'
                                : 'border-white shadow-xs'
                            }`}
                            title={sw.name}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block text-[11px] font-bold text-slate-700 mb-1">
                        Tipo de letra
                      </span>
                      <div className="flex gap-1">
                        {(
                          [
                            { id: 'sans', label: 'Limpia' },
                            { id: 'serif', label: 'Clásica' },
                            { id: 'display', label: 'Fuerte' }
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => onUpdateBranchDirect({ fontFamily: f.id }, true)}
                            className={`flex-1 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              activeBranchState.fontFamily === f.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Quick Copy Variation */}
                  <div>
                    <span className="block text-[11px] font-bold text-slate-700 mb-1">
                      Probar otro titular en esta rama:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.aiVariations.heroTitle.map((titleVar, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onUpdateBranchDirect({ heroTitle: titleVar }, true)}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border font-semibold transition cursor-pointer ${
                            activeBranchState.heroTitle === titleVar
                              ? 'bg-orange-500 text-white border-orange-600'
                              : 'bg-white text-slate-700 border-orange-200 hover:bg-orange-100/60'
                          }`}
                        >
                          {titleVar}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Zero Risk Guarantee */}
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/80 flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  <p className="text-xs text-emerald-950 font-medium">
                    <strong>Sin riesgo:</strong> todos tus {principalBranch.items.length} {tpl.terms.itemPlural}, fotos y precios de la Rama Principal están guardados intactos.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            STEP 6: COMPARAR Y ELEGIR VERSIÓN
           ============================================================ */}
        {currentStep === 6 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Paso 6: Compara y elige tu versión ganadora
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Mira ambas versiones lado a lado con tus datos reales y deja activa la que más te convenza.
                </p>
              </div>
              {hasAlternativeBranch && (
                <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px]">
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
              <div className="p-5 rounded-2xl border-2 border-dashed border-orange-400 bg-orange-50/70 space-y-3 text-center">
                <p className="text-xs font-bold text-orange-950">
                  Aún no has abierto una Rama Naranja para comparar lado a lado.
                </p>
                <button
                  type="button"
                  onClick={onOpenAlternativeBranch}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
                >
                  <GitBranch className="w-4 h-4" />
                  Crear Rama Naranja para comparar
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Principal Summary Card */}
                  <button
                    type="button"
                    onClick={() => onSwitchBranch('principal')}
                    className={`p-4 rounded-2xl border-2 text-left transition flex flex-col justify-between cursor-pointer ${
                      activeBranch === 'principal'
                        ? 'border-violet-600 bg-violet-50/60 ring-2 ring-violet-200 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700">
                        Rama Principal
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {STYLE_THEME_PRESETS[principalBranch.styleTheme].name}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        &ldquo;{principalBranch.heroTitle}&rdquo;
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {principalBranch.businessName} · {principalBranch.items.length} {tpl.terms.itemPlural}
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-bold">
                      <span className={activeBranch === 'principal' ? 'text-violet-700' : 'text-slate-500'}>
                        {activeBranch === 'principal' ? '✓ Elegida para publicar' : 'Elegir esta versión'}
                      </span>
                    </div>
                  </button>

                  {/* Alternative (Orange) Summary Card */}
                  <button
                    type="button"
                    onClick={() => onSwitchBranch('alternativa')}
                    className={`p-4 rounded-2xl border-2 border-dashed text-left transition relative flex flex-col justify-between cursor-pointer ${
                      activeBranch === 'alternativa'
                        ? 'border-orange-600 bg-orange-50/80 ring-2 ring-orange-200 shadow-xs'
                        : 'border-orange-300 bg-white hover:border-orange-400'
                    }`}
                  >
                    {altRecommendation?.recommendedBranch === 'alternativa' && (
                      <span className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold shadow-xs">
                        Sugerida por la IA
                      </span>
                    )}
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-orange-700">
                        <GitBranch className="w-3 h-3" /> Rama Naranja
                      </span>
                      <h3 className="text-sm font-extrabold text-orange-950">
                        {STYLE_THEME_PRESETS[alternativeBranch.styleTheme].name}
                      </h3>
                      <p className="text-xs text-orange-900 line-clamp-2">
                        &ldquo;{alternativeBranch.heroTitle}&rdquo;
                      </p>
                      <p className="text-[11px] text-orange-800">
                        {alternativeBranch.businessName} · {alternativeBranch.items.length} {tpl.terms.itemPlural}
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-orange-200 flex items-center justify-between text-xs font-bold">
                      <span className={activeBranch === 'alternativa' ? 'text-orange-800' : 'text-slate-500'}>
                        {activeBranch === 'alternativa' ? '✓ Elegida para publicar' : 'Elegir esta versión'}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Contextual AI Recommendation */}
                {altRecommendation && (
                  <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/75 flex items-start gap-2.5">
                    <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-extrabold text-emerald-950">
                        {altRecommendation.headline}
                      </h4>
                      <p className="text-xs text-emerald-900 leading-relaxed">
                        {altRecommendation.reason}
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ============================================================
            STEP 7 (FINAL): REVISIÓN IA, PUBLICACIÓN Y HERRAMIENTAS HTA
           ============================================================ */}
        {currentStep === 7 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 7: Revisión final y publicación
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                La IA revisó tus datos reales de la{' '}
                <strong>{activeBranch === 'alternativa' ? 'Rama Naranja' : 'Rama Principal'}</strong>. Elige tu enlace y publica.
              </p>
            </div>

            {/* Dynamic AI Audit */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-violet-600" />
                  Revisión automática de tus datos reales
                </h3>
                <span className="text-[11px] font-bold text-slate-600">
                  {auditChecks.filter((c) => c.ok).length}/{auditChecks.length} listos
                </span>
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
                        className="px-2 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-900 hover:bg-amber-100 shrink-0 cursor-pointer"
                      >
                        Completar
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Dynamic Domain Selector based on Real Business Name */}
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
                  className="text-xs font-bold px-2.5 py-1 rounded-lg border border-slate-300 bg-white w-36 text-right focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  <div className="text-[11px] text-emerald-700 font-bold mt-0.5">
                    ✓ Disponible · Dominio Perú (.pe)
                  </div>
                </button>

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
                  <div className="text-[11px] text-slate-600 font-semibold mt-0.5">
                    ✓ Gratis para empezar al instante
                  </div>
                </button>
              </div>
            </div>

            {/* Publish Confirmation & Operational Tools (HTA Tareas 2, 4 & 5) */}
            {isPublished && (
              <div className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 space-y-3 animate-fadeIn">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-emerald-950">
                      🎉 ¡Tu web ya está publicada en línea!
                    </h3>
                    <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                      Enlace activo:{' '}
                      <span className="underline font-extrabold">https://{fullDomain}</span>
                    </p>
                    <p className="text-[11px] text-emerald-700 mt-1">
                      La vista previa de la derecha está ahora en <strong>Modo Cliente</strong>: haz clic en cualquier tarjeta para probar un pedido real por WhatsApp.
                    </p>
                  </div>
                </div>

                {/* Operational Tools (HTA Tasks 4 & 5) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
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
                    {copiedBroadcast
                      ? '✓ ¡Mensaje copiado!'
                      : 'Copiar mensaje con mi catálogo para WhatsApp'}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenPrintModal}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    Imprimir / Descargar Catálogo Físico con QR
                  </button>
                </div>
              </div>
            )}

            {/* Also allow testing QR / WhatsApp copy before publishing as subtle helper */}
            {!isPublished && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenPrintModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-bold transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Vista previa de Catálogo QR
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM NAVIGATION BAR */}
      <div className="pt-5 mt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {currentStep === 1 ? (
          <div className="text-[11px] text-slate-400 font-medium">
            Paso 1 de 7
          </div>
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

        {currentStep < 7 ? (
          <button
            type="button"
            disabled={currentStep === 1 && !businessType}
            onClick={() => onGoToStep((currentStep + 1) as StepNumber)}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-xs transition ${
              currentStep === 1 && !businessType
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer'
            }`}
          >
            {currentStep === 3
              ? 'Ir a Edición Directa'
              : currentStep === 4
              ? 'Explorar Ramas'
              : currentStep === 5
              ? 'Ir a Comparar'
              : currentStep === 6
              ? 'Ir a Revisión y Publicar'
              : 'Siguiente'}
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onPublishWeb}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {isPublished ? 'Actualizar web publicada' : '🚀 Publicar mi web'}
          </button>
        )}
      </div>
    </div>
  )
}
