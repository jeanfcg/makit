'use client'

import React, { useEffect, useState } from 'react'
import {
  BranchSiteState,
  CatalogItem,
  DeviceViewport,
  PreviewMode,
  SectionDimensions,
  SectionKey,
  SelectedElementKey,
  VersionBranch
} from './types'
import { CatalogIllustration } from './CatalogIllustration'
import { OrderWhatsAppModal } from './OrderWhatsAppModal'
import { CanvasElementPopover } from './CanvasElementPopover'
import { computeSiteThemeTokens } from './SitePreviewCanvas'
import {
  buildWhatsAppUrl,
  formatPEN,
  formatWhatsAppDisplay,
  sortAndGroupCatalog
} from './utils'
import {
  GeminiNotConfiguredError,
  generateElementSuggestionsWithAI
} from '@/lib/geminiService'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  CreditCard,
  EyeOff,
  GitBranch,
  Globe,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Monitor,
  MoveHorizontal,
  MoveVertical,
  Palette,
  Pencil,
  Plus,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Wand2
} from 'lucide-react'

interface RightLivePreviewProps {
  activeBranchMeta: VersionBranch
  activeBranchState: BranchSiteState
  currentVersionSeq: number
  compareMode: boolean
  compareLayout: 'split' | 'single'
  comparePair: {
    left: { branch: VersionBranch; site: BranchSiteState }
    right: { branch: VersionBranch; site: BranchSiteState }
  } | null
  fullDomain: string
  isPublished: boolean
  deviceView: DeviceViewport
  previewMode: PreviewMode
  selectedElement: SelectedElementKey | null
  lastEditedTarget: SelectedElementKey | null
  lastEditedTick: number
  isAIBuilding?: boolean
  onSetDeviceView: (view: DeviceViewport) => void
  onTogglePreviewMode: (mode: PreviewMode) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onOpenChatForElement: (el: SelectedElementKey) => void
  onDirectUpdate: (updates: Partial<BranchSiteState>, target?: SelectedElementKey) => void
  onCommitSiteVersion: (
    nextSite: BranchSiteState,
    meta: {
      label: string
      summary?: string
      source: 'ai-action' | 'manual'
      target?: SelectedElementKey | 'wholePage'
    }
  ) => void
  onOpenStudioDrawer?: (tab: 'catalog' | 'design' | 'publish') => void
  onAddBlankItemFromCanvas: () => void
  onDeleteItemFromCanvas: (itemId: string) => void
  onToggleFeaturedItem: (itemId: string) => void
  onAddOrShowSection: (sec: SectionKey) => void
  onSwitchBranch: (branchId: string) => void
  onOpenKeyModal: () => void
  onShowToast: (msg: string) => void
}

const SECTION_ADD_OPTIONS: { key: SectionKey; label: string }[] = [
  { key: 'promoBanner', label: '+ Franja de anuncio' },
  { key: 'highlights', label: '+ Puntos fuertes' },
  { key: 'story', label: '+ Nuestra historia' },
  { key: 'testimonials', label: '+ Opiniones' }
]

export const RightLivePreview: React.FC<RightLivePreviewProps> = ({
  activeBranchMeta,
  activeBranchState,
  currentVersionSeq,
  compareMode,
  compareLayout,
  comparePair,
  fullDomain,
  isPublished,
  deviceView,
  previewMode,
  selectedElement,
  lastEditedTarget,
  lastEditedTick,
  isAIBuilding = false,
  onSetDeviceView,
  onTogglePreviewMode,
  onSelectElement,
  onOpenChatForElement,
  onDirectUpdate,
  onCommitSiteVersion,
  onOpenStudioDrawer,
  onAddBlankItemFromCanvas,
  onDeleteItemFromCanvas,
  onToggleFeaturedItem,
  onAddOrShowSection,
  onSwitchBranch,
  onOpenKeyModal,
  onShowToast
}) => {
  const [hoveredElement, setHoveredElement] = useState<SelectedElementKey | null>(null)
  const [detailPopoverElement, setDetailPopoverElement] =
    useState<SelectedElementKey | null>(null)
  const [inlineEditingKey, setInlineEditingKey] = useState<SelectedElementKey | null>(null)
  const [inlineDraft, setInlineDraft] = useState<string>('')
  const [showAIVariationsFor, setShowAIVariationsFor] = useState<SelectedElementKey | null>(null)
  const [floatingAISuggestions, setFloatingAISuggestions] = useState<string[]>([])
  const [isLoadingFloatingAI, setIsLoadingFloatingAI] = useState(false)
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('Todos')
  const [orderModalItem, setOrderModalItem] = useState<CatalogItem | null>(null)
  const [showPulseBadge, setShowPulseBadge] = useState<boolean>(false)

  // Tactile mouse drag-to-resize state (persistent per branch/version)
  const [dragResize, setDragResize] = useState<{
    dimKey: keyof SectionDimensions
    axis: 'x' | 'y'
    startMouse: number
    startVal: number
    currentVal: number
    min: number
    max: number
    targetBlock: SelectedElementKey
    label: string
    unit: 'px' | '%'
  } | null>(null)

  useEffect(() => {
    if (!lastEditedTarget || lastEditedTick === 0) return
    setShowPulseBadge(true)
    const timer = setTimeout(() => setShowPulseBadge(false), 1500)
    return () => clearTimeout(timer)
  }, [lastEditedTarget, lastEditedTick])

  // Escape closes non-invasive pop-ups immediately without requiring clicking X
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailPopoverElement(null)
        setShowAIVariationsFor(null)
        setInlineEditingKey(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Handle global mouse drag for section & media resizing
  useEffect(() => {
    if (!dragResize) return
    const handleMove = (e: PointerEvent) => {
      const clientPos = dragResize.axis === 'y' ? e.clientY : e.clientX
      const rawDelta = clientPos - dragResize.startMouse
      const adjustedDelta = dragResize.axis === 'x' ? -rawDelta / 5 : rawDelta
      const clamped = Math.round(
        Math.min(dragResize.max, Math.max(dragResize.min, dragResize.startVal + adjustedDelta))
      )
      setDragResize((prev) => (prev ? { ...prev, currentVal: clamped } : null))
    }
    const handleUp = () => {
      setDragResize((finalDrag) => {
        if (finalDrag && finalDrag.currentVal !== finalDrag.startVal) {
          const prevDim = activeBranchState.design.sectionDimensions || {}
          onCommitSiteVersion(
            {
              ...activeBranchState,
              design: {
                ...activeBranchState.design,
                sectionDimensions: {
                  ...prevDim,
                  [finalDrag.dimKey]: finalDrag.currentVal
                }
              }
            },
            {
              label: `Tamaño: ${finalDrag.label}`,
              source: 'manual',
              target: finalDrag.targetBlock
            }
          )
        }
        return null
      })
    }
    window.addEventListener('pointermove', handleMove)
    window.addEventListener('pointerup', handleUp)
    return () => {
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('pointerup', handleUp)
    }
  }, [dragResize, activeBranchState, onCommitSiteVersion])

  const startResizeDrag = (
    e: React.PointerEvent<HTMLElement>,
    opts: {
      dimKey: keyof SectionDimensions
      axis: 'x' | 'y'
      fallbackVal: number
      min: number
      max: number
      targetBlock: SelectedElementKey
      label: string
      unit?: 'px' | '%'
    }
  ) => {
    e.preventDefault()
    e.stopPropagation()
    const containerEl = (e.currentTarget.closest('[data-resizable-block]') as HTMLElement | null)
    const measuredH =
      opts.axis === 'y' && containerEl
        ? Math.round(containerEl.getBoundingClientRect().height)
        : opts.fallbackVal
    const savedVal = activeBranchState.design.sectionDimensions?.[opts.dimKey]
    const initialVal = typeof savedVal === 'number' ? savedVal : measuredH || opts.fallbackVal
    setDragResize({
      dimKey: opts.dimKey,
      axis: opts.axis,
      startMouse: opts.axis === 'y' ? e.clientY : e.clientX,
      startVal: initialVal,
      currentVal: initialVal,
      min: opts.min,
      max: opts.max,
      targetBlock: opts.targetBlock,
      label: opts.label,
      unit: opts.unit || 'px'
    })
  }

  const renderBottomResizeHandle = (opts: {
    dimKey: keyof SectionDimensions
    fallbackVal: number
    min: number
    max: number
    targetBlock: SelectedElementKey
    label: string
    active: boolean
  }) => {
    if (!isEditInteractive) return null
    const isDraggingThis = dragResize?.dimKey === opts.dimKey
    return (
      <div
        onPointerDown={(e) => startResizeDrag(e, { ...opts, axis: 'y' })}
        onClick={(e) => e.stopPropagation()}
        title="Arrastra verticalmente para estirar o reducir la altura de este apartado"
        className={`absolute bottom-0 inset-x-0 h-3 flex items-center justify-center cursor-ns-resize z-20 group/resize transition-opacity ${
          opts.active || isDraggingThis ? 'opacity-100' : 'opacity-0 group-hover/block:opacity-100'
        }`}
      >
        <div
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold shadow-xs transition ${
            isDraggingThis
              ? 'bg-blue-600 text-white'
              : 'bg-stone-800/85 text-white/90 group-hover/resize:bg-blue-600'
          }`}
        >
          <MoveVertical className="w-2.5 h-2.5" />
          <span>{isDraggingThis ? `${dragResize.currentVal} px` : 'Alto'}</span>
        </div>
      </div>
    )
  }

  const isSplitCompare = Boolean(compareMode && compareLayout === 'split' && comparePair)

  const isEditInteractive = previewMode === 'edit' && !isSplitCompare
  const activeToolbarTarget = isEditInteractive ? hoveredElement || selectedElement : null

  const selectCanvasElementOnly = (key: SelectedElementKey | null) => {
    onSelectElement(key)
    setDetailPopoverElement(null)
    setShowAIVariationsFor(null)
  }

  const startInlineEdit = (key: SelectedElementKey, initialText: string) => {
    onSelectElement(key)
    setDetailPopoverElement(null)
    setInlineEditingKey(key)
    setInlineDraft(initialText)
    setShowAIVariationsFor(null)
  }

  const commitInlineEdit = (key: SelectedElementKey) => {
    const trimmed = inlineDraft
    if (key === 'brand') {
      onDirectUpdate({ businessName: trimmed }, 'brand')
    } else if (key === 'promoBanner') {
      onDirectUpdate({ promoText: trimmed }, 'promoBanner')
    } else if (key === 'heroBadge') {
      onDirectUpdate({ heroBadge: trimmed }, 'heroBadge')
    } else if (key === 'heroTitle') {
      onDirectUpdate({ heroTitle: trimmed }, 'heroTitle')
    } else if (key === 'heroSubtitle') {
      onDirectUpdate({ heroSubtitle: trimmed }, 'heroSubtitle')
    } else if (key === 'ctaButton') {
      onDirectUpdate({ buttonText: trimmed }, 'ctaButton')
    } else if (key === 'catalogSection') {
      onDirectUpdate({ catalogTitle: trimmed }, 'catalogSection')
    } else if (key === 'storySection') {
      onDirectUpdate({ storyTitle: trimmed }, 'storySection')
    }
    setInlineEditingKey(null)
  }

  const hideSection = (sec: SectionKey) => {
    if (activeBranchState.hiddenSections.includes(sec)) return
    onDirectUpdate(
      { hiddenSections: [...activeBranchState.hiddenSections, sec] },
      'heroSection'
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
    onDirectUpdate({ sectionOrder: order })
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
        branch: activeBranchState
      })
      setFloatingAISuggestions(options)
    } catch (err) {
      setShowAIVariationsFor(null)
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast(err instanceof Error ? err.message : 'No se pudo obtener sugerencias')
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
        : '-top-9 left-1/2 -translate-x-1/2'

    const supportsAIWords =
      target === 'brand' ||
      target === 'promoBanner' ||
      target === 'heroBadge' ||
      target === 'heroTitle' ||
      target === 'heroSubtitle' ||
      target === 'ctaButton' ||
      target === 'catalogSection'

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute ${posClass} bg-stone-950 text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg shadow-xl flex items-center gap-2 z-30 whitespace-nowrap animate-fadeIn border border-stone-800`}
      >
        <span className="bg-white/15 text-white px-1.5 py-0.5 rounded text-[10px]">{label}</span>

        {typeof currentText === 'string' && (
          <button
            type="button"
            onClick={() => startInlineEdit(target, currentText)}
            className="hover:text-amber-300 flex items-center gap-1 cursor-pointer"
            title="Editar texto aquí mismo"
          >
            <Pencil className="w-3 h-3" /> Texto
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSelectElement(target)
            setDetailPopoverElement((cur) => (cur === target ? null : target))
            setShowAIVariationsFor(null)
          }}
          className={`flex items-center gap-1 cursor-pointer transition ${
            detailPopoverElement === target
              ? 'text-blue-300 underline'
              : 'text-sky-300 hover:text-sky-200'
          }`}
          title="Abrir edición detallada de este apartado"
        >
          <SlidersHorizontal className="w-3 h-3" /> Opciones
        </button>

        <button
          type="button"
          onClick={() => {
            setDetailPopoverElement(null)
            onOpenChatForElement(target)
          }}
          className="text-emerald-300 hover:text-emerald-200 flex items-center gap-1 cursor-pointer"
          title="Pedir cambio desde el chat o con voz"
        >
          <MessageSquare className="w-3 h-3" /> Chat
        </button>

        {supportsAIWords && (
          <div className="relative">
            <button
              type="button"
              onClick={() => handleOpenFloatingAI(target)}
              className="text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" /> Ideas
            </button>

            {showAIVariationsFor === target && (
              <div className="absolute top-7 right-0 w-64 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl space-y-1 z-40 text-left whitespace-normal">
                <div className="text-[10px] text-slate-300 px-1.5 py-0.5 font-semibold">
                  Sugerencias:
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
                        if (target === 'promoBanner') onDirectUpdate({ promoText: v }, 'promoBanner')
                        if (target === 'heroBadge') onDirectUpdate({ heroBadge: v }, 'heroBadge')
                        if (target === 'heroTitle') onDirectUpdate({ heroTitle: v }, 'heroTitle')
                        if (target === 'heroSubtitle') onDirectUpdate({ heroSubtitle: v }, 'heroSubtitle')
                        if (target === 'ctaButton') onDirectUpdate({ buttonText: v }, 'ctaButton')
                        if (target === 'catalogSection') onDirectUpdate({ catalogTitle: v }, 'catalogSection')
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
              title="Ocultar sección"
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

  // Shared Dynamic Canvas Renderer
  const renderSiteBody = (
    site: BranchSiteState,
    options: { interactiveEdit: boolean; compactSplit?: boolean }
  ) => {
    const d = site.design
    const {
      accentTextColor,
      promoTextColor,
      fontClass,
      headingFontClass,
      radiusClass,
      spacingClass,
      titleSizeClass,
      cardGridClass,
      visibleSections
    } = computeSiteThemeTokens(site, Boolean(options.compactSplit), deviceView)

    const { groups } = sortAndGroupCatalog(site.items, site.categories)
    const visibleGroups =
      !options.compactSplit && activeCategoryFilter !== 'Todos'
        ? groups.filter((g) => g.category === activeCategoryFilter)
        : groups

    const hiddenOrUnusedSections = SECTION_ADD_OPTIONS.filter(
      (opt) => !visibleSections.includes(opt.key)
    )

    const liveDimensions: SectionDimensions = {
      ...(d.sectionDimensions || {}),
      ...(dragResize ? { [dragResize.dimKey]: dragResize.currentVal } : {})
    }

    return (
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ${fontClass}`}
        style={{ backgroundColor: d.pageBg, color: d.textColor }}
        onClick={() => {
          if (options.interactiveEdit) {
            selectCanvasElementOnly(null)
          }
        }}
      >
        {/* Site Navbar */}
        <div
          onClick={(e) => {
            if (!options.interactiveEdit) return
            e.stopPropagation()
            selectCanvasElementOnly('navbar')
          }}
          style={{
            backgroundColor: d.navbarBg,
            color: d.navbarTextColor,
            borderColor: d.borderColor
          }}
          className={`px-4 py-3 border-b flex items-center justify-between gap-2 transition ${
            options.interactiveEdit && selectedElement === 'navbar'
              ? 'ring-2 ring-inset ring-blue-500'
              : ''
          }`}
        >
          <div
            onMouseEnter={() => options.interactiveEdit && setHoveredElement('brand')}
            onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
            onClick={(e) => {
              if (!options.interactiveEdit) return
              e.stopPropagation()
              selectCanvasElementOnly('brand')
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
                ? 'ring-2 ring-blue-500'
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
                className="w-7 h-7 rounded-lg object-cover border border-black/10 shrink-0"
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
                  d.fontStyle === 'display' ? 'uppercase tracking-wider' : ''
                }`}
                style={{ color: d.navbarTextColor }}
              >
                {site.businessName || 'Tu Negocio'}
              </span>
            )}
            {options.interactiveEdit && renderPulseFeedback('brand')}
          </div>

          {!options.compactSplit && deviceView === 'desktop' && (
            <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold opacity-80">
              <span>Inicio</span>
              <span>{site.catalogTitle}</span>
              <span>Contacto</span>
            </div>
          )}
        </div>

        {/* Modular Ordered Sections */}
        {visibleSections.map((sectionKey) => {
          // 1. PROMO BANNER
          if (sectionKey === 'promoBanner') {
            return (
              <div
                key="promoBanner"
                onMouseEnter={() => options.interactiveEdit && setHoveredElement('promoBanner')}
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('promoBanner')
                }}
                onDoubleClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  startInlineEdit('promoBanner', site.promoText)
                }}
                style={{
                  backgroundColor: site.promoBgColor || d.accentColor,
                  color: promoTextColor
                }}
                className={`relative px-4 py-2 text-center text-xs font-bold transition ${
                  options.interactiveEdit ? 'cursor-pointer hover:brightness-105' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'promoBanner'
                    ? 'ring-2 ring-inset ring-blue-400'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar(
                    'promoBanner',
                    'Anuncio',
                    site.promoText,
                    'promoBanner',
                    'bottom'
                  )}

                {options.interactiveEdit && inlineEditingKey === 'promoBanner' ? (
                  <input
                    type="text"
                    autoFocus
                    value={inlineDraft}
                    onChange={(e) => setInlineDraft(e.target.value)}
                    onBlur={() => commitInlineEdit('promoBanner')}
                    onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('promoBanner')}
                    className="w-full max-w-md px-2.5 py-0.5 text-xs font-bold bg-white text-slate-900 rounded border border-blue-500 text-center focus:outline-none"
                  />
                ) : (
                  <span>{site.promoText}</span>
                )}
              </div>
            )
          }

          // 2. HERO SECTION (5 Saaspo layouts including bento-hero + drag-resize edges + web photography)
          if (sectionKey === 'hero') {
            const isBento =
              d.heroLayout === 'bento-hero' && !options.compactSplit && deviceView === 'desktop'
            const isSplit =
              d.heroLayout === 'split-left' && !options.compactSplit && deviceView === 'desktop'
            const isMinimal = d.heroLayout === 'minimal'
            const isCardHero = d.heroLayout === 'banner-card'
            const mediaPct = liveDimensions.heroMediaWidthPct ?? 42
            const heroImgPx = liveDimensions.heroImageHeightPx ?? (isBento ? 196 : 220)
            const heroBlockActive =
              hoveredElement === 'heroSection' || selectedElement === 'heroSection'

            return (
              <div
                key="hero"
                data-resizable-block="hero"
                onMouseEnter={() => options.interactiveEdit && setHoveredElement('heroSection')}
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('heroSection')
                }}
                style={{
                  background: isCardHero || isBento ? d.pageBg : d.heroBg,
                  color: d.heroTextColor,
                  borderColor: d.borderColor,
                  minHeight: liveDimensions.heroHeightPx
                    ? `${liveDimensions.heroHeightPx}px`
                    : undefined
                }}
                className={`relative group/block ${
                  options.compactSplit ? 'py-4 px-4' : spacingClass
                } border-b transition-all ${
                  liveDimensions.heroHeightPx ? 'flex flex-col justify-center' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'heroSection'
                    ? 'ring-2 ring-inset ring-blue-500'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar('heroSection', 'Portada', undefined, 'hero', 'bottom')}

                <div
                  style={
                    isCardHero && !isBento
                      ? { background: d.heroBg, color: d.heroTextColor, borderColor: d.borderColor }
                      : isBento || isSplit
                      ? {
                          gridTemplateColumns: `${100 - mediaPct}% minmax(0, ${mediaPct}%)`
                        }
                      : undefined
                  }
                  className={`${
                    isCardHero && !isBento ? `${radiusClass} p-5 sm:p-7 border shadow-sm` : ''
                  } ${
                    isBento
                      ? 'w-full grid gap-4 items-stretch relative'
                      : isSplit
                      ? 'w-full grid gap-5 items-center text-left relative'
                      : isMinimal
                      ? 'w-full text-left max-w-2xl'
                      : 'w-full text-center max-w-xl mx-auto'
                  }`}
                >
                  <div
                    style={
                      isBento
                        ? {
                            background: d.heroBg,
                            color: d.heroTextColor,
                            borderColor: d.borderColor
                          }
                        : undefined
                    }
                    className={
                      isBento
                        ? `${radiusClass} border p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs text-left`
                        : 'space-y-2.5 min-w-0'
                    }
                  >
                    <div className="space-y-2.5">
                    {/* Hero Badge */}
                    {(site.heroBadge || options.interactiveEdit) && (
                      <div
                        onClick={(e) => {
                          if (!options.interactiveEdit) return
                          e.stopPropagation()
                          selectCanvasElementOnly('heroBadge')
                        }}
                        onDoubleClick={(e) => {
                          if (!options.interactiveEdit) return
                          e.stopPropagation()
                          startInlineEdit('heroBadge', site.heroBadge)
                        }}
                        className={`relative inline-block rounded-full transition ${
                          options.interactiveEdit
                            ? 'cursor-pointer hover:ring-2 hover:ring-blue-400'
                            : ''
                        } ${
                          options.interactiveEdit && selectedElement === 'heroBadge'
                            ? 'ring-2 ring-blue-500'
                            : ''
                        }`}
                      >
                        {options.interactiveEdit &&
                          renderFloatingToolbar('heroBadge', 'Etiqueta', site.heroBadge)}

                        {options.interactiveEdit && inlineEditingKey === 'heroBadge' ? (
                          <input
                            type="text"
                            autoFocus
                            value={inlineDraft}
                            onChange={(e) => setInlineDraft(e.target.value)}
                            onBlur={() => commitInlineEdit('heroBadge')}
                            onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('heroBadge')}
                            className="px-2.5 py-0.5 text-[11px] font-bold bg-white text-slate-900 rounded-full border border-blue-500 focus:outline-none"
                          />
                        ) : (
                          <span
                            className="inline-block px-3 py-1 rounded-full text-[11px] font-bold border"
                            style={{
                              borderColor: d.accentColor,
                              backgroundColor: `${d.accentColor}1f`,
                              color: d.heroTextColor
                            }}
                          >
                            {site.heroBadge || 'Etiqueta'}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Hero Title */}
                    <div
                      onMouseEnter={() => options.interactiveEdit && setHoveredElement('heroTitle')}
                      onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                      onClick={(e) => {
                        if (!options.interactiveEdit) return
                        e.stopPropagation()
                        selectCanvasElementOnly('heroTitle')
                      }}
                      onDoubleClick={(e) => {
                        if (!options.interactiveEdit) return
                        e.stopPropagation()
                        startInlineEdit('heroTitle', site.heroTitle)
                      }}
                      className={`relative rounded-xl px-1.5 py-0.5 transition ${
                        options.interactiveEdit
                          ? 'cursor-pointer hover:ring-2 hover:ring-blue-400'
                          : ''
                      } ${
                        options.interactiveEdit && selectedElement === 'heroTitle'
                          ? 'ring-2 ring-blue-500'
                          : ''
                      } ${
                        lastEditedTarget === 'heroTitle' && showPulseBadge
                          ? 'animate-edit-pulse'
                          : ''
                      }`}
                    >
                      {options.interactiveEdit &&
                        renderFloatingToolbar('heroTitle', 'Título', site.heroTitle)}

                      {options.interactiveEdit && inlineEditingKey === 'heroTitle' ? (
                        <input
                          type="text"
                          autoFocus
                          value={inlineDraft}
                          onChange={(e) => setInlineDraft(e.target.value)}
                          onBlur={() => commitInlineEdit('heroTitle')}
                          onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('heroTitle')}
                          className="w-full px-2.5 py-1 text-base font-black bg-white text-slate-900 rounded-lg border border-blue-500 focus:outline-none"
                        />
                      ) : (
                        <h1
                          className={`${headingFontClass} font-bold ${titleSizeClass}`}
                          style={{ color: d.heroTextColor }}
                        >
                          {site.heroTitle}
                        </h1>
                      )}
                      {options.interactiveEdit && renderPulseFeedback('heroTitle')}
                    </div>

                    {/* Hero Subtitle */}
                    <div
                      onMouseEnter={() =>
                        options.interactiveEdit && setHoveredElement('heroSubtitle')
                      }
                      onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                      onClick={(e) => {
                        if (!options.interactiveEdit) return
                        e.stopPropagation()
                        selectCanvasElementOnly('heroSubtitle')
                      }}
                      onDoubleClick={(e) => {
                        if (!options.interactiveEdit) return
                        e.stopPropagation()
                        startInlineEdit('heroSubtitle', site.heroSubtitle)
                      }}
                      className={`relative rounded-lg px-1.5 py-0.5 transition ${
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
                          className="w-full px-2 py-1 text-xs font-medium bg-white text-slate-900 rounded border border-blue-500 focus:outline-none"
                        />
                      ) : (
                        <p className="text-xs sm:text-sm leading-relaxed opacity-90">
                          {site.heroSubtitle}
                        </p>
                      )}
                      {options.interactiveEdit && renderPulseFeedback('heroSubtitle')}
                    </div>

                    {/* Hero CTA Button */}
                    <div
                      className={`pt-1 flex flex-wrap gap-2 ${
                        isBento || isSplit || isMinimal ? 'justify-start' : 'justify-center'
                      }`}
                    >
                      <div
                        onMouseEnter={() =>
                          options.interactiveEdit && setHoveredElement('ctaButton')
                        }
                        onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                        onClick={(e) => {
                          if (options.interactiveEdit) {
                            e.stopPropagation()
                            selectCanvasElementOnly('ctaButton')
                          }
                        }}
                        onDoubleClick={(e) => {
                          if (!options.interactiveEdit) return
                          e.stopPropagation()
                          startInlineEdit('ctaButton', site.buttonText)
                        }}
                        className={`relative inline-block rounded-full transition ${
                          options.interactiveEdit
                            ? 'cursor-pointer hover:ring-2 hover:ring-blue-400 ring-offset-2'
                            : ''
                        } ${
                          options.interactiveEdit && selectedElement === 'ctaButton'
                            ? 'ring-2 ring-blue-500 ring-offset-2'
                            : ''
                        } ${
                          lastEditedTarget === 'ctaButton' && showPulseBadge
                            ? 'animate-edit-pulse'
                            : ''
                        }`}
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
                                    `Hola ${site.businessName || 'hola'}, vi tu web ${fullDomain} y quiero consultar.`
                                  ),
                                  '_blank',
                                  'noopener,noreferrer'
                                )
                              }
                            }}
                            style={{
                              backgroundColor: d.accentColor,
                              color: accentTextColor
                            }}
                            className={`px-5 py-2.5 rounded-full font-extrabold text-xs shadow-sm transition hover:scale-105 cursor-pointer ${
                              d.fontStyle === 'display' ? 'uppercase tracking-wider' : ''
                            }`}
                          >
                            {site.buttonText}
                          </button>
                        )}
                      </div>

                      {site.secondaryButtonText?.trim() && (
                        <span
                          className="px-4 py-2.5 rounded-full font-bold text-xs border opacity-90"
                          style={{ borderColor: d.heroTextColor }}
                        >
                          {site.secondaryButtonText}
                        </span>
                      )}
                    </div>
                    </div>

                    {isBento && (
                      <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-80 pt-1">
                        {(site.paymentMethods || []).slice(0, 3).map((pm) => (
                          <span key={pm} className="inline-flex items-center gap-1 font-medium">
                            <CheckCircle2 className="w-3 h-3 shrink-0" style={{ color: d.accentColor }} />
                            {pm}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hero Cover Image / Bento Stack + Width & Height Resize Handles */}
                  {(isBento || isSplit || site.heroImageDataUrl) && !options.compactSplit && (
                    <div className="relative min-w-0 flex flex-col gap-3">
                      {options.interactiveEdit && (isBento || isSplit) && (
                        <div
                          onPointerDown={(e) =>
                            startResizeDrag(e, {
                              dimKey: 'heroMediaWidthPct',
                              axis: 'x',
                              fallbackVal: mediaPct,
                              min: 28,
                              max: 60,
                              targetBlock: 'heroSection',
                              label: 'Ancho imagen',
                              unit: '%'
                            })
                          }
                          onClick={(e) => e.stopPropagation()}
                          title="Arrastra horizontalmente para ensanchar o angostar este bloque visual"
                          className={`hidden sm:flex absolute -left-3 top-1/2 -translate-y-1/2 z-20 cursor-ew-resize items-center justify-center w-4 h-12 rounded-full transition ${
                            dragResize?.dimKey === 'heroMediaWidthPct'
                              ? 'bg-blue-600 text-white opacity-100 shadow-md'
                              : heroBlockActive
                              ? 'bg-stone-900/80 text-white opacity-90 hover:bg-blue-600'
                              : 'opacity-0 group-hover/block:opacity-80 bg-stone-900/70 text-white'
                          }`}
                        >
                          <MoveHorizontal className="w-3 h-3" />
                        </div>
                      )}

                      <div className="relative group/heroimg">
                        {site.heroImageDataUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={site.heroImageDataUrl}
                            alt="Portada"
                            referrerPolicy="no-referrer"
                            className={`w-full object-cover ${radiusClass} border shadow-md`}
                            style={{
                              borderColor: d.borderColor,
                              height: `${heroImgPx}px`
                            }}
                          />
                        ) : (
                          <div
                            onClick={(e) => {
                              if (!options.interactiveEdit) return
                              e.stopPropagation()
                              onSelectElement('heroSection')
                              setDetailPopoverElement('heroSection')
                            }}
                            style={{
                              backgroundColor: d.surfaceBg,
                              borderColor: d.borderColor,
                              color: d.textColor,
                              minHeight: `${heroImgPx}px`
                            }}
                            className={`${radiusClass} border p-5 shadow-sm flex flex-col justify-between space-y-3 text-left ${
                              options.interactiveEdit ? 'cursor-pointer hover:border-blue-400' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: d.borderColor }}>
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: d.accentColor }}>
                                <Sparkles className="w-3.5 h-3.5" /> Escaparate activo
                              </span>
                              <span className="text-[11px] font-semibold opacity-70">
                                {site.items.length} {site.itemPlural}
                              </span>
                            </div>
                            <div className="space-y-2">
                              {(site.paymentMethods || []).slice(0, 3).map((pm) => (
                                <div key={pm} className="flex items-center gap-2 text-xs font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: d.accentColor }} />
                                  <span>Pagos con {pm}</span>
                                </div>
                              ))}
                              <div className="flex items-center gap-2 text-xs opacity-75 pt-1">
                                <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: d.accentColor }} />
                                <span>Agrega foto desde Opciones o por el chat</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {options.interactiveEdit && (
                          <div
                            onPointerDown={(e) =>
                              startResizeDrag(e, {
                                dimKey: 'heroImageHeightPx',
                                axis: 'y',
                                fallbackVal: heroImgPx,
                                min: 140,
                                max: 440,
                                targetBlock: 'heroSection',
                                label: 'Alto de portada visual'
                              })
                            }
                            onClick={(e) => e.stopPropagation()}
                            title="Arrastra para ajustar el alto del cuadro visual"
                            className={`absolute bottom-1.5 right-2 z-20 cursor-ns-resize px-2 py-0.5 rounded-full text-[9px] font-bold flex items-center gap-1 shadow-sm transition ${
                              dragResize?.dimKey === 'heroImageHeightPx'
                                ? 'bg-blue-600 text-white opacity-100'
                                : 'bg-stone-900/75 text-white opacity-0 group-hover/heroimg:opacity-100 hover:bg-blue-600'
                            }`}
                          >
                            <MoveVertical className="w-2.5 h-2.5" />
                            <span>
                              {dragResize?.dimKey === 'heroImageHeightPx'
                                ? `${dragResize.currentVal} px`
                                : 'Ajustar alto'}
                            </span>
                          </div>
                        )}
                      </div>

                      {isBento && (
                        <div className="grid grid-cols-2 gap-3 flex-1">
                          <div
                            style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor, color: d.textColor }}
                            className={`${radiusClass} border p-3 flex flex-col justify-between text-left`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                              Catálogo
                            </span>
                            <span className="font-sans tabular-nums text-base font-extrabold" style={{ color: d.accentColor }}>
                              {site.items.length} <span className="text-xs font-bold">{site.itemPlural}</span>
                            </span>
                          </div>
                          <div
                            style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor, color: d.textColor }}
                            className={`${radiusClass} border p-3 flex flex-col justify-between text-left`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider opacity-55">
                              Canal directo
                            </span>
                            <span className="text-[11px] font-bold leading-snug">
                              Pedido inmediato WhatsApp
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'heroHeightPx',
                    fallbackVal: 320,
                    min: 220,
                    max: 760,
                    targetBlock: 'heroSection',
                    label: 'Portada',
                    active: heroBlockActive
                  })}
              </div>
            )
          }

          // 3. HIGHLIGHTS / TRUST BADGES (Saaspo Bento Strip + Stretchable)
          if (sectionKey === 'highlights') {
            const hlActive =
              hoveredElement === 'highlightsSection' || selectedElement === 'highlightsSection'
            return (
              <div
                key="highlights"
                data-resizable-block="highlights"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('highlightsSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('highlightsSection')
                }}
                style={{
                  borderColor: d.borderColor,
                  minHeight: liveDimensions.highlightsHeightPx
                    ? `${liveDimensions.highlightsHeightPx}px`
                    : undefined
                }}
                className={`relative group/block px-4 sm:px-6 py-4 border-b transition ${
                  options.interactiveEdit ? 'cursor-pointer' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'highlightsSection'
                    ? 'ring-2 ring-inset ring-blue-500'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar(
                    'highlightsSection',
                    'Puntos fuertes',
                    undefined,
                    'highlights'
                  )}
                <div
                  className={`grid gap-2.5 ${
                    options.compactSplit || deviceView === 'mobile'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  {site.highlights.map((hl, hlIdx) => (
                    <div
                      key={hl.id}
                      style={{
                        backgroundColor: d.surfaceBg,
                        borderColor: d.borderColor
                      }}
                      className={`p-3.5 border ${radiusClass} flex items-start gap-3 text-left`}
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${d.accentColor}16` }}
                      >
                        {hlIdx === 0 ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: d.accentColor }} />
                        ) : hlIdx === 1 ? (
                          <CreditCard className="w-4 h-4" style={{ color: d.accentColor }} />
                        ) : (
                          <ShieldCheck className="w-4 h-4" style={{ color: d.accentColor }} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider opacity-45">
                          0{hlIdx + 1}
                        </span>
                        <div className="text-xs font-bold">{hl.title}</div>
                        <p
                          className="text-[11px] leading-snug mt-0.5"
                          style={{ color: d.mutedTextColor }}
                        >
                          {hl.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'highlightsHeightPx',
                    fallbackVal: 120,
                    min: 95,
                    max: 360,
                    targetBlock: 'highlightsSection',
                    label: 'Puntos fuertes',
                    active: hlActive
                  })}
              </div>
            )
          }

          // 4. CATALOG SECTION (User-built, empty at start!)
          if (sectionKey === 'catalog') {
            const catActive =
              hoveredElement === 'catalogSection' || selectedElement === 'catalogSection'
            return (
              <div
                key="catalog"
                data-resizable-block="catalog"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('catalogSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('catalogSection')
                }}
                style={{
                  minHeight: liveDimensions.catalogHeightPx
                    ? `${liveDimensions.catalogHeightPx}px`
                    : undefined
                }}
                className={`relative group/block p-4 sm:p-5 flex-1 transition ${
                  options.interactiveEdit && selectedElement === 'catalogSection'
                    ? 'ring-2 ring-inset ring-blue-400'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar(
                    'catalogSection',
                    'Catálogo',
                    site.catalogTitle,
                    'catalog'
                  )}

                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  {options.interactiveEdit && inlineEditingKey === 'catalogSection' ? (
                    <input
                      type="text"
                      autoFocus
                      value={inlineDraft}
                      onChange={(e) => setInlineDraft(e.target.value)}
                      onBlur={() => commitInlineEdit('catalogSection')}
                      onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('catalogSection')}
                      className="px-2 py-0.5 text-sm font-extrabold bg-white text-slate-900 rounded border border-blue-500 focus:outline-none"
                    />
                  ) : (
                    <h3 className="font-extrabold text-sm sm:text-base">{site.catalogTitle}</h3>
                  )}

                  <div className="flex items-center gap-2">
                    <span
                      className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: d.surfaceBg,
                        borderColor: d.borderColor,
                        color: d.mutedTextColor
                      }}
                    >
                      {site.items.length} {site.itemPlural}
                    </span>
                    {options.interactiveEdit && !options.compactSplit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onAddBlankItemFromCanvas()
                        }}
                        style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold shadow-2xs hover:opacity-90 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Agregar
                      </button>
                    )}
                  </div>
                </div>

                {!options.compactSplit && groups.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-2.5">
                    {['Todos', ...groups.map((g) => g.category)].map((cat) => {
                      const active = activeCategoryFilter === cat
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setActiveCategoryFilter(cat)
                          }}
                          style={
                            active
                              ? { backgroundColor: d.accentColor, color: accentTextColor }
                              : {
                                  backgroundColor: d.surfaceBg,
                                  color: d.textColor,
                                  borderColor: d.borderColor
                                }
                          }
                          className="px-3 py-1 rounded-full text-[11px] font-bold border transition shrink-0 cursor-pointer"
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>
                )}

                {site.items.length === 0 ? (
                  <div
                    style={{
                      backgroundColor: d.surfaceBg,
                      borderColor: d.borderColor
                    }}
                    className={`p-6 ${radiusClass} border-2 border-dashed text-center space-y-2.5`}
                  >
                    <p className="text-xs sm:text-sm font-bold">
                      Tu catálogo está listo para que agregues tus propios {site.itemPlural}
                    </p>
                    <p className="text-xs" style={{ color: d.mutedTextColor }}>
                      Aquí aparecerán exactamente los {site.itemPlural} que tú subas o crees, con su precio y botón a WhatsApp.
                    </p>
                    {options.interactiveEdit && !options.compactSplit && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onAddBlankItemFromCanvas()
                        }}
                        style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold shadow-xs hover:opacity-90 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Agregar mi primer {site.itemSingular}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {visibleGroups.map((group) => (
                      <div key={group.category} className="space-y-2">
                        <h4
                          className="text-[11px] font-extrabold uppercase tracking-wider"
                          style={{ color: d.accentColor }}
                        >
                          {group.category}
                        </h4>

                        <div className={`grid gap-2.5 ${cardGridClass}`}>
                          {group.items.map((item) => {
                            const itemKey: SelectedElementKey = `item:${item.id}`
                            const isCardSelected =
                              options.interactiveEdit &&
                              (selectedElement === itemKey || hoveredElement === itemKey)

                            const cardSurfaceStyle: React.CSSProperties =
                              d.cardStyle === 'minimal'
                                ? {
                                    backgroundColor: 'transparent',
                                    borderColor: 'transparent',
                                    borderBottomColor: d.borderColor
                                  }
                                : d.cardStyle === 'soft'
                                ? {
                                    backgroundColor: d.surfaceBg,
                                    borderColor: 'transparent'
                                  }
                                : {
                                    backgroundColor: d.surfaceBg,
                                    borderColor: d.borderColor
                                  }

                            const isVerticalCard =
                              d.catalogLayout === 'grid-3' || d.catalogLayout === 'showcase'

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
                                  selectCanvasElementOnly(itemKey)
                                }}
                                style={cardSurfaceStyle}
                                className={`relative border transition-all duration-200 flex ${
                                  isVerticalCard ? 'flex-col' : 'flex-row'
                                } gap-2.5 text-left ${radiusClass} ${
                                  d.fontScale === 'large'
                                    ? 'p-3.5'
                                    : d.fontScale === 'compact'
                                    ? 'p-2'
                                    : 'p-2.5'
                                } ${
                                  d.cardStyle === 'elevated' || d.cardElevation
                                    ? 'shadow-sm hover:-translate-y-0.5 hover:shadow-md'
                                    : ''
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
                                    className="absolute -top-8 left-2 bg-stone-950 text-white text-[10px] font-semibold px-2.5 py-1 rounded-lg shadow-xl flex items-center gap-2 z-30 whitespace-nowrap animate-fadeIn border border-stone-800"
                                  >
                                    <span className="bg-white/15 px-1.5 py-0.5 rounded">
                                      {site.itemSingular}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectElement(itemKey)
                                        setDetailPopoverElement((cur) =>
                                          cur === itemKey ? null : itemKey
                                        )
                                      }}
                                      className="text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer"
                                      title="Editar precio, foto o detalles de este producto"
                                    >
                                      <SlidersHorizontal className="w-2.5 h-2.5" />
                                      Opciones
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setDetailPopoverElement(null)
                                        onOpenChatForElement(itemKey)
                                      }}
                                      className="text-emerald-300 hover:text-emerald-200 flex items-center gap-1 cursor-pointer"
                                    >
                                      <MessageSquare className="w-2.5 h-2.5" />
                                      Chat
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onToggleFeaturedItem(item.id)}
                                      className="text-amber-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer"
                                    >
                                      <Star className="w-2.5 h-2.5 fill-amber-300" />
                                      {item.isFeatured ? 'Quitar dest.' : 'Destacar'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteItemFromCanvas(item.id)}
                                      className="text-rose-300 hover:text-rose-200 flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <Trash2 className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                )}

                                <CatalogIllustration
                                  image={item.image}
                                  alt={item.name}
                                  className={
                                    isVerticalCard
                                      ? d.catalogLayout === 'showcase'
                                        ? 'w-full h-36'
                                        : 'w-full h-24'
                                      : d.fontScale === 'large'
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
                                      className="text-xs font-black whitespace-nowrap shrink-0"
                                      style={{ color: d.accentColor }}
                                    >
                                      {formatPEN(item.price)}
                                    </span>
                                  </div>

                                  {item.isFeatured && (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded"
                                      style={{
                                        backgroundColor: `${d.accentColor}22`,
                                        color: d.accentColor
                                      }}
                                    >
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      {item.badge || site.featuredBadge}
                                    </span>
                                  )}

                                  {item.wholesalePrice && item.wholesalePrice > 0 && (
                                    <div className="text-[10px] font-bold text-emerald-700">
                                      Por mayor: {formatPEN(item.wholesalePrice)}{' '}
                                      {item.wholesaleLabel ? `(${item.wholesaleLabel})` : ''}
                                    </div>
                                  )}

                                  <p
                                    className="text-[11px] text-left leading-snug line-clamp-2"
                                    style={{ color: d.mutedTextColor }}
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
                                          backgroundColor: d.accentColor,
                                          color: accentTextColor
                                        }}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold shadow-2xs hover:opacity-90 transition cursor-pointer"
                                      >
                                        <MessageCircle className="w-3 h-3" />
                                        {site.orderAction}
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
                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'catalogHeightPx',
                    fallbackVal: 240,
                    min: 180,
                    max: 760,
                    targetBlock: 'catalogSection',
                    label: 'Catálogo',
                    active: catActive
                  })}
              </div>
            )
          }

          // 5. STORY / ABOUT SECTION
          if (sectionKey === 'story') {
            const storyActive =
              hoveredElement === 'storySection' || selectedElement === 'storySection'
            return (
              <div
                key="story"
                data-resizable-block="story"
                onMouseEnter={() => options.interactiveEdit && setHoveredElement('storySection')}
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('storySection')
                }}
                onDoubleClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  startInlineEdit('storySection', site.storyTitle)
                }}
                style={{
                  backgroundColor: d.surfaceBg,
                  borderColor: d.borderColor,
                  minHeight: liveDimensions.storyHeightPx
                    ? `${liveDimensions.storyHeightPx}px`
                    : undefined
                }}
                className={`relative group/block mx-4 mb-4 p-4 border ${radiusClass} transition ${
                  options.interactiveEdit ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'storySection'
                    ? 'ring-2 ring-blue-500'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar('storySection', 'Historia', site.storyTitle, 'story')}
                <div className="flex flex-col sm:flex-row gap-3.5 items-center text-left">
                  {site.storyImageDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={site.storyImageDataUrl}
                      alt={site.storyTitle}
                      referrerPolicy="no-referrer"
                      className={`w-24 h-24 object-cover ${radiusClass} shrink-0 border`}
                      style={{ borderColor: d.borderColor }}
                    />
                  )}
                  <div className="space-y-1 flex-1">
                    {options.interactiveEdit && inlineEditingKey === 'storySection' ? (
                      <input
                        type="text"
                        autoFocus
                        value={inlineDraft}
                        onChange={(e) => setInlineDraft(e.target.value)}
                        onBlur={() => commitInlineEdit('storySection')}
                        onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('storySection')}
                        className="px-2 py-0.5 text-sm font-extrabold bg-white text-slate-900 rounded border border-blue-500 focus:outline-none"
                      />
                    ) : (
                      <h4 className="text-sm font-extrabold">{site.storyTitle}</h4>
                    )}
                    <p className="text-xs leading-relaxed" style={{ color: d.mutedTextColor }}>
                      {site.storyText}
                    </p>
                  </div>
                </div>
                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'storyHeightPx',
                    fallbackVal: 130,
                    min: 100,
                    max: 420,
                    targetBlock: 'storySection',
                    label: 'Historia',
                    active: storyActive
                  })}
              </div>
            )
          }

          // 6. TESTIMONIALS SECTION
          if (sectionKey === 'testimonials') {
            const testActive =
              hoveredElement === 'testimonialsSection' ||
              selectedElement === 'testimonialsSection'
            return (
              <div
                key="testimonials"
                data-resizable-block="testimonials"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('testimonialsSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('testimonialsSection')
                }}
                className={`relative group/block mx-4 mb-4 p-3.5 border ${radiusClass} space-y-2 transition ${
                  options.interactiveEdit ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'testimonialsSection'
                    ? 'ring-2 ring-blue-500'
                    : ''
                }`}
                style={{
                  borderColor: d.borderColor,
                  minHeight: liveDimensions.testimonialsHeightPx
                    ? `${liveDimensions.testimonialsHeightPx}px`
                    : undefined
                }}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar(
                    'testimonialsSection',
                    'Opiniones',
                    undefined,
                    'testimonials'
                  )}
                <h4 className="text-xs font-extrabold uppercase tracking-wider opacity-80">
                  Lo que dicen nuestros clientes
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {site.testimonials.map((t) => (
                    <div
                      key={t.id}
                      style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                      className={`p-3 border ${radiusClass} text-left space-y-1`}
                    >
                      <p className="text-xs italic">&ldquo;{t.quote}&rdquo;</p>
                      <span className="block text-[11px] font-bold" style={{ color: d.accentColor }}>
                        — {t.author}
                      </span>
                    </div>
                  ))}
                </div>
                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'testimonialsHeightPx',
                    fallbackVal: 130,
                    min: 100,
                    max: 420,
                    targetBlock: 'testimonialsSection',
                    label: 'Opiniones',
                    active: testActive
                  })}
              </div>
            )
          }

          // 7. CONTACT SECTION
          if (sectionKey === 'contact') {
            const contactActive =
              hoveredElement === 'contactSection' || selectedElement === 'contactSection'
            return (
              <div
                key="contact"
                data-resizable-block="contact"
                onMouseEnter={() =>
                  options.interactiveEdit && setHoveredElement('contactSection')
                }
                onMouseLeave={() => options.interactiveEdit && setHoveredElement(null)}
                onClick={(e) => {
                  if (!options.interactiveEdit) return
                  e.stopPropagation()
                  selectCanvasElementOnly('contactSection')
                }}
                style={{
                  backgroundColor: d.surfaceBg,
                  borderColor: d.borderColor,
                  minHeight: liveDimensions.contactHeightPx
                    ? `${liveDimensions.contactHeightPx}px`
                    : undefined
                }}
                className={`relative group/block mx-4 mb-4 p-3.5 border ${radiusClass} flex flex-wrap items-center justify-between gap-2.5 text-left transition ${
                  options.interactiveEdit ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : ''
                } ${
                  options.interactiveEdit && selectedElement === 'contactSection'
                    ? 'ring-2 ring-blue-500'
                    : ''
                }`}
              >
                {options.interactiveEdit &&
                  renderFloatingToolbar('contactSection', 'Contacto', undefined, 'contact')}
                <div className="text-xs space-y-1">
                  <span className="font-extrabold block">{site.contactTitle}</span>
                  <span className="opacity-90 block font-semibold">
                    {formatWhatsAppDisplay(site.whatsappNumber)}
                  </span>
                  {site.addressOrHours?.trim() && (
                    <span
                      className="text-[11px] flex items-center gap-1"
                      style={{ color: d.mutedTextColor }}
                    >
                      <MapPin className="w-3 h-3 shrink-0" />
                      {site.addressOrHours}
                    </span>
                  )}
                  {site.paymentMethods.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {site.paymentMethods.map((pm) => (
                        <span
                          key={pm}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{ borderColor: d.borderColor, color: d.mutedTextColor }}
                        >
                          {pm}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {!options.interactiveEdit && !options.compactSplit && (
                  <a
                    href={buildWhatsAppUrl(
                      site.whatsappNumber,
                      `Hola ${site.businessName || 'hola'}, vi tu web ${fullDomain} y quiero hacer una consulta.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs font-extrabold shadow-2xs transition hover:opacity-90"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Escribir ahora
                  </a>
                )}
                {options.interactiveEdit &&
                  renderBottomResizeHandle({
                    dimKey: 'contactHeightPx',
                    fallbackVal: 110,
                    min: 85,
                    max: 320,
                    targetBlock: 'contactSection',
                    label: 'Contacto',
                    active: contactActive
                  })}
              </div>
            )
          }

          return null
        })}

        {/* DIRECT "+ AGREGAR SECCIÓN" STRIP ON CANVAS IN EDIT MODE */}
        {options.interactiveEdit && !options.compactSplit && hiddenOrUnusedSections.length > 0 && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-4 mb-4 p-2.5 rounded-xl border border-dashed flex flex-wrap items-center justify-center gap-1.5"
            style={{ borderColor: d.borderColor }}
          >
            <span className="text-[11px] font-bold mr-1" style={{ color: d.mutedTextColor }}>
              Agregar bloque a tu web:
            </span>
            {hiddenOrUnusedSections.map((sec) => (
              <button
                key={sec.key}
                type="button"
                onClick={() => onAddOrShowSection(sec.key)}
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-white text-slate-700 hover:bg-slate-100 border-slate-300 transition cursor-pointer"
              >
                {sec.label}
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      data-gaze-zone="right"
      className="bg-white rounded-xl border border-stone-200 p-4 shadow-2xs flex flex-col justify-between h-full"
    >
      {/* PREVIEW TOP BAR */}
      <div className="space-y-2 mb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold text-stone-900">
              {isSplitCompare
                ? 'Comparación lado a lado'
                : isPublished && previewMode === 'customer'
                ? 'Web Pública (Modo Cliente)'
                : 'Vista previa en vivo'}
            </h2>

            {!isSplitCompare && (
              <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200 text-xs">
                <button
                  type="button"
                  onClick={() => onSetDeviceView('desktop')}
                  className={`p-1 rounded transition cursor-pointer ${
                    deviceView === 'desktop'
                      ? 'bg-white shadow-2xs text-stone-900'
                      : 'text-stone-500'
                  }`}
                  title="Vista de Computadora"
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetDeviceView('mobile')}
                  className={`p-1 rounded transition cursor-pointer ${
                    deviceView === 'mobile'
                      ? 'bg-white shadow-2xs text-stone-900'
                      : 'text-stone-500'
                  }`}
                  title="Vista de Celular"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {!isSplitCompare && (
            <div className="flex flex-wrap items-center gap-1.5">
              {onOpenStudioDrawer && (
                <div className="flex items-center gap-1 mr-1">
                  <button
                    type="button"
                    onClick={() => onOpenStudioDrawer('catalog')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-[11px] font-semibold transition cursor-pointer"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    <span>Catálogo ({activeBranchState.items.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStudioDrawer('design')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-[11px] font-semibold transition cursor-pointer"
                  >
                    <Palette className="w-3 h-3" />
                    <span>Estilo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStudioDrawer('publish')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                      isPublished
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-stone-200 hover:bg-stone-50 text-stone-700'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    <span>{isPublished ? 'En línea y QR' : 'Publicar y QR'}</span>
                  </button>
                </div>
              )}

              <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200 text-[11px]">
                <button
                  type="button"
                  onClick={() => onTogglePreviewMode('edit')}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    previewMode === 'edit'
                      ? 'bg-stone-900 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Edición directa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePreviewMode('customer')
                    onSelectElement(null)
                    setDetailPopoverElement(null)
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                    previewMode === 'customer'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Vista cliente
                </button>
              </div>
            </div>
          )}
        </div>

        {previewMode === 'edit' && !isSplitCompare && (
          <p className="text-[11px] text-stone-500">
            Haz clic para seleccionar un bloque, pasa el cursor para editar texto o abrir Opciones, o arrastra sus bordes para estirar dimensiones.
          </p>
        )}

        {previewMode === 'customer' && !isSplitCompare && (
          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-900 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
            <span>
              Vista real de tus clientes: prueba los botones para simular un pedido por WhatsApp.
            </span>
          </div>
        )}
      </div>

      {/* SPLIT SIDE-BY-SIDE COMPARISON */}
      {isSplitCompare && comparePair ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          {[comparePair.left, comparePair.right].map((entry, idx) => {
            const isActive = activeBranchMeta.id === entry.branch.id
            const isMain = entry.branch.id === 'main'
            return (
              <div
                key={`${entry.branch.id}-${idx}`}
                onClick={() => onSwitchBranch(entry.branch.id)}
                className={`rounded-2xl overflow-hidden flex flex-col cursor-pointer transition ${
                  isMain ? 'border-2' : 'border-2 border-dashed'
                } ${
                  isActive
                    ? isMain
                      ? 'border-violet-600 ring-2 ring-violet-200 shadow-sm'
                      : 'border-orange-600 ring-2 ring-orange-200 shadow-sm'
                    : isMain
                    ? 'border-slate-200 opacity-90 hover:opacity-100'
                    : 'border-orange-400 opacity-90 hover:opacity-100'
                }`}
              >
                <div
                  className={`px-3 py-1.5 text-white text-xs font-extrabold flex items-center justify-between ${
                    isMain ? 'bg-violet-600' : 'bg-orange-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {!isMain && <GitBranch className="w-3.5 h-3.5" />}
                    {entry.branch.name}
                  </span>
                  {isActive && <span>✓ Activa</span>}
                </div>
                <div className="max-h-[540px] overflow-y-auto flex-1 flex flex-col">
                  {renderSiteBody(entry.site, { interactiveEdit: false, compactSplit: true })}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* SINGLE LIVE BROWSER WINDOW */
        <div
          className={`relative mx-auto w-full transition-all duration-300 rounded-xl overflow-hidden shadow-xs flex flex-col bg-stone-50 ${
            deviceView === 'mobile' ? 'max-w-[360px] ring-8 ring-stone-800' : 'w-full'
          } ${
            previewMode === 'edit'
              ? 'border border-stone-300'
              : activeBranchMeta.id !== 'main'
              ? 'border-2 border-dashed border-amber-500'
              : 'border border-stone-200'
          }`}
        >
          {/* Browser Chrome Top */}
          <div className="bg-stone-100/90 border-b border-stone-200 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-stone-300" />
              <div className="w-2 h-2 rounded-full bg-stone-300" />
              <div className="w-2 h-2 rounded-full bg-stone-300" />
            </div>

            <div className="flex-1 max-w-[260px] mx-auto flex items-center justify-center gap-1.5 px-2.5 py-0.5 bg-white rounded-md border border-stone-200 text-[11px] font-medium text-stone-600 truncate">
              <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{fullDomain}</span>
            </div>

            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border ${
                activeBranchMeta.id !== 'main'
                  ? 'text-amber-800 bg-amber-50 border-amber-300'
                  : 'text-stone-600 bg-white border-stone-200'
              }`}
            >
              {activeBranchMeta.id !== 'main' && <GitBranch className="w-3 h-3" />}
              {activeBranchMeta.name} · v{currentVersionSeq}
            </span>
          </div>

          {/* Live Overlay when Assistant is applying changes */}
          {isAIBuilding && (
            <div className="absolute inset-0 top-9 z-40 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center animate-fadeIn">
              <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center shadow-md mb-2.5">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
              <p className="text-xs font-bold text-stone-900">
                Aplicando cambios en tu vista previa...
              </p>
              <span className="text-[11px] text-stone-500 mt-0.5">
                Ajustando estilos, colores y textos al instante
              </span>
            </div>
          )}

          {/* Browser Viewport Canvas */}
          <div className="min-h-[580px] max-h-[calc(100vh-12rem)] overflow-y-auto flex flex-col justify-between bg-white">
            {renderSiteBody(activeBranchState, { interactiveEdit: isEditInteractive })}
          </div>
        </div>
      )}

      {/* Non-invasive Detailed Pop-Up: opens ONLY when clicking "Opciones" in the block hover bar, closes on outside click or Escape */}
      {isEditInteractive && detailPopoverElement && !inlineEditingKey && (
        <CanvasElementPopover
          site={activeBranchState}
          selectedElement={detailPopoverElement}
          onClose={() => setDetailPopoverElement(null)}
          onDirectUpdate={onDirectUpdate}
          onCommitSiteVersion={onCommitSiteVersion}
          onAddBlankItemFromCanvas={onAddBlankItemFromCanvas}
          onDeleteItemFromCanvas={onDeleteItemFromCanvas}
          onToggleFeaturedItem={onToggleFeaturedItem}
          onOpenChatForElement={(el) => {
            setDetailPopoverElement(null)
            onOpenChatForElement(el)
          }}
          onOpenKeyModal={onOpenKeyModal}
          onShowToast={onShowToast}
        />
      )}

      {/* Helpful Contextual Bottom Strip */}
      <div className="pt-3 mt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        {activeBranchState.hiddenSections.length > 0 ? (
          <div className="flex items-center gap-2 text-amber-800 font-semibold">
            <span>Secciones ocultas: {activeBranchState.hiddenSections.length}</span>
            <button
              type="button"
              onClick={() => onDirectUpdate({ hiddenSections: [] })}
              className="underline text-violet-700 font-bold cursor-pointer"
            >
              Mostrar todas
            </button>
          </div>
        ) : (
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            {activeBranchState.lastMoldedSummary || 'Guardado automático en tu navegador'}
          </span>
        )}
        <span className="font-semibold text-slate-600">
          {deviceView === 'mobile' ? 'Vista Celular' : 'Vista Computadora'}
        </span>
      </div>

      <OrderWhatsAppModal
        item={orderModalItem}
        branch={activeBranchState}
        onClose={() => setOrderModalItem(null)}
      />
    </div>
  )
}
