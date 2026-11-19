'use client'

import React, { useState } from 'react'
import { StepNumber, BusinessType, StyleTheme, ActiveBranch, Dish, DirectEditState } from './types'
import { DishIllustration } from './DishIllustration'
import {
  UtensilsCrossed,
  ShoppingBag,
  Briefcase,
  Check,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Upload,
  Globe,
  ShieldCheck,
  Undo2,
  Save,
  Palette,
  Maximize2,
  MousePointerClick,
  CheckCircle2,
  Star,
  RefreshCw,
  Sliders,
  Feather
} from 'lucide-react'

interface CenterWizardPanelProps {
  currentStep: StepNumber
  businessType: BusinessType | null
  styleTheme: StyleTheme
  activeBranch: ActiveBranch
  dishes: Dish[]
  selectedDomain: string
  isPublished: boolean
  directEditState: DirectEditState
  onSelectBusinessType: (type: BusinessType) => void
  onSelectStyleTheme: (theme: StyleTheme) => void
  onUpdateDish: (index: number, updatedDish: Partial<Dish>) => void
  onSetDishCount: (count: number) => void
  onSelectDomain: (domain: string) => void
  onPublishWeb: () => void
  onUndoDirectEdit: () => void
  onSaveDirectEdit: () => void
  onApplyAISuggestion: (suggestion: string) => void
  onSwitchBranch: (branch: ActiveBranch) => void
  onGoToStep: (step: StepNumber) => void
  onFinalPublish: () => void
}

export const CenterWizardPanel: React.FC<CenterWizardPanelProps> = ({
  currentStep,
  businessType,
  styleTheme,
  activeBranch,
  dishes,
  selectedDomain,
  isPublished,
  directEditState,
  onSelectBusinessType,
  onSelectStyleTheme,
  onUpdateDish,
  onSetDishCount,
  onSelectDomain,
  onPublishWeb,
  onUndoDirectEdit,
  onSaveDirectEdit,
  onApplyAISuggestion,
  onSwitchBranch,
  onGoToStep,
  onFinalPublish
}) => {
  const [activeDishIndex, setActiveDishIndex] = useState(0)

  // Stepper items matching pages 1-4
  const standardStepper = [
    { num: 1, label: '1. Objetivo' },
    { num: 2, label: '2. Estilo' },
    { num: 3, label: '3. Contenido' },
    { num: 4, label: '4. Publicar' }
  ]

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between h-full">
      <div className="space-y-6">
        {/* STEPPER PILLS (for Steps 1 to 4 and visual indicator for 5-7) */}
        {currentStep <= 4 ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            {standardStepper.map((step) => {
              const isActive = currentStep === step.num
              const isDone = currentStep > step.num

              return (
                <button
                  key={step.num}
                  onClick={() => onGoToStep(step.num as StepNumber)}
                  className={`px-3 py-1.5 rounded-full font-bold transition-all shrink-0 ${
                    isActive
                      ? 'bg-amber-400 text-slate-900 shadow-xs ring-2 ring-amber-200'
                      : isDone
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      : 'text-slate-400 bg-transparent'
                  }`}
                >
                  {isDone && <Check className="w-3 h-3 inline mr-1 text-slate-700" />}
                  {step.label}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
              ✓ Pasos 1 a 4 Completados
            </span>
            <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-800 font-bold">
              {currentStep === 5 && 'Paso 5: Edición Directa'}
              {currentStep === 6 && 'Paso 6: Rama Rústica'}
              {currentStep === 7 && 'Paso 7: Comparación Final'}
            </span>
          </div>
        )}

        {/* STEP 1: OBJETIVO */}
        {currentStep === 1 && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 1: ¿Qué tipo de página web necesitas?
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Elige una opción y la IA preparará la estructura ideal.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              {/* Card 1: Restaurante */}
              <button
                onClick={() => onSelectBusinessType('restaurante')}
                className={`flex flex-col items-center sm:items-start text-left p-4 rounded-2xl border-2 transition-all ${
                  businessType === 'restaurante'
                    ? 'border-amber-400 bg-amber-50/50 shadow-sm ring-2 ring-amber-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 mb-3 shadow-inner">
                  <UtensilsCrossed className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Restaurante</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Menú, reservas y ubicación. Ej: cevichería, café de barrio.
                </p>
              </button>

              {/* Card 2: Tienda Online */}
              <button
                onClick={() => onSelectBusinessType('tienda')}
                className={`flex flex-col items-center sm:items-start text-left p-4 rounded-2xl border-2 transition-all ${
                  businessType === 'tienda'
                    ? 'border-amber-400 bg-amber-50/50 shadow-sm ring-2 ring-amber-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white opacity-80'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-violet-100 flex items-center justify-center text-violet-700 mb-3 shadow-inner">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Tienda Online</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Catálogo, carrito y pagos. Ej: ropa, artesanías.
                </p>
              </button>

              {/* Card 3: Landing de Servicios */}
              <button
                onClick={() => onSelectBusinessType('servicios')}
                className={`flex flex-col items-center sm:items-start text-left p-4 rounded-2xl border-2 transition-all ${
                  businessType === 'servicios'
                    ? 'border-amber-400 bg-amber-50/50 shadow-sm ring-2 ring-amber-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white opacity-80'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 mb-3 shadow-inner">
                  <Briefcase className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Landing de Servicios</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Una página que convierte visitas en clientes. Ej: asesoría.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: ESTILO VISUAL */}
        {currentStep === 2 && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 2: Elige el estilo visual de tu restaurante
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                La IA aplicará colores y tipografía al instante.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              {/* Style 1: Moderno & Minimalista */}
              <button
                onClick={() => onSelectStyleTheme('moderno')}
                className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all relative ${
                  styleTheme === 'moderno'
                    ? 'border-violet-600 bg-violet-50/40 shadow-sm ring-2 ring-violet-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-full h-24 rounded-xl bg-violet-100/70 border border-violet-200 flex items-center justify-center relative mb-3">
                  <span className="text-3xl font-sans font-bold text-violet-700">Aa</span>
                  {styleTheme === 'moderno' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-800">Moderno & Minimalista</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Lila suave, mucho aire, tipografía sans limpia.
                </p>
              </button>

              {/* Style 2: Rústico */}
              <button
                onClick={() => onSelectStyleTheme('rustico')}
                className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all relative ${
                  styleTheme === 'rustico'
                    ? 'border-amber-600 bg-amber-50/40 shadow-sm ring-2 ring-amber-200'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-full h-24 rounded-xl bg-orange-100/70 border border-orange-200 flex items-center justify-center relative mb-3">
                  <span className="text-3xl font-serif font-bold text-amber-900">Aa</span>
                  {styleTheme === 'rustico' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-800">Rústico</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Tonos tierra, madera y letra serif cálida.
                </p>
              </button>

              {/* Style 3: Urbano */}
              <button
                onClick={() => onSelectStyleTheme('urbano')}
                className={`flex flex-col text-left p-4 rounded-2xl border-2 transition-all relative ${
                  styleTheme === 'urbano'
                    ? 'border-slate-900 bg-slate-50 shadow-sm ring-2 ring-slate-300'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="w-full h-24 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center relative mb-3">
                  <span className="text-3xl font-black italic text-yellow-400">AA</span>
                  {styleTheme === 'urbano' && (
                    <div className="absolute top-2 right-2 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-800">Urbano</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Contraste fuerte, letra display y energía de calle.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: CONTENIDO / CATÁLOGO */}
        {currentStep === 3 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 3: Añade tus platillos
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs font-semibold text-slate-600">
                  ¿Cuántos platillos mostrarás?
                </span>
                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-slate-50">
                  <button
                    onClick={() => onSetDishCount(Math.max(1, dishes.length - 1))}
                    className="px-2.5 py-1 text-slate-600 hover:bg-slate-200 font-bold text-xs"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 font-bold text-xs text-slate-800 bg-white">
                    {dishes.length}
                  </span>
                  <button
                    onClick={() => onSetDishCount(Math.min(8, dishes.length + 1))}
                    className="px-2.5 py-1 text-slate-600 hover:bg-slate-200 font-bold text-xs"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Dish selector tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {dishes.map((dish, idx) => (
                <button
                  key={dish.id}
                  onClick={() => setActiveDishIndex(idx)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition shrink-0 ${
                    activeDishIndex === idx
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Platillo {idx + 1}
                </button>
              ))}
            </div>

            {/* Active Dish Form Container */}
            {dishes[activeDishIndex] && (
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Platillo {activeDishIndex + 1} de {dishes.length}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    ✓ Autoguardado IA
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Inputs */}
                  <div className="sm:col-span-2 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Nombre
                      </label>
                      <input
                        type="text"
                        value={dishes[activeDishIndex].name}
                        onChange={(e) => onUpdateDish(activeDishIndex, { name: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                        placeholder="Ej: Lomo Saltado Tradicional"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Precio
                      </label>
                      <input
                        type="text"
                        value={dishes[activeDishIndex].price}
                        onChange={(e) => onUpdateDish(activeDishIndex, { price: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400"
                        placeholder="S/. 38.00"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Descripción
                      </label>
                      <textarea
                        rows={2}
                        value={dishes[activeDishIndex].description}
                        onChange={(e) => onUpdateDish(activeDishIndex, { description: e.target.value })}
                        className="w-full text-xs font-medium px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                        placeholder="Descripción apetitosa..."
                      />
                    </div>
                  </div>

                  {/* Photo Section */}
                  <div className="flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 bg-white text-center">
                    <span className="text-[11px] font-bold text-slate-600 mb-2">
                      Foto del platillo
                    </span>
                    <div className="w-16 h-16 mb-2">
                      <DishIllustration id={dishes[activeDishIndex].id} className="w-16 h-16" />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        // Cycle photo or simulate upload
                        const dishIds = ['lomo-saltado', 'ceviche', 'aji-gallina', 'causa-limena', 'suspiro-limeno']
                        const nextId = dishIds[(dishIds.indexOf(dishes[activeDishIndex].id) + 1) % dishIds.length]
                        onUpdateDish(activeDishIndex, { id: nextId })
                      }}
                      className="w-full py-1.5 px-2 bg-amber-300 hover:bg-amber-400 text-slate-900 font-bold text-[11px] rounded-lg transition flex items-center justify-center gap-1 shadow-xs"
                    >
                      <Upload className="w-3 h-3" />
                      Subir Foto
                    </button>
                    <span className="text-[10px] text-emerald-700 font-semibold mt-1 truncate">
                      ✓ {dishes[activeDishIndex].id}.jpg cargada
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 4: PUBLICACIÓN */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 4: Elige tu dirección web y publica
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Así te encontrarán tus clientes en internet.
              </p>
            </div>

            {/* Domains */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-slate-700">Tu dominio</span>

              {/* Domain 1: saborlimeno.pe */}
              <div
                onClick={() => onSelectDomain('saborlimeno.pe')}
                className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition ${
                  selectedDomain === 'saborlimeno.pe'
                    ? 'border-violet-600 bg-violet-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      selectedDomain === 'saborlimeno.pe'
                        ? 'border-violet-600 bg-violet-600'
                        : 'border-slate-400'
                    }`}
                  >
                    {selectedDomain === 'saborlimeno.pe' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-800">saborlimeno.pe</span>
                    <span className="text-xs text-slate-500 ml-2">· S/. 45 / año</span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200">
                  ✓ Disponible
                </span>
              </div>

              {/* Domain 2: saborlimeno.mak-it.app */}
              <div
                onClick={() => onSelectDomain('saborlimeno.mak-it.app')}
                className={`flex items-center justify-between p-3.5 rounded-xl border-2 cursor-pointer transition ${
                  selectedDomain === 'saborlimeno.mak-it.app'
                    ? 'border-violet-600 bg-violet-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      selectedDomain === 'saborlimeno.mak-it.app'
                        ? 'border-violet-600 bg-violet-600'
                        : 'border-slate-400'
                    }`}
                  >
                    {selectedDomain === 'saborlimeno.mak-it.app' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800">saborlimeno.mak-it.app</span>
                    <span className="text-xs text-slate-500 ml-2">· Gratis</span>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                  Subdominio
                </span>
              </div>
            </div>

            {/* AI Pre-launch Checklist */}
            <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-2">
              <h3 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Revisión de la IA antes de lanzar
              </h3>
              <ul className="text-xs space-y-1.5 text-emerald-800 font-medium">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span>5 platillos con foto, precio y descripción listos</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span>Se ve bien en celular, tablet y computadora</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span>Botón de reservas conectado a WhatsApp (+51 987 654 321)</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                  <span>Certificado de seguridad (candado 🔒) incluido</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* STEP 5: EDICIÓN DIRECTA / CURSOR */}
        {currentStep === 5 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 5: Toca tu web y cámbiala al instante
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Sin formularios ni textos largos. Señala cualquier parte y elige una sugerencia.
              </p>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-bold text-slate-700">Sugerencias de la IA</span>

              {/* Suggestion 1 */}
              <button
                onClick={() => onApplyAISuggestion('palette')}
                className="w-full p-3.5 text-left rounded-xl border border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/30 transition shadow-xs flex items-center justify-between group"
              >
                <div>
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-violet-600" />
                    Cambiar paleta de colores
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    3 combinaciones listas para tu marca
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-violet-600 transition" />
              </button>

              {/* Suggestion 2 */}
              <button
                onClick={() => onApplyAISuggestion('card-size')}
                className="w-full p-3.5 text-left rounded-xl border border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50/30 transition shadow-xs flex items-center justify-between group"
              >
                <div>
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
                    Ajustar tamaño de tarjetas
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Platillos más grandes y visibles
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition" />
              </button>

              {/* Suggestion 3 (Recommended) */}
              <button
                onClick={() => onApplyAISuggestion('hover-animation')}
                className="w-full p-3.5 text-left rounded-xl border-2 border-violet-400 bg-violet-50/60 hover:bg-violet-100/50 transition shadow-xs flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                    Generar animación de hover con IA
                  </h4>
                  <p className="text-[11px] text-violet-700 mt-0.5">
                    Las tarjetas se elevan suavemente al pasar el cursor
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-violet-600 text-white shadow-xs">
                  Recomendado
                </span>
              </button>
            </div>

            {/* Tip Card */}
            <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/80 flex items-start gap-2.5">
              <span className="text-base">💡</span>
              <p className="text-xs text-amber-900 leading-snug">
                <span className="font-bold">Tip de manipulación directa:</span> pasa el cursor sobre cualquier texto, foto o botón de tu web en el panel derecho para ver opciones de un solo clic.
              </p>
            </div>
          </div>
        )}

        {/* STEP 6: HISTORIAL RAMIFICADO / RAMA RÚSTICA */}
        {currentStep === 6 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 6: Vuelve atrás y prueba otro camino
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Regresaste a &quot;2. Estilo visual&quot; y abriste una rama. Tu versión moderna queda guardada intacta.
              </p>
            </div>

            {/* Branch Settings */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-amber-900">Ajustes de la rama naranja</span>

              <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/80 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">🪵</span>
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">Tonos madera</h4>
                    <p className="text-[11px] text-amber-800">nogal, terracota y crema cálido</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-700 bg-amber-200/80 px-2.5 py-0.5 rounded">
                  Aplicado
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/80 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">📦</span>
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">Texturas artesanales</h4>
                    <p className="text-[11px] text-amber-800">papel kraft y lino rústico</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-700 bg-amber-200/80 px-2.5 py-0.5 rounded">
                  Activo
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/80 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-base">✍️</span>
                  <div>
                    <h4 className="text-xs font-bold text-amber-950">Tipografía cálida</h4>
                    <p className="text-[11px] text-amber-800">serif clásica tipo pizarra tradicional</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-700 bg-amber-200/80 px-2.5 py-0.5 rounded">
                  Activo
                </span>
              </div>
            </div>

            {/* Zero risk reassurance */}
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs text-emerald-900 font-medium">
                <span className="font-bold">Sin riesgo:</span> nada de esta rama toca tu web publicada hasta que tú lo decidas.
              </p>
            </div>
          </div>
        )}

        {/* STEP 7: COMPARACIÓN Y ELECCIÓN FINAL */}
        {currentStep === 7 && (
          <div className="space-y-4 animate-fadeIn">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Paso 7: Compara y elige tu versión
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Mira ambas lado a lado y deja activa la que más te guste.
              </p>
            </div>

            {/* Side-by-side comparison selector cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Card 1: Moderna */}
              <button
                onClick={() => onSwitchBranch('principal')}
                className={`p-4 rounded-2xl border-2 text-left transition relative flex flex-col justify-between ${
                  activeBranch === 'principal'
                    ? 'border-violet-600 bg-violet-50/50 shadow-sm ring-2 ring-violet-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <h3 className="text-sm font-extrabold text-violet-700">Moderna</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-snug">
                    Lila y blanco<br />
                    Tarjetas redondeadas<br />
                    Look limpio y actual
                  </p>
                </div>
                <div className="mt-4 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${
                    activeBranch === 'principal' ? 'text-violet-700' : 'text-slate-500'
                  }`}>
                    <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                      activeBranch === 'principal' ? 'border-violet-600 bg-violet-600' : 'border-slate-400'
                    }`}>
                      {activeBranch === 'principal' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                    {activeBranch === 'principal' ? 'Activa' : 'Seleccionar'}
                  </span>
                </div>
              </button>

              {/* Card 2: Rústica Cálida */}
              <button
                onClick={() => onSwitchBranch('rustica')}
                className={`p-4 rounded-2xl border-2 text-left transition relative flex flex-col justify-between ${
                  activeBranch === 'rustica'
                    ? 'border-amber-500 bg-amber-50/70 shadow-sm ring-2 ring-amber-300'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="absolute -top-2.5 right-4 px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold shadow-xs">
                  Sugerida por la IA
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-amber-900">Rústica Cálida</h3>
                  <p className="text-xs text-amber-800 mt-1 leading-snug">
                    Madera y terracota<br />
                    Texturas artesanales<br />
                    Ambiente de casa
                  </p>
                </div>
                <div className="mt-4 pt-2 border-t border-amber-200 flex items-center justify-between">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${
                    activeBranch === 'rustica' ? 'text-amber-800' : 'text-slate-500'
                  }`}>
                    <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                      activeBranch === 'rustica' ? 'border-amber-600 bg-amber-600' : 'border-slate-400'
                    }`}>
                      {activeBranch === 'rustica' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </span>
                    {activeBranch === 'rustica' ? 'Activa' : 'Seleccionar'}
                  </span>
                </div>
              </button>
            </div>

            {/* AI Recommendation callout */}
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-start gap-2.5">
              <span className="text-base">🤖</span>
              <p className="text-xs text-emerald-900 font-semibold leading-relaxed">
                La IA sugiere Rústica: encaja mejor con cocina casera tradicional y tus fotos de platillos peruanos.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM ACTIONS BAR */}
      <div className="pt-6 mt-6 border-t border-slate-100 flex items-center justify-between">
        {/* Left Action */}
        {currentStep === 1 && <div />}
        {currentStep === 2 && (
          <button
            onClick={() => onGoToStep(1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Anterior
          </button>
        )}
        {currentStep === 3 && (
          <button
            onClick={() => onGoToStep(2)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Anterior
          </button>
        )}
        {currentStep === 4 && (
          <button
            onClick={() => onGoToStep(3)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Anterior
          </button>
        )}
        {currentStep === 5 && (
          <button
            onClick={onUndoDirectEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Deshacer
          </button>
        )}
        {currentStep === 6 && (
          <button
            onClick={() => {
              onSwitchBranch('principal')
              onGoToStep(5)
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Volver a Moderna
          </button>
        )}
        {currentStep === 7 && (
          <button
            onClick={() => onSwitchBranch(activeBranch === 'principal' ? 'rustica' : 'principal')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-bold text-xs transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {activeBranch === 'principal' ? 'Ver Rústica' : 'Ver Moderna'}
          </button>
        )}

        {/* Right Action */}
        {currentStep === 1 && (
          <button
            disabled={!businessType}
            onClick={() => onGoToStep(2)}
            className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs shadow-xs transition ${
              businessType
                ? 'bg-amber-400 hover:bg-amber-500 text-slate-900 cursor-pointer'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            Siguiente
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {currentStep === 2 && (
          <button
            onClick={() => onGoToStep(3)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs shadow-xs transition"
          >
            Siguiente
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {currentStep === 3 && (
          <button
            onClick={() => onGoToStep(4)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-bold text-xs shadow-xs transition"
          >
            Generar mi Menú
            <Sparkles className="w-4 h-4" />
          </button>
        )}

        {currentStep === 4 && (
          <button
            onClick={onPublishWeb}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
          >
            🚀 Publicar mi web
          </button>
        )}

        {currentStep === 5 && (
          <button
            onClick={onSaveDirectEdit}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
          >
            <Check className="w-4 h-4" />
            Guardar cambios
          </button>
        )}

        {currentStep === 6 && (
          <button
            onClick={() => {
              onGoToStep(7)
            }}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition"
          >
            📁 Guardar rama
          </button>
        )}

        {currentStep === 7 && (
          <button
            onClick={onFinalPublish}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition"
          >
            🚀 Publicar esta versión
          </button>
        )}
      </div>
    </div>
  )
}
