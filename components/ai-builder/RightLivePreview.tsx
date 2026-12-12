'use client'

import React, { useEffect, useState } from 'react'
import {
  ActiveBranch,
  BranchSiteState,
  BusinessType,
  CatalogItem,
  DeviceViewport,
  PreviewMode,
  SectionKey,
  SelectedElementKey,
  StepNumber
} from './types'
import {
  ACCENT_SWATCHES,
  RUBRO_TEMPLATES,
  STYLE_THEME_PRESETS
} from './rubroConfig'
import { CatalogIllustration } from './CatalogIllustration'
import { OrderWhatsAppModal } from './OrderWhatsAppModal'
import {
  buildWhatsAppUrl,
  formatPEN,
  formatWhatsAppDisplay,
  getContrastTextColor,
  sortAndGroupCatalog
} from './utils'
import {
  GeminiNotConfiguredError,
  generateElementSuggestionsWithAI
} from '@/lib/geminiService'
import {
  ArrowDown,
  ArrowUp,
  Check,
  EyeOff,
  GitBranch,
  Loader2,
  Lock,
  MapPin,
  Maximize2,
  MessageCircle,
  Monitor,
  Pencil,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Wand2
} from 'lucide-react'

interface RightLivePreviewProps {
  currentStep: StepNumber
  businessType: BusinessType | null
  activeBranch: ActiveBranch
  hasAlternativeBranch: boolean
  activeBranchState: BranchSiteState
  principalBranch: BranchSiteState
  alternativeBranch: BranchSiteState | null
  fullDomain: string
  isPublished: boolean
  deviceView: DeviceViewport
  previewMode: PreviewMode
  selectedElement: SelectedElementKey | null
  compareLayout: 'split' | 'single'
  lastEditedTarget: SelectedElementKey | null
  lastEditedTick: number
  onSetDeviceView: (view: DeviceViewport) => void
  onTogglePreviewMode: (mode: PreviewMode) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onDirectUpdate: (updates: Partial<BranchSiteState>, target?: SelectedElementKey) => void
  onToggleFeaturedItem: (itemId: string) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onOpenKeyModal: () => void
  onShowToast: (msg: string) => void
}

export const RightLivePreview: React.FC<RightLivePreviewProps> = ({
  currentStep,
  businessType,
  activeBranch,
  hasAlternativeBranch,
  activeBranchState,
  principalBranch,
  alternativeBranch,
  fullDomain,
  isPublished,
  deviceView,
  previewMode,
  selectedElement,
  compareLayout,
  lastEditedTarget,
  lastEditedTick,
  onSetDeviceView,
  onTogglePreviewMode,
  onSelectElement,
  onDirectUpdate,
  onToggleFeaturedItem,
  onSwitchBranch,
  onOpenKeyModal,
  onShowToast
}) => {
  const [hoveredElement, setHoveredElement] = useState<SelectedElementKey | null>(null)
  const [inlineEditingKey, setInlineEditingKey] = useState<SelectedElementKey | null>(null)
  const [inlineDraft, setInlineDraft] = useState<string>('')
  const [showAIVariationsFor, setShowAIVariationsFor] = useState<SelectedElementKey | null>(null)
  const [floatingAISuggestions, setFloatingAISuggestions] = useState<string[]>([])
  const [isLoadingFloatingAI, setIsLoadingFloatingAI] = useState(false)
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('Todos')
  const [orderModalItem, setOrderModalItem] = useState<CatalogItem | null>(null)
  const [showPulseBadge, setShowPulseBadge] = useState<boolean>(false)

  useEffect(() => {
    if (!lastEditedTarget || lastEditedTick === 0) return
    setShowPulseBadge(true)
    const timer = setTimeout(() => setShowPulseBadge(false), 1500)
    return () => clearTimeout(timer)
  }, [lastEditedTarget, lastEditedTick])

  const resolvedType: BusinessType = businessType || 'restaurante'
  const tpl = RUBRO_TEMPLATES[resolvedType]

  const isSplitCompare =
    currentStep === 4 && compareLayout === 'split' && hasAlternativeBranch && alternativeBranch

  // Direct Manipulation is active in Edit Mode across the workspace (except split compare)
  const isEditInteractive = previewMode === 'edit' && !isSplitCompare

  // Prefer explicit selection over hover so touchscreens and mouse bridges never drop the toolbar
  const activeToolbarTarget = isEditInteractive ? selectedElement || hoveredElement : null

  const startInlineEdit = (key: SelectedElementKey, initialText: string) => {
    onSelectElement(key)
    setInlineEditingKey(key)
    setInlineDraft(initialText)
    setShowAIVariationsFor(null)
  }

  const commitInlineEdit = (key: SelectedElementKey) => {
    const trimmed = inlineDraft
    if (key === 'brand') {
      onDirectUpdate({ businessName: trimmed }, 'brand')
    } else if (key === 'heroTitle') {
      onDirectUpdate({ heroTitle: trimmed }, 'heroTitle')
    } else if (key === 'heroSubtitle') {
      onDirectUpdate({ heroSubtitle: trimmed, slogan: trimmed }, 'heroSubtitle')
    } else if (key === 'ctaButton') {
      onDirectUpdate({ buttonText: trimmed }, 'ctaButton')
    }
    setInlineEditingKey(null)
  }

  const cycleSize = (target: SelectedElementKey) => {
    const order: ('compact' | 'normal' | 'large')[] = ['compact', 'normal', 'large']
    const nextIdx = (order.indexOf(activeBranchState.cardSize) + 1) % order.length
    const nextCard = order[nextIdx]
    const nextFont = nextCard === 'compact' ? 'sm' : nextCard === 'large' ? 'lg' : 'md'
    onDirectUpdate({ cardSize: nextCard, fontSize: nextFont }, target)
  }

  const cycleColor = (target: SelectedElementKey) => {
    const pool = ACCENT_SWATCHES.filter((sw) =>
      activeBranchState.styleTheme === 'urbano' ? sw.id !== 'carbon' : true
    )
    const idx = pool.findIndex((s) => s.color === activeBranchState.buttonBgColor)
    const nextColor = pool[(idx + 1) % pool.length].color
    onDirectUpdate({ buttonBgColor: nextColor, accentColor: nextColor }, target)
  }

  const hideSection = (sec: SectionKey) => {
    if (activeBranchState.hiddenSections.includes(sec)) return
    onDirectUpdate(
      { hiddenSections: [...activeBranchState.hiddenSections, sec] },
      sec === 'catalog' ? 'catalogSection' : sec === 'contact' ? 'contactSection' : 'heroTitle'
    )
    onSelectElement(null)
  }

  const moveSection = (sec: SectionKey, dir: 'up' | 'down') => {
    const order = [...activeBranchState.sectionOrder]
    const idx = order.indexOf(sec)
    if (idx === -1) return
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= order.length) return
    const [moved] = order.splice(idx, 1)
    order.splice(targetIdx, 0, moved)
    onDirectUpdate(
      { sectionOrder: order },
      sec === 'catalog' ? 'catalogSection' : sec === 'contact' ? 'contactSection' : 'heroTitle'
    )
  }

  const handleOpenFloatingAI = async (target: SelectedElementKey) => {
    if (showAIVariationsFor === target) {
      setShowAIVariationsFor(null)
      return
    }
    setShowAIVariationsFor(target)
    setIsLoadingFloatingAI(true)
    setFloatingAISuggestions([])

    try {
      const options = await generateElementSuggestionsWithAI({
        element: target,
        intent: 'Atractivo, claro y natural para clientes reales',
        branch: activeBranchState,
        businessType: resolvedType
      })
      setFloatingAISuggestions(options)
    } catch (err) {
      setShowAIVariationsFor(null)
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast(err instanceof Error ? err.message : 'Error al consultar la IA')
      }
    } finally {
      setIsLoadingFloatingAI(false)
    }
  }

  const renderFloatingToolbar = (
    target: SelectedElementKey,
    label: string,
    currentText?: string,
    sectionForBlock?: SectionKey,
    placement: 'top' | 'bottom' = 'top'
  ) => {
    if (!isEditInteractive || activeToolbarTarget !== target || inlineEditingKey === target) {
      return null
    }

    const posClass =
      placement === 'bottom'
        ? 'top-full mt-1.5 left-0'
        : '-top-10 left-1/2 -translate-x-1/2'

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute ${posClass} bg-slate-950 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-xl shadow-xl flex items-center gap-2 z-30 whitespace-nowrap animate-fadeIn border border-slate-700`}
      >
        <span className="bg-blue-600 px-1.5 py-0.5 rounded text-[10px]">{label}</span>

        {typeof currentText === 'string' && (
          <button
            type="button"
            onClick={() => startInlineEdit(target, currentText)}
            className="hover:text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3 h-3" /> Editar
          </button>
        )}

        <button
          type="button"
          onClick={() => cycleColor(target)}
          className="hover:text-amber-300 flex items-center gap-1 cursor-pointer"
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-white inline-block"
            style={{ backgroundColor: activeBranchState.buttonBgColor }}
          />
          Color
        </button>

        <button
          type="button"
          onClick={() => cycleSize(target)}
          className="hover:text-amber-300 flex items-center gap-1 cursor-pointer"
        >
          <Maximize2 className="w-3 h-3" /> Tamaño
        </button>

        {(target === 'brand' ||
          target === 'heroTitle' ||
          target === 'heroSubtitle' ||
          target === 'ctaButton') && (
          <div className="relative">
            <button
              type="button"
              onClick={() => handleOpenFloatingAI(target)}
              className="text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" /> Ideas IA
            </button>

            {showAIVariationsFor === target && (
              <div className="absolute top-7 right-0 w-64 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl space-y-1 z-40 text-left whitespace-normal">
                <div className="text-[10px] text-slate-300 px-1.5 py-0.5 font-semibold">
                  Sugerencias de Gemini IA:
                </div>
                {isLoadingFloatingAI ? (
                  <div className="flex items-center gap-2 px-2 py-2 text-xs text-slate-200">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                    Generando ideas...
                  </div>
                ) : (
                  floatingAISuggestions.map((v, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (target === 'brand') onDirectUpdate({ businessName: v }, 'brand')
                        if (target === 'heroTitle') onDirectUpdate({ heroTitle: v }, 'heroTitle')
                        if (target === 'heroSubtitle')
                          onDirectUpdate({ heroSubtitle: v, slogan: v }, 'heroSubtitle')
                        if (target === 'ctaButton') onDirectUpdate({ buttonText: v }, 'ctaButton')
                        setShowAIVariationsFor(null)
                      }}
                      className="w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-white hover:bg-violet-600 transition cursor-pointer"
                    >
                      {v}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {sectionForBlock && (
          <>
            <button
              type="button"
              onClick={() => moveSection(sectionForBlock, 'up')}
              className="hover:text-amber-300 p-0.5 cursor-pointer"
              title="Subir bloque"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => moveSection(sectionForBlock, 'down')}
              className="hover:text-amber-300 p-0.5 cursor-pointer"
              title="Bajar bloque"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => hideSection(sectionForBlock)}
              className="hover:text-rose-300 flex items-center gap-0.5 cursor-pointer"
              title="Ocultar bloque"
            >
              <EyeOff className="w-3 h-3" />
            </button>
          </>
        )}
      </div>
    )
  }

  const renderPulseFeedback = (target: SelectedElementKey) => {
    if (!showPulseBadge || lastEditedTarget !== target) return null
    return (
      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow-sm animate-fadeIn align-middle">
        <Check className="w-2.5 h-2.5 stroke-[3]" /> Aplicado
      </span>
    )
  }

  // Shared Site Renderer (used both for Main Preview and Split Side-by-Side Comparison)
  const renderSiteBody = (
    site: BranchSiteState,
    options: { interactiveEdit: boolean; compactSplit?: boolean }
  ) => {
    const isRustic = site.styleTheme === 'rustico'
    const isUrban = site.styleTheme === 'urbano'
    const fontClass =
      site.fontFamily === 'serif'
        ? 'font-serif'
        : site.fontFamily === 'display'
        ? 'font-sans tracking-tight'
        : 'font-sans'

    const titleSizeClass =
      options.compactSplit
        ? 'text-base'
        : site.fontSize === 'lg'
        ? 'text-2xl sm:text-3xl'
        : site.fontSize === 'sm'
        ? 'text-lg sm:text-xl'
        : 'text-xl sm:text-2xl'

    const { groups } = sortAndGroupCatalog(site.items, tpl.defaultCategories)
    const visibleGroups =
      !options.compactSplit && activeCategoryFilter !== 'Todos'
        ? groups.filter((g) => g.category === activeCategoryFilter)
        : groups

    const accentBg = site.buttonBgColor || STYLE_THEME_PRESETS[site.styleTheme].buttonBgColor
    const buttonTextColor = getContrastTextColor(accentBg)

    return (
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${fontClass} ${
          isRustic
            ? 'bg-[#fdfbf7] text-amber-950'
            : isUrban
            ? 'bg-slate-950 text-white'
            : 'bg-white text-slate-900'
        }`}
        onClick={() => {
          if (options.interactiveEdit) {
            onSelectElement(null)
            setShowAIVariationsFor(null)
          }
        }}
      >
        {/* Site Navbar */}
        <div
          className={`px-4 py-3 border-b flex items-center justify-between gap-2 ${
            isRustic
              ? 'bg-[#9a3412] text-amber-50 border-amber-900'
              : isUrban
              ? 'bg-slate-900 border-slate-800 text-white'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div
            onMouseEnter={() => options.interactiveEdit && setHoveredElement('brand')}
            onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
            onClick={(e) => {
              if (!options.interactiveEdit) return
              e.stopPropagation()
              onSelectElement('brand')
            }}
            onDoubleClick={(e) => {
              if (!options.interactiveEdit) return
              e.stopPropagation()
              startInlineEdit('brand', site.businessName)
            }}
            className={`relative rounded-lg px-1.5 py-0.5 flex items-center gap-2 transition ${
              options.interactiveEdit ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''
            } ${
              options.interactiveEdit && selectedElement === 'brand'
                ? 'ring-2 ring-blue-500 bg-blue-500/10'
                : ''
            } ${lastEditedTarget === 'brand' && showPulseBadge ? 'animate-edit-pulse' : ''}`}
          >
            {options.interactiveEdit &&
              renderFloatingToolbar('brand', 'Marca', site.businessName, undefined, 'bottom')}

            {site.logoDataUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={site.logoDataUrl}
                alt="Logo"
                className="w-7 h-7 rounded-lg object-cover border border-white/30 shrink-0"
              />
            )}

            {options.interactiveEdit && inlineEditingKey === 'brand' ? (
              <input
                type="text"
                autoFocus
                value={inlineDraft}
                onChange={(e) => setInlineDraft(e.target.value)}
                onBlur={() => commitInlineEdit('brand')}
                onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('brand')}
                className="px-2 py-0.5 text-sm font-black bg-white text-slate-900 rounded border border-blue-500 focus:outline-none w-44"
              />
            ) : (
              <span
                className={`font-black text-sm tracking-wide ${
                  isRustic
                    ? 'text-amber-100 font-serif'
                    : isUrban
                    ? 'text-yellow-400 italic uppercase tracking-wider'
                    : 'text-violet-800'
                }`}
              >
                {site.businessName || tpl.defaultBusinessName}
              </span>
            )}
            {options.interactiveEdit && renderPulseFeedback('brand')}
          </div>

          {!options.compactSplit && deviceView === 'desktop' && (
            <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold opacity-85">
              <span>Inicio</span>
              <span>{tpl.terms.catalogTitle}</span>
              <span>WhatsApp</span>
            </div>
          )}
        </div>

        {/* Ordered Sections */}
        {site.sectionOrder.map((sectionKey) => {
          if (site.hiddenSections.includes(sectionKey)) return null

          // HERO SECTION
          if (sectionKey === 'hero') {
            return (
              <div
                key="hero"
                className={`px-4 sm:px-5 ${options.compactSplit ? 'py-4' : 'py-8'} text-center transition-all ${
                  isRustic
                    ? 'bg-gradient-to-b from-[#9a3412] to-[#7c2d12] text-amber-50'
                    : isUrban
                    ? 'bg-slate-900 text-white border-b border-slate-800'
                    : 'bg-violet-50/75 border-b border-violet-100 text-slate-900'
                }`}
              >
                {/* Hero Title */}
                <div
                  onMouseEnter={() => options.interactiveEdit && setHoveredElement('heroTitle')}
                  onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                  onClick={(e) => {
                    if (!options.interactiveEdit) return
                    e.stopPropagation()
                    onSelectElement('heroTitle')
                  }}
                  onDoubleClick={(e) => {
                    if (!options.interactiveEdit) return
                    e.stopPropagation()
                    startInlineEdit('heroTitle', site.heroTitle)
                  }}
                  className={`relative inline-block px-2 py-1 rounded-xl transition ${
                    options.interactiveEdit
                      ? 'cursor-pointer hover:ring-2 hover:ring-blue-400'
                      : ''
                  } ${
                    options.interactiveEdit && selectedElement === 'heroTitle'
                      ? 'ring-2 ring-blue-500'
                      : ''
                  } ${lastEditedTarget === 'heroTitle' && showPulseBadge ? 'animate-edit-pulse' : ''}`}
                >
                  {options.interactiveEdit &&
                    renderFloatingToolbar('heroTitle', 'Título', site.heroTitle, 'hero', 'top')}

                  {options.interactiveEdit && inlineEditingKey === 'heroTitle' ? (
                    <input
                      type="text"
                      autoFocus
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      onBlur={() => commitInlineEdit('heroTitle')}
                      onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('heroTitle')}
                      className="px-2.5 py-1 text-base font-black bg-white text-slate-900 rounded-lg border border-blue-500 focus:outline-none w-72 text-center"
                    />
                  ) : (
                    <h1
                      className={`font-black leading-tight ${titleSizeClass} ${
                        isRustic
                          ? 'text-amber-50'
                          : isUrban
                          ? 'text-yellow-400 uppercase italic'
                          : 'text-slate-900'
                      }`}
                    >
                      {site.heroTitle || tpl.defaultHeroTitle}
                    </h1>
                  )}
                  {options.interactiveEdit && renderPulseFeedback('heroTitle')}
                </div>

                {/* Subtitle / Slogan */}
                <div
                  onMouseEnter={() => options.interactiveEdit && setHoveredElement('heroSubtitle')}
                  onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                  onClick={(e) => {
                    if (!options.interactiveEdit) return
                    e.stopPropagation()
                    onSelectElement('heroSubtitle')
                  }}
                  onDoubleClick={(e) => {
                    if (!options.interactiveEdit) return
                    e.stopPropagation()
                    startInlineEdit('heroSubtitle', site.heroSubtitle)
                  }}
                  className={`relative mt-2 max-w-md mx-auto px-2 py-0.5 rounded-lg transition ${
                    options.interactiveEdit
                      ? 'cursor-pointer hover:ring-2 hover:ring-blue-400'
                      : ''
                  } ${
                    options.interactiveEdit && selectedElement === 'heroSubtitle'
                      ? 'ring-2 ring-blue-500'
                      : ''
                  } ${
                    lastEditedTarget === 'heroSubtitle' && showPulseBadge
                      ? 'animate-edit-pulse'
                      : ''
                  }`}
                >
                  {options.interactiveEdit &&
                    renderFloatingToolbar('heroSubtitle', 'Subtítulo', site.heroSubtitle)}

                  {options.interactiveEdit && inlineEditingKey === 'heroSubtitle' ? (
                    <input
                      type="text"
                      autoFocus
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      onBlur={() => commitInlineEdit('heroSubtitle')}
                      onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('heroSubtitle')}
                      className="w-full px-2 py-1 text-xs font-medium bg-white text-slate-900 rounded border border-blue-500 focus:outline-none text-center"
                    />
                  ) : (
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isRustic
                          ? 'text-amber-100/95'
                          : isUrban
                          ? 'text-slate-300'
                          : 'text-slate-600'
                      }`}
                    >
                      {site.heroSubtitle || site.slogan}
                    </p>
                  )}
                  {options.interactiveEdit && renderPulseFeedback('heroSubtitle')}
                </div>

                {/* Hero CTA Button */}
                <div
                  onMouseEnter={() => options.interactiveEdit && setHoveredElement('ctaButton')}
                  onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                  onClick={(e) => {
                    if (options.interactiveEdit) {
                      e.stopPropagation()
                      onSelectElement('ctaButton')
                    }
                  }}
                  onDoubleClick={(e) => {
                    if (!options.interactiveEdit) return
                    e.stopPropagation()
                    startInlineEdit('ctaButton', site.buttonText)
                  }}
                  className={`relative inline-block mt-3.5 rounded-full transition ${
                    options.interactiveEdit
                      ? 'cursor-pointer hover:ring-2 hover:ring-blue-400 ring-offset-2'
                      : ''
                  } ${
                    options.interactiveEdit && selectedElement === 'ctaButton'
                      ? 'ring-2 ring-blue-500 ring-offset-2'
                      : ''
                  } ${lastEditedTarget === 'ctaButton' && showPulseBadge ? 'animate-edit-pulse' : ''}`}
                >
                  {options.interactiveEdit &&
                    renderFloatingToolbar('ctaButton', 'Botón', site.buttonText)}

                  {options.interactiveEdit && inlineEditingKey === 'ctaButton' ? (
                    <input
                      type="text"
                      autoFocus
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      onBlur={() => commitInlineEdit('ctaButton')}
                      onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('ctaButton')}
                      className="px-3 py-1 text-xs font-bold bg-white text-slate-900 rounded-full border border-blue-500 focus:outline-none text-center"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        if (options.interactiveEdit) return
                        e.stopPropagation()
                        if (site.items[0]) {
                          setOrderModalItem(site.items[0])
                        } else {
                          window.open(
                            buildWhatsAppUrl(
                              site.whatsappNumber,
                              `Hola ${site.businessName}, quisiera consultar por su catálogo.`
                            ),
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                      }}
                      style={{
                        backgroundColor: accentBg,
                        color: buttonTextColor
                      }}
                      className={`px-4 py-2 rounded-full font-bold text-xs shadow-sm transition hover:scale-105 cursor-pointer ${
                        isUrban ? 'uppercase tracking-wider font-black' : ''
                      }`}
                    >
                      {site.buttonText || tpl.defaultButtonText}
                    </button>
                  )}
                  {options.interactiveEdit && renderPulseFeedback('ctaButton')}
                </div>
              </div>
            )
          }

          // CATALOG SECTION
          if (sectionKey === 'catalog') {
            return (
              <div
                key="catalog"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('catalogSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  onSelectElement('catalogSection')
                }}
                className={`relative p-3.5 sm:p-4 flex-1 transition ${
                  options.interactiveEdit && selectedElement === 'catalogSection'
                    ? 'ring-2 ring-inset ring-blue-400'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar('catalogSection', 'Catálogo', undefined, 'catalog')}

                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3
                    className={`font-extrabold text-sm ${
                      isRustic
                        ? 'text-amber-950 font-serif'
                        : isUrban
                        ? 'text-yellow-400 uppercase tracking-wider'
                        : 'text-slate-900'
                    }`}
                  >
                    {tpl.terms.catalogTitle}
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isUrban ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {site.items.length} {tpl.terms.itemPlural}
                  </span>
                </div>

                {!options.compactSplit && groups.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-2.5">
                    {['Todos', ...groups.map((g) => g.category)].map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveCategoryFilter(cat)
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition shrink-0 cursor-pointer ${
                          activeCategoryFilter === cat
                            ? isUrban
                              ? 'bg-yellow-400 text-slate-950'
                              : isRustic
                              ? 'bg-amber-800 text-white'
                              : 'bg-violet-600 text-white'
                            : isUrban
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {site.items.length === 0 ? (
                  <div className="p-6 rounded-xl border-2 border-dashed border-slate-300 text-center text-xs text-slate-500">
                    Agrega {tpl.terms.itemPlural} en Catálogo para verlos aquí.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {visibleGroups.map((group) => (
                      <div key={group.category} className="space-y-2">
                        <h4
                          className={`text-[11px] font-extrabold uppercase tracking-wider ${
                            isRustic
                              ? 'text-amber-800'
                              : isUrban
                              ? 'text-slate-300'
                              : 'text-violet-700'
                          }`}
                        >
                          {group.category}
                        </h4>

                        <div
                          className={`grid gap-2.5 ${
                            options.compactSplit || deviceView === 'mobile'
                              ? 'grid-cols-1'
                              : site.cardSize === 'large'
                              ? 'grid-cols-1'
                              : 'grid-cols-1 sm:grid-cols-2'
                          }`}
                        >
                          {group.items.map((item) => {
                            const itemKey: SelectedElementKey = `item:${item.id}`
                            const isCardSelected =
                              options.interactiveEdit &&
                              (selectedElement === itemKey || hoveredElement === itemKey)

                            return (
                              <div
                                key={item.id}
                                onMouseEnter={() =>
                                  options.interactiveEdit && setHoveredElement(itemKey)
                                }
                                onMouseLeave={() =>
                                  options.interactiveEdit && setHoveredElement(null)
                                }
                                onClick={(e) => {
                                  if (!options.interactiveEdit) return
                                  e.stopPropagation()
                                  onSelectElement(itemKey)
                                }}
                                className={`relative rounded-xl border transition-all duration-200 flex gap-2.5 text-left ${
                                  site.cardSize === 'large'
                                    ? 'p-3.5'
                                    : site.cardSize === 'compact'
                                    ? 'p-2'
                                    : 'p-2.5'
                                } ${
                                  site.cardElevation
                                    ? 'hover:-translate-y-1 hover:shadow-md shadow-xs'
                                    : 'shadow-2xs'
                                } ${
                                  isRustic
                                    ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                                    : isUrban
                                    ? 'bg-slate-900 border-slate-700 text-white'
                                    : 'bg-white border-slate-200 text-slate-900'
                                } ${
                                  options.interactiveEdit
                                    ? 'cursor-pointer hover:ring-2 hover:ring-blue-400'
                                    : ''
                                } ${
                                  options.interactiveEdit && selectedElement === itemKey
                                    ? 'ring-2 ring-blue-600'
                                    : ''
                                } ${
                                  lastEditedTarget === itemKey && showPulseBadge
                                    ? 'animate-edit-pulse'
                                    : ''
                                }`}
                              >
                                {options.interactiveEdit && isCardSelected && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="absolute -top-9 left-2 bg-slate-950 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xl flex items-center gap-2 z-30 whitespace-nowrap animate-fadeIn"
                                  >
                                    <span className="bg-blue-600 px-1.5 py-0.5 rounded">
                                      Producto
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => onToggleFeaturedItem(item.id)}
                                      className="text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                                    >
                                      <Star className="w-2.5 h-2.5 fill-amber-300" />
                                      {item.isFeatured ? 'Quitar destacado' : 'Destacar'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onDirectUpdate(
                                          { cardElevation: !site.cardElevation },
                                          itemKey
                                        )
                                      }
                                      className="hover:text-emerald-300 cursor-pointer"
                                    >
                                      ✨ {site.cardElevation ? 'Quitar relieve' : 'Relieve'}
                                    </button>
                                  </div>
                                )}

                                <CatalogIllustration
                                  image={item.image}
                                  alt={item.name}
                                  className={
                                    site.cardSize === 'large'
                                      ? 'w-16 h-16 shrink-0'
                                      : 'w-14 h-14 shrink-0'
                                  }
                                />

                                <div className="flex-1 min-w-0 text-left space-y-1">
                                  <div className="flex items-start justify-between gap-1.5">
                                    <h5 className="text-xs font-extrabold leading-snug">
                                      {item.name}
                                    </h5>
                                    <span
                                      className={`text-xs font-black whitespace-nowrap shrink-0 ${
                                        isRustic
                                          ? 'text-amber-900'
                                          : isUrban
                                          ? 'text-yellow-400'
                                          : 'text-violet-700'
                                      }`}
                                    >
                                      {formatPEN(item.price)}
                                    </span>
                                  </div>

                                  {item.isFeatured && (
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                                        isUrban
                                          ? 'bg-yellow-400 text-slate-950'
                                          : 'bg-amber-200 text-amber-950'
                                      }`}
                                    >
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      {item.badge || tpl.terms.featuredBadge}
                                    </span>
                                  )}

                                  {item.wholesalePrice && item.wholesalePrice > 0 && (
                                    <div
                                      className={`text-[10px] font-bold ${
                                        isUrban ? 'text-emerald-400' : 'text-emerald-800'
                                      }`}
                                    >
                                      Por mayor: {formatPEN(item.wholesalePrice)}{' '}
                                      {item.wholesaleLabel ? `(${item.wholesaleLabel})` : ''}
                                    </div>
                                  )}

                                  <p
                                    className={`text-[11px] text-left leading-snug line-clamp-2 ${
                                      isRustic
                                        ? 'text-amber-900/85'
                                        : isUrban
                                        ? 'text-slate-300'
                                        : 'text-slate-600'
                                    }`}
                                  >
                                    {item.description}
                                  </p>

                                  {!options.interactiveEdit && !options.compactSplit && (
                                    <div className="pt-1">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          setOrderModalItem(item)
                                        }}
                                        style={{
                                          backgroundColor: accentBg,
                                          color: buttonTextColor
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold shadow-2xs hover:opacity-90 transition cursor-pointer"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        {tpl.terms.orderAction}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          // CONTACT / WHATSAPP BLOCK
          if (sectionKey === 'contact') {
            return (
              <div
                key="contact"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('contactSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  onSelectElement('contactSection')
                }}
                className={`relative mx-3.5 mb-3.5 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-left transition ${
                  isRustic
                    ? 'bg-amber-100/70 border-amber-300 text-amber-950'
                    : isUrban
                    ? 'bg-slate-900 border-slate-700 text-slate-100'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                } ${
                  options.interactiveEdit ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'contactSection'
                    ? 'ring-2 ring-blue-500'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar('contactSection', 'Contacto', undefined, 'contact')}
                <div className="text-xs space-y-0.5">
                  <span className="font-extrabold block">Atención directa por WhatsApp</span>
                  <span className="opacity-90 block">
                    {formatWhatsAppDisplay(site.whatsappNumber)}
                  </span>
                  {site.addressOrHours?.trim() && (
                    <span className="opacity-80 text-[11px] flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {site.addressOrHours}
                    </span>
                  )}
                </div>
                {!options.interactiveEdit && !options.compactSplit && (
                  <a
                    href={buildWhatsAppUrl(
                      site.whatsappNumber,
                      `Hola ${site.businessName}, vi tu web ${fullDomain} y quiero hacer una consulta.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Escribir ahora
                  </a>
                )}
              </div>
            )
          }

          return null
        })}
      </div>
    )
  }

  return (
    <div
      data-gaze-zone="right"
      className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between h-full"
    >
      {/* PREVIEW TOP BAR */}
      <div className="space-y-2.5 mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              {isSplitCompare
                ? 'Comparación lado a lado'
                : isPublished && previewMode === 'customer'
                ? 'Web Pública (Modo Cliente)'
                : 'Vista previa en tiempo real'}
            </h2>

            {!isSplitCompare && (
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs">
                <button
                  type="button"
                  onClick={() => onSetDeviceView('desktop')}
                  className={`p-1.5 rounded transition cursor-pointer ${
                    deviceView === 'desktop'
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-500'
                  }`}
                  title="Vista de Computadora"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetDeviceView('mobile')}
                  className={`p-1.5 rounded transition cursor-pointer ${
                    deviceView === 'mobile'
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-500'
                  }`}
                  title="Vista de Celular"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {!isSplitCompare && (
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => onTogglePreviewMode('edit')}
                className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                  previewMode === 'edit'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ✏️ Editar directo
              </button>
              <button
                type="button"
                onClick={() => {
                  onTogglePreviewMode('customer')
                  onSelectElement(null)
                }}
                className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                  previewMode === 'customer'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                👀 Probar como cliente
              </button>
            </div>
          )}
        </div>

        {/* Clear Mode Indicator Banner */}
        {previewMode === 'edit' && !isSplitCompare && (
          <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-blue-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse shrink-0" />
            <span>
              Toca cualquier texto, botón o tarjeta abajo para editarlo con guía de la IA (doble clic para escribir encima).
            </span>
          </div>
        )}

        {previewMode === 'customer' && !isSplitCompare && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
            <span>
              Así la ven tus clientes: prueba tocar cualquier producto para enviar un pedido real por WhatsApp.
            </span>
          </div>
        )}
      </div>

      {/* SPLIT SIDE-BY-SIDE COMPARISON */}
      {isSplitCompare ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div
            onClick={() => onSwitchBranch('principal')}
            className={`rounded-2xl border-2 overflow-hidden flex flex-col cursor-pointer transition ${
              activeBranch === 'principal'
                ? 'border-violet-600 ring-2 ring-violet-200 shadow-sm'
                : 'border-slate-200 opacity-90 hover:opacity-100'
            }`}
          >
            <div className="px-3 py-1.5 bg-violet-600 text-white text-xs font-extrabold flex items-center justify-between">
              <span>Principal ({STYLE_THEME_PRESETS[principalBranch.styleTheme].shortName})</span>
              {activeBranch === 'principal' && <span>✓ Activa</span>}
            </div>
            <div className="max-h-[500px] overflow-y-auto flex-1 flex flex-col">
              {renderSiteBody(principalBranch, { interactiveEdit: false, compactSplit: true })}
            </div>
          </div>

          <div
            onClick={() => onSwitchBranch('alternativa')}
            className={`rounded-2xl border-2 border-dashed overflow-hidden flex flex-col cursor-pointer transition ${
              activeBranch === 'alternativa'
                ? 'border-orange-600 ring-2 ring-orange-200 shadow-sm'
                : 'border-orange-400 opacity-90 hover:opacity-100'
            }`}
          >
            <div className="px-3 py-1.5 bg-orange-500 text-white text-xs font-extrabold flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <GitBranch className="w-3.5 h-3.5" />
                Alternativa ({STYLE_THEME_PRESETS[alternativeBranch.styleTheme].shortName})
              </span>
              {activeBranch === 'alternativa' && <span>✓ Activa</span>}
            </div>
            <div className="max-h-[500px] overflow-y-auto flex-1 flex flex-col">
              {renderSiteBody(alternativeBranch, { interactiveEdit: false, compactSplit: true })}
            </div>
          </div>
        </div>
      ) : (
        /* SINGLE LIVE BROWSER WINDOW */
        <div
          className={`mx-auto w-full transition-all duration-300 rounded-2xl overflow-hidden shadow-sm flex flex-col bg-slate-50 ${
            deviceView === 'mobile' ? 'max-w-[360px] ring-8 ring-slate-800' : 'w-full'
          } ${
            previewMode === 'edit'
              ? 'border-2 border-blue-500 ring-4 ring-blue-100'
              : activeBranch === 'alternativa'
              ? 'border-2 border-dashed border-orange-500'
              : 'border-2 border-slate-200'
          }`}
        >
          {/* Browser Chrome Top */}
          <div className="bg-slate-100/95 border-b border-slate-200 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            </div>

            <div className="flex-1 max-w-[250px] mx-auto flex items-center justify-center gap-1.5 px-2.5 py-1 bg-white rounded-full border border-slate-200 text-xs font-bold text-slate-700 truncate">
              <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{fullDomain}</span>
            </div>

            {activeBranch === 'alternativa' ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-800 bg-orange-100 px-2 py-0.5 rounded border border-dashed border-orange-400">
                <GitBranch className="w-3 h-3" /> Alternativa
              </span>
            ) : (
              <div className="w-8" />
            )}
          </div>

          {/* Browser Viewport Canvas */}
          <div className="min-h-[480px] max-h-[640px] overflow-y-auto flex flex-col justify-between bg-white">
            {currentStep === 1 && !businessType ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[420px]">
                <div className="w-full max-w-xs border-2 border-dashed border-slate-300 rounded-2xl p-7 flex flex-col items-center justify-center gap-3 bg-slate-50/70">
                  <Sparkles className="w-8 h-8 text-violet-600" />
                  <p className="text-sm font-bold text-slate-800">
                    Responde la pregunta 1 a la izquierda
                  </p>
                  <span className="text-xs text-slate-500">
                    Aquí verás cómo tu web cobra vida al instante mientras conversas con la IA.
                  </span>
                </div>
              </div>
            ) : (
              renderSiteBody(activeBranchState, { interactiveEdit: isEditInteractive })
            )}
          </div>
        </div>
      )}

      {/* Helpful Contextual Bottom Strip */}
      <div className="pt-3 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        {activeBranchState.hiddenSections.length > 0 ? (
          <div className="flex items-center gap-2 text-amber-800 font-semibold">
            <span>Bloques ocultos: {activeBranchState.hiddenSections.length}</span>
            <button
              type="button"
              onClick={() => onDirectUpdate({ hiddenSections: [] }, 'catalogSection')}
              className="underline text-violet-700 font-bold cursor-pointer"
            >
              Mostrar todos
            </button>
          </div>
        ) : (
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            {activeBranch === 'alternativa'
              ? 'Rama Alternativa aislada · tu Principal sigue intacta'
              : 'Cambios guardados automáticamente'}
          </span>
        )}
        <span className="font-semibold text-slate-600">
          {deviceView === 'mobile' ? 'Vista Celular' : 'Vista Computadora'}
        </span>
      </div>

      <OrderWhatsAppModal
        item={orderModalItem}
        businessName={activeBranchState.businessName}
        whatsappNumber={activeBranchState.whatsappNumber}
        businessType={businessType}
        onClose={() => setOrderModalItem(null)}
      />
    </div>
  )
}
