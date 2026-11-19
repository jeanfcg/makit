'use client'

import React, { useState } from 'react'
import { StepNumber, BusinessType, StyleTheme, ActiveBranch, Dish, DirectEditState } from './types'
import { DishIllustration } from './DishIllustration'
import {
  Lock,
  Sparkles,
  Smartphone,
  Monitor,
  MousePointer2,
  ExternalLink,
  MessageCircle,
  Check,
  Star,
  Maximize2,
  Palette,
  Wand2
} from 'lucide-react'

interface RightLivePreviewProps {
  currentStep: StepNumber
  businessType: BusinessType | null
  styleTheme: StyleTheme
  activeBranch: ActiveBranch
  dishes: Dish[]
  selectedDomain: string
  isPublished: boolean
  directEditState: DirectEditState
  onDirectEditUpdate: (updates: Partial<DirectEditState>) => void
  onCycleAITitle: () => void
  onToggleHighlightDish: (dishId: string) => void
  onSwitchBranch: (branch: ActiveBranch) => void
}

export const RightLivePreview: React.FC<RightLivePreviewProps> = ({
  currentStep,
  businessType,
  styleTheme,
  activeBranch,
  dishes,
  selectedDomain,
  isPublished,
  directEditState,
  onDirectEditUpdate,
  onCycleAITitle,
  onToggleHighlightDish,
  onSwitchBranch
}) => {
  const [deviceView, setDeviceView] = useState<'desktop' | 'mobile'>('desktop')
  const [hoveredElement, setHoveredElement] = useState<'title' | 'button' | 'dish' | null>(null)
  const [activeDishEditId, setActiveDishEditId] = useState<string | null>(null)
  const [viewModeStep7, setViewModeStep7] = useState<'single' | 'split'>('single')

  // Derive active styling
  // In step 6, always rustic. In step 7, depends on activeBranch. In step 2, depends on styleTheme.
  const isRustic =
    currentStep === 6 ||
    (currentStep === 7 && activeBranch === 'rustica') ||
    (currentStep === 2 && styleTheme === 'rustico')

  const isUrban = currentStep === 2 && styleTheme === 'urbano'

  // Header Title
  const previewTitle =
    currentStep === 4 ? 'Previsualización final' :
    currentStep === 7 ? 'Versión final consolidada' :
    'Previsualización en vivo'

  // URL Display
  const currentUrl =
    currentStep === 1
      ? 'tu-negocio.pe'
      : currentStep === 2 || currentStep === 3
      ? 'mirestaurante.pe'
      : currentStep === 6
      ? `${selectedDomain} · borrador rústico`
      : selectedDomain

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-xs flex flex-col justify-between h-full">
      {/* PREVIEW TOP BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-800">{previewTitle}</h2>
          {/* Device viewport switch */}
          <div className="hidden sm:flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs">
            <button
              onClick={() => setDeviceView('desktop')}
              className={`p-1 rounded ${deviceView === 'desktop' ? 'bg-white shadow-xs text-slate-800' : 'text-slate-500'}`}
              title="Vista de Computadora"
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setDeviceView('mobile')}
              className={`p-1 rounded ${deviceView === 'mobile' ? 'bg-white shadow-xs text-slate-800' : 'text-slate-500'}`}
              title="Vista Móvil"
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Status Badge */}
        <div>
          {currentStep === 1 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              <span className="w-2 h-2 rounded-full border border-slate-400" />
              En espera
            </span>
          )}
          {currentStep === 2 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Aplicando estilo...
            </span>
          )}
          {currentStep === 3 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Construyendo...
            </span>
          )}
          {currentStep === 4 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Lista para lanzar
            </span>
          )}
          {currentStep === 5 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Editando en directo
            </span>
          )}
          {currentStep === 6 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Rama Rústica · en tiempo real
            </span>
          )}
          {currentStep === 7 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Lista para lanzar
            </span>
          )}
        </div>
      </div>

      {/* SIMULATED BROWSER WINDOW */}
      <div
        className={`mx-auto w-full transition-all duration-300 rounded-2xl border-2 overflow-hidden shadow-sm flex flex-col bg-slate-50 ${
          deviceView === 'mobile' ? 'max-w-xs ring-8 ring-slate-800' : 'w-full'
        } ${isRustic ? 'border-amber-700/30' : 'border-slate-200'}`}
      >
        {/* Browser Top Navigation Bar */}
        <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-2 shrink-0">
          {/* 3 browser dots */}
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-rose-400" />
            <div className="w-3 h-3 rounded-full bg-amber-400" />
            <div className="w-3 h-3 rounded-full bg-emerald-400" />
          </div>

          {/* URL Pill */}
          <div className="flex-1 max-w-xs mx-auto flex items-center justify-center gap-1.5 px-3 py-1 bg-white rounded-full border border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs truncate">
            <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
            <span className="truncate">{currentUrl}</span>
          </div>

          <div className="w-8" />
        </div>

        {/* BROWSER CONTENT CANVAS */}
        <div className="min-h-[460px] max-h-[580px] overflow-y-auto flex flex-col justify-between bg-white">
          {/* STEP 1: WAITING STATE */}
          {currentStep === 1 && !businessType && (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[380px]">
              <div className="w-full max-w-sm border-2 border-dashed border-slate-300 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 bg-slate-50/50">
                <Sparkles className="w-8 h-8 text-amber-500 animate-bounce" />
                <p className="text-sm font-bold text-slate-700 max-w-xs">
                  Selecciona una categoría para ver la magia de la IA
                </p>
                <span className="text-xs text-slate-400">
                  La estructura se armará automáticamente
                </span>
              </div>
            </div>
          )}

          {/* BASE RESTAURANT SITE PREVIEW (Steps 1 selected, 2, 3, 4, 5, 6, 7) */}
          {(currentStep > 1 || (currentStep === 1 && businessType === 'restaurante')) && (
            <div
              className={`flex-1 transition-all duration-300 flex flex-col ${
                isRustic
                  ? 'font-serif bg-[#fdfbf7]'
                  : isUrban
                  ? 'font-sans bg-slate-950 text-white'
                  : 'font-sans bg-white'
              }`}
            >
              {/* Site Header / Navbar */}
              <div
                className={`px-5 py-3 border-b flex items-center justify-between transition-colors ${
                  isRustic
                    ? 'bg-[#9a3412] text-amber-50 border-amber-900'
                    : isUrban
                    ? 'bg-slate-900 border-slate-800 text-white'
                    : 'bg-white border-slate-100 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`font-black text-sm tracking-wide ${
                      isRustic
                        ? 'text-amber-100 font-serif'
                        : isUrban
                        ? 'text-yellow-400 font-black italic tracking-widest'
                        : 'text-violet-700 font-sans'
                    }`}
                  >
                    {currentStep === 2 && !businessType ? 'TU RESTAURANTE' : 'SABOR LIMEÑO'}
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-3 text-xs font-semibold opacity-90">
                  <span>Inicio</span>
                  <span>Menú</span>
                  <span>Reservas</span>
                  <span>Contacto</span>
                </div>
              </div>

              {/* HERO BANNER SECTION */}
              <div
                className={`px-5 py-6 sm:py-8 text-center transition-all ${
                  isRustic
                    ? 'bg-gradient-to-b from-[#9a3412] to-[#7c2d12] text-amber-50 shadow-inner'
                    : isUrban
                    ? 'bg-slate-900 text-white border-b border-slate-800'
                    : 'bg-violet-50/70 border-b border-violet-100 text-slate-900'
                }`}
              >
                {/* HERO TITLE (Interactive in Step 5!) */}
                <div
                  onMouseEnter={() => currentStep === 5 && setHoveredElement('title')}
                  onMouseLeave={() => currentStep === 5 && setHoveredElement(null)}
                  className={`relative inline-block px-3 py-1 rounded-xl transition-all ${
                    currentStep === 5 ? 'cursor-pointer hover:ring-2 hover:ring-blue-500 hover:bg-blue-50/50' : ''
                  }`}
                >
                  {/* Floating Context Toolbar in Step 5 */}
                  {currentStep === 5 && hoveredElement === 'title' && (
                    <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg shadow-xl flex items-center gap-2.5 z-20 whitespace-nowrap animate-fadeIn">
                      <span className="bg-blue-600 px-1.5 py-0.5 rounded text-[10px]">Título</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDirectEditUpdate({
                            heroSubtitle: 'La sazón de antaño con toque gourmet de hoy'
                          })
                        }}
                        className="hover:text-amber-300 flex items-center gap-1"
                      >
                        <Palette className="w-3 h-3" /> Cambiar Color
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDirectEditUpdate({
                            cardSize: directEditState.cardSize === 'large' ? 'normal' : 'large'
                          })
                        }}
                        className="hover:text-amber-300 flex items-center gap-1"
                      >
                        <Maximize2 className="w-3 h-3" /> Agrandar
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onCycleAITitle()
                        }}
                        className="text-amber-300 hover:text-amber-200 flex items-center gap-1"
                      >
                        <Wand2 className="w-3 h-3" /> Variación IA
                      </button>
                    </div>
                  )}

                  <h1
                    className={`font-black tracking-tight ${
                      directEditState.cardSize === 'large' ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                    } ${
                      isRustic
                        ? 'font-serif text-amber-50 drop-shadow-xs'
                        : isUrban
                        ? 'font-sans italic uppercase text-yellow-400'
                        : 'font-sans text-slate-900'
                    }`}
                  >
                    {currentStep === 2
                      ? 'Título principal de tu restaurante'
                      : isRustic
                      ? 'Cocina peruana, sabor de casa'
                      : directEditState.heroTitle}
                  </h1>

                  {/* Cursor Indicator in Step 5 */}
                  {currentStep === 5 && hoveredElement === 'title' && (
                    <div className="absolute -bottom-3 -right-2 text-blue-600 animate-bounce">
                      <MousePointer2 className="w-5 h-5 fill-blue-500" />
                    </div>
                  )}
                </div>

                {/* Subtitle if available */}
                {directEditState.heroSubtitle && currentStep >= 3 && (
                  <p
                    className={`text-xs mt-1 max-w-md mx-auto ${
                      isRustic ? 'text-amber-200/90' : isUrban ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {directEditState.heroSubtitle}
                  </p>
                )}

                {/* HERO CTA BUTTON */}
                <div
                  onMouseEnter={() => currentStep === 5 && setHoveredElement('button')}
                  onMouseLeave={() => currentStep === 5 && setHoveredElement(null)}
                  className="relative inline-block mt-3"
                >
                  {/* Floating Context Toolbar on Button in Step 5 */}
                  {currentStep === 5 && hoveredElement === 'button' && (
                    <div className="absolute -top-9 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[11px] font-bold px-3 py-1 rounded-lg shadow-xl flex items-center gap-2 z-20 whitespace-nowrap animate-fadeIn">
                      <span className="bg-blue-600 px-1 py-0.2 rounded text-[10px]">Botón</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDirectEditUpdate({
                            buttonBgColor: directEditState.buttonBgColor === '#22c55e' ? '#8b5cf6' : '#22c55e'
                          })
                        }}
                        className="hover:text-emerald-400 flex items-center gap-1"
                      >
                        <Palette className="w-3 h-3" /> Color
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onDirectEditUpdate({
                            buttonText: directEditState.buttonText === 'Pedir por WhatsApp' ? 'Reservar mesa' : 'Pedir por WhatsApp'
                          })
                        }}
                        className="text-amber-300 hover:text-amber-200 flex items-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" /> WhatsApp
                      </button>
                    </div>
                  )}

                  <button
                    style={{
                      backgroundColor:
                        isRustic
                          ? '#d97706'
                          : isUrban
                          ? '#eab308'
                          : directEditState.buttonBgColor || '#8b5cf6',
                      color: isUrban ? '#0f172a' : '#ffffff'
                    }}
                    className={`px-5 py-2 rounded-full font-bold text-xs shadow-sm transition hover:scale-105 ${
                      isUrban ? 'uppercase tracking-wider font-black' : ''
                    }`}
                  >
                    {currentStep === 2 ? 'Botón principal' : directEditState.buttonText}
                  </button>
                </div>
              </div>

              {/* MENU SECTION */}
              <div className="p-4 sm:p-5 flex-1">
                <div className="flex items-center justify-between mb-3">
                  <h3
                    className={`font-bold text-sm ${
                      isRustic
                        ? 'text-amber-950 font-serif'
                        : isUrban
                        ? 'text-yellow-400 font-sans uppercase tracking-wider'
                        : 'text-slate-800 font-sans'
                    }`}
                  >
                    {currentStep === 2 ? 'Sección de menú' : 'Nuestros Menús'}
                  </h3>
                  {currentStep >= 4 && (
                    <span className="text-[11px] font-semibold text-slate-400">
                      5 especialidades peruanas
                    </span>
                  )}
                </div>

                {/* STEP 2: Empty placeholder dish cards */}
                {currentStep === 2 && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-6 rounded-2xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-400 font-medium flex items-center justify-center bg-slate-50/50 min-h-[120px]">
                      Tarjeta de platillo
                    </div>
                    <div className="p-6 rounded-2xl border-2 border-dashed border-slate-200 text-center text-xs text-slate-400 font-medium flex items-center justify-center bg-slate-50/50 min-h-[120px]">
                      Tarjeta de platillo
                    </div>
                  </div>
                )}

                {/* STEP 3: Dish 1 filled + placeholder for dishes 2-5 */}
                {currentStep === 3 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Dish 1 card filled */}
                    <div className="p-3.5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-2">
                      <div className="w-full h-28 rounded-xl overflow-hidden bg-amber-50 flex items-center justify-center">
                        <DishIllustration id={dishes[0]?.id || 'lomo-saltado'} className="w-20 h-20" />
                      </div>
                      <div className="flex items-start justify-between gap-1">
                        <h4 className="text-xs font-bold text-slate-800 leading-tight">
                          {dishes[0]?.name || 'Lomo Saltado Tradicional'}
                        </h4>
                        <span className="text-xs font-bold text-violet-700 whitespace-nowrap">
                          {dishes[0]?.price || 'S/. 38.00'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {dishes[0]?.description}
                      </p>
                    </div>

                    {/* Placeholder for remaining dishes */}
                    <div className="p-4 rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/40 text-center flex flex-col items-center justify-center gap-2">
                      <Sparkles className="w-6 h-6 text-violet-600" />
                      <p className="text-xs font-bold text-violet-800 max-w-[150px]">
                        Platillos 2 a 5 se diagramarán aquí ✨
                      </p>
                    </div>
                  </div>
                )}

                {/* STEPS 4, 5, 6, 7: Full 5 Dish Cards */}
                {currentStep >= 4 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                    {dishes.map((dish) => {
                      const isHovered = hoveredElement === 'dish' && activeDishEditId === dish.id

                      return (
                        <div
                          key={dish.id}
                          onMouseEnter={() => {
                            if (currentStep === 5) {
                              setHoveredElement('dish')
                              setActiveDishEditId(dish.id)
                            }
                          }}
                          onMouseLeave={() => {
                            if (currentStep === 5) {
                              setHoveredElement(null)
                              setActiveDishEditId(null)
                            }
                          }}
                          className={`relative p-2 rounded-xl transition-all duration-200 flex flex-col justify-between ${
                            directEditState.cardElevation ? 'hover:-translate-y-1.5 shadow-md' : 'shadow-2xs'
                          } ${
                            isRustic
                              ? 'bg-amber-50/70 border-2 border-amber-300/80 text-amber-950 font-serif'
                              : isUrban
                              ? 'bg-slate-900 border border-slate-700 text-white font-sans'
                              : 'bg-white border border-slate-200 text-slate-800 font-sans'
                          } ${
                            currentStep === 5 ? 'cursor-pointer hover:ring-2 hover:ring-blue-500' : ''
                          }`}
                        >
                          {/* Floating Context Toolbar on Dish in Step 5 */}
                          {currentStep === 5 && isHovered && (
                            <div className="absolute -top-11 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xl flex items-center gap-2 z-20 whitespace-nowrap animate-fadeIn">
                              <span className="bg-blue-600 px-1 rounded">Platillo</span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onToggleHighlightDish(dish.id)
                                }}
                                className="text-yellow-300 hover:text-yellow-200 flex items-center gap-1"
                              >
                                <Star className="w-2.5 h-2.5 fill-yellow-300" /> Destacar
                              </button>
                            </div>
                          )}

                          {/* Image / Illustration */}
                          <div className="w-full h-16 rounded-lg overflow-hidden flex items-center justify-center mb-1.5">
                            <DishIllustration id={dish.id} className="w-14 h-14" />
                          </div>

                          {/* Name & Price */}
                          <div className="text-center">
                            <h4 className="text-[11px] font-extrabold leading-tight line-clamp-1">
                              {dish.name.split(' ')[0]}
                            </h4>
                            <span
                              className={`text-[11px] font-black ${
                                isRustic ? 'text-amber-800' : isUrban ? 'text-yellow-400' : 'text-violet-700'
                              }`}
                            >
                              {dish.price}
                            </span>
                          </div>

                          {/* Highlight Star badge if highlighted */}
                          {dish.isFeatured && (
                            <span className="absolute top-1 right-1 w-4 h-4 bg-amber-400 rounded-full flex items-center justify-center text-slate-950 shadow-xs">
                              ★
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DYNAMIC BOTTOM BANNERS ACCORDING TO SCREENSHOTS */}

          {/* Step 2 Bottom Note */}
          {currentStep === 2 && (
            <div className="p-3 bg-violet-50/80 border-t border-violet-100 text-center">
              <span className="text-[11px] font-semibold text-violet-700">
                Paleta lila + Noto Sans aplicadas a toda la estructura
              </span>
            </div>
          )}

          {/* Step 3 Bottom Note */}
          {currentStep === 3 && (
            <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
              <span className="text-[11px] font-medium text-slate-600">
                La IA acomoda foto, precio y texto mientras escribes
              </span>
            </div>
          )}

          {/* Step 4: Online confirmation banner */}
          {currentStep === 4 && (
            <div className="p-3.5 space-y-2">
              <div className="p-3.5 rounded-xl border-2 border-emerald-400 bg-emerald-50 text-center shadow-xs animate-fadeIn">
                <span className="text-base block">🎉</span>
                <h4 className="text-xs font-extrabold text-emerald-900">
                  ¡Tu web está en línea!
                </h4>
                <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                  Comparte {selectedDomain} con tus clientes
                </p>
              </div>
              <p className="text-[10px] text-center text-slate-400">
                Así se verá tras pulsar Publicar: lista en segundos
              </p>
            </div>
          )}

          {/* Step 5: Direct Edit confirmation bar */}
          {currentStep === 5 && (
            <div className="p-3 bg-emerald-50/90 border-t border-emerald-200 text-center flex items-center justify-center gap-2">
              <span className="text-amber-500 font-bold">⚡</span>
              <span className="text-xs font-bold text-emerald-900">
                Cambio aplicado al instante · Señalas, eliges y la web se actualiza sin escribir nada
              </span>
            </div>
          )}

          {/* Step 6: Rustic confirmation bar */}
          {currentStep === 6 && (
            <div className="p-3 bg-amber-50/90 border-t border-amber-200 text-center space-y-0.5">
              <span className="text-xs font-bold text-amber-900 flex items-center justify-center gap-1.5">
                🖼️ Misma estructura, nuevo ambiente
              </span>
              <p className="text-[11px] text-amber-700 font-medium">
                Solo cambió el estilo: menú, textos y reservas se mantienen
              </p>
            </div>
          )}

          {/* Step 7: Final consolidation banner */}
          {currentStep === 7 && (
            <div className="p-3.5 bg-emerald-50/90 border-t border-emerald-200 text-center space-y-1">
              <span className="text-xs font-extrabold text-emerald-900 flex items-center justify-center gap-1.5">
                ✨ Refinada 100% visual, sin prompts
              </span>
              <p className="text-[11px] text-emerald-700 font-semibold">
                Cursor + sugerencias de IA + ramas = tu web ideal
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
