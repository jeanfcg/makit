'use client'

import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { BranchSiteState, BusinessType } from './types'
import { RUBRO_TEMPLATES } from './rubroConfig'
import { formatPEN, formatWhatsAppDisplay, sortAndGroupCatalog } from './utils'
import { CatalogIllustration } from './CatalogIllustration'
import { Printer, X, Smartphone, Globe, Star } from 'lucide-react'

interface PrintCatalogModalProps {
  isOpen: boolean
  onClose: () => void
  branch: BranchSiteState
  businessType: BusinessType | null
  fullDomain: string
}

export const PrintCatalogModal: React.FC<PrintCatalogModalProps> = ({
  isOpen,
  onClose,
  branch,
  businessType,
  fullDomain
}) => {
  const [qrSvg, setQrSvg] = useState<string>('')
  const type: BusinessType = businessType || 'restaurante'
  const tpl = RUBRO_TEMPLATES[type]
  const webUrl = `https://${fullDomain}`

  useEffect(() => {
    if (!isOpen) return
    let active = true
    QRCode.toString(webUrl, {
      type: 'svg',
      margin: 1,
      width: 148,
      color: {
        dark: '#0f172a',
        light: '#ffffff'
      }
    })
      .then((svg) => {
        if (active) setQrSvg(svg)
      })
      .catch((err) => {
        console.error('QR generation failed:', err)
      })

    return () => {
      active = false
    }
  }, [isOpen, webUrl])

  if (!isOpen) return null

  const { groups } = sortAndGroupCatalog(branch.items, tpl.defaultCategories)

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-4">
        {/* Modal Controls (hidden on print) */}
        <div className="no-print flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Catálogo Físico con Código QR (Listo para Imprimir)
            </h3>
            <p className="text-xs text-slate-500">
              Imprímelo o guárdalo en PDF para pegarlo en el mostrador o pared de tu local.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div id="printable-catalog-sheet" className="p-6 sm:p-8 bg-white text-slate-900 space-y-6">
          {/* Header with Business Info & QR */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-5 border-b-2 border-slate-800">
            <div className="space-y-1.5">
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300">
                {tpl.label}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
                {branch.businessName || tpl.defaultBusinessName}
              </h1>
              {branch.slogan && (
                <p className="text-sm text-slate-600 max-w-md">{branch.slogan}</p>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-bold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" />
                  WhatsApp: {formatWhatsAppDisplay(branch.whatsappNumber)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  {fullDomain}
                </span>
              </div>
            </div>

            {/* Client-side Generated SVG QR Box */}
            <div className="flex flex-col items-center p-3 rounded-xl border-2 border-slate-800 bg-white shrink-0">
              {qrSvg ? (
                <div
                  className="w-28 h-28"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                  aria-label={`Código QR de ${webUrl}`}
                />
              ) : (
                <div className="w-28 h-28 flex items-center justify-center text-xs text-slate-400">
                  Generando QR...
                </div>
              )}
              <span className="text-[10px] font-extrabold text-slate-800 mt-1 text-center">
                Escanea para pedir por celular
              </span>
            </div>
          </div>

          {/* Grouped Catalog Items */}
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.category} className="space-y-2.5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-1">
                  {group.category}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {group.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/40"
                    >
                      <CatalogIllustration
                        image={item.image}
                        alt={item.name}
                        className="w-16 h-16 shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs font-extrabold text-slate-900 leading-snug">
                            {item.name}
                          </h3>
                          <span className="text-xs font-black text-slate-900 whitespace-nowrap">
                            {formatPEN(item.price)}
                          </span>
                        </div>
                        {item.isFeatured && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded mt-0.5">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600" />
                            {tpl.terms.featuredBadge}
                          </span>
                        )}
                        {item.wholesalePrice && item.wholesalePrice > 0 && (
                          <p className="text-[11px] font-bold text-emerald-800 mt-0.5">
                            Por mayor: {formatPEN(item.wholesalePrice)}{' '}
                            {item.wholesaleLabel ? `(${item.wholesaleLabel})` : ''}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-600 text-left leading-snug mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 text-center text-[11px] text-slate-500">
            Escanea el código QR con la cámara de tu celular para ver fotos y hacer tu pedido directo por WhatsApp.
          </div>
        </div>
      </div>
    </div>
  )
}
