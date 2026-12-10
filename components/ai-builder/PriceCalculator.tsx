'use client'

import React, { useState } from 'react'
import { formatPEN, roundSuggestedPrice } from './utils'
import { Calculator, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'

interface PriceCalculatorProps {
  onApplyPrice: (suggestedPrice: number) => void
}

export const PriceCalculator: React.FC<PriceCalculatorProps> = ({ onApplyPrice }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [materialCost, setMaterialCost] = useState<string>('15')
  const [laborCost, setLaborCost] = useState<string>('8')
  const [marginPct, setMarginPct] = useState<number>(35)

  const materials = Math.max(0, parseFloat(materialCost) || 0)
  const labor = Math.max(0, parseFloat(laborCost) || 0)
  const totalCost = materials + labor
  const rawPrice = totalCost * (1 + marginPct / 100)
  const suggestedPrice = roundSuggestedPrice(rawPrice)
  const estimatedProfit = Math.max(0, suggestedPrice - totalCost)

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-amber-100/50 transition cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-950">
          <Calculator className="w-3.5 h-3.5 text-amber-700" />
          Calculadora rápida de precio sugerido
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-amber-700" />
        ) : (
          <ChevronDown className="w-4 h-4 text-amber-700" />
        )}
      </button>

      {isOpen && (
        <div className="px-3 pb-3 pt-1 border-t border-amber-200/80 space-y-2.5 bg-white/70 animate-fadeIn">
          <p className="text-[11px] text-slate-600">
            Suma tus materiales y tu mano de obra, elige cuánto quieres ganar y redondeamos el precio listo para cobrar.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Costo materiales
              </label>
              <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                <span className="px-2 py-1.5 text-[11px] font-bold text-slate-500 bg-slate-50 border-r border-slate-200">
                  S/.
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={materialCost}
                  onChange={(e) => setMaterialCost(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Mano de obra
              </label>
              <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                <span className="px-2 py-1.5 text-[11px] font-bold text-slate-500 bg-slate-50 border-r border-slate-200">
                  S/.
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={laborCost}
                  onChange={(e) => setLaborCost(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Margin percentage */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
              <span>Porcentaje de ganancia</span>
              <span className="text-amber-800">{marginPct}%</span>
            </div>
            <div className="flex items-center gap-1.5">
              {[25, 35, 50, 70].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setMarginPct(pct)}
                  className={`flex-1 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                    marginPct === pct
                      ? 'bg-amber-500 text-white border-amber-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  +{pct}%
                </button>
              ))}
            </div>
          </div>

          {/* Result & Apply */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-amber-200/70">
            <div>
              <div className="text-[11px] text-slate-500">
                Costo: {formatPEN(totalCost)} · Ganancia: <strong className="text-emerald-700">{formatPEN(estimatedProfit)}</strong>
              </div>
              <div className="text-xs font-extrabold text-slate-900">
                Sugerido redondeado: <span className="text-violet-700">{formatPEN(suggestedPrice)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onApplyPrice(suggestedPrice)}
              disabled={suggestedPrice <= 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-slate-950 font-bold text-[11px] shadow-2xs transition cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Aplicar precio
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
