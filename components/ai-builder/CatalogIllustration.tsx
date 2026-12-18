'use client'

import React, { useEffect, useState } from 'react'
import { ShoppingBag } from 'lucide-react'

interface CatalogIllustrationProps {
  image: string
  alt?: string
  className?: string
}

export const CatalogIllustration: React.FC<CatalogIllustrationProps> = ({
  image,
  alt = 'Producto',
  className = 'w-16 h-16'
}) => {
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [image])

  // Uploaded Data URL or fetched internet photograph URL
  if (image && (image.startsWith('data:image/') || image.startsWith('http')) && !imgFailed) {
    return (
      <div className={`relative overflow-hidden rounded-xl bg-stone-100 border border-stone-200 shrink-0 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    )
  }

  // Fallback or empty icon placeholder: crisp minimal vector frame instead of generic emojis
  if (!image || image === 'emoji:✨' || imgFailed) {
    return (
      <div
        className={`relative flex items-center justify-center rounded-xl bg-stone-100/90 border border-stone-200/80 text-stone-400 shrink-0 select-none ${className}`}
      >
        <ShoppingBag className="w-5 h-5" strokeWidth={1.6} />
      </div>
    )
  }

  // Explicit icon badge (if user specifically picked an icon from picker)
  if (image.startsWith('emoji:')) {
    const emoji = image.replace('emoji:', '').trim() || '✨'
    return (
      <div
        className={`relative flex items-center justify-center rounded-xl bg-stone-100/90 border border-stone-200 shrink-0 select-none ${className}`}
      >
        <span className="text-2xl sm:text-3xl leading-none">{emoji}</span>
      </div>
    )
  }

  const key = image?.startsWith('illustration:') ? image.replace('illustration:', '') : image

  switch (key) {
    // --- RESTAURANTE ---
    case 'lomo-saltado':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-amber-100/90 border border-amber-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M40,25 Q45,15 40,8" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
            <path d="M50,22 Q55,12 50,5" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.9" />
            <path d="M60,25 Q65,15 60,8" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.7" />
            <circle cx="16" cy="55" r="7" fill="#374151" />
            <circle cx="84" cy="55" r="7" fill="#374151" />
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#1f2937" stroke="#111827" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#d97706" />
            <rect x="42" y="42" width="16" height="8" rx="3" fill="#78350f" transform="rotate(-15 50 46)" />
            <rect x="34" y="46" width="14" height="6" rx="2" fill="#b91c1c" transform="rotate(20 41 49)" />
            <circle cx="58" cy="46" r="4" fill="#eab308" />
            <circle cx="48" cy="50" r="3" fill="#15803d" />
          </svg>
        </div>
      )
    case 'ceviche':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-cyan-100/90 border border-cyan-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#0284c7" stroke="#0369a1" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#bae6fd" />
            <circle cx="40" cy="48" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="54" cy="46" r="6" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="48" cy="52" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
            <path d="M35,46 Q45,43 52,47" stroke="#9333ea" strokeWidth="2" fill="none" />
            <ellipse cx="68" cy="46" rx="6" ry="5" fill="#ea580c" />
            <circle cx="32" cy="48" r="4" fill="#facc15" />
          </svg>
        </div>
      )
    case 'aji-gallina':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-amber-50 border border-yellow-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M22,48 C22,78 78,78 78,48 Z" fill="#d97706" stroke="#b45309" strokeWidth="2" />
            <ellipse cx="50" cy="48" rx="28" ry="12" fill="#facc15" />
            <path d="M36,46 Q44,48 52,45" stroke="#fef08a" strokeWidth="3" fill="none" />
            <ellipse cx="50" cy="47" rx="5" ry="4" fill="#18181b" />
            <ellipse cx="62" cy="45" rx="6" ry="5" fill="#ffffff" />
            <circle cx="62" cy="45" r="3" fill="#eab308" />
          </svg>
        </div>
      )
    case 'causa-limena':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-yellow-100/90 border border-yellow-400 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <ellipse cx="50" cy="65" rx="36" ry="14" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
            <ellipse cx="50" cy="54" rx="22" ry="8" fill="#eab308" />
            <path d="M28,48 C28,53 72,53 72,48 L72,44 C72,49 28,49 28,44 Z" fill="#15803d" />
            <ellipse cx="50" cy="40" rx="22" ry="8" fill="#fde047" />
            <circle cx="50" cy="39" r="4" fill="#18181b" />
          </svg>
        </div>
      )
    case 'suspiro-limeno':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-rose-50 border border-rose-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M47,65 L47,78 L38,82 L62,82 L53,78 L53,65 Z" fill="#cbd5e1" />
            <path d="M30,35 C30,62 70,62 70,35 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" opacity="0.8" />
            <path d="M32,44 C32,60 68,60 68,44 Z" fill="#d97706" />
            <path d="M32,38 C35,28 42,24 50,22 C58,24 65,28 68,38 Z" fill="#fdf2f8" stroke="#fbcfe8" strokeWidth="1.5" />
          </svg>
        </div>
      )
    case 'anticuchos':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-orange-100 border border-orange-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <line x1="20" y1="80" x2="80" y2="20" stroke="#a16207" strokeWidth="4" strokeLinecap="round" />
            <rect x="30" y="54" width="16" height="12" rx="4" fill="#7c2d12" transform="rotate(-45 38 60)" />
            <rect x="44" y="40" width="16" height="12" rx="4" fill="#9a3412" transform="rotate(-45 52 46)" />
            <rect x="58" y="26" width="16" height="12" rx="4" fill="#7c2d12" transform="rotate(-45 66 32)" />
            <circle cx="72" cy="70" r="9" fill="#eab308" />
          </svg>
        </div>
      )

    // --- TIENDA / CONFECCION Y ARTESANIAS ---
    case 'mandil':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-violet-100/80 border border-violet-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M38,16 Q50,6 62,16" stroke="#6d28d9" strokeWidth="4" fill="none" />
            <path d="M34,24 L66,24 L72,84 L28,84 Z" rx="6" fill="#7c3aed" stroke="#4c1d95" strokeWidth="2" />
            <rect x="38" y="50" width="24" height="18" rx="3" fill="#ddd6fe" stroke="#5b21b6" strokeWidth="1.5" />
            <path d="M28,44 L16,48 M72,44 L84,48" stroke="#4c1d95" strokeWidth="4" strokeLinecap="round" />
            <circle cx="50" cy="36" r="4" fill="#fbbf24" />
          </svg>
        </div>
      )
    case 'polo':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-sky-100/80 border border-sky-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M34,20 L20,34 L28,46 L34,40 L34,82 L66,82 L66,40 L72,46 L80,34 L66,20 Q50,28 34,20 Z" fill="#0284c7" stroke="#0369a1" strokeWidth="2" />
            <path d="M40,22 Q50,32 60,22" stroke="#bae6fd" strokeWidth="2.5" fill="none" />
          </svg>
        </div>
      )
    case 'chompa':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-amber-100/80 border border-amber-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M34,22 L16,52 L24,58 L34,42 L34,82 L66,82 L66,42 L76,58 L84,52 L66,22 Q50,28 34,22 Z" fill="#b45309" stroke="#78350f" strokeWidth="2" />
            <path d="M34,46 L42,40 L50,46 L58,40 L66,46" stroke="#fde68a" strokeWidth="3" fill="none" />
            <path d="M34,58 L42,52 L50,58 L58,52 L66,58" stroke="#fef3c7" strokeWidth="3" fill="none" />
          </svg>
        </div>
      )
    case 'bolso':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-rose-100/80 border border-rose-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M36,36 C36,16 64,16 64,36" stroke="#881337" strokeWidth="4" fill="none" />
            <rect x="24" y="36" width="52" height="44" rx="8" fill="#e11d48" stroke="#9f1239" strokeWidth="2" />
            <rect x="24" y="50" width="52" height="8" fill="#fbbf24" />
            <rect x="24" y="62" width="52" height="6" fill="#38bdf8" />
          </svg>
        </div>
      )
    case 'pack-textil':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-emerald-100/80 border border-emerald-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="22" y="28" width="44" height="52" rx="6" fill="#a7f3d0" stroke="#047857" strokeWidth="2" />
            <rect x="34" y="22" width="44" height="52" rx="6" fill="#10b981" stroke="#065f46" strokeWidth="2" />
            <path d="M44,44 L68,44 M44,54 L62,54" stroke="#ecfdf5" strokeWidth="3" strokeLinecap="round" />
            <circle cx="68" cy="28" r="10" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
            <text x="68" y="32" fontSize="11" fontWeight="bold" textAnchor="middle" fill="#451a03">x3</text>
          </svg>
        </div>
      )
    case 'gorro':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-indigo-100/80 border border-indigo-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="24" r="7" fill="#fbbf24" />
            <path d="M26,64 C26,34 74,34 74,64 Z" fill="#4338ca" stroke="#312e81" strokeWidth="2" />
            <rect x="22" y="62" width="56" height="14" rx="5" fill="#6366f1" stroke="#312e81" strokeWidth="2" />
          </svg>
        </div>
      )

    // --- SERVICIOS ---
    case 'visita-tecnica':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-blue-100/80 border border-blue-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <path d="M22,50 L50,24 L78,50 L72,50 L72,78 L28,78 L28,50 Z" fill="#2563eb" stroke="#1e40af" strokeWidth="2" />
            <circle cx="50" cy="54" r="11" fill="#dbeafe" />
            <path d="M46,54 L49,57 L55,50" stroke="#1d4ed8" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )
    case 'mantenimiento':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-slate-200/80 border border-slate-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="50" r="24" fill="#334155" stroke="#0f172a" strokeWidth="2" />
            <circle cx="50" cy="50" r="12" fill="#f8fafc" />
            <path d="M50,18 L50,28 M50,72 L50,82 M18,50 L28,50 M72,50 L82,50" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" />
          </svg>
        </div>
      )
    case 'taller':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-amber-100/80 border border-amber-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="18" y="22" width="64" height="44" rx="6" fill="#0f766e" stroke="#115e59" strokeWidth="2" />
            <path d="M28,38 L52,38 M28,48 L66,48" stroke="#99f6e4" strokeWidth="3" strokeLinecap="round" />
            <path d="M36,66 L28,82 M64,66 L72,82" stroke="#78350f" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      )
    case 'asesoria':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-violet-100/80 border border-violet-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="20" y="24" width="60" height="42" rx="10" fill="#7c3aed" />
            <path d="M34,66 L28,80 L46,66 Z" fill="#7c3aed" />
            <circle cx="38" cy="45" r="4" fill="#ffffff" />
            <circle cx="50" cy="45" r="4" fill="#ffffff" />
            <circle cx="62" cy="45" r="4" fill="#ffffff" />
          </svg>
        </div>
      )
    case 'paquete-servicio':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-emerald-100/80 border border-emerald-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="24" y="24" width="52" height="56" rx="8" fill="#059669" stroke="#065f46" strokeWidth="2" />
            <rect x="34" y="18" width="32" height="12" rx="4" fill="#a7f3d0" stroke="#065f46" strokeWidth="1.5" />
            <path d="M36,46 L42,52 L54,38 M36,62 L64,62" stroke="#ffffff" strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
        </div>
      )
    case 'domicilio':
      return (
        <div className={`relative flex items-center justify-center rounded-xl bg-cyan-100/80 border border-cyan-300 p-1.5 shadow-inner ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <circle cx="50" cy="50" r="28" fill="#0891b2" stroke="#155e75" strokeWidth="2" />
            <path d="M50,34 L50,52 L62,58" stroke="#ffffff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      )
    default:
      return (
        <div className={`flex items-center justify-center rounded-xl bg-slate-100 border border-slate-200 p-2 ${className}`}>
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <rect x="20" y="20" width="60" height="60" rx="12" fill="#e2e8f0" />
            <circle cx="40" cy="42" r="7" fill="#94a3b8" />
            <path d="M26,70 L46,52 L60,64 L70,54 L76,70 Z" fill="#64748b" />
          </svg>
        </div>
      )
  }
}
