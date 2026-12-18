'use client'

import React, { useEffect, useRef, useState } from 'react'
import {
  BranchSiteState,
  ChatMessage,
  SelectedElementKey,
  WorkspaceTab
} from './types'
import {
  GeminiNotConfiguredError,
  getInstantRecommendedChips,
  getProactiveMentorGuidance,
  getSelectedElementDisplayLabel,
  suggestChatIdeasWithAI
} from '@/lib/geminiService'
import { VoiceStatus } from './useFreeHandsVoice'
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  KeyRound,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'

export interface FreeHandsControls {
  isSupported: boolean
  isActive: boolean
  status: VoiceStatus
  liveTranscript: string
  silenceCountdownSec: number | null
  errorMessage: string | null
  speakFeedback: boolean
  onToggle: () => void
  onToggleSpeakFeedback: () => void
  onFlushNow: () => void
  onClearBuffer: () => void
  onSpeakText: (text: string, opts?: { force?: boolean }) => void
  onStopSpeaking: () => void
}

interface MiniChatPanelProps {
  site: BranchSiteState
  messages: ChatMessage[]
  selectedElement: SelectedElementKey | null
  isPublished: boolean
  branchCount: number
  hasAIKey: boolean
  aiBusyLabel: string | null
  focusChatTick: number
  freeHands: FreeHandsControls
  onOpenKeyModal: () => void
  onSendChatMessage: (text: string) => Promise<boolean>
  onSelectElement: (el: SelectedElementKey | null) => void
  onSelectVersion: (versionId: string) => void
  onOpenDrawer: (tab: Exclude<WorkspaceTab, 'chat'>) => void
  onOpenCompare: () => void
  onShowToast: (msg: string) => void
  onSetAIError: (msg: string | null) => void
}

const STARTER_EXAMPLES = [
  {
    title: 'Pastelería o cafetería (Bento cálido)',
    prompt:
      'Tengo una pastelería y cafetería artesanal. Usa distribución bento-hero moderna con fotos reales de internet, paleta crema cálida, sección de historia y botones claros a WhatsApp.'
  },
  {
    title: 'Ropa o accesorios (Minimal suizo)',
    prompt:
      'Vendo ropa urbana y accesorios. Aplica un diseño minimalista moderno con grilla limpia, foto real de tienda de moda, catálogo de 3 columnas e historia de marca.'
  },
  {
    title: 'Barbería o estética (Noir elegante)',
    prompt:
      'Tengo una barbería y estudio de estética. Diseña una web en estilo oscuro elegante con acento esmeralda, distribución bento-hero y foto real de barbería.'
  },
  {
    title: 'Comida o menú diario (Vitrina directa)',
    prompt:
      'Preparo almuerzos y comida criolla. Arma un escaparate apetitoso con fotografía real de gastronomía, tarjetas destacadas y pedido rápido por WhatsApp.'
  }
]

export const MiniChatPanel: React.FC<MiniChatPanelProps> = ({
  site,
  messages,
  selectedElement,
  isPublished,
  branchCount,
  hasAIKey,
  aiBusyLabel,
  focusChatTick,
  freeHands,
  onOpenKeyModal,
  onSendChatMessage,
  onSelectElement,
  onSelectVersion,
  onOpenDrawer,
  onOpenCompare,
  onShowToast,
  onSetAIError
}) => {
  const [inputValue, setInputValue] = useState('')
  const [aiIdeas, setAiIdeas] = useState<string[]>([])
  const [isLoadingIdeas, setIsLoadingIdeas] = useState(false)
  const [dismissedMentorStep, setDismissedMentorStep] = useState<number | null>(null)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  const isFreshBlank =
    !site.businessConcept.trim() &&
    !site.businessName.trim() &&
    messages.length === 0

  useEffect(() => {
    if (focusChatTick > 0) {
      inputRef.current?.focus()
    }
  }, [focusChatTick])

  useEffect(() => {
    if (messages.length > 0 || aiBusyLabel) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [messages.length, aiBusyLabel])

  useEffect(() => {
    setAiIdeas([])
  }, [selectedElement])

  const selectedLabel = selectedElement
    ? getSelectedElementDisplayLabel(selectedElement, site)
    : null

  const quickChips =
    aiIdeas.length > 0
      ? aiIdeas
      : getInstantRecommendedChips(site, selectedElement)

  // Collect up to 4 recent reusable action pills from conversation (DirectGPT principle)
  const reusableActions = Array.from(
    new Set(
      messages
        .filter((m) => m.role === 'assistant' && m.reusableActionLabel)
        .map((m) => m.reusableActionLabel as string)
        .reverse()
    )
  ).slice(0, 4)

  // Common-ground progress awareness (ThinkFlow principle - guidance without forms)
  const hasIdentity = Boolean(site.businessName.trim() || site.businessConcept.trim())
  const hasVisualPolish = Boolean(site.lastMoldedSummary) || messages.length > 0
  const hasCatalog = site.items.length > 0

  const journeySteps = [
    {
      id: 'identity',
      label: 'Idea',
      done: hasIdentity,
      onClick: () => {
        if (!hasIdentity) {
          inputRef.current?.focus()
          onShowToast('Cuéntame con tus palabras de qué trata tu negocio')
        } else {
          onOpenDrawer('design')
        }
      }
    },
    {
      id: 'style',
      label: 'Estilo',
      done: hasVisualPolish,
      onClick: () => onOpenDrawer('design')
    },
    {
      id: 'catalog',
      label: `Catálogo${hasCatalog ? ` (${site.items.length})` : ''}`,
      done: hasCatalog,
      onClick: () => onOpenDrawer('catalog')
    },
    {
      id: 'publish',
      label: 'Compartir',
      done: isPublished,
      onClick: () => onOpenDrawer('publish')
    }
  ]

  const handleSubmit = async (textToSend?: string) => {
    const raw = (textToSend ?? inputValue).trim()
    if (!raw || aiBusyLabel) return
    if (!textToSend) setInputValue('')
    const ok = await onSendChatMessage(raw)
    if (!ok && !textToSend) {
      setInputValue(raw)
    }
  }

  const handleRefreshIdeas = async () => {
    if (!hasAIKey) {
      onOpenKeyModal()
      return
    }
    setIsLoadingIdeas(true)
    onSetAIError(null)
    try {
      const ideas = await suggestChatIdeasWithAI({
        branch: site,
        selectedElement
      })
      if (ideas.length > 0) {
        setAiIdeas(ideas)
      }
    } catch (err) {
      if (err instanceof GeminiNotConfiguredError) {
        onOpenKeyModal()
      } else {
        onShowToast('No se pudieron cargar más ideas ahora.')
      }
    } finally {
      setIsLoadingIdeas(false)
    }
  }

  const handleReuseActionPill = (actionLabel: string) => {
    const targetPhrase = selectedLabel
      ? `Aplica "${actionLabel}" específicamente a ${selectedLabel}`
      : `Aplica "${actionLabel}" a la sección principal`
    void handleSubmit(targetPhrase)
  }

  return (
    <div className="flex flex-col h-full justify-between space-y-3">
      {/* Top Guided Journey + Hands-Free Voice Strip */}
      <div className="space-y-2.5">
        {/* Common-Ground Progress Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {journeySteps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={step.onClick}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition shrink-0 cursor-pointer ${
                step.done
                  ? 'bg-stone-100 text-stone-800 border-stone-200 hover:bg-stone-200/70'
                  : 'bg-white text-stone-500 border-stone-200/80 hover:border-stone-400 hover:text-stone-800'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold ${
                  step.done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-200 text-stone-500'
                }`}
              >
                {step.done ? <Check className="w-2.5 h-2.5" /> : '·'}
              </span>
              {step.label}
            </button>
          ))}
        </div>

        {/* Free Hands ("Manos Libres") Studio Bar */}
        <div
          className={`rounded-xl border px-3 py-2 transition-all ${
            freeHands.isActive
              ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
              : 'bg-stone-50/90 text-stone-700 border-stone-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (!freeHands.isSupported) {
                  onShowToast('Tu navegador no admite reconocimiento de voz. Prueba en Chrome o Edge.')
                  return
                }
                freeHands.onToggle()
              }}
              className="flex items-center gap-2 min-w-0 cursor-pointer text-left"
            >
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition ${
                  freeHands.isActive
                    ? 'bg-emerald-500 text-white animate-pulse'
                    : 'bg-white border border-stone-200 text-stone-700'
                }`}
              >
                {freeHands.isActive ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
              </span>
              <div className="min-w-0">
                <span className="block text-xs font-semibold leading-tight">
                  {freeHands.status === 'speaking'
                    ? 'Asistente hablando...'
                    : freeHands.isActive
                    ? 'Micrófono activo (Manos Libres)'
                    : 'Control por voz y Audio IA'}
                </span>
                <span
                  className={`block text-[10px] truncate ${
                    freeHands.isActive ? 'text-stone-300' : 'text-stone-500'
                  }`}
                >
                  {freeHands.status === 'speaking'
                    ? 'Reproduciendo explicación en audio'
                    : freeHands.isActive
                    ? freeHands.status === 'processing'
                      ? 'Interpretando tu pedido...'
                      : 'Di tus cambios · envía tras 3 s de pausa'
                    : 'Micrófono = tú hablas · Audio IA = ella responde'}
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {freeHands.status === 'speaking' ? (
                <button
                  type="button"
                  onClick={freeHands.onStopSpeaking}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                    freeHands.isActive
                      ? 'bg-amber-400/25 hover:bg-amber-400/35 text-amber-200 border border-amber-400/40'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                  title="Callar la lectura actual de la IA"
                >
                  <Volume2 className="w-3 h-3 animate-pulse" />
                  <span>Callar IA</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={freeHands.onToggleSpeakFeedback}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                    freeHands.isActive
                      ? freeHands.speakFeedback
                        ? 'bg-white/10 border-white/15 text-emerald-300 hover:bg-white/20'
                        : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/15'
                      : freeHands.speakFeedback
                      ? 'bg-white border-stone-300 text-stone-800 hover:bg-stone-100'
                      : 'bg-white border-stone-200 text-stone-400 hover:text-stone-700'
                  }`}
                  title={
                    freeHands.speakFeedback
                      ? 'Audio de la IA encendido (clic para silenciar a la asistente)'
                      : 'Audio de la IA silenciado (clic para escuchar respuestas de la asistente)'
                  }
                >
                  {freeHands.speakFeedback ? (
                    <>
                      <Volume2 className="w-3 h-3 text-emerald-500" />
                      <span>Audio IA: Sí</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3 h-3" />
                      <span>Audio IA: No</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={freeHands.onToggle}
                disabled={!freeHands.isSupported}
                title={
                  freeHands.isActive
                    ? 'Pausar tu micrófono de dictado'
                    : 'Encender tu micrófono (Manos Libres) para hablar'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-40 ${
                  freeHands.isActive
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-stone-900 hover:bg-stone-800 text-white'
                }`}
              >
                {freeHands.isActive ? (
                  <>
                    <MicOff className="w-3 h-3" />
                    <span>Pausar Mic</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-3 h-3" />
                    <span>Manos libres</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {freeHands.isActive && (
            <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
              {freeHands.liveTranscript ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-emerald-300 font-medium italic leading-snug">
                    &ldquo;{freeHands.liveTranscript}&rdquo;
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <span className="text-stone-300">
                      {freeHands.silenceCountdownSec !== null
                        ? `Esperando pausa (${freeHands.silenceCountdownSec}s)... sigue hablando si deseas`
                        : 'Procesando tu pedido...'}
                    </span>
                    {freeHands.silenceCountdownSec !== null && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={freeHands.onFlushNow}
                          className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
                        >
                          Enviar ya
                        </button>
                        <button
                          type="button"
                          onClick={freeHands.onClearBuffer}
                          className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-stone-200 cursor-pointer"
                          title="Descartar dictado actual"
                        >
                          Limpiar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-[10px] text-stone-400">
                  Te escucho atento (envío tras ~3 s de pausa). Prueba: &ldquo;Selecciona la portada y hazla más llamativa&rdquo; o &ldquo;Regresa a la versión 2&rdquo;.
                </p>
              )}
            </div>
          )}

          {freeHands.errorMessage && (
            <p className="mt-1.5 text-[10px] text-rose-400 font-medium">
              {freeHands.errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Main Conversational Companion Area */}
      <div className="flex-1 flex flex-col min-h-0 rounded-xl border border-stone-200 bg-white overflow-hidden">
        {/* Conversation Feed or Clean Onboarding Companion */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
          {isFreshBlank ? (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-stone-900">
                  Diseñemos tu página juntos, paso a paso
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  No necesitas llenar formularios ni saber términos técnicos. Cuéntame con tus palabras qué ofreces o toca una de estas ideas: mientras aplico los cambios a la derecha, te iré explicando cómo funciona cada parte.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STARTER_EXAMPLES.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    disabled={Boolean(aiBusyLabel)}
                    onClick={() => handleSubmit(item.prompt)}
                    className="group text-left p-2.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 hover:border-stone-300 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-stone-800">
                      {item.title}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-stone-700 shrink-0 transition" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="p-3 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-stone-600 leading-relaxed">
                  <strong className="text-stone-900 block mb-0.5">
                    Listo para ajustar tu página
                  </strong>
                  Puedes tocar cualquier parte de tu web en vivo (título, colores, botones o productos) y decirme cómo la prefieres, ya sea escribiendo o con Manos Libres.
                </div>
              )}

              {messages.map((msg) => {
                const isUser = msg.role === 'user'
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1`}
                  >
                    {msg.targetElement && msg.targetElement !== 'wholePage' && isUser && (
                      <span className="text-[10px] font-medium text-stone-500 px-1">
                        En {getSelectedElementDisplayLabel(msg.targetElement, site)}
                      </span>
                    )}

                    <div
                      className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        isUser
                          ? 'bg-stone-900 text-white rounded-br-xs'
                          : 'bg-stone-50 border border-stone-200 text-stone-800 rounded-bl-xs'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>

                      {/* Guided learning insight: helps the merchant understand WHY */}
                      {!isUser && msg.learningNote && (
                        <div className="mt-2 pt-2 border-t border-stone-200/80 flex items-start gap-1.5 text-[11px] text-stone-600">
                          <BookOpen className="w-3.5 h-3.5 text-stone-500 shrink-0 mt-0.5" />
                          <span>{msg.learningNote}</span>
                        </div>
                      )}

                      {!isUser && msg.appliedChanges && msg.appliedChanges.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {msg.appliedChanges.map((lbl, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-white text-stone-700 border border-stone-200"
                            >
                              <Check className="w-2.5 h-2.5 text-emerald-600" />
                              {lbl}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Bidirectional timeline link + Listen aloud replay */}
                      {!isUser && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          {msg.versionSeq && msg.versionId ? (
                            <button
                              type="button"
                              onClick={() => onSelectVersion(msg.versionId!)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-500 hover:text-stone-900 transition cursor-pointer"
                            >
                              Guardado en v{msg.versionSeq} · ver en la línea del tiempo
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              freeHands.onSpeakText(
                                msg.learningNote ? `${msg.text} ${msg.learningNote}` : msg.text,
                                { force: true }
                              )
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-500 hover:text-stone-900 transition cursor-pointer"
                            title="Escuchar esta respuesta en voz alta"
                          >
                            <Volume2 className="w-3 h-3" />
                            Escuchar
                          </button>
                        </div>
                      )}
                    </div>

                    {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {msg.suggestions.map((sug, i) => (
                          <button
                            key={i}
                            type="button"
                            disabled={Boolean(aiBusyLabel)}
                            onClick={() => handleSubmit(sug)}
                            className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 transition cursor-pointer disabled:opacity-50"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </>
          )}

          {aiBusyLabel && (
            <div className="flex items-center gap-2 text-xs font-medium text-stone-700 bg-stone-100 border border-stone-200 rounded-xl px-3 py-2 w-fit animate-fadeIn">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-700" />
              <span>{aiBusyLabel}</span>
            </div>
          )}

          {/* Proactive Co-Constructive Mentor Nudge grounded in Mak-it's 5 tasks */}
          {(() => {
            const mentor = getProactiveMentorGuidance(site, isPublished, branchCount)
            if (isFreshBlank || aiBusyLabel || dismissedMentorStep === mentor.stepNumber) {
              return null
            }
            return (
              <div className="rounded-xl border border-stone-200 bg-stone-50/90 p-3 space-y-2 animate-fadeIn">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-stone-700 shrink-0" />
                    <span className="text-[11px] font-bold text-stone-800">
                      Siguiente paso sugerido · {mentor.stageLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        freeHands.onSpeakText(
                          `${mentor.suggestionText} ${mentor.whyMatters}`,
                          { force: true }
                        )
                      }
                      className="p-0.5 rounded text-stone-500 hover:text-stone-900 cursor-pointer"
                      title="Escuchar siguiente paso sugerido"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDismissedMentorStep(mentor.stepNumber)}
                      className="p-0.5 rounded text-stone-400 hover:text-stone-700 cursor-pointer"
                      title="Ocultar sugerencia de este paso"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-stone-700 leading-relaxed">
                  {mentor.suggestionText}
                </p>

                <p className="text-[11px] text-stone-500 leading-snug">
                  {mentor.whyMatters}
                </p>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {mentor.actions.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      disabled={Boolean(aiBusyLabel)}
                      onClick={() => {
                        if (act.kind === 'chat' && act.chatText) {
                          void handleSubmit(act.chatText)
                        } else if (act.kind === 'drawer_catalog') {
                          onOpenDrawer('catalog')
                        } else if (act.kind === 'drawer_design') {
                          onOpenDrawer('design')
                        } else if (act.kind === 'drawer_publish') {
                          onOpenDrawer('publish')
                        } else if (act.kind === 'compare') {
                          onOpenCompare()
                        }
                      }}
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 transition cursor-pointer"
                    >
                      {act.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          })()}

          <div ref={messagesEndRef} />
        </div>

        {/* DirectGPT Contextual Selection + Reusable Action Pills + Recommendations + Input */}
        <div className="border-t border-stone-200 bg-stone-50/60 p-3 space-y-2.5">
          {/* Selected Target + Reusable Action Pills */}
          {(selectedLabel || reusableActions.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedLabel && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-900 text-white text-[11px] font-semibold">
                  <span>Seleccionado: {selectedLabel}</span>
                  <button
                    type="button"
                    onClick={() => onSelectElement(null)}
                    className="p-0.5 rounded hover:bg-white/20 transition cursor-pointer"
                    title="Volver a toda la página"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {reusableActions.map((act) => (
                <button
                  key={act}
                  type="button"
                  disabled={Boolean(aiBusyLabel)}
                  onClick={() => handleReuseActionPill(act)}
                  title={
                    selectedLabel
                      ? `Volver a aplicar "${act}" en ${selectedLabel}`
                      : `Volver a aplicar "${act}"`
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-stone-700 text-[11px] font-medium transition cursor-pointer"
                >
                  ↺ {act}
                </button>
              ))}
            </div>
          )}

          {/* Contextual Recommendation Chips */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                {selectedLabel ? `Ideas para ${selectedLabel}` : 'Sugerencias para probar'}
              </span>
              <button
                type="button"
                onClick={handleRefreshIdeas}
                disabled={isLoadingIdeas}
                className="text-[10px] font-semibold text-stone-500 hover:text-stone-900 flex items-center gap-1 transition cursor-pointer disabled:opacity-50"
              >
                {isLoadingIdeas ? (
                  <Loader2 className="w-2.5 h-2.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-2.5 h-2.5" />
                )}
                Otras ideas
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickChips.slice(0, 3).map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={Boolean(aiBusyLabel)}
                  onClick={() => handleSubmit(chip)}
                  className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 transition cursor-pointer disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* Chat Composer */}
          {!hasAIKey && (
            <button
              type="button"
              onClick={onOpenKeyModal}
              className="w-full py-1.5 px-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold flex items-center justify-center gap-1.5 hover:bg-amber-100 transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Activa tu llave de Gemini para empezar a conversar
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <MessageSquare className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void handleSubmit()
                  }
                }}
                disabled={Boolean(aiBusyLabel)}
                placeholder={
                  selectedLabel
                    ? `¿Qué cambiamos en ${selectedLabel}?`
                    : 'Ej: Cambia los tonos a verde suave y haz el título más claro...'
                }
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/15 focus:border-stone-500 disabled:bg-stone-100"
              />
            </div>

            <button
              type="button"
              disabled={!inputValue.trim() || Boolean(aiBusyLabel)}
              onClick={() => void handleSubmit()}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-35 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              title="Enviar"
            >
              {aiBusyLabel ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Aplicar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
