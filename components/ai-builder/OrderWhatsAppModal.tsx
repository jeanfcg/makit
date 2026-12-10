'use client'

import React, { useState } from 'react'
import { BusinessType, CatalogItem } from './types'
import { RUBRO_TEMPLATES } from './rubroConfig'
import { buildWhatsAppUrl, formatPEN, formatWhatsAppDisplay } from './utils'
import { CatalogIllustration } from './CatalogIllustration'
import { Calendar, Check, Copy, ExternalLink, MessageCircle, Minus, Plus, X } from 'lucide-react'

interface OrderWhatsAppModalProps {
  item: CatalogItem | null
  businessName: string
  whatsappNumber: string
  businessType: BusinessType | null
  onClose: () => void
}

export const OrderWhatsAppModal: React.FC<OrderWhatsAppModalProps> = ({
  item,
  businessName,
  whatsappNumber,
  businessType,
  onClose
}) => {
  const [quantity, setQuantity] = useState(1)
  const [variantNote, setVariantNote] = useState('')
  const [desiredDate, setDesiredDate] = useState('')
  const [copied, setCopied] = useState(false)

  if (!item) return null

  const type: BusinessType = businessType || 'restaurante'
  const tpl = RUBRO_TEMPLATES[type]
  const hasWholesale = Boolean(item.wholesalePrice && item.wholesalePrice > 0)
  const wholesaleApplies = hasWholesale && quantity >= 6
  const effectiveUnitPrice = wholesaleApplies && item.wholesalePrice ? item.wholesalePrice : item.price
  const totalAmount = effectiveUnitPrice * quantity

  const messageLines = [
    `Hola *${businessName || tpl.defaultBusinessName}* 👋`,
    `Quisiera ${type === 'servicios' ? 'agendar / consultar' : 'hacer un pedido'}:`,
    `• *${tpl.terms.itemSingular}:* ${item.name}`,
    `• *Cantidad:* ${quantity}`,
    `• *Precio unitario:* ${formatPEN(effectiveUnitPrice)}${wholesaleApplies ? ' (tarifa por mayor)' : ''}`,
    `• *Total estimado:* ${formatPEN(totalAmount)}`
  ]

  if (variantNote.trim()) {
    messageLines.push(`• *Detalle / preferencia:* ${variantNote.trim()}`)
  }
  if (desiredDate.trim()) {
    messageLines.push(`• *Fecha deseada:* ${desiredDate.trim()}`)
  }
  messageLines.push('')
  messageLines.push('¿Me confirman disponibilidad y formas de pago (Yape/Plin/Efectivo)?')

  const fullMessage = messageLines.join('\n')
  const waUrl = buildWhatsAppUrl(whatsappNumber, fullMessage)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullMessage)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-emerald-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4" />
            <span className="text-xs font-extrabold">
              {tpl.terms.orderAction} por WhatsApp
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-emerald-700 transition cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-left">
          {/* Selected Item Header */}
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <CatalogIllustration image={item.image} alt={item.name} className="w-14 h-14 shrink-0" />
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-extrabold text-slate-900 truncate">{item.name}</h4>
              <div className="text-xs font-bold text-violet-700 mt-0.5">
                {formatPEN(effectiveUnitPrice)} c/u
                {hasWholesale && !wholesaleApplies && (
                  <span className="text-[10px] font-semibold text-emerald-700 ml-1.5">
                    (6+ und: {formatPEN(item.wholesalePrice!)})
                  </span>
                )}
              </div>
              {wholesaleApplies && (
                <span className="inline-block text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded mt-0.5">
                  ✓ Tarifa por mayor aplicada
                </span>
              )}
            </div>
          </div>

          {/* Quantity & Total */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-[11px] font-bold text-slate-700 mb-1">Cantidad</span>
              <div className="inline-flex items-center border border-slate-300 rounded-xl overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-2.5 py-1.5 hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3.5 py-1.5 text-xs font-extrabold text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-2.5 py-1.5 hover:bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="text-right">
              <span className="block text-[11px] font-bold text-slate-500">Total estimado</span>
              <span className="text-lg font-black text-slate-900">{formatPEN(totalAmount)}</span>
            </div>
          </div>

          {/* Variant / Size / Note */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {tpl.terms.variantLabel}
            </label>
            <input
              type="text"
              value={variantNote}
              onChange={(e) => setVariantNote(e.target.value)}
              placeholder={tpl.terms.variantPlaceholder}
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Desired Date */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-500" />
              Fecha deseada (opcional)
            </label>
            <input
              type="date"
              value={desiredDate}
              onChange={(e) => setDesiredDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Message Preview */}
          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 whitespace-pre-line leading-relaxed max-h-28 overflow-y-auto">
            {fullMessage}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar a {formatWhatsAppDisplay(whatsappNumber)}
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
              title="Copiar mensaje"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
