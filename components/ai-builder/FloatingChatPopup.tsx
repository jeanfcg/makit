'use client'

import React from 'react'
import { BranchSiteState, ChatMessage, SelectedElementKey, WorkspaceTab } from './types'
import { FreeHandsControls, MiniChatPanel } from './MiniChatPanel'
import { MessageCircle, Mic, MicOff, Minimize2, Volume2, VolumeX } from 'lucide-react'

interface FloatingChatPopupProps {
  isOpen: boolean
  onToggleOpen: () => void
  site: BranchSiteState
  messages: ChatMessage[]
  selectedElement: SelectedElementKey | null
  isPublished: boolean
  branchCount: number
  hasAIKey: boolean
  aiBusyLabel: string | null
  aiError: string | null
  focusChatTick: number
  freeHands: FreeHandsControls
  onSetAIError: (msg: string | null) => void
  onOpenKeyModal: () => void
  onSendChatMessage: (text: string) => Promise<boolean>
  onSelectElement: (el: SelectedElementKey | null) => void
  onSelectVersion: (versionId: string) => void
  onOpenDrawer: (tab: Exclude<WorkspaceTab, 'chat'>) => void
  onOpenCompare: () => void
  onShowToast: (msg: string) => void
}

/**
 * Unmistakable expandable/collapsible right-side Chat & Voice Pop-Up.
 * Keeps the central live preview unobstructed while giving immediate access to chat and voice.
 */
export const FloatingChatPopup: React.FC<FloatingChatPopupProps> = ({
  isOpen,
  onToggleOpen,
  site,
  messages,
  selectedElement,
  isPublished,
  branchCount,
  hasAIKey,
  aiBusyLabel,
  aiError,
  focusChatTick,
  freeHands,
  onSetAIError,
  onOpenKeyModal,
  onSendChatMessage,
  onSelectElement,
  onSelectVersion,
  onOpenDrawer,
  onOpenCompare,
  onShowToast
}) => {
  if (!isOpen) {
    return (
      <div
        data-gaze-zone="center"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 animate-fadeIn"
      >
        {freeHands.isSupported && (
          <button
            type="button"
            onClick={freeHands.onToggle}
            className={`h-11 px-3.5 rounded-full shadow-xl border inline-flex items-center gap-2 text-xs font-bold transition cursor-pointer ${
              freeHands.isActive
                ? 'bg-emerald-600 border-emerald-500 text-white animate-pulse'
                : 'bg-white border-stone-200 text-stone-800 hover:bg-stone-50'
            }`}
            title={
              freeHands.isActive
                ? 'Micrófono encendido (Manos Libres) · Clic para pausar tu voz'
                : 'Encender micrófono para dictar comandos (Manos Libres)'
            }
          >
            {freeHands.isActive ? (
              <Mic className="w-4 h-4 shrink-0" />
            ) : (
              <MicOff className="w-4 h-4 shrink-0 text-stone-500" />
            )}
            <span>{freeHands.isActive ? 'Escuchando...' : 'Manos libres'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={
            freeHands.status === 'speaking'
              ? freeHands.onStopSpeaking
              : freeHands.onToggleSpeakFeedback
          }
          className={`h-11 px-3 rounded-full shadow-xl border inline-flex items-center gap-1.5 text-[11px] font-bold transition cursor-pointer ${
            freeHands.status === 'speaking'
              ? 'bg-amber-500 border-amber-400 text-stone-950 animate-pulse'
              : freeHands.speakFeedback
              ? 'bg-white border-stone-200 text-stone-800 hover:bg-stone-50'
              : 'bg-stone-100 border-stone-200 text-stone-500 hover:text-stone-800'
          }`}
          title={
            freeHands.status === 'speaking'
              ? 'La asistente IA está hablando · Clic para callar ahora'
              : freeHands.speakFeedback
              ? 'Audio de la IA encendido · Clic para silenciar las respuestas habladas'
              : 'Audio de la IA silenciado · Clic para que la IA hable'
          }
        >
          {freeHands.speakFeedback ? (
            <Volume2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <VolumeX className="w-4 h-4 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {freeHands.status === 'speaking'
              ? 'Callar IA'
              : freeHands.speakFeedback
              ? 'Audio IA'
              : 'IA muda'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-2.5 pl-4 pr-5 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white shadow-2xl border border-stone-700 transition cursor-pointer"
        >
          <span className="relative flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-emerald-400" />
            <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5 animate-ping opacity-75" />
            <span className="w-2 h-2 rounded-full bg-emerald-400 absolute -top-0.5 -right-0.5" />
          </span>
          <div className="text-left">
            <span className="block text-xs font-bold leading-tight">
              {freeHands.status === 'speaking'
                ? 'Hablando contigo...'
                : freeHands.isActive
                ? 'Chat y Voz activos'
                : 'Chat de diseño'}
            </span>
            <span className="block text-[10px] text-stone-300 leading-tight">
              {freeHands.liveTranscript
                ? `"${freeHands.liveTranscript.slice(0, 26)}..."`
                : 'Abrir asistente y voz'}
            </span>
          </div>
          {messages.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
              {messages.length}
            </span>
          )}
        </button>
      </div>
    )
  }

  return (
    <div
      data-gaze-zone="center"
      className="fixed bottom-4 right-4 z-40 w-[400px] max-w-[calc(100vw-1.5rem)] h-[650px] max-h-[calc(100vh-4.5rem)] rounded-2xl border border-stone-300 bg-white shadow-2xl flex flex-col overflow-hidden animate-fadeIn"
    >
      {/* Distinct Pop-up Chat Header */}
      <div className="px-4 py-3 bg-stone-900 text-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            {freeHands.status === 'speaking' ? (
              <Volume2 className="w-4 h-4 text-emerald-300 animate-pulse" />
            ) : (
              <MessageCircle className="w-4 h-4 text-emerald-300" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold tracking-tight">Chat de diseño</h3>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            </div>
            <p className="text-[10px] text-stone-300 truncate">
              {freeHands.status === 'speaking'
                ? 'Explicando en voz alta...'
                : freeHands.isActive
                ? 'Escuchando comandos por voz (3s pausa)'
                : 'Pide cambios escritos o con voz'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-stone-200 hover:text-white text-[11px] font-medium transition cursor-pointer shrink-0"
          title="Ocultar ventana de chat"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Ocultar</span>
        </button>
      </div>

      {/* Error banner inside chat popup if needed */}
      {aiError && (
        <div className="mx-3 mt-2.5 p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-medium flex items-start justify-between gap-2 shrink-0">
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

      {/* Full Conversational + Voice + Mentor UI inside popup */}
      <div className="flex-1 min-h-0 p-3 flex flex-col">
        <MiniChatPanel
          site={site}
          messages={messages}
          selectedElement={selectedElement}
          isPublished={isPublished}
          branchCount={branchCount}
          hasAIKey={hasAIKey}
          aiBusyLabel={aiBusyLabel}
          focusChatTick={focusChatTick}
          freeHands={freeHands}
          onOpenKeyModal={onOpenKeyModal}
          onSendChatMessage={onSendChatMessage}
          onSelectElement={onSelectElement}
          onSelectVersion={onSelectVersion}
          onOpenDrawer={onOpenDrawer}
          onOpenCompare={onOpenCompare}
          onShowToast={onShowToast}
          onSetAIError={onSetAIError}
        />
      </div>
    </div>
  )
}
