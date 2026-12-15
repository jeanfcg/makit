import { AuditCheck, BranchSiteState, CatalogItem } from './types'

export function formatPEN(amount: number | null | undefined): string {
  const safe = Number.isFinite(amount) ? Number(amount) : 0
  return `S/. ${safe.toFixed(2)}`
}

export function slugifyBusinessName(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

  return cleaned || 'mi-negocio'
}

export function sanitizeWhatsappDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('51') && digits.length > 9) {
    return digits.slice(2, 11)
  }
  return digits.slice(0, 9)
}

export function formatWhatsAppDisplay(digits: string): string {
  const clean = sanitizeWhatsappDigits(digits)
  if (!clean) return '+51 (sin número)'
  const p1 = clean.slice(0, 3)
  const p2 = clean.slice(3, 6)
  const p3 = clean.slice(6, 9)
  return `+51 ${[p1, p2, p3].filter(Boolean).join(' ')}`
}

export function buildWhatsAppUrl(digits: string, message: string): string {
  const clean = sanitizeWhatsappDigits(digits)
  if (!clean) {
    return `https://wa.me/?text=${encodeURIComponent(message)}`
  }
  return `https://wa.me/51${clean}?text=${encodeURIComponent(message)}`
}

export function roundSuggestedPrice(rawValue: number): number {
  if (!Number.isFinite(rawValue) || rawValue <= 0) return 0
  return Math.ceil(rawValue * 2) / 2
}

/**
 * Computes WCAG-friendly readable text color (#0f172a or #ffffff) for any hex background.
 */
export function getContrastTextColor(hexColor: string): '#0f172a' | '#ffffff' {
  const hex = (hexColor || '').replace('#', '').trim()
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return '#ffffff'
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.6 ? '#0f172a' : '#ffffff'
}

export async function resizeImageFileToDataUrl(
  file: File,
  maxDim = 640,
  quality = 0.78
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'))
    reader.readAsDataURL(file)
  })

  if (typeof window === 'undefined') return rawDataUrl

  return new Promise<string>((resolve) => {
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const targetW = Math.max(1, Math.round(img.width * scale))
        const targetH = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(rawDataUrl)
          return
        }
        ctx.drawImage(img, 0, 0, targetW, targetH)
        resolve(canvas.toDataURL('image/jpeg', quality))
      } catch {
        resolve(rawDataUrl)
      }
    }
    img.onerror = () => resolve(rawDataUrl)
    img.src = rawDataUrl
  })
}

export function sortAndGroupCatalog(
  items: CatalogItem[],
  preferredOrder: string[] = ['Destacados', 'General']
): {
  featuredFirstItems: CatalogItem[]
  groups: { category: string; items: CatalogItem[] }[]
} {
  const featuredFirstItems = [...items].sort((a, b) => {
    if (Boolean(a.isFeatured) === Boolean(b.isFeatured)) return 0
    return a.isFeatured ? -1 : 1
  })

  const map = new Map<string, CatalogItem[]>()
  for (const item of featuredFirstItems) {
    const cat = (item.category || 'General').trim() || 'General'
    if (!map.has(cat)) map.set(cat, [])
    map.get(cat)!.push(item)
  }

  const categoryNames = Array.from(map.keys()).sort((a, b) => {
    const aHasFeat = map.get(a)!.some((i) => i.isFeatured)
    const bHasFeat = map.get(b)!.some((i) => i.isFeatured)
    if (aHasFeat !== bHasFeat) return aHasFeat ? -1 : 1
    const idxA = preferredOrder.indexOf(a)
    const idxB = preferredOrder.indexOf(b)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return a.localeCompare(b)
  })

  const groups = categoryNames.map((category) => ({
    category,
    items: map.get(category)!
  }))

  return { featuredFirstItems, groups }
}

export function buildCatalogWhatsAppBroadcast(
  branch: BranchSiteState,
  fullDomain: string
): string {
  const { featuredFirstItems } = sortAndGroupCatalog(branch.items, branch.categories)
  const name = branch.businessName.trim() || 'Mi Negocio'

  const lines: string[] = []
  lines.push(`✨ *${name}*`)
  if (branch.heroSubtitle.trim()) {
    lines.push(`${branch.heroSubtitle.trim()}`)
  }
  lines.push('')
  lines.push(`📋 *${branch.catalogTitle || 'Nuestro Catálogo'}:*`)

  featuredFirstItems.slice(0, 10).forEach((item) => {
    const star = item.isFeatured ? '⭐ ' : '• '
    const wholesaleText =
      item.wholesalePrice && item.wholesalePrice > 0
        ? ` (Por mayor: ${formatPEN(item.wholesalePrice)}${item.wholesaleLabel ? ` ${item.wholesaleLabel}` : ''})`
        : ''
    lines.push(`${star}${item.name} — *${formatPEN(item.price)}*${wholesaleText}`)
  })

  lines.push('')
  lines.push(`🌐 Mira nuestro catálogo completo aquí: https://${fullDomain}`)
  lines.push(`📲 Escríbenos directo aquí: ${formatWhatsAppDisplay(branch.whatsappNumber)}`)
  return lines.join('\n')
}

export function computeDynamicAudit(branch: BranchSiteState): AuditCheck[] {
  const totalItems = branch.items.length
  const itemSingular = branch.itemSingular || 'producto'
  const itemPlural = branch.itemPlural || 'productos'

  const completeItems = branch.items.filter(
    (item) =>
      item.name.trim().length > 0 &&
      Number.isFinite(item.price) &&
      item.price > 0 &&
      item.description.trim().length > 0 &&
      item.image.trim().length > 0
  ).length

  const hasName = branch.businessName.trim().length > 0
  const hasSubtitle = branch.heroSubtitle.trim().length > 0
  const waDigits = sanitizeWhatsappDigits(branch.whatsappNumber)
  const hasValidWa = waDigits.length === 9
  const hasFeatured = branch.items.some((i) => i.isFeatured)
  const missingDescriptions = branch.items.some((i) => !i.description.trim())

  return [
    {
      id: 'items-complete',
      label:
        totalItems === 0
          ? `Aún no agregaste ${itemPlural} a tu catálogo`
          : `${completeItems} de ${totalItems} ${itemPlural} con foto, precio y descripción`,
      detail:
        totalItems === 0
          ? `Agrega al menos 1 ${itemSingular} en Tus Productos (o desde la vista previa).`
          : completeItems === totalItems
          ? 'Todos tus ítems están listos para mostrar al cliente.'
          : 'Algunos ítems aún necesitan precio o descripción.',
      ok: totalItems > 0 && completeItems === totalItems,
      fixTab: 'catalog',
      canAutoFixWithAI: totalItems > 0 && missingDescriptions
    },
    {
      id: 'responsive-ready',
      label: 'Vista adaptable en Celular y Computadora',
      detail: 'Puedes alternar Celular / Computadora arriba de la vista previa para comprobarlo.',
      ok: true
    },
    {
      id: 'whatsapp-ready',
      label: hasValidWa
        ? `Botón de pedidos conectado a WhatsApp (${formatWhatsAppDisplay(waDigits)})`
        : 'Número de WhatsApp incompleto (se necesitan 9 dígitos)',
      detail: hasValidWa
        ? 'Cada tarjeta genera mensajes listos para enviar con cantidad y detalle.'
        : 'Completa los 9 dígitos de tu celular en los datos del negocio para recibir pedidos reales.',
      ok: hasValidWa,
      fixTab: 'chat'
    },
    {
      id: 'identity-featured',
      label: hasName
        ? `Identidad lista: "${branch.businessName}"${hasFeatured ? ' · con destacados arriba' : ''}`
        : 'Falta escribir el nombre de tu negocio',
      detail: !hasSubtitle
        ? 'Te falta una frase corta de bienvenida; la IA puede redactarla en 1 clic.'
        : hasFeatured
        ? 'Tus ítems destacados aparecen primero para vender más rápido.'
        : 'Tip: marca al menos 1 ítem como destacado para darle prioridad.',
      ok: hasName && hasSubtitle,
      fixTab: hasName ? 'catalog' : 'chat',
      canAutoFixWithAI: !hasSubtitle
    }
  ]
}
