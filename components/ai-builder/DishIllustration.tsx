'use client'

import React from 'react'

interface DishIllustrationProps {
  id: string
  className?: string
}

export const DishIllustration: React.FC<DishIllustrationProps> = ({ id, className = 'w-16 h-16' }) => {
  switch (id) {
    case 'lomo-saltado':
      return (
        <div className={`relative flex items-center justify-center rounded-2xl bg-amber-100/90 border border-amber-300 p-2 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Steam */}
            <path d="M40,25 Q45,15 40,8" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
            <path d="M50,22 Q55,12 50,5" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
            <path d="M60,25 Q65,15 60,8" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.6" />
            {/* Wok / Pot handles */}
            <circle cx="16" cy="55" r="7" fill="#374151" />
            <circle cx="16" cy="55" r="4" fill="#fef3c7" />
            <circle cx="84" cy="55" r="7" fill="#374151" />
            <circle cx="84" cy="55" r="4" fill="#fef3c7" />
            {/* Main Pot Bowl */}
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#1f2937" stroke="#111827" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#d97706" />
            {/* Meat & Veggie pieces */}
            <rect x="42" y="42" width="16" height="8" rx="3" fill="#78350f" transform="rotate(-15 50 46)" />
            <rect x="34" y="46" width="14" height="6" rx="2" fill="#b91c1c" transform="rotate(20 41 49)" />
            <circle cx="58" cy="46" r="4" fill="#eab308" />
            <circle cx="48" cy="50" r="3" fill="#15803d" />
            <rect x="52" y="48" width="12" height="5" rx="2" fill="#78350f" transform="rotate(10 58 50)" />
          </svg>
        </div>
      )
    case 'ceviche':
      return (
        <div className={`relative flex items-center justify-center rounded-2xl bg-cyan-100/90 border border-cyan-300 p-2 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Ceviche Bowl */}
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#0284c7" stroke="#0369a1" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#bae6fd" />
            {/* Fish Cubes & Onion */}
            <circle cx="40" cy="48" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="54" cy="46" r="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="48" cy="52" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            {/* Red onion julienne */}
            <path d="M35,46 Q45,43 52,47" stroke="#9333ea" strokeWidth="2" fill="none" />
            <path d="M42,52 Q50,49 60,51" stroke="#9333ea" strokeWidth="2" fill="none" />
            {/* Sweet Potato & Corn */}
            <ellipse cx="68" cy="46" rx="6" ry="5" fill="#ea580c" />
            <circle cx="32" cy="48" r="4" fill="#facc15" />
            <circle cx="35" cy="52" r="3" fill="#facc15" />
            <circle cx="49" cy="45" r="2" fill="#16a34a" />
          </svg>
        </div>
      )
    case 'aji-gallina':
      return (
        <div className={`relative flex items-center justify-center rounded-2xl bg-amber-50 border border-yellow-300 p-2 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#d97706" stroke="#b45309" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#facc15" />
            {/* Shredded chicken texture */}
            <path d="M36,46 Q44,48 52,45" stroke="#fef08a" strokeWidth="3" fill="none" />
            <path d="M42,51 Q50,53 62,49" stroke="#fef08a" strokeWidth="3" fill="none" />
            {/* Black Olive */}
            <ellipse cx="50" cy="47" rx="5" ry="4" fill="#18181b" />
            {/* Hard boiled egg half */}
            <ellipse cx="62" cy="45" rx="6" ry="5" fill="#ffffff" />
            <circle cx="62" cy="45" r="3" fill="#eab308" />
          </svg>
        </div>
      )
    case 'causa-limena':
      return (
        <div className={`relative flex items-center justify-center rounded-2xl bg-yellow-100/90 border border-yellow-400 p-2 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Plate */}
            <ellipse cx="50" cy="65" rx="36" ry="14" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
            {/* Causa Layer 1 - Potato */}
            <ellipse cx="50" cy="54" rx="22" ry="8" fill="#eab308" />
            <path d="M28,54 C28,59 72,59 72,54 L72,48 C72,53 28,53 28,48 Z" fill="#ca8a04" />
            {/* Layer 2 - Avocado & filling */}
            <path d="M28,48 C28,53 72,53 72,48 L72,44 C72,49 28,49 28,44 Z" fill="#15803d" />
            {/* Layer 3 - Top potato */}
            <path d="M28,44 C28,49 72,49 72,44 L72,40 C72,45 28,45 28,40 Z" fill="#eab308" />
            <ellipse cx="50" cy="40" rx="22" ry="8" fill="#fde047" />
            {/* Garnish */}
            <circle cx="50" cy="39" r="4" fill="#18181b" />
            <circle cx="43" cy="38" r="2" fill="#ef4444" />
          </svg>
        </div>
      )
    case 'suspiro-limeno':
      return (
        <div className={`relative flex items-center justify-center rounded-2xl bg-rose-50 border border-rose-300 p-2 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            {/* Glass Stem */}
            <path d="M47,65 L47,78 L38,82 L62,82 L53,78 L53,65 Z" fill="#cbd5e1" />
            {/* Glass Cup */}
            <path d="M30,35 C30,62 70,62 70,35 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" opacity="0.6" />
            {/* Dulce de leche filling */}
            <path d="M32,44 C32,60 68,60 68,44 Z" fill="#d97706" />
            {/* Port Meringue crown */}
            <path d="M32,38 C35,28 42,24 50,22 C58,24 65,28 68,38 Z" fill="#fdf2f8" stroke="#fbcfe8" strokeWidth="1" />
            {/* Cinnamon sprinkle */}
            <circle cx="48" cy="27" r="1" fill="#78350f" />
            <circle cx="53" cy="29" r="1" fill="#78350f" />
            <circle cx="45" cy="32" r="1" fill="#78350f" />
            <circle cx="55" cy="33" r="1" fill="#78350f" />
          </svg>
        </div>
      )
    default:
      return (
        <div className={`flex items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 p-2 ${className}`}>
          <span className="text-3xl">🍲</span>
        </div>
      )
  }
}
