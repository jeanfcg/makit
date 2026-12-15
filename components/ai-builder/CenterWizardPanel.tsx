'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  BranchSiteState,
  CardRadius,
  CardStyle,
  CatalogItem,
  CatalogLayout,
  FontStyle,
  HeroLayout,
  ProjectState,
  SectionKey,
  SelectedElementKey,
  WorkspaceTab
} from './types'
import {
  CURATED_COLORS,
  DEFAULT_PAYMENT_OPTIONS,
  GALLERY_ICONS
} from './rubroConfig'
import { CatalogIllustration } from './CatalogIllustration'
import { PriceCalculator } from './PriceCalculator'
import { MiniChatPanel } from './MiniChatPanel'
import { getActiveBranch, getCurrentVersionNode } from './versionTree'
import {
  computeDynamicAudit,
  formatPEN,
  resizeImageFileToDataUrl
} from './utils'
import {
  GeminiNotConfiguredError,
  analyzeProductImageWithAI,
  compareBranchesWithAI,
  completeMissingAuditWithAI,
  generateAlternativeBranchWithAI,
  generateElementSuggestionsWithAI,
  generateWhatsAppLaunchMessageWithAI,
  getSelectedElementDisplayLabel,
  improveAllCatalogItemsWithAI,
  improveProductWithAI,
  moldElementOrStyleWithAI,
  moldInitialSiteWithAI,
  suggestMoreCatalogItemsWithAI
} from '@/lib/geminiService'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Camera,
  CheckCircle2,
  Columns2,
  Copy,
  GitBranch,
  Globe,
  ImagePlus,
  KeyRound,
  Lightbulb,
  Loader2,
  MapPin,
  MessageSquare,
  MousePointerClick,
  Palette,
  Plus,
  Printer,
  Redo2,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Wand2
} from 'lucide-react'

interface CenterWizardPanelProps {
  project: ProjectState
  activeSite: BranchSiteState
  selectedElement: SelectedElementKey | null
  compareLayout: 'split' | 'single'
  compareBranchIds: [string, string]
  fullDomain: string
  canUndo: boolean
  canRedo: boolean
  hasAIKey: boolean
  aiBusyLabel: string | null
  aiError: string | null
  focusChatTick: number
  onSetAIError: (msg: string | null) => void
  onSetAIBusyLabel: (label: string | null) => void
  onSetAIBuilding: (busy: boolean) => void
  onOpenKeyModal: () => void
  onSwitchTab: (tab: WorkspaceTab) => void
  onSendChatMessage: (text: string) => Promise<boolean>
  onUpdateDraftFields: (updates: Partial<BranchSiteState>, commitLabel?: string) => void
  onCommitDraft: (label: string, target?: SelectedElementKey | 'wholePage') => void
  onUpdateDesignDirect: (
    updates: Partial<BranchSiteState['design']>,
    label?: string
  ) => void
  onCommitSiteVersion: (
    nextSite: BranchSiteState,
    meta: {
      label: string
      summary?: string
      source: 'ai-action' | 'manual'
      target?: SelectedElementKey | 'wholePage'
    }
  ) => void
  onAddCatalogItem: (prefill?: Partial<CatalogItem>) => string
  onUpdateCatalogItem: (
    index: number,
    updates: Partial<CatalogItem>,
    commitNow?: boolean,
    commitLabel?: string
  ) => void
  onDeleteCatalogItem: (index: number) => void
  onMoveCatalogItem: (index: number, direction: 'up' | 'down') => void
  onSelectElement: (el: SelectedElementKey | null) => void
  onSelectVersion: (versionId: string) => void
  onUndo: () => void
  onRedo: () => void
  onForkWithAISite: (customSite: BranchSiteState, reason: string) => void
  onSwitchBranch: (branchId: string) => void
  onPromoteBranchToMain: (branchId: string) => void
  onSetCompareMode: (enabled: boolean) => void
  onSetCompareLayout: (layout: 'split' | 'single') => void
  onSetCompareBranchIds: (ids: [string, string]) => void
  onSetDomainExtension: (ext: '.pe' | '.mak-it.app') => void
  onSetCustomSlug: (slug: string) => void
  onPublishWeb: () => void
  onCopyCatalogWhatsApp: () => Promise<boolean>
  onOpenPrintModal: () => void
  onShowToast: (msg: string) => void
}

export const CenterWizardPanel: React.FC<CenterWizardPanelProps> = ({
  project,
  activeSite,
  selectedElement,
  compareLayout,
  compareBranchIds,
  fullDomain,
  canUndo,
  canRedo,
  hasAIKey,
  aiBusyLabel,
  aiError,
  focusChatTick,
  onSetAIError,
  onSetAIBusyLabel,
  onSetAIBuilding,
  onOpenKeyModal,
  onSwitchTab,
  onSendChatMessage,
  onUpdateDraftFields,
  onCommitDraft,
  onUpdateDesignDirect,
  onCommitSiteVersion,
  onAddCatalogItem,
  onUpdateCatalogItem,
  onDeleteCatalogItem,
  onMoveCatalogItem,
  onSelectElement,
  onSelectVersion,
  onUndo,
  onRedo,
  onForkWithAISite,
  onSwitchBranch,
  onPromoteBranchToMain,
  onSetCompareMode,
  onSetCompareLayout,
  onSetCompareBranchIds,
  onSetDomainExtension,
  onSetCustomSlug,
  onPublishWeb,
  onCopyCatalogWhatsApp,
  onOpenPrintModal,
  onShowToast
}) => {
  const [activeItemIndex, setActiveItemIndex] = useState(0)
  const [showWholesaleFields, setShowWholesaleFields] = useState(false)
  const [showGalleryPicker, setShowGalleryPicker] = useState(false)
  const [copiedBroadcast, setCopiedBroadcast] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [quickDockedChat, setQuickDockedChat] = useState('')

  const [elementAISuggestions, setElementAISuggestions] = useState<string[]>([])
  const [catalogAISuggestions, setCatalogAISuggestions] = useState<
    { name: string; price: number; description: string; category: string; emoji: string }[]
  >([])
  const [compareVerdict, setCompareVerdict] = useState<{
    recommended: 'a' | 'b'
    headline: string
    reason: string
  } | null>(null)
  const [aiLaunchMessage, setAiLaunchMessage] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const heroPhotoInputRef = useRef<HTMLInputElement | null>(null)
  const storyPhotoInputRef = useRef<HTMLInputElement | null>(null)

  const activeBranch = getActiveBranch(project)
  const currentVersionNode = getCurrentVersionNode(project)
  const items = activeSite.items
  const safeIndex = Math.min(activeItemIndex, Math.max(0, items.length - 1))
  const currentItem = items[safeIndex]

  useEffect(() => {
    if (selectedElement && selectedElement.startsWith('item:')) {
      const id = selectedElement.replace('item:', '')
      const idx = items.findIndex((i) => i.id === id)
      if (idx >= 0) setActiveItemIndex(idx)
    }
  }, [selectedElement, items])

  useEffect(() => {
    setElementAISuggestions([])
  }, [selectedElement])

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
    onSetAIError(null)
    onSetAIBusyLabel(label)
    if (showCanvasOverlay) onSetAIBuilding(true)
    try {
      await task()
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onSetAIError(err instanceof Error ? err.message : 'Ocurrió un problema con la IA.')
      }
    } finally {
      onSetAIBusyLabel(null)
      if (showCanvasOverlay) onSetAIBuilding(false)
    }
  }

  const handleMoldInitialSite = () => {
    runAIAction(
      'Moldeando paleta, diseño y estructura con herramientas de IA...',
      async () => {
        const res = await moldInitialSiteWithAI(activeSite)
        onCommitSiteVersion(res.branch, {
          label: activeSite.businessName.trim()
            ? `Base IA: ${activeSite.businessName.trim().slice(0, 18)}`
            : 'Diseño base IA',
          summary: res.appliedLabels.join(', '),
          source: 'ai-action',
          target: 'heroTitle'
        })
        onShowToast('✨ Página moldeada con IA · Personalízala en el chat o agrega productos')
      },
      true
    )
  }

  const handleMoldElementOrPage = (
    target: SelectedElementKey | 'wholePage',
    intent: string,
    label: string
  ) => {
    runAIAction(
      `Aplicando diseño IA: "${label}"...`,
      async () => {
        const res = await moldElementOrStyleWithAI({
          branch: activeSite,
          element: target,
          intent
        })
        onCommitSiteVersion(res.branch, {
          label: `IA: ${label}`.slice(0, 28),
          summary: res.appliedLabels.join(', '),
          source: 'ai-action',
          target: target === 'wholePage' ? 'heroTitle' : target
        })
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
        branch: activeSite
      })
      setElementAISuggestions(options)
    })
  }

  const handleImproveItemWithAI = (index: number, item: CatalogItem, intent: string) => {
    runAIAction('Mejorando texto de tu producto con IA...', async () => {
      const improved = await improveProductWithAI({
        item,
        intent,
        branch: activeSite
      })
      onUpdateCatalogItem(
        index,
        {
          name: improved.name || item.name,
          description: improved.description || item.description,
          badge: improved.badge ? improved.badge : item.badge
        },
        true,
        `IA mejoró: ${improved.name || item.name}`
      )
      onShowToast('✨ Ítem mejorado con IA')
    })
  }

  const handleImproveAllItemsWithAI = () => {
    runAIAction('Puliendo descripciones de todo tu catálogo...', async () => {
      const updates = await improveAllCatalogItemsWithAI(activeSite)
      if (updates.length > 0) {
        const nextItems = activeSite.items.map((it) => {
          const found = updates.find((u) => u.id === it.id)
          return found ? { ...it, description: found.description } : it
        })
        onUpdateDraftFields({ items: nextItems }, 'Catálogo pulido con IA')
        onShowToast('✨ Todo tu catálogo fue mejorado con IA')
      }
    })
  }

  const handleAnalyzePhotoWithAI = (index: number, imageDataUrl: string) => {
    if (!imageDataUrl.startsWith('data:image/')) return
    runAIAction('Observando tu foto con IA para redactar los datos...', async () => {
      const detected = await analyzeProductImageWithAI({
        imageDataUrl,
        branch: activeSite
      })
      const nextCats = activeSite.categories.includes(detected.category)
        ? activeSite.categories
        : [...activeSite.categories, detected.category]
      const nextItems = activeSite.items.map((it, i) =>
        i === index
          ? {
              ...it,
              name: detected.name,
              description: detected.description,
              category: detected.category,
              price: Math.max(1, Number(detected.suggestedPrice) || 25)
            }
          : it
      )
      onCommitSiteVersion(
        { ...activeSite, categories: nextCats, items: nextItems },
        {
          label: `Foto IA: ${detected.name.slice(0, 18)}`,
          source: 'ai-action',
          target: activeSite.items[index] ? `item:${activeSite.items[index].id}` : 'catalogSection'
        }
      )
      onShowToast('📸 ¡Foto analizada! Nombre, precio y descripción completados')
    })
  }

  const handleSuggestMoreItems = () => {
    runAIAction('Buscando ideas opcionales para inspirarte...', async () => {
      const ideas = await suggestMoreCatalogItemsWithAI(activeSite)
      setCatalogAISuggestions(ideas)
    })
  }

  const handleCreateAlternativeWithAI = (direction: string) => {
    runAIAction(
      'Creando nueva rama con estilo alternativo IA...',
      async () => {
        const alt = await generateAlternativeBranchWithAI({
          principalBranch: activeSite,
          direction
        })
        setCompareVerdict(null)
        onForkWithAISite(alt.branch, alt.reason)
      },
      true
    )
  }

  const handleCompareBranchesWithAI = () => {
    const branchA = project.branches.find((b) => b.id === compareBranchIds[0])
    const branchB = project.branches.find((b) => b.id === compareBranchIds[1])
    if (!branchA || !branchB) return
    const siteA = project.versions[branchA.headVersionId]?.snapshot
    const siteB = project.versions[branchB.headVersionId]?.snapshot
    if (!siteA || !siteB) return

    runAIAction('Analizando ambas versiones con Gemini IA...', async () => {
      const verdict = await compareBranchesWithAI({
        branchA: siteA,
        branchB: siteB,
        branchAName: branchA.name,
        branchBName: branchB.name
      })
      setCompareVerdict(verdict)
    })
  }

  const handleAutoCompleteAudit = () => {
    runAIAction('Completando textos faltantes con IA...', async () => {
      const fixed = await completeMissingAuditWithAI(activeSite)
      const updatedItems = activeSite.items.map((item) => {
        const found = fixed.itemDescriptions?.find((d) => d.id === item.id)
        return found && !item.description.trim()
          ? { ...item, description: found.description }
          : item
      })
      onUpdateDraftFields(
        {
          heroSubtitle: activeSite.heroSubtitle.trim() || fixed.heroSubtitle || '',
          items: updatedItems
        },
        'Faltantes completados IA'
      )
      onShowToast('✨ Faltantes completados con IA')
    })
  }

  const handleGenerateWhatsAppLaunch = () => {
    runAIAction('Redactando mensaje de lanzamiento...', async () => {
      const msg = await generateWhatsAppLaunchMessageWithAI({
        branch: activeSite,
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
      onUpdateCatalogItem(safeIndex, { image: dataUrl }, true, `Foto: ${currentItem.name}`)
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
    field: 'heroImageDataUrl' | 'storyImageDataUrl',
    label: string
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 720, 0.8)
      onUpdateDraftFields({ [field]: dataUrl }, label)
      onShowToast('✓ Imagen actualizada en vivo')
    } catch (err) {
      console.error('Image upload error:', err)
    } finally {
      e.target.value = ''
    }
  }

  const handleToggleSectionVisibility = (sec: SectionKey) => {
    const isHidden = activeSite.hiddenSections.includes(sec)
    const nextHidden = isHidden
      ? activeSite.hiddenSections.filter((s) => s !== sec)
      : [...activeSite.hiddenSections, sec]
    onUpdateDraftFields({ hiddenSections: nextHidden }, 'Visibilidad de secciones')
  }

  const handleMoveSection = (sec: SectionKey, dir: 'up' | 'down') => {
    const order = [...activeSite.sectionOrder]
    const idx = order.indexOf(sec)
    if (idx === -1) return
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= order.length) return
    const [moved] = order.splice(idx, 1)
    order.splice(targetIdx, 0, moved)
    onUpdateDraftFields({ sectionOrder: order }, 'Orden de secciones')
  }

  const handleDockedChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = quickDockedChat.trim()
    if (!trimmed || aiBusyLabel) return
    onSwitchTab('chat')
    const ok = await onSendChatMessage(trimmed)
    if (ok) {
      setQuickDockedChat('')
    }
  }

  const auditChecks = computeDynamicAudit(activeSite)
  const hasAutoFixableAudit = auditChecks.some((c) => !c.ok && c.canAutoFixWithAI)
  const slugBase = project.customSlug || 'mi-negocio'
  const domainPe = `${slugBase}.pe`
  const domainFree = `${slugBase}.mak-it.app`
  const d = activeSite.design

  const branchA =
    project.branches.find((b) => b.id === compareBranchIds[0]) || project.branches[0]
  const branchB =
    project.branches.find((b) => b.id === compareBranchIds[1]) ||
    project.branches[1] ||
    project.branches[0]

  const renderDockedQuickChat = () => (
    <form
      onSubmit={handleDockedChatSubmit}
      className="mt-4 pt-3 border-t border-slate-200/80 flex items-center gap-2"
    >
      <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-violet-50/70 border border-violet-200 focus-within:ring-2 focus-within:ring-violet-500">
        <MessageSquare className="w-3.5 h-3.5 text-violet-600 shrink-0" />
        <input
          type="text"
          value={quickDockedChat}
          onChange={(e) => setQuickDockedChat(e.target.value)}
          disabled={Boolean(aiBusyLabel)}
          placeholder={
            selectedElement
              ? `Pedir cambio IA en ${getSelectedElementDisplayLabel(selectedElement, activeSite)}...`
              : 'Pedir un cambio rápido en el chat IA...'
          }
          className="w-full text-xs font-medium bg-transparent text-slate-800 placeholder:text-slate-500 focus:outline-none"
        />
      </div>
      <button
        type="submit"
        disabled={!quickDockedChat.trim() || Boolean(aiBusyLabel)}
        className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-45 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
      >
        <Send className="w-3.5 h-3.5" />
      </button>
    </form>
  )

  return (
    <div
      data-gaze-zone="center"
      className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between h-full"
    >
      <div className="space-y-4">
        {/* WORKSPACE HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-900">Estudio Makit IA</span>
                <button
                  type="button"
                  onClick={onOpenKeyModal}
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition cursor-pointer ${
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
                {activeBranch.name} · v{currentVersionNode.seq} ({currentVersionNode.label})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
              title="Volver a versión anterior (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Anterior</span>
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 disabled:opacity-40 text-xs font-bold transition cursor-pointer"
              title="Ir a versión siguiente (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* FLUID NON-LINEAR WORKSPACE TABS (NO RIGID STEPS) */}
        {!project.compareMode && (
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
            {(
              [
                { id: 'chat', label: 'Chat IA', icon: MessageSquare },
                { id: 'catalog', label: `Catálogo (${items.length})`, icon: ShoppingBag },
                { id: 'design', label: 'Diseño', icon: Palette },
                { id: 'publish', label: project.isPublished ? 'En línea' : 'Publicar', icon: Globe }
              ] as { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon
              const active = project.activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchTab(tab.id)}
                  className={`py-2 px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition cursor-pointer truncate ${
                    active
                      ? 'bg-white text-violet-800 shadow-2xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* AI Busy / Error Feedback */}
        {aiBusyLabel && (
          <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-violet-900 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600 shrink-0" />
            <span>{aiBusyLabel}</span>
          </div>
        )}

        {aiError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-start justify-between gap-2 animate-fadeIn">
            <span>{aiError}</span>
            <button
              type="button"
              onClick={() => onSetAIError(null)}
              className="font-bold text-rose-700 hover:underline shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* ============================================================
            COMPARE MODE (SIDE-BY-SIDE BRANCHES IN VERSION TREE)
           ============================================================ */}
        {project.compareMode ? (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5">
                  <Columns2 className="w-4 h-4 text-violet-600" />
                  Comparar ramas de tu web
                </h1>
                <p className="text-xs text-slate-500">
                  Elige dos ramas de tu línea de versiones para compararlas en vivo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSetCompareMode(false)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Volver a editar
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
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
                  Vista única
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1].map((slot) => {
                const currentBranchObj = slot === 0 ? branchA : branchB
                const headSnap =
                  project.versions[currentBranchObj.headVersionId]?.snapshot || activeSite
                const isActive = project.activeBranchId === currentBranchObj.id
                return (
                  <div
                    key={slot}
                    className={`p-3 rounded-2xl border-2 space-y-2 ${
                      isActive
                        ? 'border-violet-600 bg-violet-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <select
                      value={currentBranchObj.id}
                      onChange={(e) => {
                        const nextIds: [string, string] =
                          slot === 0
                            ? [e.target.value, branchB.id]
                            : [branchA.id, e.target.value]
                        onSetCompareBranchIds(nextIds)
                        setCompareVerdict(null)
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-extrabold text-slate-900"
                    >
                      {project.branches.map((br) => (
                        <option key={br.id} value={br.id}>
                          {br.name} (v{project.versions[br.headVersionId]?.seq ?? 1})
                        </option>
                      ))}
                    </select>
                    <p className="text-xs font-bold text-slate-800 line-clamp-2">
                      &ldquo;{headSnap.heroTitle}&rdquo;
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSwitchBranch(currentBranchObj.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          isActive
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                        }`}
                      >
                        {isActive ? '✓ Activa' : 'Activar esta'}
                      </button>
                      {currentBranchObj.id !== 'main' && (
                        <button
                          type="button"
                          onClick={() => {
                            onPromoteBranchToMain(currentBranchObj.id)
                            onSetCompareMode(false)
                          }}
                          className="text-[11px] font-extrabold text-orange-700 hover:underline cursor-pointer"
                        >
                          Adoptar en Principal
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <button
              type="button"
              disabled={Boolean(aiBusyLabel) || branchA.id === branchB.id}
              onClick={handleCompareBranchesWithAI}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-50 hover:bg-violet-100 disabled:opacity-50 border border-violet-200 text-violet-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-violet-600" />
              Preguntar a Gemini cuál versión conviene más
            </button>

            {compareVerdict && (
              <div className="p-3.5 rounded-xl border border-violet-300 bg-violet-50/80 space-y-1 animate-fadeIn">
                <div className="text-xs font-extrabold text-violet-950">
                  ✨ {compareVerdict.headline}
                </div>
                <p className="text-xs text-violet-900">{compareVerdict.reason}</p>
              </div>
            )}
          </div>
        ) : null}

        {/* ============================================================
            TAB 1: CHAT IA + SELECCIÓN CONTEXTUAL + BASE GUIADA
           ============================================================ */}
        {!project.compareMode && project.activeTab === 'chat' && (
          <MiniChatPanel
            site={activeSite}
            messages={activeBranch.messages}
            selectedElement={selectedElement}
            hasAIKey={hasAIKey}
            aiBusyLabel={aiBusyLabel}
            focusChatTick={focusChatTick}
            onOpenKeyModal={onOpenKeyModal}
            onSendChatMessage={onSendChatMessage}
            onMoldInitialSite={handleMoldInitialSite}
            onUpdateDraftFields={onUpdateDraftFields}
            onCommitDraft={onCommitDraft}
            onUpdateDesignDirect={onUpdateDesignDirect}
            onUpdateCatalogItem={onUpdateCatalogItem}
            onSelectElement={onSelectElement}
            onSelectVersion={onSelectVersion}
            onSwitchTab={onSwitchTab}
            onShowToast={onShowToast}
            onSetAIError={onSetAIError}
          />
        )}

        {/* ============================================================
            TAB 2: CATÁLOGO (PRODUCTOS / SERVICIOS DEL USUARIO)
           ============================================================ */}
        {!project.compareMode && project.activeTab === 'catalog' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                  Tu lista de {activeSite.itemPlural}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Agrega tus {activeSite.itemPlural} reales. Si subes una foto, la IA puede redactar el nombre y descripción.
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
                  Agregar {activeSite.itemSingular}
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-slate-300 text-center space-y-3 bg-slate-50/80">
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-slate-800">
                    Tu catálogo está listo para tus propios {activeSite.itemPlural}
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
                    <Plus className="w-4 h-4" /> Crear mi primer {activeSite.itemSingular}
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
                        Editando: {currentItem.name || `Nuevo ${activeSite.itemSingular}`}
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
                            Nombre del {activeSite.itemSingular}
                          </label>
                          <input
                            type="text"
                            value={currentItem.name}
                            onChange={(e) =>
                              onUpdateCatalogItem(safeIndex, { name: e.target.value })
                            }
                            onBlur={() =>
                              onCommitDraft(
                                `Editado: ${currentItem.name}`,
                                `item:${currentItem.id}`
                              )
                            }
                            placeholder="Ej: Torta de chocolate, Corte clásico..."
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
                                onBlur={() =>
                                  onCommitDraft(
                                    `Precio: ${currentItem.name}`,
                                    `item:${currentItem.id}`
                                  )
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
                                activeSite.categories.includes(currentItem.category)
                                  ? currentItem.category
                                  : '__new__'
                              }
                              onChange={(e) => {
                                if (e.target.value !== '__new__') {
                                  onUpdateCatalogItem(
                                    safeIndex,
                                    { category: e.target.value },
                                    true,
                                    `Categoría: ${currentItem.name}`
                                  )
                                } else {
                                  setNewCategoryName('')
                                  onUpdateCatalogItem(safeIndex, { category: 'Nueva' })
                                }
                              }}
                              className="w-full text-xs font-semibold px-2.5 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                            >
                              {activeSite.categories.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                              <option value="__new__">+ Crear categoría...</option>
                            </select>
                            {!activeSite.categories.includes(currentItem.category) && (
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
                                    if (cat && !activeSite.categories.includes(cat)) {
                                      onUpdateDraftFields(
                                        { categories: [...activeSite.categories, cat] },
                                        `Nueva categoría: ${cat}`
                                      )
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
                                {
                                  label: '✨ Redactar con IA',
                                  intent: 'Descripción atractiva y clara para vender'
                                },
                                {
                                  label: '🔥 Resaltar oferta',
                                  intent: 'Enfocar en valor, calidad y compra inmediata'
                                },
                                {
                                  label: '✂️ Más corta',
                                  intent: 'Muy breve, máximo 12 palabras'
                                }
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
                            onBlur={() =>
                              onCommitDraft(
                                `Descripción: ${currentItem.name}`,
                                `item:${currentItem.id}`
                              )
                            }
                            placeholder="Describe tamaño, ingredientes, qué incluye o detalles..."
                            className="w-full text-left text-xs sm:text-sm font-medium px-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                          />
                        </div>

                        {showWholesaleFields ||
                        (currentItem.wholesalePrice && currentItem.wholesalePrice > 0) ? (
                          <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-emerald-900">
                                Precio al por mayor (opcional)
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowWholesaleFields(false)
                                  onUpdateCatalogItem(
                                    safeIndex,
                                    { wholesalePrice: null, wholesaleLabel: '' },
                                    true,
                                    `Quitó mayor: ${currentItem.name}`
                                  )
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
                                  onBlur={() =>
                                    onCommitDraft(
                                      `Por mayor: ${currentItem.name}`,
                                      `item:${currentItem.id}`
                                    )
                                  }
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
                                onBlur={() =>
                                  onCommitDraft(
                                    `Por mayor: ${currentItem.name}`,
                                    `item:${currentItem.id}`
                                  )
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
                            onUpdateCatalogItem(
                              safeIndex,
                              { price: suggested },
                              true,
                              `Precio: ${currentItem.name}`
                            )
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
                                  badge: e.target.checked ? activeSite.featuredBadge : undefined
                                },
                                true,
                                `${e.target.checked ? 'Destacado' : 'Sin destacar'}: ${currentItem.name}`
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
                                  onUpdateCatalogItem(
                                    safeIndex,
                                    { image: opt.image },
                                    true,
                                    `Ícono: ${currentItem.name}`
                                  )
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
                    Sugerir 3 {activeSite.itemPlural} opcionales con IA
                  </button>
                </div>
              </>
            )}

            {catalogAISuggestions.length > 0 && (
              <div className="p-3.5 rounded-2xl border border-violet-200 bg-violet-50/70 space-y-2.5 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-violet-950 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                    Ideas opcionales (elige solo las que quieras):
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

            {renderDockedQuickChat()}
          </div>
        )}

        {/* ============================================================
            TAB 3: DISEÑO MANUAL + EDICIÓN DETALLADA DE SELECCIÓN
           ============================================================ */}
        {!project.compareMode && project.activeTab === 'design' && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Diseño visual manual y por bloques
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Ajusta colores, distribución y secciones a mano, o toca un bloque a la derecha.
              </p>
            </div>

            {!selectedElement ? (
              <div className="space-y-4">
                {/* 1-Click AI Full Style Directions + Fork alternative */}
                <div className="p-3.5 rounded-2xl border border-violet-200 bg-violet-50/50 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-violet-950 flex items-center gap-1.5">
                      <Wand2 className="w-4 h-4 text-violet-600" />
                      Estilos completos con IA:
                    </span>
                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() =>
                        handleCreateAlternativeWithAI(
                          'Estilo visual alternativo contrastante y moderno manteniendo el catálogo'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-orange-800 bg-orange-50 hover:bg-orange-100 border border-orange-300 px-2.5 py-1 rounded-lg cursor-pointer"
                    >
                      <GitBranch className="w-3 h-3" />
                      Crear nueva rama IA
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        short: 'Nueva paleta',
                        label: '🎨 Nueva paleta y estilo',
                        intent:
                          'Propón una paleta de colores y distribución fresca y distinta para este negocio'
                      },
                      {
                        short: 'Elegante',
                        label: '✨ Más elegante',
                        intent:
                          'Haz que luzca elegante, sofisticada, con tipografía serif o limpia y mucho aire visual'
                      },
                      {
                        short: 'Llamativa',
                        label: '🔥 Más llamativa',
                        intent:
                          'Usa alto contraste, tonos vibrantes, tarjetas destacadas y enfoque en ventas rápidas'
                      },
                      {
                        short: 'Cálida',
                        label: '🌿 Cálida y artesanal',
                        intent:
                          'Colores suaves cálidos, acogedores y diseño cercano con historia del negocio'
                      }
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={Boolean(aiBusyLabel)}
                        onClick={() =>
                          handleMoldElementOrPage('wholePage', chip.intent, chip.short)
                        }
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-violet-100 border border-violet-200 text-xs font-bold text-violet-950 transition cursor-pointer"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Manual Color Pickers */}
                <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
                    <Palette className="w-4 h-4 text-blue-600" />
                    Colores, distribución y formas
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Fondo</span>
                      <input
                        type="color"
                        value={d.pageBg.startsWith('#') ? d.pageBg : '#ffffff'}
                        onChange={(e) =>
                          onUpdateDesignDirect({ pageBg: e.target.value }, 'Color de fondo')
                        }
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Portada</span>
                      <input
                        type="color"
                        value={d.heroBg.startsWith('#') ? d.heroBg : '#f5f3ff'}
                        onChange={(e) =>
                          onUpdateDesignDirect({ heroBg: e.target.value }, 'Color de portada')
                        }
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                    <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                      <span className="text-[11px] font-bold text-slate-700">Botones</span>
                      <input
                        type="color"
                        value={d.accentColor.startsWith('#') ? d.accentColor : '#6d28d9'}
                        onChange={(e) =>
                          onUpdateDesignDirect({ accentColor: e.target.value }, 'Color acento')
                        }
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {CURATED_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          onUpdateDesignDirect({ accentColor: hex }, 'Color de acento')
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                          d.accentColor === hex
                            ? 'border-slate-900 scale-110'
                            : 'border-white shadow-xs'
                        }`}
                        title={hex}
                      />
                    ))}
                  </div>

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
                          onClick={() =>
                            onUpdateDesignDirect(
                              { heroLayout: hl.id },
                              `Portada: ${hl.label}`
                            )
                          }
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
                          onClick={() =>
                            onUpdateDesignDirect(
                              { catalogLayout: cl.id },
                              `Catálogo: ${cl.label}`
                            )
                          }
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-xs font-bold text-slate-700 mb-1">
                        Tipografía
                      </span>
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
                            onClick={() =>
                              onUpdateDesignDirect({ fontStyle: f.id }, `Letra: ${f.label}`)
                            }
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
                            onClick={() =>
                              onUpdateDesignDirect({ cardRadius: r.id }, `Bordes: ${r.label}`)
                            }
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
                    <span className="block text-xs font-bold text-slate-700 mb-1">
                      Estilo de tarjetas
                    </span>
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
                          onClick={() =>
                            onUpdateDesignDirect(
                              { cardStyle: cs.id },
                              `Tarjetas: ${cs.label}`
                            )
                          }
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
                    {activeSite.sectionOrder.map((sec, idx) => {
                      const isHidden = activeSite.hiddenSections.includes(sec)
                      const labels: Record<SectionKey, string> = {
                        promoBanner: 'Franja de anuncio',
                        hero: 'Portada principal',
                        highlights: 'Puntos fuertes',
                        catalog: activeSite.catalogTitle,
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
                              disabled={idx === activeSite.sectionOrder.length - 1}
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
                    Haz clic en cualquier bloque a la derecha para editarlo aquí o pedirle cambios en el Chat IA.
                  </span>
                </div>
              </div>
            ) : selectedCatalogItem && selectedCatalogItemIndex >= 0 ? (
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    Editando: {selectedCatalogItem.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← Diseño general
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
                      onBlur={() =>
                        onCommitDraft(`Editado: ${selectedCatalogItem.name}`, selectedElement)
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Precio (S/.)
                    </label>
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
                      onBlur={() =>
                        onCommitDraft(`Precio: ${selectedCatalogItem.name}`, selectedElement)
                      }
                      className="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-white border border-blue-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={selectedCatalogItem.description}
                    onChange={(e) =>
                      onUpdateCatalogItem(selectedCatalogItemIndex, {
                        description: e.target.value
                      })
                    }
                    onBlur={() =>
                      onCommitDraft(`Descripción: ${selectedCatalogItem.name}`, selectedElement)
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-white border border-blue-200 rounded-xl resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-violet-900 flex items-center gap-1">
                    <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                    Mejorar este {activeSite.itemSingular} con IA:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      {
                        label: '✨ Más tentador',
                        intent: 'Hacer el nombre y descripción muy atractivos y vendedores'
                      },
                      {
                        label: '🤝 Más claro',
                        intent: 'Explicarlo en palabras simples y directas'
                      },
                      {
                        label: '🔥 Enfoque oferta',
                        intent: 'Darle enfoque promocional y añadir etiqueta llamativa'
                      }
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
              <div className="p-4 rounded-2xl border border-blue-300 bg-blue-50/40 space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-blue-950">
                    Seleccionaste: {getSelectedElementDisplayLabel(selectedElement, activeSite)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ← Diseño general
                  </button>
                </div>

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
                      value={
                        selectedElement === 'brand'
                          ? activeSite.businessName
                          : selectedElement === 'promoBanner'
                          ? activeSite.promoText
                          : selectedElement === 'heroBadge'
                          ? activeSite.heroBadge
                          : selectedElement === 'heroTitle'
                          ? activeSite.heroTitle
                          : selectedElement === 'heroSubtitle'
                          ? activeSite.heroSubtitle
                          : selectedElement === 'ctaButton'
                          ? activeSite.buttonText
                          : activeSite.catalogTitle
                      }
                      onChange={(e) => {
                        const val = e.target.value
                        if (selectedElement === 'brand')
                          onUpdateDraftFields({ businessName: val })
                        if (selectedElement === 'promoBanner')
                          onUpdateDraftFields({ promoText: val })
                        if (selectedElement === 'heroBadge')
                          onUpdateDraftFields({ heroBadge: val })
                        if (selectedElement === 'heroTitle')
                          onUpdateDraftFields({ heroTitle: val })
                        if (selectedElement === 'heroSubtitle')
                          onUpdateDraftFields({ heroSubtitle: val })
                        if (selectedElement === 'ctaButton')
                          onUpdateDraftFields({ buttonText: val })
                        if (selectedElement === 'catalogSection')
                          onUpdateDraftFields({ catalogTitle: val })
                      }}
                      onBlur={() =>
                        onCommitDraft(
                          `Editado: ${getSelectedElementDisplayLabel(selectedElement, activeSite)}`,
                          selectedElement
                        )
                      }
                      className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-white border border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                        <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                        Pide 3 ideas a la IA:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          {
                            label: '🔥 Más vendedor',
                            intent: 'Más persuasivo y orientado a compra inmediata'
                          },
                          {
                            label: '🤝 Más cercano',
                            intent: 'Más cálido, amigable y familiar'
                          },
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
                                const label = `IA: ${getSelectedElementDisplayLabel(selectedElement, activeSite)}`
                                if (selectedElement === 'brand')
                                  onUpdateDraftFields({ businessName: suggestion }, label)
                                if (selectedElement === 'promoBanner')
                                  onUpdateDraftFields({ promoText: suggestion }, label)
                                if (selectedElement === 'heroBadge')
                                  onUpdateDraftFields({ heroBadge: suggestion }, label)
                                if (selectedElement === 'heroTitle')
                                  onUpdateDraftFields({ heroTitle: suggestion }, label)
                                if (selectedElement === 'heroSubtitle')
                                  onUpdateDraftFields({ heroSubtitle: suggestion }, label)
                                if (selectedElement === 'ctaButton')
                                  onUpdateDraftFields({ buttonText: suggestion }, label)
                                if (selectedElement === 'catalogSection')
                                  onUpdateDraftFields({ catalogTitle: suggestion }, label)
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

                {selectedElement === 'heroSection' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-bold text-slate-700">Color de portada</span>
                        <input
                          type="color"
                          value={d.heroBg.startsWith('#') ? d.heroBg : '#f5f3ff'}
                          onChange={(e) =>
                            onUpdateDesignDirect({ heroBg: e.target.value }, 'Color portada')
                          }
                          className="w-7 h-7 rounded cursor-pointer border-0"
                        />
                      </label>
                      <div>
                        <input
                          ref={heroPhotoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleSingleImageUpload(e, 'heroImageDataUrl', 'Foto de portada')
                          }
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => heroPhotoInputRef.current?.click()}
                          className="w-full h-full px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
                        >
                          📸{' '}
                          {activeSite.heroImageDataUrl
                            ? 'Cambiar foto portada'
                            : 'Subir foto portada'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() =>
                        handleMoldElementOrPage(
                          'heroSection',
                          'Renueva los colores, distribución y textos de la portada para que sorprenda',
                          'Portada renovada'
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Rediseñar portada completa con IA
                    </button>
                  </div>
                )}

                {selectedElement === 'highlightsSection' && (
                  <div className="space-y-2.5">
                    {activeSite.highlights.map((hl, idx) => (
                      <div
                        key={hl.id}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5"
                      >
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={hl.emoji}
                            onChange={(e) => {
                              const copy = [...activeSite.highlights]
                              copy[idx] = { ...copy[idx], emoji: e.target.value }
                              onUpdateDraftFields({ highlights: copy })
                            }}
                            onBlur={() =>
                              onCommitDraft('Editado: Puntos fuertes', 'highlightsSection')
                            }
                            className="w-12 px-2 py-1 text-center bg-slate-50 border border-slate-200 rounded-lg text-sm"
                          />
                          <input
                            type="text"
                            value={hl.title}
                            onChange={(e) => {
                              const copy = [...activeSite.highlights]
                              copy[idx] = { ...copy[idx], title: e.target.value }
                              onUpdateDraftFields({ highlights: copy })
                            }}
                            onBlur={() =>
                              onCommitDraft('Editado: Puntos fuertes', 'highlightsSection')
                            }
                            className="flex-1 px-2.5 py-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <input
                          type="text"
                          value={hl.detail}
                          onChange={(e) => {
                            const copy = [...activeSite.highlights]
                            copy[idx] = { ...copy[idx], detail: e.target.value }
                            onUpdateDraftFields({ highlights: copy })
                          }}
                          onBlur={() =>
                            onCommitDraft('Editado: Puntos fuertes', 'highlightsSection')
                          }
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
                          'Genera 3 beneficios de confianza concretos para este negocio',
                          'Puntos fuertes'
                        )
                      }
                      className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Adaptar puntos fuertes con IA
                    </button>
                  </div>
                )}

                {selectedElement === 'storySection' && (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={activeSite.storyTitle}
                      onChange={(e) => onUpdateDraftFields({ storyTitle: e.target.value })}
                      onBlur={() => onCommitDraft('Editado: Historia', 'storySection')}
                      className="w-full px-3 py-2 text-xs font-bold bg-white border border-blue-200 rounded-xl"
                    />
                    <textarea
                      rows={3}
                      value={activeSite.storyText}
                      onChange={(e) => onUpdateDraftFields({ storyText: e.target.value })}
                      onBlur={() => onCommitDraft('Editado: Historia', 'storySection')}
                      className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-xl resize-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={storyPhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleSingleImageUpload(e, 'storyImageDataUrl', 'Foto de historia')
                        }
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
                            'Redacta una historia cercana y que inspire confianza sobre el dueño y su trabajo',
                            'Historia IA'
                          )
                        }
                        className="flex-1 py-1.5 px-3 rounded-xl bg-violet-600 text-white text-xs font-bold cursor-pointer"
                      >
                        ✨ Redactar historia con IA
                      </button>
                    </div>
                  </div>
                )}

                {selectedElement === 'contactSection' && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" /> Horario o dirección
                      </label>
                      <input
                        type="text"
                        value={activeSite.addressOrHours}
                        onChange={(e) =>
                          onUpdateDraftFields({ addressOrHours: e.target.value })
                        }
                        onBlur={() => onCommitDraft('Editado: Contacto', 'contactSection')}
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
                          const active = activeSite.paymentMethods.includes(pm)
                          return (
                            <button
                              key={pm}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? activeSite.paymentMethods.filter((x) => x !== pm)
                                  : [...activeSite.paymentMethods, pm]
                                onUpdateDraftFields({ paymentMethods: next }, 'Medios de pago')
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

                {selectedElement === 'promoBanner' && (
                  <label className="p-2 rounded-xl bg-white border border-slate-200 flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-bold text-slate-700">Color de la franja</span>
                    <input
                      type="color"
                      value={activeSite.promoBgColor}
                      onChange={(e) =>
                        onUpdateDraftFields(
                          { promoBgColor: e.target.value },
                          'Color franja promo'
                        )
                      }
                      className="w-7 h-7 rounded cursor-pointer border-0"
                    />
                  </label>
                )}

                {selectedElement === 'testimonialsSection' && (
                  <div className="space-y-2">
                    {activeSite.testimonials.map((t, idx) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1.5"
                      >
                        <input
                          type="text"
                          value={t.author}
                          onChange={(e) => {
                            const copy = [...activeSite.testimonials]
                            copy[idx] = { ...copy[idx], author: e.target.value }
                            onUpdateDraftFields({ testimonials: copy })
                          }}
                          onBlur={() =>
                            onCommitDraft('Editado: Opiniones', 'testimonialsSection')
                          }
                          placeholder="Nombre del cliente"
                          className="w-full px-2.5 py-1 text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg"
                        />
                        <textarea
                          rows={2}
                          value={t.quote}
                          onChange={(e) => {
                            const copy = [...activeSite.testimonials]
                            copy[idx] = { ...copy[idx], quote: e.target.value }
                            onUpdateDraftFields({ testimonials: copy })
                          }}
                          onBlur={() =>
                            onCommitDraft('Editado: Opiniones', 'testimonialsSection')
                          }
                          className="w-full px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg resize-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {renderDockedQuickChat()}
          </div>
        )}

        {/* ============================================================
            TAB 4: PUBLICAR Y COMPARTIR
           ============================================================ */}
        {!project.compareMode && project.activeTab === 'publish' && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                Revisión final y publicación
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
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
                    {!check.ok && check.fixTab && (
                      <button
                        type="button"
                        onClick={() => onSwitchTab(check.fixTab!)}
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
                  value={project.customSlug}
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
                    project.domainExtension === '.mak-it.app'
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
                    project.domainExtension === '.pe'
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

            <button
              type="button"
              onClick={onPublishWeb}
              className="w-full py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {project.isPublished
                ? `Actualizar versión publicada (${activeBranch.name} · v${currentVersionNode.seq})`
                : '🚀 Publicar esta versión'}
            </button>

            {project.isPublished && (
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
                      <p className="text-xs text-slate-700 whitespace-pre-line">
                        {aiLaunchMessage}
                      </p>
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
    </div>
  )
}
