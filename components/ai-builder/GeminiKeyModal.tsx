'use client'

import React, { useState } from 'react'
import {
  getEnvGeminiKey,
  getGeminiApiKey,
  saveGeminiApiKey,
  testGeminiConnection
} from '@/lib/geminiService'
import { CheckCircle2, ExternalLink, KeyRound, Loader2, ShieldCheck, Sparkles, X } from 'lucide-react'

interface GeminiKeyModalProps {
  isOpen: boolean
  onClose: () => void
  onSaved: () => void
}

export const GeminiKeyModal: React.FC<GeminiKeyModalProps> = ({
  isOpen,
  onClose,
  onSaved
}) => {
  const envKey = getEnvGeminiKey()
  const [keyInput, setKeyInput] = useState<string>(() => getGeminiApiKey())
  const [isTesting, setIsTesting] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  if (!isOpen) return null

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = keyInput.trim()
    if (!trimmed) {
      saveGeminiApiKey('')
      setStatusMsg({ ok: false, text: 'Clave borrada del navegador.' })
      onSaved()
      return
    }

    setIsTesting(true)
    setStatusMsg(null)
    const result = await testGeminiConnection(trimmed)
    setIsTesting(false)

    if (result.ok) {
      saveGeminiApiKey(trimmed)
      setStatusMsg({
        ok: true,
        text: `¡Conectado con Gemini${result.model ? ` (${result.model})` : ''} correctamente!`
      })
      onSaved()
      setTimeout(() => {
        onClose()
      }, 700)
    } else {
      setStatusMsg({ ok: false, text: result.error || 'No se pudo conectar.' })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-violet-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <h3 className="text-sm font-extrabold">Conectar IA de Google Gemini</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-violet-700 transition cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveAndTest} className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Makit usa <strong>Google Gemini</strong> de forma guiada e invisible: puedes conversar en el chat con tus palabras, elegir ideas recomendadas o hacer clic en partes de tu web y la IA moldea el diseño en vivo.
          </p>

          {envKey ? (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong>Configurada por entorno (.env.local):</strong> ya hay una clave activa cargada automáticamente.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                API Key de Gemini (Google AI Studio)
              </label>
              <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-violet-500">
                <span className="px-3 py-2.5 bg-slate-50 border-r border-slate-200 text-slate-500">
                  <KeyRound className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full px-3 py-2.5 text-xs font-mono text-slate-800 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Se guarda solo en este navegador
                </span>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-violet-700 font-bold hover:underline"
                >
                  Obtener clave gratis <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {statusMsg && (
            <div
              className={`p-2.5 rounded-xl text-xs font-semibold border ${
                statusMsg.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cerrar
            </button>
            {!envKey && (
              <button
                type="submit"
                disabled={isTesting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Probando...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> Conectar y probar
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
