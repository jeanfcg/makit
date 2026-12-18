'use client'

import React, { useRef, useState } from 'react'
import {
  BranchSiteState,
  CatalogItem,
  CatalogLayout,
  HeroLayout,
  SectionKey,
  SelectedElementKey
} from './types'
import { CURATED_COLORS, DEFAULT_PAYMENT_OPTIONS } from './rubroConfig'
import { PriceCalculator } from './PriceCalculator'
import { resizeImageFileToDataUrl, sanitizeWhatsappDigits } from './utils'
import { WebPhotoResult, searchWebPhotos } from '@/lib/imageSearch'
import {
  GeminiNotConfiguredError,
  generateElementSuggestionsWithAI,
  getSelectedElementDisplayLabel,
  improveProductWithAI,
  moldElementOrStyleWithAI,
  suggestBusinessNamesWithAI
} from '@/lib/geminiService'
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Camera,
  EyeOff,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Wand2,
  X
} from 'lucide-react'

interface CanvasElementPopoverProps {
  site: BranchSiteState
  selectedElement: SelectedElementKey
  onClose: () => void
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
  onAddBlankItemFromCanvas: () => void
  onDeleteItemFromCanvas: (itemId: string) => void
  onToggleFeaturedItem: (itemId: string) => void
  onOpenChatForElement: (el: SelectedElementKey) => void
  onOpenKeyModal: () => void
  onShowToast: (msg: string) => void
}

function getSectionForTarget(target: SelectedElementKey): SectionKey | undefined {
  if (target === 'promoBanner') return 'promoBanner'
  if (
    target === 'heroSection' ||
    target === 'heroBadge' ||
    target === 'heroTitle' ||
    target === 'heroSubtitle' ||
    target === 'ctaButton'
  ) {
    return 'hero'
  }
  if (target === 'highlightsSection') return 'highlights'
  if (target === 'catalogSection' || target.startsWith('item:')) return 'catalog'
  if (target === 'storySection') return 'story'
  if (target === 'testimonialsSection') return 'testimonials'
  if (target === 'contactSection') return 'contact'
  return undefined
}

/**
 * Contextual modification pop-up triggered directly on the Live Preview canvas
 * whenever the user selects an element, keeping focus anchored on the site itself.
 */
export const CanvasElementPopover: React.FC<CanvasElementPopoverProps> = ({
  site,
  selectedElement,
  onClose,
  onDirectUpdate,
  onCommitSiteVersion,
  onAddBlankItemFromCanvas,
  onDeleteItemFromCanvas,
  onToggleFeaturedItem,
  onOpenChatForElement,
  onOpenKeyModal,
  onShowToast
}) => {
  const [aiBusy, setAiBusy] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showCalc, setShowCalc] = useState(false)
  const [photoQuery, setPhotoQuery] = useState('')
  const [webPhotos, setWebPhotos] = useState<WebPhotoResult[]>([])
  const [searchingPhotos, setSearchingPhotos] = useState(false)

  const photoInputRef = useRef<HTMLInputElement | null>(null)

  const label = getSelectedElementDisplayLabel(selectedElement, site)
  const sectionKey = getSectionForTarget(selectedElement)
  const d = site.design

  const isItem = selectedElement.startsWith('item:')
  const itemId = isItem ? selectedElement.replace('item:', '') : ''
  const selectedItem = isItem ? site.items.find((it) => it.id === itemId) : undefined

  const moveSection = (direction: 'up' | 'down') => {
    if (!sectionKey) return
    const order = [...site.sectionOrder]
    const idx = order.indexOf(sectionKey)
    if (idx < 0) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= order.length) return
    const tmp = order[idx]
    order[idx] = order[swapIdx]
    order[swapIdx] = tmp
    onDirectUpdate({ sectionOrder: order }, selectedElement)
  }

  const hideSection = () => {
    if (!sectionKey || sectionKey === 'hero' || sectionKey === 'catalog') {
      onShowToast('Portada y Catálogo son bloques principales de tu página.')
      return
    }
    if (!site.hiddenSections.includes(sectionKey)) {
      onDirectUpdate({ hiddenSections: [...site.hiddenSections, sectionKey] }, selectedElement)
      onClose()
      onShowToast('Sección ocultada (puedes volver a mostrarla cuando quieras)')
    }
  }

  const updateDesign = (designPatch: Partial<BranchSiteState['design']>, commitLabel: string) => {
    onCommitSiteVersion(
      {
        ...site,
        design: { ...site.design, ...designPatch }
      },
      {
        label: commitLabel,
        source: 'manual',
        target: selectedElement
      }
    )
  }

  const updateItemFields = (patch: Partial<CatalogItem>, commitLabel: string) => {
    if (!selectedItem) return
    const nextItems = site.items.map((it) => (it.id === selectedItem.id ? { ...it, ...patch } : it))
    onCommitSiteVersion(
      { ...site, items: nextItems },
      { label: commitLabel, source: 'manual', target: selectedElement }
    )
  }

  const handleGenerateCopyOptions = async (intent = 'Atractivo, natural y vendedor') => {
    setAiBusy('Buscando variantes...')
    try {
      if (selectedElement === 'brand') {
        const names = await suggestBusinessNamesWithAI({
          businessConcept: site.businessConcept || site.heroTitle,
          personalityMood: site.personalityMood
        })
        setSuggestions(names)
      } else {
        const opts = await generateElementSuggestionsWithAI({
          element: selectedElement,
          intent,
          branch: site
        })
        setSuggestions(opts)
      }
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast(err instanceof Error ? err.message : 'No se pudieron generar opciones')
      }
    } finally {
      setAiBusy(null)
    }
  }

  const handleQuickAIMold = async (intent: string, shortLabel: string) => {
    setAiBusy(`Aplicando "${shortLabel}"...`)
    try {
      const res = await moldElementOrStyleWithAI({
        branch: site,
        element: selectedElement,
        intent
      })
      onCommitSiteVersion(res.branch, {
        label: shortLabel,
        summary: res.appliedLabels.join(', '),
        source: 'ai-action',
        target: selectedElement
      })
      onShowToast(`Aplicado en ${label}`)
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast(err instanceof Error ? err.message : 'No se pudo aplicar el ajuste')
      }
    } finally {
      setAiBusy(null)
    }
  }

  const handleImproveProduct = async () => {
    if (!selectedItem) return
    setAiBusy('Mejorando texto del producto...')
    try {
      const res = await improveProductWithAI({
        item: selectedItem,
        intent: 'Claro, atractivo y fácil de entender al primer vistazo',
        branch: site
      })
      updateItemFields(
        {
          name: res.name || selectedItem.name,
          description: res.description || selectedItem.description,
          badge: res.badge || selectedItem.badge
        },
        `Mejorado: ${res.name || selectedItem.name}`
      )
      onShowToast('Texto del producto mejorado')
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast(err instanceof Error ? err.message : 'Error al mejorar')
      }
    } finally {
      setAiBusy(null)
    }
  }

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 720, 0.8)
      if (selectedElement === 'brand' || selectedElement === 'navbar') {
        onDirectUpdate({ logoDataUrl: dataUrl }, selectedElement)
      } else if (sectionKey === 'hero') {
        onDirectUpdate({ heroImageDataUrl: dataUrl }, selectedElement)
      } else if (selectedElement === 'storySection') {
        onDirectUpdate({ storyImageDataUrl: dataUrl }, selectedElement)
      } else if (selectedItem) {
        updateItemFields({ image: dataUrl }, `Foto: ${selectedItem.name}`)
      }
      onShowToast('Imagen actualizada en la vista previa')
    } catch {
      onShowToast('No se pudo cargar la imagen')
    } finally {
    if (photoInputRef.current) photoInputRef.current.value = ''
    }
  }

  const applyResolvedPhotoUrl = (url: string) => {
    if (selectedElement === 'brand' || selectedElement === 'navbar') {
      onDirectUpdate({ logoDataUrl: url }, selectedElement)
    } else if (sectionKey === 'hero') {
      onDirectUpdate({ heroImageDataUrl: url }, selectedElement)
    } else if (selectedElement === 'storySection') {
      onDirectUpdate({ storyImageDataUrl: url }, selectedElement)
    } else if (selectedItem) {
      updateItemFields({ image: url }, `Foto web: ${selectedItem.name}`)
    }
    onShowToast('Foto real aplicada desde internet')
  }

  const handleSearchWebPhotos = async () => {
    const q = (
      photoQuery.trim() ||
      selectedItem?.name ||
      site.businessConcept ||
      site.businessName ||
      'modern small shop'
    ).trim()
    setSearchingPhotos(true)
    try {
      const results = await searchWebPhotos(q, 4)
      setWebPhotos(results)
      if (results.length === 0) {
        onShowToast('No se encontraron fotos con esas palabras; prueba con otro término')
      }
    } finally {
      setSearchingPhotos(false)
    }
  }

  const hasCustomSizeForSection = Boolean(
    site.design.sectionDimensions &&
      ((sectionKey === 'hero' &&
        (site.design.sectionDimensions.heroHeightPx ||
          site.design.sectionDimensions.heroImageHeightPx ||
          site.design.sectionDimensions.heroMediaWidthPct)) ||
        (sectionKey === 'highlights' && site.design.sectionDimensions.highlightsHeightPx) ||
        (sectionKey === 'catalog' && site.design.sectionDimensions.catalogHeightPx) ||
        (sectionKey === 'story' && site.design.sectionDimensions.storyHeightPx) ||
        (sectionKey === 'testimonials' && site.design.sectionDimensions.testimonialsHeightPx) ||
        (sectionKey === 'contact' && site.design.sectionDimensions.contactHeightPx))
  )

  const handleResetSectionDimensions = () => {
    if (!site.design.sectionDimensions || !sectionKey) return
    const nextDim = { ...site.design.sectionDimensions }
    if (sectionKey === 'hero') {
      delete nextDim.heroHeightPx
      delete nextDim.heroImageHeightPx
      delete nextDim.heroMediaWidthPct
    } else if (sectionKey === 'highlights') delete nextDim.highlightsHeightPx
    else if (sectionKey === 'catalog') delete nextDim.catalogHeightPx
    else if (sectionKey === 'story') delete nextDim.storyHeightPx
    else if (sectionKey === 'testimonials') delete nextDim.testimonialsHeightPx
    else if (sectionKey === 'contact') delete nextDim.contactHeightPx
    updateDesign({ sectionDimensions: nextDim }, 'Tamaño restaurado')
    onShowToast('Dimensiones restauradas')
  }

  const applySuggestionText = (val: string) => {
    if (selectedElement === 'brand') onDirectUpdate({ businessName: val }, 'brand')
    else if (selectedElement === 'promoBanner') onDirectUpdate({ promoText: val }, 'promoBanner')
    else if (selectedElement === 'heroBadge') onDirectUpdate({ heroBadge: val }, 'heroBadge')
    else if (selectedElement === 'heroTitle' || selectedElement === 'heroSection')
      onDirectUpdate({ heroTitle: val }, 'heroTitle')
    else if (selectedElement === 'heroSubtitle')
      onDirectUpdate({ heroSubtitle: val }, 'heroSubtitle')
    else if (selectedElement === 'ctaButton') onDirectUpdate({ buttonText: val }, 'ctaButton')
    else if (selectedElement === 'catalogSection')
      onDirectUpdate({ catalogTitle: val }, 'catalogSection')
    setSuggestions([])
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="fixed bottom-4 left-1/2 -translate-x-1/2 lg:left-auto lg:right-[430px] lg:translate-x-0 z-40 w-[370px] max-w-[calc(100vw-1.5rem)] max-h-[72vh] rounded-2xl border border-stone-300 bg-white shadow-2xl flex flex-col overflow-hidden animate-fadeIn"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-stone-900 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <span className="text-[10px] uppercase tracking-wider text-stone-400 block leading-none">
            Modificando en vivo
          </span>
          <h4 className="text-xs font-bold truncate mt-0.5">{label}</h4>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {sectionKey && (
            <>
              <button
                type="button"
                onClick={() => moveSection('up')}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                title="Subir sección"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveSection('down')}
                className="p-1 rounded hover:bg-white/15 cursor-pointer"
                title="Bajar sección"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              {sectionKey !== 'hero' && sectionKey !== 'catalog' && (
                <button
                  type="button"
                  onClick={hideSection}
                  className="p-1 rounded hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                  title="Ocultar esta sección"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-white/15 cursor-pointer ml-1"
            aria-label="Cerrar panel de edición"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Contextual Controls */}
      <div className="p-3.5 overflow-y-auto space-y-3 text-xs">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadPhoto}
          className="hidden"
        />

        {/* BRAND / NAVBAR */}
        {(selectedElement === 'brand' || selectedElement === 'navbar') && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Nombre de tu negocio
              </label>
              <input
                type="text"
                value={site.businessName}
                onChange={(e) => onDirectUpdate({ businessName: e.target.value }, 'brand')}
                placeholder="Ej: Pastelería Luna"
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {site.logoDataUrl ? 'Cambiar logo' : 'Subir logo'}
              </button>
              {site.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => onDirectUpdate({ logoDataUrl: undefined }, 'brand')}
                  className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                >
                  Quitar logo
                </button>
              )}
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                Fondo de la barra superior
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['#ffffff', '#faf9f6', '#1c1917', ...CURATED_COLORS.slice(0, 5)].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      updateDesign(
                        {
                          navbarBg: hex,
                          navbarTextColor:
                            hex === '#ffffff' || hex === '#faf9f6' ? '#1c1917' : '#ffffff'
                        },
                        'Barra superior'
                      )
                    }
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      d.navbarBg === hex ? 'ring-2 ring-stone-900 ring-offset-1' : 'border-stone-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PROMO BANNER */}
        {selectedElement === 'promoBanner' && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Texto del cintillo superior
              </label>
              <input
                type="text"
                value={site.promoText}
                onChange={(e) => onDirectUpdate({ promoText: e.target.value }, 'promoBanner')}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
              />
            </div>
            <div>
              <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                Color del cintillo
              </span>
              <div className="flex flex-wrap gap-1.5">
                {['#1c1917', ...CURATED_COLORS].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onDirectUpdate({ promoBgColor: hex }, 'promoBanner')}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      site.promoBgColor === hex ? 'ring-2 ring-stone-900 ring-offset-1' : 'border-stone-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* HERO & CALL TO ACTION */}
        {(selectedElement === 'heroSection' ||
          selectedElement === 'heroBadge' ||
          selectedElement === 'heroTitle' ||
          selectedElement === 'heroSubtitle' ||
          selectedElement === 'ctaButton') && (
          <div className="space-y-2.5">
            {selectedElement === 'heroBadge' && (
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Etiqueta superior
                </label>
                <input
                  type="text"
                  value={site.heroBadge}
                  onChange={(e) => onDirectUpdate({ heroBadge: e.target.value }, 'heroBadge')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            )}

            {(selectedElement === 'heroSection' || selectedElement === 'heroTitle') && (
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Título principal
                </label>
                <input
                  type="text"
                  value={site.heroTitle}
                  onChange={(e) => onDirectUpdate({ heroTitle: e.target.value }, 'heroTitle')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold"
                />
              </div>
            )}

            {(selectedElement === 'heroSection' || selectedElement === 'heroSubtitle') && (
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Subtítulo descriptivo
                </label>
                <textarea
                  rows={2}
                  value={site.heroSubtitle}
                  onChange={(e) => onDirectUpdate({ heroSubtitle: e.target.value }, 'heroSubtitle')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs resize-none"
                />
              </div>
            )}

            {(selectedElement === 'heroSection' || selectedElement === 'ctaButton') && (
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Texto del botón principal
                </label>
                <input
                  type="text"
                  value={site.buttonText}
                  onChange={(e) => onDirectUpdate({ buttonText: e.target.value }, 'ctaButton')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            )}

            {/* Hero Layout & Photo */}
            {selectedElement !== 'heroBadge' && (
              <div className="space-y-2 pt-1 border-t border-stone-100">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    {site.heroImageDataUrl ? 'Subir otra foto' : 'Subir foto portada'}
                  </button>
                  {site.heroImageDataUrl && (
                    <button
                      type="button"
                      onClick={() => onDirectUpdate({ heroImageDataUrl: undefined }, 'heroSection')}
                      className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Quitar foto
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={photoQuery}
                      onChange={(e) => setPhotoQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void handleSearchWebPhotos()}
                      placeholder="Buscar foto real en internet (ej: cafetería, torta...)"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-stone-200 text-[11px]"
                    />
                    <button
                      type="button"
                      disabled={searchingPhotos}
                      onClick={() => void handleSearchWebPhotos()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {searchingPhotos ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Search className="w-3 h-3" />
                      )}
                      Buscar
                    </button>
                  </div>
                  {webPhotos.length > 0 && (
                    <div className="grid grid-cols-4 gap-1.5">
                      {webPhotos.map((ph) => (
                        <button
                          key={ph.url}
                          type="button"
                          onClick={() => applyResolvedPhotoUrl(ph.url)}
                          title={ph.title}
                          className="h-12 rounded-lg overflow-hidden border border-stone-200 hover:border-stone-900 cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ph.thumbUrl}
                            alt={ph.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Distribución de portada
                  </span>
                  <div className="grid grid-cols-5 gap-1">
                    {(
                      [
                        { id: 'bento-hero', label: 'Bento' },
                        { id: 'split-left', label: 'Dividida' },
                        { id: 'centered', label: 'Centrada' },
                        { id: 'banner-card', label: 'Tarjeta' },
                        { id: 'minimal', label: 'Minimal' }
                      ] as { id: HeroLayout; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateDesign({ heroLayout: opt.id }, `Portada ${opt.label}`)}
                        className={`py-1 px-1.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                          d.heroLayout === opt.id
                            ? 'bg-stone-900 text-white border-stone-900'
                            : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Color de botones y acento
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {CURATED_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateDesign({ accentColor: hex }, 'Color de acento')}
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border cursor-pointer ${
                          d.accentColor === hex ? 'ring-2 ring-stone-900 ring-offset-1' : 'border-stone-300'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* CATALOG SECTION */}
        {selectedElement === 'catalogSection' && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Título de la sección
              </label>
              <input
                type="text"
                value={site.catalogTitle}
                onChange={(e) => onDirectUpdate({ catalogTitle: e.target.value }, 'catalogSection')}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold"
              />
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                Diseño de tarjetas
              </span>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'grid-2', label: '2 cols' },
                    { id: 'grid-3', label: '3 cols' },
                    { id: 'list', label: 'Lista' },
                    { id: 'showcase', label: 'Vitrina' }
                  ] as { id: CatalogLayout; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateDesign({ catalogLayout: opt.id }, `Catálogo ${opt.label}`)}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-semibold cursor-pointer ${
                      d.catalogLayout === opt.id
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onAddBlankItemFromCanvas}
              className="w-full py-2 px-3 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar nuevo {site.itemSingular}
            </button>
          </div>
        )}

        {/* SPECIFIC PRODUCT CARD */}
        {isItem && selectedItem && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  value={selectedItem.name}
                  onChange={(e) => updateItemFields({ name: e.target.value }, `Editado: ${e.target.value}`)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Precio (S/.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={selectedItem.price}
                  onChange={(e) =>
                    updateItemFields(
                      { price: Math.max(0, Number(e.target.value) || 0) },
                      `Precio: ${selectedItem.name}`
                    )
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-stone-300 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Descripción
              </label>
              <textarea
                rows={2}
                value={selectedItem.description}
                onChange={(e) =>
                  updateItemFields({ description: e.target.value }, `Editado: ${selectedItem.name}`)
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold cursor-pointer"
              >
                <Camera className="w-3 h-3" /> Subir
              </button>
              <button
                type="button"
                disabled={searchingPhotos}
                onClick={() => void handleSearchWebPhotos()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-semibold cursor-pointer"
              >
                {searchingPhotos ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                Foto internet
              </button>
              <button
                type="button"
                onClick={() => onToggleFeaturedItem(selectedItem.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  selectedItem.isFeatured
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                <Star className={`w-3 h-3 ${selectedItem.isFeatured ? 'fill-amber-400 text-amber-500' : ''}`} />
                {selectedItem.isFeatured ? 'Destacado' : 'Destacar'}
              </button>
              <button
                type="button"
                onClick={() => setShowCalc((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-semibold cursor-pointer"
              >
                <Calculator className="w-3 h-3" /> Calcular precio
              </button>
              <button
                type="button"
                disabled={Boolean(aiBusy)}
                onClick={handleImproveProduct}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-semibold cursor-pointer"
              >
                <Wand2 className="w-3 h-3" /> Mejorar texto
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteItemFromCanvas(selectedItem.id)
                  onClose()
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-[11px] font-semibold cursor-pointer ml-auto"
                title="Eliminar producto"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>

            {webPhotos.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {webPhotos.map((ph) => (
                  <button
                    key={ph.url}
                    type="button"
                    onClick={() => applyResolvedPhotoUrl(ph.url)}
                    title={ph.title}
                    className="h-12 rounded-lg overflow-hidden border border-stone-200 hover:border-stone-900 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ph.thumbUrl}
                      alt={ph.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {showCalc && (
              <PriceCalculator
                onApplyPrice={(suggestedPrice) => {
                  updateItemFields(
                    { price: suggestedPrice },
                    `Precio calculado: ${selectedItem.name}`
                  )
                  onShowToast(`Precio actualizado a S/. ${suggestedPrice.toFixed(2)}`)
                }}
              />
            )}
          </div>
        )}

        {/* HIGHLIGHTS */}
        {selectedElement === 'highlightsSection' && (
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold text-stone-600">
              Edita tus 3 puntos fuertes
            </span>
            {site.highlights.map((hl, idx) => (
              <div key={hl.id} className="p-2 rounded-lg border border-stone-200 bg-stone-50 space-y-1">
                <input
                  type="text"
                  value={hl.title}
                  onChange={(e) => {
                    const copy = [...site.highlights]
                    copy[idx] = { ...copy[idx], title: e.target.value }
                    onDirectUpdate({ highlights: copy }, 'highlightsSection')
                  }}
                  className="w-full px-2 py-1 rounded border border-stone-200 bg-white text-xs font-semibold"
                />
                <input
                  type="text"
                  value={hl.detail}
                  onChange={(e) => {
                    const copy = [...site.highlights]
                    copy[idx] = { ...copy[idx], detail: e.target.value }
                    onDirectUpdate({ highlights: copy }, 'highlightsSection')
                  }}
                  className="w-full px-2 py-1 rounded border border-stone-200 bg-white text-[11px]"
                />
              </div>
            ))}
          </div>
        )}

        {/* STORY */}
        {selectedElement === 'storySection' && (
          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Título
              </label>
              <input
                type="text"
                value={site.storyTitle}
                onChange={(e) => onDirectUpdate({ storyTitle: e.target.value }, 'storySection')}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Historia breve del negocio
              </label>
              <textarea
                rows={3}
                value={site.storyText}
                onChange={(e) => onDirectUpdate({ storyText: e.target.value }, 'storySection')}
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs resize-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[11px] font-semibold cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {site.storyImageDataUrl ? 'Cambiar foto' : 'Subir foto'}
              </button>
              <button
                type="button"
                disabled={searchingPhotos}
                onClick={() => void handleSearchWebPhotos()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[11px] font-semibold cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                Foto internet
              </button>
            </div>
            {webPhotos.length > 0 && (
              <div className="grid grid-cols-4 gap-1.5">
                {webPhotos.map((ph) => (
                  <button
                    key={ph.url}
                    type="button"
                    onClick={() => applyResolvedPhotoUrl(ph.url)}
                    className="h-12 rounded-lg overflow-hidden border border-stone-200 hover:border-stone-900 cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ph.thumbUrl}
                      alt={ph.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TESTIMONIALS */}
        {selectedElement === 'testimonialsSection' && (
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold text-stone-600">
              Opiniones visibles
            </span>
            {site.testimonials.map((t, idx) => (
              <div key={t.id} className="p-2 rounded-lg border border-stone-200 bg-stone-50 space-y-1">
                <input
                  type="text"
                  value={t.author}
                  onChange={(e) => {
                    const copy = [...site.testimonials]
                    copy[idx] = { ...copy[idx], author: e.target.value }
                    onDirectUpdate({ testimonials: copy }, 'testimonialsSection')
                  }}
                  className="w-full px-2 py-1 rounded border border-stone-200 bg-white text-xs font-semibold"
                />
                <textarea
                  rows={2}
                  value={t.quote}
                  onChange={(e) => {
                    const copy = [...site.testimonials]
                    copy[idx] = { ...copy[idx], quote: e.target.value }
                    onDirectUpdate({ testimonials: copy }, 'testimonialsSection')
                  }}
                  className="w-full px-2 py-1 rounded border border-stone-200 bg-white text-[11px] resize-none"
                />
              </div>
            ))}
          </div>
        )}

        {/* CONTACT */}
        {selectedElement === 'contactSection' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  WhatsApp (9 dígitos)
                </label>
                <input
                  type="tel"
                  value={site.whatsappNumber}
                  onChange={(e) =>
                    onDirectUpdate(
                      { whatsappNumber: sanitizeWhatsappDigits(e.target.value) },
                      'contactSection'
                    )
                  }
                  placeholder="999888777"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Título contacto
                </label>
                <input
                  type="text"
                  value={site.contactTitle}
                  onChange={(e) => onDirectUpdate({ contactTitle: e.target.value }, 'contactSection')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Horario / zona de entrega
              </label>
              <input
                type="text"
                value={site.addressOrHours}
                onChange={(e) =>
                  onDirectUpdate({ addressOrHours: e.target.value }, 'contactSection')
                }
                placeholder="Lun a Sáb 9am–7pm · Delivery Lima"
                className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 text-xs"
              />
            </div>
            <div>
              <span className="block text-[11px] font-semibold text-stone-600 mb-1">
                Medios de pago
              </span>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_PAYMENT_OPTIONS.map((pm) => {
                  const active = site.paymentMethods.includes(pm)
                  return (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? site.paymentMethods.filter((x) => x !== pm)
                          : [...site.paymentMethods, pm]
                        onDirectUpdate({ paymentMethods: next }, 'contactSection')
                      }}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-600 border-stone-200'
                      }`}
                    >
                      {pm}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Quick AI Suggestions & One-Click Modifiers inside Pop-Up */}
        <div className="pt-2.5 border-t border-stone-200 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {!isItem && (
              <>
                <button
                  type="button"
                  disabled={Boolean(aiBusy)}
                  onClick={() =>
                    handleQuickAIMold('Haz este bloque más llamativo, claro y vendedor', 'Más llamativo')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-semibold cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" /> Más llamativo
                </button>
                <button
                  type="button"
                  disabled={Boolean(aiBusy)}
                  onClick={() => handleGenerateCopyOptions()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-semibold cursor-pointer"
                >
                  3 opciones de texto
                </button>
              </>
            )}

            {hasCustomSizeForSection && (
              <button
                type="button"
                onClick={handleResetSectionDimensions}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-semibold cursor-pointer"
                title="Volver al tamaño automático de este bloque"
              >
                <RotateCcw className="w-3 h-3" /> Restaurar tamaño
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenChatForElement(selectedElement)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold cursor-pointer ml-auto"
            >
              <MessageSquare className="w-3 h-3 text-emerald-300" />
              Pedir por chat / voz
            </button>
          </div>

          {aiBusy && (
            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {aiBusy}
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-1 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Elige para aplicar directo:
              </span>
              {suggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applySuggestionText(sug)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-stone-200 hover:border-stone-400 hover:bg-stone-50 text-[11px] font-medium text-stone-800 cursor-pointer transition"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
