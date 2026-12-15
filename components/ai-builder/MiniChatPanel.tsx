'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  BranchSiteState,
  CatalogItem,
  ChatMessage,
  SelectedElementKey,
  WorkspaceTab
} from './types'
import {
  DEFAULT_PAYMENT_OPTIONS,
  INSPIRATION_CHIPS,
  PERSONALITY_VIBES
} from './rubroConfig'
import { resizeImageFileToDataUrl, sanitizeWhatsappDigits } from './utils'
import {
  GeminiNotConfiguredError,
  generateElementSuggestionsWithAI,
  getInstantRecommendedChips,
  getSelectedElementDisplayLabel,
  suggestBusinessNamesWithAI,
  suggestChatIdeasWithAI
} from '@/lib/geminiService'
import {
  ChevronDown,
  ChevronUp,
  KeyRound,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Upload,
  Wand2,
  X
} from 'lucide-react'

interface MiniChatPanelProps {
  site: BranchSiteState
  messages: ChatMessage[]
  selectedElement: SelectedElementKey | null
  hasAIKey: boolean
  aiBusyLabel: string | null
  focusChatTick: number
  onOpenKeyModal: () => void
  onSendChatMessage: (text: string) => Promise<boolean>
  onMoldInitialSite: () => void
  onUpdateDraftFields: (updates: Partial<BranchSiteState>, commitLabel?: string) => void
  onCommitDraft: (label: string, target?: SelectedElementKey | 'wholePage') => void
  onUpdateDesignDirect: (
    updates: Partial<BranchSiteState['design']>,
    label?: string
  ) => void
  onUpdateCatalogItem: (
    index: number,
    updates: Partial<CatalogItem>,
    commitNow?: boolean,
    commitLabel?: string
  ) => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onSelectVersion: (versionId: string) => void
  onSwitchTab: (tab: WorkspaceTab) => void
  onShowToast: (msg: string) => void
  onSetAIError: (msg: string | null) => void
}

export const MiniChatPanel: React.FC<MiniChatPanelProps> = ({
  site,
  messages,
  selectedElement,
  hasAIKey,
  aiBusyLabel,
  focusChatTick,
  onOpenKeyModal,
  onSendChatMessage,
  onMoldInitialSite,
  onUpdateDraftFields,
  onCommitDraft,
  onUpdateDesignDirect,
  onUpdateCatalogItem,
  onSelectElement,
  onSelectVersion,
  onSwitchTab,
  onShowToast,
  onSetAIError
}) => {
  const isFreshBlank =
    !site.businessConcept.trim() &&
    !site.businessName.trim() &&
    messages.length === 0

  const [identityExpanded, setIdentityExpanded] = useState<boolean>(isFreshBlank)
  const [chatInput, setChatInput] = useState<string>('')
  const [nameSuggestions, setNameSuggestions] = useState<string[]>([])
  const [loadingNames, setLoadingNames] = useState<boolean>(false)
  const [elementTextOptions, setElementTextOptions] = useState<string[]>([])
  const [loadingElementOptions, setLoadingElementOptions] = useState<boolean>(false)
  const [customRecommendedIdeas, setCustomRecommendedIdeas] = useState<string[]>([])
  const [loadingIdeas, setLoadingIdeas] = useState<boolean>(false)

  const chatScrollRef = useRef<HTMLDivElement | null>(null)
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null)
  const logoInputRef = useRef<HTMLInputElement | null>(null)
  const heroPhotoInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (messages.length > 0 && isFreshBlank === false) {
      setIdentityExpanded(false)
    }
  }, [messages.length, isFreshBlank])

  useEffect(() => {
    setElementTextOptions([])
    setCustomRecommendedIdeas([])
  }, [selectedElement])

  useEffect(() => {
    if (focusChatTick > 0) {
      chatInputRef.current?.focus()
    }
  }, [focusChatTick])

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [messages.length, aiBusyLabel])

  const selectedItemIndex =
    selectedElement && selectedElement.startsWith('item:')
      ? site.items.findIndex((i) => i.id === selectedElement.replace('item:', ''))
      : -1
  const selectedItem = selectedItemIndex >= 0 ? site.items[selectedItemIndex] : null

  const selectedLabel = getSelectedElementDisplayLabel(selectedElement, site)

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant')
  const instantChips = getInstantRecommendedChips(site, selectedElement)

  const displayedRecommendedChips =
    customRecommendedIdeas.length > 0
      ? customRecommendedIdeas
      : selectedElement
      ? instantChips
      : lastAssistantMsg?.suggestions && lastAssistantMsg.suggestions.length > 0
      ? lastAssistantMsg.suggestions
      : instantChips

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const trimmed = chatInput.trim()
    if (!trimmed || aiBusyLabel) return
    setCustomRecommendedIdeas([])
    const ok = await onSendChatMessage(trimmed)
    if (ok) {
      setChatInput('')
    }
  }

  const handleChipClick = async (idea: string) => {
    if (aiBusyLabel) return
    setCustomRecommendedIdeas([])
    await onSendChatMessage(idea)
  }

  const handleRefreshIdeasWithAI = async () => {
    if (loadingIdeas || aiBusyLabel) return
    setLoadingIdeas(true)
    onSetAIError(null)
    try {
      const ideas = await suggestChatIdeasWithAI({
        branch: site,
        selectedElement
      })
      if (ideas.length > 0) {
        setCustomRecommendedIdeas(ideas)
      }
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onSetAIError(err instanceof Error ? err.message : 'No se pudieron generar ideas.')
      }
    } finally {
      setLoadingIdeas(false)
    }
  }

  const handleSuggestNames = async () => {
    if (loadingNames || aiBusyLabel) return
    setLoadingNames(true)
    onSetAIError(null)
    try {
      const names = await suggestBusinessNamesWithAI({
        businessConcept: site.businessConcept,
        personalityMood: site.personalityMood
      })
      setNameSuggestions(names)
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onSetAIError(err instanceof Error ? err.message : 'No se pudieron sugerir nombres.')
      }
    } finally {
      setLoadingNames(false)
    }
  }

  const handleElement3Options = async () => {
    if (!selectedElement || loadingElementOptions || aiBusyLabel) return
    setLoadingElementOptions(true)
    onSetAIError(null)
    try {
      const opts = await generateElementSuggestionsWithAI({
        element: selectedElement,
        intent: 'Claro, atractivo y natural para clientes reales',
        branch: site
      })
      setElementTextOptions(opts)
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onSetAIError(err instanceof Error ? err.message : 'Error generando opciones.')
      }
    } finally {
      setLoadingElementOptions(false)
    }
  }

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoDataUrl' | 'heroImageDataUrl',
    label: string
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(
        file,
        field === 'logoDataUrl' ? 280 : 720,
        0.8
      )
      onUpdateDraftFields({ [field]: dataUrl }, label)
      onShowToast('✓ Imagen actualizada en vivo')
    } catch (err) {
      console.error('Upload error:', err)
    } finally {
      e.target.value = ''
    }
  }

  const getDirectTextValue = (): {
    field: keyof BranchSiteState
    value: string
    label: string
  } | null => {
    if (selectedElement === 'brand')
      return { field: 'businessName', value: site.businessName, label: 'Nombre de marca' }
    if (selectedElement === 'promoBanner')
      return { field: 'promoText', value: site.promoText, label: 'Franja de anuncio' }
    if (selectedElement === 'heroBadge')
      return { field: 'heroBadge', value: site.heroBadge, label: 'Etiqueta de portada' }
    if (selectedElement === 'heroTitle')
      return { field: 'heroTitle', value: site.heroTitle, label: 'Título principal' }
    if (selectedElement === 'heroSubtitle')
      return { field: 'heroSubtitle', value: site.heroSubtitle, label: 'Subtítulo' }
    if (selectedElement === 'ctaButton')
      return { field: 'buttonText', value: site.buttonText, label: 'Texto del botón' }
    if (selectedElement === 'catalogSection')
      return { field: 'catalogTitle', value: site.catalogTitle, label: 'Título de catálogo' }
    if (selectedElement === 'storySection')
      return { field: 'storyTitle', value: site.storyTitle, label: 'Título de historia' }
    return null
  }

  const directTextMeta = getDirectTextValue()

  return (
    <div className="space-y-3.5 animate-fadeIn">
      {!hasAIKey && (
        <div className="p-3 rounded-2xl border border-amber-300 bg-amber-50/90 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-amber-950">
            <strong>Conecta Gemini IA</strong> para diseñar y conversar en vivo con el chat.
          </div>
          <button
            type="button"
            onClick={onOpenKeyModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Conectar ahora
          </button>
        </div>
      )}

      {/* COLLAPSIBLE GUIDED BUSINESS IDENTITY CARD */}
      <div className="rounded-2xl border border-violet-200/90 bg-gradient-to-br from-violet-50/70 to-indigo-50/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setIdentityExpanded((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-violet-100/40 transition cursor-pointer"
        >
          <div className="min-w-0 flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-violet-600 text-white text-xs font-black flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <span className="text-xs font-extrabold text-slate-900 block truncate">
                {site.businessName.trim() || 'Base de tu negocio'}
                {site.businessConcept.trim() ? ` · ${site.businessConcept}` : ''}
              </span>
              <span className="text-[11px] text-slate-500 block truncate">
                {identityExpanded
                  ? 'Completa estos datos rápidos o habla directo en el chat'
                  : 'Toca aquí para editar nombre, WhatsApp, logo o re-moldear base'}
              </span>
            </div>
          </div>
          {identityExpanded ? (
            <ChevronUp className="w-4 h-4 text-violet-700 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-violet-700 shrink-0" />
          )}
        </button>

        {identityExpanded && (
          <div className="px-3.5 pb-3.5 pt-1 border-t border-violet-200/60 bg-white/80 space-y-3 animate-fadeIn">
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-slate-800">
                ¿Qué ofreces o vendes?
              </label>
              <input
                type="text"
                value={site.businessConcept}
                onChange={(e) => onUpdateDraftFields({ businessConcept: e.target.value })}
                onBlur={() => onCommitDraft('Giro del negocio', 'brand')}
                placeholder="Ej: Tortas artesanales, Barbería moderna, Cevichería..."
                className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <div className="flex flex-wrap gap-1">
                {INSPIRATION_CHIPS.slice(0, 6).map((idea) => {
                  const active = site.businessConcept === idea
                  return (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => onUpdateDraftFields({ businessConcept: idea }, 'Giro elegido')}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-violet-600 text-white border-violet-700'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {idea}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {PERSONALITY_VIBES.map((vibe) => {
                const isSel = site.personalityMood === vibe.id
                return (
                  <button
                    key={vibe.id}
                    type="button"
                    onClick={() => onUpdateDraftFields({ personalityMood: vibe.id }, 'Estilo elegido')}
                    className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                      isSel
                        ? 'border-violet-600 bg-violet-50/80'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1 text-[11px] font-extrabold text-slate-900">
                      <span>{vibe.emoji}</span>
                      <span className="truncate">{vibe.label}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700">Nombre</label>
                  <button
                    type="button"
                    disabled={loadingNames || Boolean(aiBusyLabel)}
                    onClick={handleSuggestNames}
                    className="text-[11px] font-bold text-violet-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                  >
                    {loadingNames ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    Ideas
                  </button>
                </div>
                <input
                  type="text"
                  value={site.businessName}
                  onChange={(e) => onUpdateDraftFields({ businessName: e.target.value })}
                  onBlur={() => onCommitDraft('Nombre de negocio', 'brand')}
                  placeholder="Ej: Dulce Encanto"
                  className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  WhatsApp pedidos
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-violet-500">
                  <span className="px-2 py-1.5 bg-emerald-50 text-emerald-800 font-extrabold text-[11px] border-r border-slate-200 select-none">
                    +51
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    value={site.whatsappNumber}
                    onChange={(e) =>
                      onUpdateDraftFields({
                        whatsappNumber: sanitizeWhatsappDigits(e.target.value)
                      })
                    }
                    onBlur={() => onCommitDraft('Número WhatsApp', 'contactSection')}
                    placeholder="987654321"
                    className="w-full px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {nameSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-violet-900">Ideas IA:</span>
                {nameSuggestions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      onUpdateDraftFields({ businessName: n }, `Nombre: ${n}`)
                      setNameSuggestions([])
                    }}
                    className="px-2 py-0.5 rounded-full bg-violet-100 hover:bg-violet-200 text-violet-900 text-[11px] font-bold cursor-pointer"
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={site.addressOrHours}
                onChange={(e) => onUpdateDraftFields({ addressOrHours: e.target.value })}
                onBlur={() => onCommitDraft('Horario o dirección', 'contactSection')}
                placeholder="Horario o zona (Ej: Lun-Sáb 9am-8pm)"
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
              />
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleImageUpload(e, 'logoDataUrl', 'Logo actualizado')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer shrink-0"
              >
                <Upload className="w-3 h-3" />
                {site.logoDataUrl ? 'Cambiar logo' : 'Logo'}
              </button>
            </div>

            <button
              type="button"
              disabled={Boolean(aiBusyLabel)}
              onClick={() => {
                onMoldInitialSite()
                setIdentityExpanded(false)
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-60 text-white font-extrabold text-xs shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Moldear página base con IA
            </button>
          </div>
        )}
      </div>

      {/* SELECTED ELEMENT CONTEXT + DIRECT MANUAL CONTROLS */}
      {selectedElement && (
        <div className="p-3 rounded-2xl border border-blue-300 bg-blue-50/60 space-y-2.5 animate-fadeIn">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
              <span className="truncate">Seleccionado: {selectedLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => onSelectElement(null)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" /> Toda la web
            </button>
          </div>

          {/* Quick manual text edit */}
          {directTextMeta && (
            <div className="space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={directTextMeta.value}
                  onChange={(e) =>
                    onUpdateDraftFields({ [directTextMeta.field]: e.target.value })
                  }
                  onBlur={() =>
                    onCommitDraft(`Editado: ${directTextMeta.label}`, selectedElement)
                  }
                  className="flex-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {selectedElement !== 'storySection' && (
                  <button
                    type="button"
                    disabled={loadingElementOptions || Boolean(aiBusyLabel)}
                    onClick={handleElement3Options}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-violet-300 text-violet-800 text-[11px] font-extrabold shrink-0 cursor-pointer"
                  >
                    {loadingElementOptions ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Wand2 className="w-3 h-3" />
                    )}
                    3 opciones
                  </button>
                )}
              </div>

              {elementTextOptions.length > 0 && (
                <div className="space-y-1 pt-0.5">
                  {elementTextOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        onUpdateDraftFields(
                          { [directTextMeta.field]: opt },
                          `IA: ${directTextMeta.label}`
                        )
                        setElementTextOptions([])
                        onShowToast('✨ Texto aplicado en vivo')
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white border border-violet-300 hover:bg-violet-50 text-[11px] font-semibold text-slate-900 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>&ldquo;{opt}&rdquo;</span>
                      <span className="text-[10px] font-extrabold text-violet-700 shrink-0">
                        Aplicar
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick manual edit for selected catalog item */}
          {selectedItem && selectedItemIndex >= 0 && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                <input
                  type="text"
                  value={selectedItem.name}
                  onChange={(e) =>
                    onUpdateCatalogItem(selectedItemIndex, { name: e.target.value })
                  }
                  onBlur={() =>
                    onCommitDraft(`Editado: ${selectedItem.name}`, selectedElement)
                  }
                  placeholder="Nombre"
                  className="col-span-2 px-2.5 py-1.5 text-xs font-semibold bg-white border border-blue-200 rounded-xl"
                />
                <div className="flex items-center rounded-xl border border-blue-200 bg-white overflow-hidden">
                  <span className="px-1.5 text-[10px] font-bold text-slate-500">S/.</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={selectedItem.price || ''}
                    onChange={(e) =>
                      onUpdateCatalogItem(selectedItemIndex, {
                        price: Math.max(0, parseFloat(e.target.value) || 0)
                      })
                    }
                    onBlur={() =>
                      onCommitDraft(`Precio: ${selectedItem.name}`, selectedElement)
                    }
                    className="w-full py-1.5 pr-2 text-xs font-bold bg-white focus:outline-none"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={selectedItem.description}
                onChange={(e) =>
                  onUpdateCatalogItem(selectedItemIndex, { description: e.target.value })
                }
                onBlur={() =>
                  onCommitDraft(`Descripción: ${selectedItem.name}`, selectedElement)
                }
                placeholder="Descripción breve..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-200 rounded-xl resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCatalogItem(
                      selectedItemIndex,
                      {
                        isFeatured: !selectedItem.isFeatured,
                        badge: !selectedItem.isFeatured ? site.featuredBadge : undefined
                      },
                      true,
                      `${!selectedItem.isFeatured ? 'Destacado' : 'Sin destacar'}: ${selectedItem.name}`
                    )
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    selectedItem.isFeatured
                      ? 'bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  <Star
                    className={`w-3 h-3 ${
                      selectedItem.isFeatured ? 'fill-amber-400 text-amber-500' : ''
                    }`}
                  />
                  {selectedItem.isFeatured ? 'Destacado' : 'Destacar'}
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTab('catalog')}
                  className="text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                >
                  Ver ficha completa / foto →
                </button>
              </div>
            </div>
          )}

          {/* Quick manual controls for hero / promo / contact */}
          {selectedElement === 'heroSection' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 flex items-center justify-between cursor-pointer">
                <span className="text-[11px] font-bold text-slate-700">Color portada</span>
                <input
                  type="color"
                  value={site.design.heroBg.startsWith('#') ? site.design.heroBg : '#f5f3ff'}
                  onChange={(e) =>
                    onUpdateDesignDirect({ heroBg: e.target.value }, 'Color de portada')
                  }
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
              <div>
                <input
                  ref={heroPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageUpload(e, 'heroImageDataUrl', 'Foto de portada')
                  }
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => heroPhotoInputRef.current?.click()}
                  className="w-full h-full px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 hover:bg-slate-50 text-[11px] font-bold text-slate-800 cursor-pointer"
                >
                  📸 {site.heroImageDataUrl ? 'Cambiar foto' : 'Subir foto portada'}
                </button>
              </div>
            </div>
          )}

          {selectedElement === 'promoBanner' && (
            <label className="px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 flex items-center justify-between cursor-pointer">
              <span className="text-[11px] font-bold text-slate-700">Color de la franja</span>
              <input
                type="color"
                value={site.promoBgColor}
                onChange={(e) =>
                  onUpdateDraftFields({ promoBgColor: e.target.value }, 'Color franja promo')
                }
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </label>
          )}

          {selectedElement === 'ctaButton' && (
            <label className="px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 flex items-center justify-between cursor-pointer">
              <span className="text-[11px] font-bold text-slate-700">Color del botón</span>
              <input
                type="color"
                value={
                  site.design.accentColor.startsWith('#') ? site.design.accentColor : '#6d28d9'
                }
                onChange={(e) =>
                  onUpdateDesignDirect({ accentColor: e.target.value }, 'Color de botón')
                }
                className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
              />
            </label>
          )}

          {selectedElement === 'contactSection' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <input
                  type="text"
                  value={site.addressOrHours}
                  onChange={(e) => onUpdateDraftFields({ addressOrHours: e.target.value })}
                  onBlur={() => onCommitDraft('Horario o dirección', 'contactSection')}
                  placeholder="Horario o dirección"
                  className="flex-1 px-2.5 py-1 text-xs bg-white border border-blue-200 rounded-lg"
                />
              </div>
              <div className="flex flex-wrap gap-1">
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
                        onUpdateDraftFields({ paymentMethods: next }, 'Métodos de pago')
                      }}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border cursor-pointer ${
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
          )}

          <p className="text-[11px] text-blue-900/80 font-medium">
            💬 También puedes decirle al chat abajo qué quieres cambiar en <strong>{selectedLabel}</strong>.
          </p>
        </div>
      )}

      {/* MINI-CHAT THREAD */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col overflow-hidden">
        <div className="px-3.5 py-2 bg-white border-b border-slate-200/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-violet-600" />
            <span className="text-xs font-extrabold text-slate-900">
              Chat creativo con Makit IA
            </span>
          </div>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              selectedElement
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-violet-50 text-violet-800 border-violet-200'
            }`}
          >
            {selectedElement ? `🎯 ${selectedLabel}` : '✨ Toda la web'}
          </span>
        </div>

        {/* Scrollable Chat History */}
        <div
          ref={chatScrollRef}
          className="p-3 space-y-2.5 max-h-[250px] min-h-[155px] overflow-y-auto"
        >
          {messages.length === 0 ? (
            <div className="flex items-start gap-2 animate-fadeIn">
              <div className="w-6 h-6 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs px-3 py-2 text-xs text-slate-700 leading-relaxed shadow-2xs">
                <p>
                  ¡Hola! No necesitas saber escribir prompts: toca cualquiera de las{' '}
                  <strong>ideas recomendadas</strong> abajo, haz clic en un bloque de tu web a la
                  derecha o dime con tus palabras qué quieres cambiar.
                </p>
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user'
              const isLatestAssistant =
                !isUser &&
                idx ===
                  messages.reduce(
                    (acc, cur, i) => (cur.role === 'assistant' ? i : acc),
                    -1
                  )

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end animate-fadeIn">
                    <div className="max-w-[88%] rounded-2xl rounded-tr-xs bg-violet-600 text-white px-3 py-2 text-xs font-medium shadow-2xs space-y-1">
                      {msg.targetElement && msg.targetElement !== 'wholePage' && (
                        <span className="inline-block text-[10px] font-bold bg-white/20 px-1.5 py-0.5 rounded">
                          🎯 {getSelectedElementDisplayLabel(msg.targetElement, site)}
                        </span>
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                )
              }

              return (
                <div key={msg.id} className="flex items-start gap-2 animate-fadeIn">
                  <div className="w-6 h-6 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-3.5 h-3.5" />
                  </div>
                  <div className="max-w-[90%] space-y-1.5">
                    <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs px-3 py-2 text-xs text-slate-800 shadow-2xs space-y-1.5">
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                      {((msg.appliedChanges && msg.appliedChanges.length > 0) ||
                        msg.versionId) && (
                        <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-slate-100">
                          {msg.appliedChanges?.map((lbl) => (
                            <span
                              key={lbl}
                              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200"
                            >
                              ✓ {lbl}
                            </span>
                          ))}
                          {msg.versionId && msg.versionSeq && (
                            <button
                              type="button"
                              onClick={() => onSelectVersion(msg.versionId!)}
                              className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 cursor-pointer"
                              title="Ver esta versión en la línea del tiempo"
                            >
                              v{msg.versionSeq}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isLatestAssistant &&
                      msg.suggestions &&
                      msg.suggestions.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {msg.suggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              disabled={Boolean(aiBusyLabel)}
                              onClick={() => handleChipClick(sug)}
                              className="px-2.5 py-1 rounded-full bg-white hover:bg-violet-50 border border-violet-200 text-[11px] font-bold text-violet-900 transition cursor-pointer disabled:opacity-50"
                            >
                              ✨ {sug}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              )
            })
          )}

          {aiBusyLabel && (
            <div className="flex items-center gap-2 text-xs text-violet-800 font-semibold px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
              <span>Aplicando en la vista previa en vivo...</span>
            </div>
          )}
        </div>

        {/* AI Recommended Chips Strip */}
        <div className="px-3 py-2 bg-violet-50/60 border-t border-slate-200/80 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-violet-900 flex items-center gap-1">
              <Wand2 className="w-3 h-3 text-violet-600" />
              Ideas recomendadas {selectedElement ? `para ${selectedLabel}` : 'por IA'}
            </span>
            <button
              type="button"
              disabled={loadingIdeas || Boolean(aiBusyLabel)}
              onClick={handleRefreshIdeasWithAI}
              className="inline-flex items-center gap-1 text-[10px] font-extrabold text-violet-700 hover:text-violet-950 disabled:opacity-50 cursor-pointer"
              title="Pedir nuevas ideas personalizadas a Gemini"
            >
              {loadingIdeas ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              Más ideas IA
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {displayedRecommendedChips.map((idea) => (
              <button
                key={idea}
                type="button"
                disabled={Boolean(aiBusyLabel)}
                onClick={() => handleChipClick(idea)}
                className="px-2.5 py-1 rounded-xl bg-white hover:bg-violet-100/80 border border-violet-200 text-[11px] font-bold text-slate-800 hover:text-violet-950 transition cursor-pointer disabled:opacity-50 text-left"
              >
                {idea}
              </button>
            ))}
          </div>
        </div>

        {/* Guided Mini-Chat Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-2.5 bg-white border-t border-slate-200 flex items-end gap-2"
        >
          <textarea
            ref={chatInputRef}
            rows={2}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSubmit()
              }
            }}
            disabled={Boolean(aiBusyLabel)}
            placeholder={
              selectedElement
                ? `Ej: "Haz ${selectedLabel.toLowerCase()} más llamativo" o "cambia el color"...`
                : 'Cuéntame qué quieres cambiar (ej: "pon tonos cálidos y agrega opiniones")...'
            }
            className="flex-1 px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 focus:bg-white resize-none leading-snug"
          />
          <button
            type="submit"
            disabled={!chatInput.trim() || Boolean(aiBusyLabel)}
            className="px-3.5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-45 text-white font-extrabold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
            title="Enviar a Makit IA"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Aplicar</span>
          </button>
        </form>
      </div>
    </div>
  )
}
