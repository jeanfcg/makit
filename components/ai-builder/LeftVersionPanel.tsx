'use client'

import React from 'react'
import { StepNumber, ActiveBranch } from './types'
import { GitBranch, CheckCircle2, Clock, Sparkles, AlertCircle, CornerDownRight, ArrowLeftRight, Layers, ShieldCheck } from 'lucide-react'

interface LeftVersionPanelProps {
  currentStep: StepNumber
  activeBranch: ActiveBranch
  onSelectStep: (step: StepNumber) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onOpenRusticBranch: () => void
}

export const LeftVersionPanel: React.FC<LeftVersionPanelProps> = ({
  currentStep,
  activeBranch,
  onSelectStep,
  onSwitchBranch,
  onOpenRusticBranch
}) => {
  const stepsList = [
    {
      num: 1 as StepNumber,
      title: '1. Tipo de Web',
      subtitle: 'Restaurante seleccionado',
      state: currentStep >= 1 ? 'completed' : 'pending'
    },
    {
      num: 2 as StepNumber,
      title: '2. Estilo Visual',
      subtitle: activeBranch === 'rustica' ? 'Rústico Cálido (Rama)' : 'Moderno & Minimalista',
      state: currentStep >= 2 ? 'completed' : 'pending',
      canBranch: true
    },
    {
      num: 3 as StepNumber,
      title: '3. Contenido',
      subtitle: '5 platillos peruanos',
      state: currentStep >= 3 ? 'completed' : 'pending'
    },
    {
      num: 4 as StepNumber,
      title: '4. Publicar',
      subtitle: 'saborlimeno.pe',
      state: currentStep >= 4 ? 'completed' : 'pending'
    },
    {
      num: 5 as StepNumber,
      title: '5. Edición Directa',
      subtitle: 'Manipulación con cursor',
      state: currentStep >= 5 ? 'completed' : 'pending'
    }
  ]

  return (
    <aside className="w-full bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shadow-xs h-full">
      <div className="space-y-5">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-violet-100 rounded-lg text-violet-700">
                <GitBranch className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-slate-800 tracking-tight">Árbol de Versiones</h2>
            </div>
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              En Vivo
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Cada decisión crea un nodo. Haz clic en pasos anteriores para volver o bifurcar sin perder nada.
          </p>
        </div>

        {/* Branch Status Box */}
        <div className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-500" /> Rama Activa:
            </span>
            {activeBranch === 'principal' ? (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-violet-100 text-violet-800 border border-violet-200">
                Principal (Moderna)
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-500 text-white shadow-xs">
                Naranja (Rústica)
              </span>
            )}
          </div>

          {/* Quick toggle between branches if step >= 6 */}
          {currentStep >= 6 && (
            <div className="pt-2 border-t border-slate-200 flex gap-2">
              <button
                onClick={() => onSwitchBranch('principal')}
                className={`flex-1 py-1 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                  activeBranch === 'principal'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Ver Moderna
              </button>
              <button
                onClick={() => onSwitchBranch('rustica')}
                className={`flex-1 py-1 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                  activeBranch === 'rustica'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
                }`}
              >
                Ver Rústica
              </button>
            </div>
          )}
        </div>

        {/* Version Timeline Nodes */}
        <div className="space-y-2.5 relative before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
          {stepsList.map((stepItem) => {
            const isActive = currentStep === stepItem.num
            const isPassed = currentStep > stepItem.num
            const isClickable = true

            return (
              <div key={stepItem.num} className="relative pl-8">
                {/* Node icon / indicator on the line */}
                <div
                  onClick={() => onSelectStep(stepItem.num)}
                  className={`absolute left-1.5 top-2.5 -translate-x-1/2 w-4 h-4 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    isActive
                      ? 'bg-violet-600 ring-4 ring-violet-100 scale-110'
                      : isPassed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-300'
                  }`}
                >
                  {isPassed && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                  {isActive && <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />}
                </div>

                {/* Node card */}
                <div
                  onClick={() => onSelectStep(stepItem.num)}
                  className={`group p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                    isActive
                      ? 'bg-violet-50/80 border-violet-300 shadow-xs'
                      : 'bg-white border-slate-200/70 hover:border-violet-200 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${isActive ? 'text-violet-900' : 'text-slate-700'}`}>
                      {stepItem.title}
                    </span>
                    {isActive ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-600 text-white">
                        Activo
                      </span>
                    ) : isPassed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{stepItem.subtitle}</p>

                  {/* Branch button inside step 2 when in advanced steps */}
                  {stepItem.num === 2 && currentStep >= 2 && currentStep !== 6 && (
                    <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenRusticBranch()
                        }}
                        className="text-[11px] text-amber-700 font-semibold hover:text-amber-800 flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 hover:bg-amber-100 transition"
                      >
                        <CornerDownRight className="w-3 h-3 text-amber-600" />
                        Bifurcar Rama Rústica
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Orange Alternative Branch Card (highlighted when on step 6 or 7) */}
        {(currentStep === 6 || currentStep === 7 || activeBranch === 'rustica') && (
          <div className="p-3 rounded-xl border-2 border-amber-400 bg-amber-50/90 shadow-xs space-y-1.5 animate-fadeIn">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Rama Naranja: Estilo Rústico
              </span>
              <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">
                Borrador
              </span>
            </div>
            <p className="text-[11px] text-amber-800 leading-snug">
              Prueba de colores tierra y tipografía cálida. La versión moderna sigue 100% guardada a salvo.
            </p>
            <div className="flex items-center gap-2 pt-1 text-[11px] font-medium text-amber-700">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              5 platillos preservados
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="pt-4 mt-4 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-violet-500" />
            IA Version Tracker
          </span>
          <span className="text-[11px] text-slate-400">Sin prompts técnicos</span>
        </div>
      </div>
    </aside>
  )
}
