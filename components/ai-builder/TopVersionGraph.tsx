'use client'

import React from 'react'
import { ActiveBranch, BranchSiteState, BusinessType, StepNumber } from './types'
import { RUBRO_TEMPLATES, STYLE_THEME_PRESETS } from './rubroConfig'
import {
  ArrowRight,
  Check,
  Columns2,
  GitBranch,
  MousePointerClick,
  Sparkles,
  Star
} from 'lucide-react'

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
    { step: 1, label: `1. ${businessType ? rubroLabel : 'Tu Negocio'}` },
    { step: 2, label: `2. Catálogo (${itemCount})` },
    { step: 3, label: '3. Diseño y Edición' },
    { step: 4, label: '4. Comparar' },
    { step: 5, label: isPublished ? '5. En línea' : '5. Publicar' }
  ]

  return (
    <div
      data-gaze-zone="top"
      className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3.5 sm:px-5 sm:py-4 shadow-xs transition-all duration-300"
    >
      {/* Top Row: Tree title + Business badge + Context hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="p-1.5 bg-violet-100 rounded-lg text-violet-700">
            <GitBranch className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-extrabold text-slate-800 tracking-tight">
            Árbol de Versiones
          </h2>
          {principalBranch.businessName.trim() && (
            <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
              {principalBranch.businessName}
            </span>
          )}
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              activeBranch === 'alternativa'
                ? 'bg-orange-500 text-white border-orange-600'
                : 'bg-violet-50 text-violet-800 border-violet-200'
            }`}
          >
            {activeBranch === 'alternativa'
              ? `Rama Alternativa (${altStyleLabel})`
              : `Rama Principal (${principalStyleLabel})`}
          </span>
        </div>

        {/* Helpful step hint */}
        <div className="text-xs font-medium text-slate-500 flex items-center gap-2">
          {currentStep === 1 && (
            <span>Cuéntame lo básico de tu negocio y la IA armará tu punto de partida.</span>
          )}
          {currentStep === 2 && (
            <span>
              {itemCount} {itemPlural} listos · sube fotos o deja que la IA redacte por ti.
            </span>
          )}
          {currentStep === 3 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-semibold">
              <MousePointerClick className="w-3.5 h-3.5" />
              Haz clic en cualquier parte de tu web a la derecha para editar con IA
            </span>
          )}
          {currentStep === 4 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-800 border border-orange-300 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-orange-600" />
              Compara tus versiones con datos reales y quédate con la mejor
            </span>
          )}
          {currentStep === 5 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <Star className="w-3.5 h-3.5 fill-emerald-500 text-emerald-600" />
              {isPublished ? `Publicada en ${domainDisplay}` : 'Revisión final y publicación'}
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Version Trunk + Tree Fork */}
      <div className="overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5 min-w-max">
          {nodes.map((node, index) => {
            const isCurrent = currentStep === node.step
            const isDone = currentStep > node.step
            const isForkOrigin = node.step === 3

            return (
              <React.Fragment key={node.step}>
                <button
                  type="button"
                  onClick={() => onSelectStep(node.step)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    isCurrent
                      ? activeBranch === 'alternativa'
                        ? 'bg-orange-500 text-white shadow-xs ring-2 ring-orange-200'
                        : 'bg-violet-600 text-white shadow-xs ring-2 ring-violet-200'
                      : isDone
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-200/80'
                      : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200/70'
                  }`}
                >
                  {isDone && !isCurrent && (
                    <Check className="w-3.5 h-3.5 text-emerald-700 stroke-[3]" />
                  )}
                  {isCurrent && <span className="w-2 h-2 rounded-full bg-white" />}
                  {node.label}
                </button>

                {index < nodes.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                )}

                {isForkOrigin && hasAlternativeBranch && (
                  <span className="hidden xl:inline-flex items-center text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full border border-dashed border-orange-400">
                    <GitBranch className="w-3 h-3 mr-1" /> rama paralela
                  </span>
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Visual Tree Branch Strip (Always visible once a business type is chosen or from step 2+) */}
        {(businessType !== null || currentStep >= 2 || hasAlternativeBranch) && (
          <div className="mt-2.5 pl-10 sm:pl-28 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-orange-800">
              <span className="inline-block w-5 h-4 border-l-2 border-b-2 border-dashed border-orange-400 rounded-bl-md -mt-2" />
              <GitBranch className="w-3.5 h-3.5 text-orange-600" />
              <span>Versiones:</span>
            </div>

            <button
              type="button"
              onClick={() => onSwitchBranch('principal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                activeBranch === 'principal'
                  ? 'bg-violet-600 text-white border-violet-700 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Principal ({principalStyleLabel})
              {activeBranch === 'principal' && ' · Activa'}
            </button>

            {hasAlternativeBranch ? (
              <>
                <button
                  type="button"
                  onClick={() => onSwitchBranch('alternativa')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border-2 border-dashed transition cursor-pointer ${
                    activeBranch === 'alternativa'
                      ? 'bg-orange-500 text-white border-orange-700 shadow-xs'
                      : 'bg-orange-50 text-orange-900 border-orange-400 hover:bg-orange-100'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Alternativa ({altStyleLabel})
                  {activeBranch === 'alternativa' && ' · Activa'}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectStep(4)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    currentStep === 4
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  Comparar lado a lado
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAlternativeBranch}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border-2 border-dashed border-orange-400 bg-orange-50 text-orange-800 hover:bg-orange-100 transition cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5 text-orange-600" />
                + Probar otro diseño sin perder este
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
