'use client'

import React, { useState } from 'react'
import {
  getBackupGeminiKeys,
  getEnvGeminiKey,
  getGeminiApiKey,
  saveBackupGeminiKeys,
  saveGeminiApiKey,
  testGeminiConnection
} from '@/lib/geminiService'
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  X
} from 'lucide-react'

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
  const [backupKeys, setBackupKeys] = useState<string[]>(() => getBackupGeminiKeys())
  const [newBackupInput, setNewBackupInput] = useState('')
  const [isTesting, setIsTesting] = useState(false)
  const [isTestingBackup, setIsTestingBackup] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null)

  if (!isOpen) return null

  const maskKey = (k: string) => {
    const clean = k.trim()
    if (clean.length <= 12) return '••••••••'
    return `${clean.slice(0, 6)}••••${clean.slice(-4)}`
  }

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = keyInput.trim()

    if (!trimmed) {
      saveGeminiApiKey('')
      if (backupKeys.length > 0) {
        setStatusMsg({
          ok: true,
          text: 'Clave principal eliminada. Seguirá usando tus claves de respaldo.'
        })
      } else {
        setStatusMsg({ ok: false, text: 'Clave borrada del navegador.' })
      }
      onSaved()
      return
    }

    setIsTesting(true)
    setStatusMsg(null)
    const result = await testGeminiConnection(trimmed)
    setIsTesting(false)

    if (result.ok) {
      saveGeminiApiKey(trimmed, { keepCachedModel: true })
      setStatusMsg({
        ok: true,
        text: `Conectado correctamente${result.model ? ` (${result.model})` : ''}.`
      })
      onSaved()
      if (backupKeys.length === 0) {
        setTimeout(() => {
          onClose()
        }, 700)
      }
    } else {
      saveGeminiApiKey(trimmed)
      onSaved()
      setStatusMsg({
        ok: false,
        text: result.error || 'No se pudo conectar con esa clave.'
      })
    }
  }

  const handleAddBackupKey = async () => {
    const candidate = newBackupInput.trim()
    if (!candidate) return
    if (candidate === keyInput.trim() || backupKeys.includes(candidate)) {
      setStatusMsg({ ok: false, text: 'Esa clave ya está registrada.' })
      return
    }

    setIsTestingBackup(true)
    setStatusMsg(null)
    const result = await testGeminiConnection(candidate)
    setIsTestingBackup(false)

    if (!result.ok) {
      setStatusMsg({
        ok: false,
        text: result.error || 'La clave de respaldo no pasó la prueba de conexión.'
      })
      return
    }

    const updated = [...backupKeys, candidate]
    setBackupKeys(updated)
    saveBackupGeminiKeys(updated)
    setNewBackupInput('')
    setStatusMsg({
      ok: true,
      text: `Respaldo #${updated.length} verificado y guardado (${result.model || 'activo'}).`
    })
    onSaved()
  }

  const handleRemoveBackupKey = (idx: number) => {
    const updated = backupKeys.filter((_, i) => i !== idx)
    setBackupKeys(updated)
    saveBackupGeminiKeys(updated)
    onSaved()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold">Claves de conexión y respaldo</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/15 transition cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <p className="text-xs text-stone-600 leading-relaxed">
            Si un modelo llega a su límite diario, Makit cambia automáticamente a otro modelo disponible y, si agregas claves de respaldo de <strong>otros proyectos de Google Cloud</strong>, salta sin interrupciones.
          </p>

          <form onSubmit={handleSaveAndTest} className="space-y-3">
            {envKey ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Configurada por entorno (.env.local):</strong> ya hay una clave principal activa.
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-stone-800">
                  Clave principal (Google AI Studio)
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-stone-900/15">
                  <span className="px-3 py-2 bg-stone-50 border-r border-stone-200 text-stone-500">
                    <KeyRound className="w-4 h-4" />
                  </span>
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full px-3 py-2 text-xs font-mono text-stone-800 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-stone-500">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    Guardado local en tu navegador
                  </span>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-stone-900 font-semibold hover:underline"
                  >
                    Crear en proyecto nuevo <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {!envKey && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isTesting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {isTesting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Probando...
                    </>
                  ) : (
                    'Probar y guardar principal'
                  )}
                </button>
              </div>
            )}
          </form>

          {/* Backup keys section */}
          <div className="pt-3 border-t border-stone-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800">
                Claves de respaldo ({backupKeys.length})
              </span>
              <span className="text-[10px] text-stone-500">
                Crea cada una en un proyecto distinto
              </span>
            </div>

            {backupKeys.length > 0 && (
              <div className="space-y-1.5">
                {backupKeys.map((bk, idx) => (
                  <div
                    key={`${bk}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-stone-50 border border-stone-200 text-xs"
                  >
                    <span className="font-mono text-stone-700">
                      Respaldo #{idx + 1}: {maskKey(bk)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBackupKey(idx)}
                      className="text-stone-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Quitar respaldo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="password"
                value={newBackupInput}
                onChange={(e) => setNewBackupInput(e.target.value)}
                placeholder="Pegar API Key de respaldo (AIzaSy...)"
                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900/15"
              />
              <button
                type="button"
                disabled={!newBackupInput.trim() || isTestingBackup}
                onClick={handleAddBackupKey}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-40 text-stone-800 text-xs font-semibold cursor-pointer shrink-0"
              >
                {isTestingBackup ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Agregar
              </button>
            </div>
          </div>

          {statusMsg && (
            <div
              className={`p-2.5 rounded-xl text-xs font-medium border ${
                statusMsg.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
