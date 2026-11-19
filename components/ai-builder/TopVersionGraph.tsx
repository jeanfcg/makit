'use client'

import React from 'react'
import { StepNumber, ActiveBranch } from './types'
import { Check, ArrowRight, CornerDownRight, Star, Undo2 } from 'lucide-react'

interface TopVersionGraphProps {
  currentStep: StepNumber
  activeBranch: ActiveBranch
  onSelectStep: (step: StepNumber) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onReturnToBranchPoint?: () => void
}

export const TopVersionGraph: React.FC<TopVersionGraphProps> = ({
  currentStep,
  activeBranch,
  onSelectStep,
  onSwitchBranch,
  onReturnToBranchPoint
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs transition-all duration-300">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-violet-600 animate-pulse" />
          <h2 className="text-base font-bold text-slate-800 tracking-tight">Historial de versiones</h2>
        </div>

        {/* Dynamic description or badge depending on step */}
        <div className="text-xs text-slate-500 font-medium">
          {currentStep === 1 && (
            <span>Tu primera decisión crea la primera versión. Podrás volver aquí cuando quieras.</span>
          )}
          {currentStep === 2 && (
            <span>Cambia de estilo las veces que quieras. Cada prueba queda guardada.</span>
          )}
          {currentStep === 3 && (
            <span>Cada cambio se guarda solo. Prueba ideas nuevas sin miedo a perder nada.</span>
          )}
          {currentStep === 4 && (
            <span>Esta versión se publicará. Puedes volver a cualquier punto incluso después de lanzar.</span>
          )}
          {currentStep === 5 && (
            <div className="flex items-center gap-2">
              <span className="hidden md:inline text-slate-400">Cada clic se guarda como un nodo.</span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Guardado automático
              </span>
            </div>
          )}
          {currentStep === 6 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Estás en la rama naranja
            </span>
          )}
          {currentStep === 7 && (
            <span className="text-slate-600 font-semibold">
              Un clic en cualquier rama para alternar. Ninguna se pierde.
            </span>
          )}
        </div>
      </div>

      {/* GRAPH RENDERING BASED ON CURRENT STEP */}
      <div className="overflow-x-auto pb-1">
        {/* STEP 1 GRAPH */}
        {currentStep === 1 && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => onSelectStep(1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-600 text-white font-medium text-xs shadow-xs hover:bg-violet-700 transition"
            >
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              1. Tipo de Web
            </button>
            <span className="text-xs font-semibold text-violet-700 bg-violet-50 px-3 py-1 rounded-full border border-violet-100">
              Punto de partida · activo
            </span>
          </div>
        )}

        {/* STEP 2 GRAPH */}
        {currentStep === 2 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => onSelectStep(1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200 hover:bg-emerald-200 transition"
            >
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              1. Restaurante
            </button>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            <button
              onClick={() => onSelectStep(2)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-600 text-white font-semibold text-xs shadow-xs"
            >
              <span className="w-2 h-2 rounded-full bg-white" />
              2. Estilo
            </button>
            <span className="text-xs font-semibold text-violet-700 ml-2">Versión activa</span>
          </div>
        )}

        {/* STEP 3 GRAPH */}
        {currentStep === 3 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectStep(1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200"
              >
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                1. Tipo: Restaurante
              </button>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <button
                onClick={() => onSelectStep(2)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200"
              >
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                2. Estilo: Moderno
              </button>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              <button
                onClick={() => onSelectStep(3)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-600 text-white font-semibold text-xs shadow-xs"
              >
                <span className="w-2 h-2 rounded-full bg-white" />
                3. Menú: 5 Platillos
              </button>
              <span className="text-xs font-semibold text-violet-700 ml-1">Rama A · activa</span>
            </div>
            {/* Branch B preview hint */}
            <div className="flex items-center gap-2 pl-36 pt-1">
              <CornerDownRight className="w-4 h-4 text-slate-400" />
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-dashed border-violet-300 text-violet-700 text-xs bg-violet-50/60 font-medium">
                Rama B - Prueba: Estilo Rústico
              </div>
              <button
                onClick={() => {
                  onSwitchBranch('rustica')
                  onSelectStep(6)
                }}
                className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold bg-blue-50 px-2.5 py-1 rounded-lg hover:bg-blue-100 border border-blue-200 transition"
              >
                <Undo2 className="w-3 h-3" />
                Volver a este punto
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 GRAPH */}
        {currentStep === 4 && (
          <div className="flex items-center gap-2">
            <button onClick={() => onSelectStep(1)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 1. Restaurante
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(2)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 2. Moderno
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(3)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 3. Menú: 5 Platillos
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(4)} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-600 text-white font-semibold text-xs shadow-xs">
              <span className="w-2 h-2 rounded-full bg-white" /> 4. Publicar
            </button>
          </div>
        )}

        {/* STEP 5 GRAPH */}
        {currentStep === 5 && (
          <div className="flex items-center gap-2">
            <button onClick={() => onSelectStep(1)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 1. Restaurante
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(2)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 2. Moderno
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(3)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 3. Menú: 5 Platillos
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(4)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-200">
              <Check className="w-3 h-3 text-emerald-700" /> 4. Publicado
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <button onClick={() => onSelectStep(5)} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-600 text-white font-bold text-xs shadow-md border-2 border-emerald-400">
              <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" /> 5. Edición Directa
            </button>
          </div>
        )}

        {/* STEP 6 GRAPH (BRANCHING ALTERNATIVE) */}
        {currentStep === 6 && (
          <div className="space-y-3">
            {/* Top row with muted primary branch */}
            <div className="flex items-center gap-2">
              <button onClick={() => onSelectStep(1)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs">
                <Check className="w-3 h-3 text-emerald-700" /> 1. Restaurante
              </button>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <button
                onClick={() => onSelectStep(2)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border-2 border-slate-800 bg-white text-slate-800 font-bold text-xs"
              >
                <Undo2 className="w-3.5 h-3.5" /> 2. Estilo visual
              </button>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-400 text-xs font-medium">3. Menú: 5 Platillos</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-400 text-xs font-medium">4. Publicado</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-400 text-xs font-medium">5. Edición Directa · Moderna</span>
            </div>
            {/* Lower branch orange card */}
            <div className="flex items-center gap-3 pl-28">
              <div className="flex items-center text-xs font-semibold text-amber-700">
                <span className="border-l-2 border-dashed border-amber-400 h-6 -mt-6 mr-2" />
                nueva rama ➔
              </div>
              <div className="bg-amber-500 text-white px-5 py-2.5 rounded-xl shadow-xs border border-amber-600 flex flex-col">
                <span className="font-bold text-xs flex items-center gap-1.5">
                  📁 Rama Alternativa: Estilo Rústico Cálido
                </span>
                <span className="text-[11px] text-amber-100">
                  Probando cambios · la versión moderna sigue a salvo
                </span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 7 GRAPH (CONVERGENCE & COMPARISON) */}
        {currentStep === 7 && (
          <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs">
                <Check className="w-3 h-3 text-emerald-700" /> 1. Restaurante
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs">
                <Check className="w-3 h-3 text-emerald-700" /> 2. Estilo visual
              </span>
            </div>

            {/* Split branches converging */}
            <div className="flex flex-col gap-2 my-1 pl-4 md:pl-0 border-l-2 md:border-l-0 border-slate-300">
              <button
                onClick={() => onSwitchBranch('principal')}
                className={`text-left px-3.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                  activeBranch === 'principal'
                    ? 'border-violet-600 bg-violet-50 text-violet-800 font-semibold shadow-xs'
                    : 'border-violet-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                📁 Rama Principal: Moderna · 3 ➔ 4 ➔ 5 guardados
              </button>
              <button
                onClick={() => onSwitchBranch('rustica')}
                className={`text-left px-3.5 py-1.5 rounded-lg border text-xs font-medium transition ${
                  activeBranch === 'rustica'
                    ? 'border-amber-500 bg-amber-500 text-white font-bold shadow-xs'
                    : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                📁 Rama Naranja: Estilo Rústico {activeBranch === 'rustica' && '· ✓ activa'}
              </button>
            </div>

            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 hidden md:block" />

            {/* Converged Winner */}
            <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white font-bold text-xs shadow-md">
              <Star className="w-3.5 h-3.5 fill-yellow-300 text-yellow-300" />
              6. Versión elegida
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
