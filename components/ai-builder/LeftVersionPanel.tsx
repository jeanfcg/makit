'use client'

import React from 'react'
import { ActiveBranch, BranchSiteState, BusinessType, StepNumber } from './types'
import { RUBRO_TEMPLATES, STYLE_THEME_PRESETS } from './rubroConfig'
import { CheckCircle2, GitBranch, Layers, ShieldCheck, Sparkles } from 'lucide-react'

interface LeftVersionPanelProps {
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

export const LeftVersionPanel: React.FC<LeftVersionPanelProps> = ({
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
  const tpl = businessType ? RUBRO_TEMPLATES[businessType] : null
  const principalStyle = STYLE_THEME_PRESETS[principalBranch.styleTheme].shortName
  const altStyle = alternativeBranch
    ? STYLE_THEME_PRESETS[alternativeBranch.styleTheme].shortName
    : 'Sin crear'
  const activeItems =
    activeBranch === 'alternativa' && alternativeBranch
      ? alternativeBranch.items
      : principalBranch.items
  const featuredCount = activeItems.filter((i) => i.isFeatured).length

  const stepsList: {
    num: StepNumber
    title: string
    subtitle: string
    canFork?: boolean
  }[] = [
    {
      num: 1,
      title: '1. Negocio y Datos',
      subtitle: tpl
        ? `${tpl.shortLabel} · ${principalBranch.businessName || 'Sin nombre'}`
        : 'Elige tu rubro y datos'
    },
    {
      num: 2,
      title: '2. Estilo Visual',
      subtitle:
        activeBranch === 'alternativa' && alternativeBranch
          ? `${principalStyle} (Principal) / ${altStyle} (Naranja)`
          : `${principalStyle}`,
      canFork: true
    },
    {
      num: 3,
      title: '3. Catálogo y Precios',
      subtitle: `${activeItems.length} ${tpl ? tpl.terms.itemPlural : 'ítems'}${
        featuredCount > 0 ? ` · ${featuredCount} dest.` : ''
      }`
    },
    {
      num: 4,
      title: '4. Edición Directa',
      subtitle: 'Toca y edita en vivo con el cursor'
    },
    {
      num: 5,
      title: '5. Ramas Alternativas',
      subtitle: hasAlternativeBranch ? `Rama Naranja: ${altStyle}` : 'Explora estilos sin riesgo'
    },
    {
      num: 6,
      title: '6. Comparar y Elegir',
      subtitle: 'Vista lado a lado con datos reales'
    },
    {
      num: 7,
      title: '7. Revisar y Publicar',
      subtitle: isPublished ? `En línea: ${domainDisplay}` : domainDisplay
    }
  ]

  return (
    <aside
      data-gaze-zone="left"
      className="w-full bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 flex flex-col justify-between shadow-xs h-full"
    >
      <div className="space-y-4">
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
              Auto-guardado
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Vuelve a cualquier paso o prueba otro estilo en una rama separada sin perder tu avance.
          </p>
        </div>

        {/* Active Branch Indicator */}
        <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold gap-2">
            <span className="text-slate-600 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-slate-500" /> Rama activa:
            </span>
            {activeBranch === 'principal' ? (
              <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-violet-100 text-violet-800 border border-violet-300">
                Principal ({principalStyle})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-orange-500 text-white border border-dashed border-orange-200 shadow-xs">
                <GitBranch className="w-3 h-3" />
                Naranja ({altStyle})
              </span>
            )}
          </div>

          {hasAlternativeBranch && (
            <div className="pt-2 border-t border-slate-200 flex gap-1.5">
              <button
                type="button"
                onClick={() => onSwitchBranch('principal')}
                className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded-lg transition text-center ${
                  activeBranch === 'principal'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Principal
              </button>
              <button
                type="button"
                onClick={() => onSwitchBranch('alternativa')}
                className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded-lg border-2 border-dashed transition text-center flex items-center justify-center gap-1 ${
                  activeBranch === 'alternativa'
                    ? 'bg-orange-500 text-white border-orange-700 shadow-xs'
                    : 'bg-orange-50 text-orange-800 border-orange-400 hover:bg-orange-100'
                }`}
              >
                <GitBranch className="w-3 h-3" />
                Naranja
              </button>
            </div>
          )}
        </div>

        {/* Version Timeline Nodes (1 to 7) */}
        <div className="space-y-2 relative before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
          {stepsList.map((stepItem) => {
            const isActive = currentStep === stepItem.num
            const isPassed = currentStep > stepItem.num

            return (
              <div key={stepItem.num} className="relative pl-8">
                {/* Node dot */}
                <button
                  type="button"
                  onClick={() => onSelectStep(stepItem.num)}
                  aria-label={stepItem.title}
                  className={`absolute left-1.5 top-2.5 -translate-x-1/2 w-4 h-4 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                    isActive
                      ? 'bg-violet-600 ring-4 ring-violet-100 scale-110'
                      : isPassed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-300'
                  }`}
                >
                  {isPassed && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                  {isActive && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                </button>

                {/* Node card */}
                <div
                  onClick={() => onSelectStep(stepItem.num)}
                  className={`group p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                    isActive
                      ? 'bg-violet-50/80 border-violet-300 shadow-xs'
                      : 'bg-white border-slate-200/80 hover:border-violet-200 hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-bold ${
                        isActive ? 'text-violet-900' : 'text-slate-700'
                      }`}
                    >
                      {stepItem.title}
                    </span>
                    {isActive ? (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-600 text-white shrink-0">
                        Aquí
                      </span>
                    ) : isPassed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">{stepItem.subtitle}</p>

                  {/* Branch action on Step 2 node */}
                  {stepItem.canFork && currentStep >= 2 && (
                    <div className="mt-2 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenAlternativeBranch()
                        }}
                        className="w-full text-[11px] text-orange-800 font-bold hover:text-orange-950 flex items-center justify-center gap-1.5 bg-orange-50 px-2 py-1 rounded-lg border border-dashed border-orange-400 hover:bg-orange-100 transition"
                      >
                        <GitBranch className="w-3 h-3 text-orange-600 shrink-0" />
                        <span>
                          {hasAlternativeBranch
                            ? 'Ir a Rama Naranja'
                            : 'Probar otro estilo en rama nueva'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Alternative Branch Card with triple visual redundancy (orange + fork icon + dashed border) */}
        {hasAlternativeBranch && alternativeBranch && (
          <div className="p-3 rounded-xl border-2 border-dashed border-orange-500 bg-orange-50/90 shadow-xs space-y-1.5 animate-fadeIn">
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                Rama Naranja: {altStyle}
              </span>
              <span className="text-[10px] font-bold bg-orange-200 text-orange-950 px-1.5 py-0.5 rounded border border-orange-300">
                {activeBranch === 'alternativa' ? 'Activa' : 'Guardada'}
              </span>
            </div>
            <p className="text-[11px] text-orange-900 leading-snug">
              Clon seguro de tus datos reales. Puedes probar colores y textos sin tocar tu Rama Principal.
            </p>
            <div className="flex items-center gap-1.5 pt-0.5 text-[11px] font-semibold text-emerald-800">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{alternativeBranch.items.length} ítems preservados intactos</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="pt-4 mt-4 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-violet-500" />
            Historial Seguro
          </span>
          <span className="text-[11px] text-slate-400">Sin código</span>
        </div>
      </div>
    </aside>
  )
}
