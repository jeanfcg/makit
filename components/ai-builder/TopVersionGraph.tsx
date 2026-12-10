'use client'

import React from 'react'
import { ActiveBranch, BranchSiteState, BusinessType, StepNumber } from './types'
import { RUBRO_TEMPLATES, STYLE_THEME_PRESETS } from './rubroConfig'
import { ArrowRight, Check, GitBranch, Sparkles, Star } from 'lucide-react'

interface TopVersionGraphProps {
  currentStep: StepNumber
  businessType: BusinessType | null
  activeBranch: ActiveBranch
  hasAlternativeBranch: boolean
  principalBranch: BranchSiteState
  alternativeBranch: BranchSiteState | null
  domainDisplay: string
  isPublished: boolean
  onSelectStep: (step: StepNumber) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onOpenAlternativeBranch: () => void
}

export const TopVersionGraph: React.FC<TopVersionGraphProps> = ({
  currentStep,
  businessType,
  activeBranch,
  hasAlternativeBranch,
  principalBranch,
  alternativeBranch,
  domainDisplay,
  isPublished,
  onSelectStep,
  onSwitchBranch,
  onOpenAlternativeBranch
}) => {
  const rubroLabel = businessType ? RUBRO_TEMPLATES[businessType].shortLabel : 'Sin elegir'
  const principalStyleLabel = STYLE_THEME_PRESETS[principalBranch.styleTheme].shortName
  const altStyleLabel = alternativeBranch
    ? STYLE_THEME_PRESETS[alternativeBranch.styleTheme].shortName
    : 'Nueva prueba'
  const itemCount =
    activeBranch === 'alternativa' && alternativeBranch
      ? alternativeBranch.items.length
      : principalBranch.items.length
  const itemPlural = businessType ? RUBRO_TEMPLATES[businessType].terms.itemPlural : 'ítems'

  const nodes: { step: StepNumber; label: string }[] = [
    { step: 1, label: `1. ${businessType ? rubroLabel : 'Negocio'}` },
    { step: 2, label: `2. Estilo (${principalStyleLabel})` },
    { step: 3, label: `3. Catálogo (${itemCount})` },
    { step: 4, label: '4. Edición Directa' },
    { step: 5, label: '5. Ramas' },
    { step: 6, label: '6. Comparar' },
    { step: 7, label: isPublished ? `7. En línea` : '7. Publicar' }
  ]

  return (
    <div
      data-gaze-zone="top"
      className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs transition-all duration-300"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-violet-600" />
          <h2 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight">
            Mapa de Versiones
          </h2>
          {principalBranch.businessName.trim() && (
            <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
              {principalBranch.businessName}
            </span>
          )}
        </div>

        {/* Helpful step hint without technical jargon */}
        <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
          {currentStep === 1 && <span>Elige tu rubro y datos base para crear tu punto de partida.</span>}
          {currentStep === 2 && <span>Cada estilo cambia colores y letra al instante sin perder tus datos.</span>}
          {currentStep === 3 && (
            <span>
              Guardado automático activo · {itemCount} {itemPlural} en tu catálogo.
            </span>
          )}
          {currentStep === 4 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
              <Sparkles className="w-3 h-3" /> Edición Directa · Deshacer y Rehacer disponibles
            </span>
          )}
          {currentStep === 5 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-800 border border-dashed border-orange-400 font-semibold">
              <GitBranch className="w-3 h-3 text-orange-600" />
              {hasAlternativeBranch ? 'Rama Naranja abierta sin riesgo' : 'Explora otro estilo sin perder tu trabajo'}
            </span>
          )}
          {currentStep === 6 && (
            <span className="text-slate-700 font-semibold">
              Compara tus datos reales en ambas ramas y elige tu favorita.
            </span>
          )}
          {currentStep === 7 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <Star className="w-3 h-3 fill-emerald-500 text-emerald-600" />
              {isPublished ? `Publicada en ${domainDisplay}` : 'Revisión final y publicación'}
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Version Nodes + Fork Visualization */}
      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {nodes.map((node, index) => {
            const isCurrent = currentStep === node.step
            const isDone = currentStep > node.step
            const isBranchOrigin = node.step === 2

            return (
              <React.Fragment key={node.step}>
                <button
                  type="button"
                  onClick={() => {
                    if (node.step === 2 && currentStep >= 3 && !hasAlternativeBranch) {
                      onSelectStep(2)
                    } else {
                      onSelectStep(node.step)
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
                    isCurrent
                      ? 'bg-violet-600 text-white shadow-xs ring-2 ring-violet-200'
                      : isDone
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-200/80'
                      : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200/70'
                  }`}
                >
                  {isDone && !isCurrent && <Check className="w-3 h-3 text-emerald-700 stroke-[3]" />}
                  {isCurrent && <span className="w-2 h-2 rounded-full bg-white" />}
                  {node.label}
                </button>

                {index < nodes.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}

                {isBranchOrigin && hasAlternativeBranch && (
                  <span className="hidden xl:inline-flex items-center text-[10px] font-bold text-orange-700 bg-orange-50 px-1.5 py-0.5 rounded border border-dashed border-orange-400">
                    <GitBranch className="w-3 h-3 mr-0.5" /> bifurcación
                  </span>
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Alternative Branch Strip (visible whenever created or on Step 5/6) */}
        {(hasAlternativeBranch || currentStep >= 5) && (
          <div className="mt-2.5 pl-14 sm:pl-24 flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1 text-xs font-bold text-orange-700">
              <span className="inline-block w-4 h-4 border-l-2 border-b-2 border-dashed border-orange-500 rounded-bl-md -mt-2" />
              <GitBranch className="w-3.5 h-3.5 text-orange-600" />
              <span>Rama Alternativa:</span>
            </div>

            {hasAlternativeBranch ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchBranch('principal')
                    if (currentStep < 5) onSelectStep(5)
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition ${
                    activeBranch === 'principal'
                      ? 'bg-violet-600 text-white border-violet-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Rama Principal ({principalStyleLabel})
                  {activeBranch === 'principal' && ' · Activa'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSwitchBranch('alternativa')
                    if (currentStep < 5) onSelectStep(5)
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border-2 border-dashed transition ${
                    activeBranch === 'alternativa'
                      ? 'bg-orange-500 text-white border-orange-700 shadow-xs'
                      : 'bg-orange-50 text-orange-900 border-orange-400 hover:bg-orange-100'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Rama Naranja ({altStyleLabel})
                  {activeBranch === 'alternativa' && ' · Activa'}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAlternativeBranch}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border-2 border-dashed border-orange-400 bg-orange-50 text-orange-800 hover:bg-orange-100 transition"
              >
                <GitBranch className="w-3.5 h-3.5 text-orange-600" />
                Probar otro estilo en rama nueva
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
