'use client'

import React, { useState } from 'react'
import { StepNumber, BusinessType, StyleTheme, ActiveBranch, Dish, DirectEditState } from './types'
import { INITIAL_DISHES, AI_TITLE_VARIATIONS } from './mockData'
import { TopVersionGraph } from './TopVersionGraph'
import { LeftVersionPanel } from './LeftVersionPanel'
import { CenterWizardPanel } from './CenterWizardPanel'
import { RightLivePreview } from './RightLivePreview'
import confetti from 'canvas-confetti'
import { Sparkles, RefreshCw, CheckCircle2, Award, Zap, HelpCircle } from 'lucide-react'

export const AIBuilderApp: React.FC = () => {
  // Main state
  const [currentStep, setCurrentStep] = useState<StepNumber>(1)
  const [businessType, setBusinessType] = useState<BusinessType | null>(null)
  const [styleTheme, setStyleTheme] = useState<StyleTheme>('moderno')
  const [activeBranch, setActiveBranch] = useState<ActiveBranch>('principal')
  const [dishes, setDishes] = useState<Dish[]>(INITIAL_DISHES)
  const [selectedDomain, setSelectedDomain] = useState<string>('saborlimeno.pe')
  const [isPublished, setIsPublished] = useState<boolean>(false)
  const [aiVariationIndex, setAiVariationIndex] = useState(0)

  // Direct editing state
  const [directEditState, setDirectEditState] = useState<DirectEditState>({
    heroTitle: 'Cocina peruana, estilo moderno',
    heroSubtitle: 'La sazón de antaño con toque gourmet de hoy',
    buttonText: 'Reservar mesa',
    buttonBgColor: '#8b5cf6',
    cardElevation: false,
    cardSize: 'normal',
    accentColor: '#8b5cf6',
    fontFamily: 'sans',
    dishes: INITIAL_DISHES
  })

  // Toast / feedback message
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(null), 3500)
  }

  // Trigger Confetti
  const triggerCelebration = () => {
    if (typeof window !== 'undefined') {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        })
      } catch (err) {
        console.error('Confetti error:', err)
      }
    }
  }

  // Step 1: Select business type
  const handleSelectBusinessType = (type: BusinessType) => {
    setBusinessType(type)
    showToast('✨ Estructura de restaurante preparada por la IA')
  }

  // Step 2: Select visual style
  const handleSelectStyleTheme = (theme: StyleTheme) => {
    setStyleTheme(theme)
    if (theme === 'moderno') {
      setDirectEditState((prev) => ({
        ...prev,
        buttonBgColor: '#8b5cf6',
        heroTitle: 'Cocina peruana, estilo moderno'
      }))
      showToast('🎨 Paleta lila + Noto Sans aplicadas a toda la estructura')
    } else if (theme === 'rustico') {
      setDirectEditState((prev) => ({
        ...prev,
        buttonBgColor: '#d97706',
        heroTitle: 'Cocina peruana, sabor de casa'
      }))
      showToast('🪵 Paleta terracota + Serif clásica aplicadas')
    } else {
      setDirectEditState((prev) => ({
        ...prev,
        buttonBgColor: '#eab308',
        heroTitle: 'COCINA PERUANA URBANA'
      }))
      showToast('⚡ Paleta carbón + tipografía display urbana aplicadas')
    }
  }

  // Step 3: Dish updates
  const handleUpdateDish = (index: number, updatedDish: Partial<Dish>) => {
    setDishes((prev) => {
      const copy = [...prev]
      if (copy[index]) {
        copy[index] = { ...copy[index], ...updatedDish }
      }
      return copy
    })
  }

  const handleSetDishCount = (count: number) => {
    if (count <= INITIAL_DISHES.length) {
      setDishes(INITIAL_DISHES.slice(0, count))
    } else {
      const extra: Dish = {
        id: 'lomo-saltado',
        name: `Platillo Especial ${count}`,
        price: 'S/. 32.00',
        description: 'Sabor tradicional peruano preparado con ingredientes selectos.',
        image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
        category: 'Especiales'
      }
      setDishes([...dishes, extra])
    }
    showToast(`🍽️ Menú actualizado a ${count} platillos`)
  }

  // Step 4: Publish Web
  const handlePublishWeb = () => {
    setIsPublished(true)
    triggerCelebration()
    showToast('🎉 ¡Tu web está en línea en saborlimeno.pe!')
    setTimeout(() => {
      setCurrentStep(5)
    }, 1800)
  }

  // Step 5: Direct Edit Actions
  const handleDirectEditUpdate = (updates: Partial<DirectEditState>) => {
    setDirectEditState((prev) => ({ ...prev, ...updates }))
    showToast('⚡ Cambio aplicado al instante · Guardado automático')
  }

  const handleCycleAITitle = () => {
    const nextIdx = (aiVariationIndex + 1) % AI_TITLE_VARIATIONS.length
    setAiVariationIndex(nextIdx)
    setDirectEditState((prev) => ({
      ...prev,
      heroTitle: AI_TITLE_VARIATIONS[nextIdx]
    }))
    showToast(`✨ Sugerencia IA aplicada: "${AI_TITLE_VARIATIONS[nextIdx]}"`)
  }

  const handleToggleHighlightDish = (dishId: string) => {
    setDishes((prev) =>
      prev.map((d) => (d.id === dishId ? { ...d, isFeatured: !d.isFeatured } : d))
    )
    showToast('⭐ Platillo destacado actualizado')
  }

  const handleApplyAISuggestion = (suggestion: string) => {
    if (suggestion === 'palette') {
      const newColor = directEditState.buttonBgColor === '#8b5cf6' ? '#059669' : '#8b5cf6'
      setDirectEditState((prev) => ({ ...prev, buttonBgColor: newColor }))
      showToast('🎨 Nueva paleta de color aplicada al botón y acentos')
    } else if (suggestion === 'card-size') {
      setDirectEditState((prev) => ({
        ...prev,
        cardSize: prev.cardSize === 'large' ? 'normal' : 'large'
      }))
      showToast('📐 Tamaño de tarjetas ajustado')
    } else if (suggestion === 'hover-animation') {
      setDirectEditState((prev) => ({
        ...prev,
        cardElevation: !prev.cardElevation
      }))
      showToast('✨ Animación suave de elevación al pasar el cursor activada')
    }
  }

  const handleUndoDirectEdit = () => {
    setDirectEditState({
      heroTitle: 'Cocina peruana, estilo moderno',
      heroSubtitle: 'La sazón de antaño con toque gourmet de hoy',
      buttonText: 'Reservar mesa',
      buttonBgColor: '#8b5cf6',
      cardElevation: false,
      cardSize: 'normal',
      accentColor: '#8b5cf6',
      fontFamily: 'sans',
      dishes: INITIAL_DISHES
    })
    showToast('↶ Cambios revertidos a la versión inicial')
  }

  const handleSaveDirectEdit = () => {
    showToast('✓ Cambios guardados correctamente como nuevo nodo')
    // Option to advance to step 6 to explore branching
    setCurrentStep(6)
    setActiveBranch('rustica')
  }

  // Step 6: Branching
  const handleOpenRusticBranch = () => {
    setActiveBranch('rustica')
    setCurrentStep(6)
    showToast('🟠 Bifurcación activada: Rama Alternativa Rústica')
  }

  // Step 7: Final publish
  const handleFinalPublish = () => {
    triggerCelebration()
    showToast(`🚀 ¡Versión ${activeBranch === 'rustica' ? 'Rústica Cálida' : 'Moderna'} consolidada y publicada con éxito!`)
  }

  // Reset entire flow
  const handleReset = () => {
    setCurrentStep(1)
    setBusinessType(null)
    setStyleTheme('moderno')
    setActiveBranch('principal')
    setDishes(INITIAL_DISHES)
    setIsPublished(false)
    setDirectEditState({
      heroTitle: 'Cocina peruana, estilo moderno',
      heroSubtitle: 'La sazón de antaño con toque gourmet de hoy',
      buttonText: 'Reservar mesa',
      buttonBgColor: '#8b5cf6',
      cardElevation: false,
      cardSize: 'normal',
      accentColor: '#8b5cf6',
      fontFamily: 'sans',
      dishes: INITIAL_DISHES
    })
    showToast('🔄 Prototipo reiniciado a Paso 1')
  }

  return (
    <div className="min-h-screen bg-slate-100/90 text-slate-800 flex flex-col font-sans">
      {/* GLOBAL APP HEADER */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo & Tagline */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center text-white font-extrabold shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-base tracking-tight text-slate-900">
                  Creador Web Asistido por IA
                </span>
                <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full border border-amber-300">
                  Prototipo 7 Pasos
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Plataforma sin código para microemprendedores · Manipulación directa y ramificación
              </p>
            </div>
          </div>

          {/* QUICK STEP JUMPER (Allows reviewer to inspect any step instantly!) */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <span className="text-[10px] font-bold text-slate-400 px-1 hidden md:inline">
              Paso:
            </span>
            {([1, 2, 3, 4, 5, 6, 7] as StepNumber[]).map((step) => (
              <button
                key={step}
                onClick={() => {
                  setCurrentStep(step)
                  if (step >= 1 && !businessType) setBusinessType('restaurante')
                  if (step === 6) setActiveBranch('rustica')
                  if (step === 7) setActiveBranch('rustica')
                }}
                className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center transition ${
                  currentStep === step
                    ? 'bg-violet-600 text-white shadow-xs scale-105'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
                title={`Ir al Paso ${step}`}
              >
                {step}
              </button>
            ))}
            <button
              onClick={handleReset}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded-lg ml-1 transition"
              title="Reiniciar flujo"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed top-16 right-6 z-50 animate-bounce">
          <div className="bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            {toastMessage}
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* TOP VERSION GRAPH (Faithful to the header in pages 1-7 of PDF!) */}
        <TopVersionGraph
          currentStep={currentStep}
          activeBranch={activeBranch}
          onSelectStep={(step) => {
            setCurrentStep(step)
            if (step >= 1 && !businessType) setBusinessType('restaurante')
          }}
          onSwitchBranch={setActiveBranch}
          onReturnToBranchPoint={handleOpenRusticBranch}
        />

        {/* 3-COLUMN SYNCHRONIZED LAYOUT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* COLUMN 1: PANEL IZQUIERDO - HISTORIAL DE VERSIONES / RAMAS (approx 25%) */}
          <div className="lg:col-span-3">
            <LeftVersionPanel
              currentStep={currentStep}
              activeBranch={activeBranch}
              onSelectStep={(step) => {
                setCurrentStep(step)
                if (step >= 1 && !businessType) setBusinessType('restaurante')
              }}
              onSwitchBranch={setActiveBranch}
              onOpenRusticBranch={handleOpenRusticBranch}
            />
          </div>

          {/* COLUMN 2: PANEL CENTRAL - ASISTENTE GUIADO / CONTROLES (approx 42%) */}
          <div className="lg:col-span-5">
            <CenterWizardPanel
              currentStep={currentStep}
              businessType={businessType}
              styleTheme={styleTheme}
              activeBranch={activeBranch}
              dishes={dishes}
              selectedDomain={selectedDomain}
              isPublished={isPublished}
              directEditState={directEditState}
              onSelectBusinessType={handleSelectBusinessType}
              onSelectStyleTheme={handleSelectStyleTheme}
              onUpdateDish={handleUpdateDish}
              onSetDishCount={handleSetDishCount}
              onSelectDomain={setSelectedDomain}
              onPublishWeb={handlePublishWeb}
              onUndoDirectEdit={handleUndoDirectEdit}
              onSaveDirectEdit={handleSaveDirectEdit}
              onApplyAISuggestion={handleApplyAISuggestion}
              onSwitchBranch={setActiveBranch}
              onGoToStep={(step) => {
                setCurrentStep(step)
                if (step === 6) setActiveBranch('rustica')
              }}
              onFinalPublish={handleFinalPublish}
            />
          </div>

          {/* COLUMN 3: PANEL DERECHO - PREVISUALIZACIÓN EN VIVO (approx 33% or 40%) */}
          <div className="lg:col-span-4">
            <RightLivePreview
              currentStep={currentStep}
              businessType={businessType}
              styleTheme={styleTheme}
              activeBranch={activeBranch}
              dishes={dishes}
              selectedDomain={selectedDomain}
              isPublished={isPublished}
              directEditState={directEditState}
              onDirectEditUpdate={handleDirectEditUpdate}
              onCycleAITitle={handleCycleAITitle}
              onToggleHighlightDish={handleToggleHighlightDish}
              onSwitchBranch={setActiveBranch}
            />
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-200/80 py-3 px-6 text-center text-xs text-slate-500">
        <p>
          Prototipo interactivo basado en el flujo de 7 pasos de SB_organized.pdf · Creado con React, Next.js y Tailwind CSS
        </p>
      </footer>
    </div>
  )
}
