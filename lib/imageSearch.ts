export interface WebPhotoResult {
  url: string
  thumbUrl: string
  title: string
  source: 'wikipedia' | 'commons'
}

const photoCache = new Map<string, WebPhotoResult[]>()

const SPANISH_TO_ENGLISH_HINTS: [RegExp, string][] = [
  [/pasteler[ií]a|tortas?|queques?|postres?|reposter[ií]a/i, 'bakery chocolate cake pastry'],
  [/tres\s+leches/i, 'tres leches cake'],
  [/caf[eé]|cafeter[ií]a|capucc?ino|espresso/i, 'espresso latte coffee shop'],
  [/mandil(es)?|delantal(es)?/i, 'kitchen apron cotton'],
  [/costura|confecci[oó]n|sastrer[ií]a|taller textil/i, 'tailor sewing machine fabric'],
  [/ropa|boutique|moda|prendas?|polos?|camisas?/i, 'fashion clothing boutique rack'],
  [/chompa|su[eé]ter|tejido|alpaca/i, 'knitted wool sweater'],
  [/bolso|cartera|mochila/i, 'leather handbag tote'],
  [/zapatos?|zapatillas?|calzado/i, 'leather shoes sneakers'],
  [/barber[ií]a|peluquer[ií]a|corte de cabello/i, 'barbershop haircut grooming'],
  [/est[eé]tica|sal[oó]n de belleza|spa|manicure|u[nñ]as/i, 'beauty salon manicure spa'],
  [/restaurante|men[uú]|almuerzo|comida criolla/i, 'peruvian food restaurant dish'],
  [/ceviche|cevicheria|mariscos|pescado/i, 'ceviche seafood dish'],
  [/lomo saltado/i, 'lomo saltado stir fry'],
  [/pollo a la brasa|poller[ií]a/i, 'roasted chicken meal'],
  [/hamburguesa|burger|fast food/i, 'gourmet burger fries'],
  [/pizza|pizzer[ií]a/i, 'wood fired artisan pizza'],
  [/florer[ií]a|flores|ramos?|rosas?/i, 'flower shop bouquet'],
  [/regalos?|detalles|cajas sorpresa/i, 'gift box ribbon'],
  [/taller|reparaci[oó]n|servicio t[eé]cnico|mec[aá]nica/i, 'repair workshop technician'],
  [/gimnasio|entrenamiento|fitness/i, 'fitness gym workout'],
  [/odontolog[ií]a|dentista|cl[ií]nica/i, 'modern dental clinic'],
  [/ferreter[ií]a|carpinter[ií]a|muebles|madera/i, 'woodworking furniture workshop'],
  [/joyer[ií]a|bisuter[ií]a|anillos|collares/i, 'handmade jewelry necklace']
]

function normalizeSearchTerms(rawQuery: string): { primary: string; englishHint: string } {
  const clean = rawQuery.trim().replace(/\s+/g, ' ')
  let englishHint = clean
  for (const [regex, mapped] of SPANISH_TO_ENGLISH_HINTS) {
    if (regex.test(clean)) {
      englishHint = mapped
      break
    }
  }
  return { primary: clean, englishHint }
}

function isCleanPhotoUrl(url: string, title = ''): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return false
  const lowerUrl = url.toLowerCase()
  const lowerTitle = title.toLowerCase()
  if (
    /\.(svg|pdf|tif|tiff|djvu|ogv|webm|mp4)(\?|$)/i.test(lowerUrl) ||
    /(logo|icon|map|chart|diagram|flag|coat_of_arms|signature|location|locator|emblem|seal)/i.test(
      `${lowerUrl} ${lowerTitle}`
    )
  ) {
    return false
  }
  return true
}

async function fetchWikipediaPageImages(
  lang: 'en' | 'es',
  query: string,
  limit = 6
): Promise<WebPhotoResult[]> {
  if (!query.trim()) return []
  const endpoint = `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    query
  )}&gsrlimit=${limit}&prop=pageimages&piprop=thumbnail&pithumbsize=960&format=json&origin=*`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(endpoint, { signal: controller.signal })
    if (!res.ok) return []
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { title?: string; thumbnail?: { source?: string; width?: number; height?: number } }
        >
      }
    }
    const pages = Object.values(json.query?.pages || {})
    const results: WebPhotoResult[] = []
    for (const p of pages) {
      const src = p.thumbnail?.source
      if (!src || !isCleanPhotoUrl(src, p.title || '')) continue
      const w = p.thumbnail?.width || 0
      if (w > 0 && w < 280) continue
      results.push({
        url: src,
        thumbUrl: src,
        title: p.title || query,
        source: 'wikipedia'
      })
    }
    return results
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

async function fetchCommonsPhotos(query: string, limit = 6): Promise<WebPhotoResult[]> {
  if (!query.trim()) return []
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    `${query} filetype:bitmap`
  )}&gsrnamespace=6&gsrlimit=${limit}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json&origin=*`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(endpoint, { signal: controller.signal })
    if (!res.ok) return []
    const json = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string
            imageinfo?: { thumburl?: string; url?: string; mime?: string; thumbwidth?: number }[]
          }
        >
      }
    }
    const pages = Object.values(json.query?.pages || {})
    const results: WebPhotoResult[] = []
    for (const p of pages) {
      const info = p.imageinfo?.[0]
      if (!info) continue
      const mime = (info.mime || '').toLowerCase()
      if (!mime.includes('jpeg') && !mime.includes('png') && !mime.includes('webp')) continue
      const candidate = info.thumburl || info.url
      if (!candidate || !isCleanPhotoUrl(candidate, p.title || '')) continue
      results.push({
        url: candidate,
        thumbUrl: candidate,
        title: (p.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
        source: 'commons'
      })
    }
    return results
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Searches real, reference photography across English/Spanish Wikipedia + Wikimedia Commons
 * without requiring extra API keys. Cached per query so repeated lookups are instantaneous.
 */
export async function searchWebPhotos(rawQuery: string, limit = 6): Promise<WebPhotoResult[]> {
  const cleanKey = rawQuery.trim().toLowerCase()
  if (!cleanKey) return []

  const cached = photoCache.get(cleanKey)
  if (cached && cached.length > 0) {
    return cached.slice(0, limit)
  }

  const { primary, englishHint } = normalizeSearchTerms(rawQuery)
  const queries = Array.from(new Set([englishHint, primary].filter(Boolean)))

  const settled = await Promise.all([
    fetchWikipediaPageImages('en', queries[0], 6),
    fetchWikipediaPageImages('es', primary, 4),
    fetchCommonsPhotos(queries[0], 6)
  ])

  const combined: WebPhotoResult[] = []
  const seen = new Set<string>()
  for (const list of settled) {
    for (const item of list) {
      if (seen.has(item.url)) continue
      seen.add(item.url)
      combined.push(item)
    }
  }

  if (combined.length > 0) {
    photoCache.set(cleanKey, combined)
  }

  return combined.slice(0, limit)
}

export async function searchBestWebPhoto(rawQuery: string): Promise<string | null> {
  const list = await searchWebPhotos(rawQuery, 3)
  return list[0]?.url || null
}
