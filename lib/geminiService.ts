import {
  BranchSiteState,
  CardRadius,
  CardStyle,
  CatalogItem,
  CatalogLayout,
  FontScale,
  FontStyle,
  HeroLayout,
  SectionKey,
  SectionSpacing,
  SelectedElementKey
} from '@/components/ai-builder/types'
import { getContrastTextColor } from '@/components/ai-builder/utils'

const GEMINI_KEY_STORAGE = 'makit_gemini_api_key'
const GEMINI_MODEL_STORAGE = 'makit_gemini_model'
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta'

const PREFERRED_MODELS = [
  'models/gemini-3.8-flash',
  'models/gemini-3.8-flash-lite',
  'models/gemini-flash-latest',
  'models/gemini-3.5-flash',
  'models/gemini-3.0-flash',
  'models/gemini-2.5-flash',
  'models/gemini-2.5-flash-lite',
  'models/gemini-2.0-flash',
  'models/gemini-3.8-pro',
  'models/gemini-pro-latest'
]

export class GeminiNotConfiguredError extends Error {
  constructor() {
    super('GEMINI_NOT_CONFIGURED')
    this.name = 'GeminiNotConfiguredError'
  }
}

export function getEnvGeminiKey(): string {
  return (process.env.NEXT_PUBLIC_GEMINI_API_KEY || '').trim()
}

export function getGeminiApiKey(): string {
  const envKey = getEnvGeminiKey()
  if (envKey) return envKey
  if (typeof window === 'undefined') return ''
  try {
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim()
  } catch {
    return ''
  }
}

export function hasGeminiApiKey(): boolean {
  return getGeminiApiKey().length > 10
}

export function saveGeminiApiKey(key: string): void {
  if (typeof window === 'undefined') return
  const trimmed = key.trim()
  try {
    window.localStorage.removeItem(GEMINI_MODEL_STORAGE)
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE)
    } else {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed)
    }
  } catch {
    // ignore storage errors
  }
}

function getCachedModel(): string {
  if (typeof window === 'undefined') return ''
  try {
    return (window.localStorage.getItem(GEMINI_MODEL_STORAGE) || '').trim()
  } catch {
    return ''
  }
}

function setCachedModel(modelName: string): void {
  if (typeof window === 'undefined') return
  try {
    if (!modelName) {
      window.localStorage.removeItem(GEMINI_MODEL_STORAGE)
    } else {
      window.localStorage.setItem(GEMINI_MODEL_STORAGE, modelName)
    }
  } catch {
    // ignore
  }
}

interface ListedModel {
  name?: string
  supportedGenerationMethods?: string[]
}

async function discoverCandidateModels(apiKey: string): Promise<string[]> {
  const res = await fetch(
    `${GEMINI_API_BASE}/models?key=${encodeURIComponent(apiKey)}`,
    { method: 'GET' }
  )

  if (!res.ok) {
    const errJson = await res.json().catch(() => null)
    const apiMsg = errJson?.error?.message || ''
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      throw new Error(
        apiMsg || 'La API Key de Gemini es inválida o no tiene permisos activos.'
      )
    }
    throw new Error(`No se pudo consultar los modelos disponibles (código ${res.status}).`)
  }

  const data = (await res.json()) as { models?: ListedModel[] }
  const models = Array.isArray(data.models) ? data.models : []

  const usable = models
    .filter((m) => {
      const name = (m.name || '').toLowerCase()
      const methods = m.supportedGenerationMethods || []
      if (!name.startsWith('models/gemini')) return false
      if (!methods.includes('generateContent')) return false
      if (
        name.includes('tts') ||
        name.includes('audio') ||
        name.includes('imagen') ||
        name.includes('image') ||
        name.includes('embedding') ||
        name.includes('robotics') ||
        name.includes('computer-use') ||
        name.includes('thinking')
      ) {
        return false
      }
      return true
    })
    .map((m) => m.name as string)

  // Sort usable models by newest version descending and prefer flash over pro
  const parseVersion = (modelName: string): number => {
    const match = modelName.match(/gemini-(\d+(?:\.\d+)?)/i)
    return match ? parseFloat(match[1]) : 0
  }

  const sortedUsable = [...usable].sort((a, b) => {
    const verDiff = parseVersion(b) - parseVersion(a)
    if (verDiff !== 0) return verDiff
    const aFlash = a.includes('flash') ? 1 : 0
    const bFlash = b.includes('flash') ? 1 : 0
    return bFlash - aFlash
  })

  const ordered: string[] = []
  for (const pref of PREFERRED_MODELS) {
    if (sortedUsable.includes(pref)) ordered.push(pref)
  }
  for (const name of sortedUsable) {
    if (!ordered.includes(name) && name.includes('flash')) ordered.push(name)
  }
  for (const name of sortedUsable) {
    if (!ordered.includes(name)) ordered.push(name)
  }

  return ordered.length > 0 ? ordered : PREFERRED_MODELS
}

interface GeminiFunctionCall {
  name: string
  args?: Record<string, unknown>
}

interface GeminiPart {
  text?: string
  inlineData?: {
    mimeType: string
    data: string
  }
  functionCall?: GeminiFunctionCall
  functionResponse?: {
    name: string
    response: Record<string, unknown>
  }
}

interface GeminiContent {
  role: 'user' | 'model'
  parts: GeminiPart[]
}

function extractJsonFromText<T>(rawText: string): T {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()
  return JSON.parse(cleaned) as T
}

async function postGenerateContent(
  apiKey: string,
  modelName: string,
  body: Record<string, unknown>
): Promise<Response> {
  const normalized = modelName.startsWith('models/') ? modelName : `models/${modelName}`
  return fetch(
    `${GEMINI_API_BASE}/${normalized}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }
  )
}

async function executeGeminiRequest(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) {
    throw new GeminiNotConfiguredError()
  }

  const cached = getCachedModel()
  let candidates = cached ? [cached] : await discoverCandidateModels(apiKey)

  let lastResponse: Response | null = null
  for (let i = 0; i < candidates.length; i++) {
    const modelName = candidates[i]
    const res = await postGenerateContent(apiKey, modelName, body)

    if (res.ok) {
      setCachedModel(modelName)
      return (await res.json()) as Record<string, unknown>
    }

    lastResponse = res
    if (res.status === 404 && cached && i === 0) {
      setCachedModel('')
      const discovered = await discoverCandidateModels(apiKey)
      candidates = discovered.filter((m) => m !== modelName)
      i = -1
      continue
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      const errJson = await res.json().catch(() => null)
      const msg = errJson?.error?.message || ''
      throw new Error(
        msg || 'Tu API Key de Gemini parece inválida o sin permisos. Revísala en "Conectar Gemini IA".'
      )
    }

    if (res.status !== 404) {
      break
    }
  }

  const errJson = lastResponse ? await lastResponse.json().catch(() => null) : null
  const errDetail = errJson?.error?.message || `código ${lastResponse?.status ?? 'desconocido'}`
  throw new Error(`No se pudo generar con Gemini (${errDetail}).`)
}

async function callGeminiJSON<T>(params: {
  systemInstruction: string
  prompt: string
  imageDataUrl?: string
  temperature?: number
}): Promise<T> {
  const parts: GeminiPart[] = [{ text: params.prompt }]

  if (params.imageDataUrl && params.imageDataUrl.startsWith('data:image/')) {
    const match = params.imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/)
    if (match) {
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      })
    }
  }

  const data = await executeGeminiRequest({
    systemInstruction: {
      parts: [{ text: params.systemInstruction }]
    },
    contents: [
      {
        role: 'user',
        parts
      }
    ],
    generationConfig: {
      temperature: params.temperature ?? 0.75,
      responseMimeType: 'application/json'
    }
  })

  const candidates = data.candidates as { content?: { parts?: GeminiPart[] } }[] | undefined
  const text = candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) {
    throw new Error('Gemini no devolvió contenido utilizable. Intenta de nuevo.')
  }

  return extractJsonFromText<T>(text)
}

export async function testGeminiConnection(
  candidateKey?: string
): Promise<{ ok: boolean; model?: string; error?: string }> {
  const apiKey = (candidateKey ?? getGeminiApiKey()).trim()
  if (!apiKey) return { ok: false, error: 'Ingresa una API Key primero.' }

  try {
    setCachedModel('')
    const candidates = await discoverCandidateModels(apiKey)

    let lastStatus = 0
    let lastDetail = ''
    for (const modelName of candidates.slice(0, 12)) {
      const res = await postGenerateContent(apiKey, modelName, {
        contents: [{ role: 'user', parts: [{ text: 'Responde únicamente {"ok":true}' }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          maxOutputTokens: 30
        }
      })

      if (res.ok) {
        setCachedModel(modelName)
        return { ok: true, model: modelName.replace('models/', '') }
      }

      lastStatus = res.status
      const errJson = await res.json().catch(() => null)
      lastDetail = errJson?.error?.message || ''

      if (res.status === 400 || res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: lastDetail || `API Key inválida o sin permisos (código ${res.status}).`
        }
      }
    }

    return {
      ok: false,
      error: `No se pudo validar la clave (código ${lastStatus}${lastDetail ? `: ${lastDetail}` : ''}).`
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red al probar conexión.'
    }
  }
}

const SYSTEM_BASE = `Eres Makit IA, un diseñador web y director creativo experto en ayudar a pequeños comerciantes de Perú y Latinoamérica a construir una página web única y profesional.
Reglas obligatorias:
- Tienes total libertad creativa para moldear colores, gradientes, tipografías, distribuciones, secciones y textos usando las herramientas disponibles.
- Nunca inventes productos falsos en el catálogo si no te lo piden explícitamente; el catálogo es trabajo del dueño.
- Cuida siempre el contraste entre texto y fondo (ej. fondo oscuro = texto claro; fondo claro = texto oscuro).
- Escribe en español natural, cercano y vendedor, sin jerga técnica.`

// =========================================================================
// DESIGN TOOLS (FUNCTION DECLARATIONS) THAT GIVE GEMINI AGENCY OVER THE UI
// =========================================================================

const MAKIT_DESIGN_TOOLS = [
  {
    name: 'set_color_palette',
    description:
      'Define libremente toda la paleta de colores de la página web (fondos, tarjetas, portada/gradiente, textos y color de acento/botones) asegurando contraste legible.',
    parameters: {
      type: 'OBJECT',
      properties: {
        pageBg: { type: 'STRING', description: 'Hex del fondo general de la web (ej: #fffdf9, #0b0f19, #f4f7f5).' },
        surfaceBg: { type: 'STRING', description: 'Hex del fondo de tarjetas y bloques (ej: #ffffff, #141b2d).' },
        navbarBg: { type: 'STRING', description: 'Hex de la barra superior de marca.' },
        navbarTextColor: { type: 'STRING', description: 'Hex del texto en la barra superior.' },
        heroBg: {
          type: 'STRING',
          description: 'Hex sólido o linear-gradient CSS para el fondo de portada (ej: linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)).'
        },
        heroTextColor: { type: 'STRING', description: 'Hex legible para títulos sobre heroBg.' },
        textColor: { type: 'STRING', description: 'Hex del texto principal sobre pageBg y surfaceBg.' },
        mutedTextColor: { type: 'STRING', description: 'Hex del texto secundario.' },
        accentColor: { type: 'STRING', description: 'Hex vibrante principal para botones, precios y detalles.' },
        borderColor: { type: 'STRING', description: 'Hex suave para bordes.' }
      },
      required: ['pageBg', 'surfaceBg', 'heroBg', 'heroTextColor', 'textColor', 'accentColor']
    }
  },
  {
    name: 'set_layout_and_typography',
    description:
      'Moldea la distribución visual, tipografía, redondez, estilo de tarjetas y espaciado de la página web.',
    parameters: {
      type: 'OBJECT',
      properties: {
        heroLayout: {
          type: 'STRING',
          enum: ['centered', 'split-left', 'banner-card', 'minimal'],
          description: 'Distribución de la portada.'
        },
        catalogLayout: {
          type: 'STRING',
          enum: ['grid-2', 'list', 'grid-3', 'showcase'],
          description: 'Forma de mostrar los productos o servicios.'
        },
        cardRadius: {
          type: 'STRING',
          enum: ['sharp', 'medium', 'rounded', 'pill']
        },
        cardStyle: {
          type: 'STRING',
          enum: ['outlined', 'elevated', 'soft', 'minimal']
        },
        fontStyle: {
          type: 'STRING',
          enum: ['sans', 'serif', 'display', 'rounded']
        },
        fontScale: {
          type: 'STRING',
          enum: ['compact', 'normal', 'large']
        },
        sectionSpacing: {
          type: 'STRING',
          enum: ['compact', 'normal', 'airy']
        },
        cardElevation: {
          type: 'BOOLEAN',
          description: 'Si las tarjetas tienen efecto de elevación suave.'
        }
      },
      required: ['heroLayout', 'catalogLayout', 'cardRadius', 'cardStyle', 'fontStyle']
    }
  },
  {
    name: 'configure_sections',
    description:
      'Define qué secciones modulares aparecen en la web y en qué orden.',
    parameters: {
      type: 'OBJECT',
      properties: {
        sectionOrder: {
          type: 'ARRAY',
          items: {
            type: 'STRING',
            enum: ['promoBanner', 'hero', 'highlights', 'catalog', 'story', 'testimonials', 'contact']
          },
          description: 'Lista ordenada de bloques visibles en la página.'
        },
        hiddenSections: {
          type: 'ARRAY',
          items: {
            type: 'STRING',
            enum: ['promoBanner', 'hero', 'highlights', 'catalog', 'story', 'testimonials', 'contact']
          }
        }
      },
      required: ['sectionOrder']
    }
  },
  {
    name: 'update_hero_content',
    description: 'Redacta o cambia la etiqueta superior, título principal, subtítulo y botón de la portada.',
    parameters: {
      type: 'OBJECT',
      properties: {
        heroBadge: { type: 'STRING', description: 'Etiqueta corta encima del título (2-5 palabras).' },
        heroTitle: { type: 'STRING', description: 'Titular principal atractivo (máximo 8 palabras).' },
        heroSubtitle: { type: 'STRING', description: 'Subtítulo claro y vendedor (máximo 18 palabras).' },
        buttonText: { type: 'STRING', description: 'Texto del botón principal (2-4 palabras).' },
        secondaryButtonText: { type: 'STRING', description: 'Opcional, botón secundario corto o vacío.' }
      },
      required: ['heroTitle', 'heroSubtitle', 'buttonText']
    }
  },
  {
    name: 'set_promo_banner',
    description: 'Configura la franja superior de anuncio o promoción.',
    parameters: {
      type: 'OBJECT',
      properties: {
        promoText: { type: 'STRING', description: 'Mensaje corto con 1 emoji para la barra superior.' },
        promoBgColor: { type: 'STRING', description: 'Color hex de fondo para la franja.' }
      },
      required: ['promoText', 'promoBgColor']
    }
  },
  {
    name: 'set_highlights',
    description: 'Define 3 beneficios o puntos fuertes clave del negocio (tarjetas de confianza).',
    parameters: {
      type: 'OBJECT',
      properties: {
        highlights: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              emoji: { type: 'STRING' },
              title: { type: 'STRING' },
              detail: { type: 'STRING' }
            },
            required: ['emoji', 'title', 'detail']
          }
        }
      },
      required: ['highlights']
    }
  },
  {
    name: 'set_story_section',
    description: 'Redacta la sección de historia o sobre nosotros del negocio.',
    parameters: {
      type: 'OBJECT',
      properties: {
        storyTitle: { type: 'STRING' },
        storyText: { type: 'STRING' }
      },
      required: ['storyTitle', 'storyText']
    }
  },
  {
    name: 'set_testimonials',
    description: 'Crea 2 opiniones realistas de ejemplo de clientes para inspirar confianza (editable por el dueño).',
    parameters: {
      type: 'OBJECT',
      properties: {
        testimonials: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              author: { type: 'STRING' },
              quote: { type: 'STRING' }
            },
            required: ['author', 'quote']
          }
        }
      },
      required: ['testimonials']
    }
  },
  {
    name: 'configure_catalog_vocabulary',
    description:
      'Adapta el título del catálogo, palabras clave y categorías al giro exacto del negocio sin agregar ítems falsos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        catalogTitle: { type: 'STRING', description: 'Ej: Nuestra Carta, Servicios y Tarifas, Colección.' },
        itemSingular: { type: 'STRING', description: 'Ej: plato, corte, torta, prenda, servicio.' },
        itemPlural: { type: 'STRING', description: 'Ej: platos, cortes, tortas, prendas, servicios.' },
        orderAction: { type: 'STRING', description: 'Texto del botón en cada tarjeta (Ej: Pedir ahora, Reservar cita).' },
        featuredBadge: { type: 'STRING', description: 'Insignia de destacado (Ej: Más pedido, Favorito).' },
        categories: {
          type: 'ARRAY',
          items: { type: 'STRING' },
          description: '2 a 4 categorías naturales para ordenar su catálogo.'
        }
      },
      required: ['catalogTitle', 'itemSingular', 'itemPlural', 'orderAction', 'categories']
    }
  },
  {
    name: 'set_contact_details',
    description: 'Personaliza el título de contacto y métodos de pago sugeridos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        contactTitle: { type: 'STRING' },
        paymentMethods: {
          type: 'ARRAY',
          items: { type: 'STRING' }
        }
      },
      required: ['contactTitle']
    }
  }
]

const TOOL_LABELS: Record<string, string> = {
  set_color_palette: 'paleta de colores',
  set_layout_and_typography: 'distribución y letra',
  configure_sections: 'secciones de la página',
  update_hero_content: 'portada y textos',
  set_promo_banner: 'franja de anuncio',
  set_highlights: 'puntos fuertes',
  set_story_section: 'historia del negocio',
  set_testimonials: 'opiniones',
  configure_catalog_vocabulary: 'estructura del catálogo',
  set_contact_details: 'bloque de contacto'
}

function safeHex(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback
  const v = val.trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : fallback
}

function applyToolCallToBranch(
  branch: BranchSiteState,
  toolName: string,
  args: Record<string, unknown> = {}
): BranchSiteState {
  const next: BranchSiteState = {
    ...branch,
    design: { ...branch.design },
    sectionOrder: [...branch.sectionOrder],
    hiddenSections: [...branch.hiddenSections],
    categories: [...branch.categories],
    paymentMethods: [...branch.paymentMethods],
    highlights: branch.highlights.map((h) => ({ ...h })),
    testimonials: branch.testimonials.map((t) => ({ ...t })),
    items: branch.items.map((i) => ({ ...i }))
  }

  switch (toolName) {
    case 'set_color_palette': {
      const pageBg = safeHex(args.pageBg, next.design.pageBg)
      const surfaceBg = safeHex(args.surfaceBg, next.design.surfaceBg)
      const accentColor = safeHex(args.accentColor, next.design.accentColor)
      const rawHeroBg = typeof args.heroBg === 'string' && args.heroBg.trim() ? args.heroBg.trim() : next.design.heroBg
      const heroTextColor =
        typeof args.heroTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.heroTextColor.trim())
          ? args.heroTextColor.trim()
          : rawHeroBg.startsWith('#')
          ? getContrastTextColor(rawHeroBg)
          : next.design.heroTextColor

      const textColor =
        pageBg.length === 7
          ? safeHex(args.textColor, getContrastTextColor(pageBg))
          : safeHex(args.textColor, next.design.textColor)

      const navbarBg = safeHex(args.navbarBg, surfaceBg)
      const navbarTextColor =
        navbarBg.length === 7
          ? safeHex(args.navbarTextColor, getContrastTextColor(navbarBg))
          : safeHex(args.navbarTextColor, textColor)

      next.design = {
        ...next.design,
        pageBg,
        surfaceBg,
        navbarBg,
        navbarTextColor,
        heroBg: rawHeroBg,
        heroTextColor,
        textColor,
        mutedTextColor: safeHex(args.mutedTextColor, next.design.mutedTextColor),
        accentColor,
        borderColor: safeHex(args.borderColor, next.design.borderColor)
      }
      break
    }

    case 'set_layout_and_typography': {
      const heroLayouts: HeroLayout[] = ['centered', 'split-left', 'banner-card', 'minimal']
      const catalogLayouts: CatalogLayout[] = ['grid-2', 'list', 'grid-3', 'showcase']
      const radii: CardRadius[] = ['sharp', 'medium', 'rounded', 'pill']
      const styles: CardStyle[] = ['outlined', 'elevated', 'soft', 'minimal']
      const fonts: FontStyle[] = ['sans', 'serif', 'display', 'rounded']
      const scales: FontScale[] = ['compact', 'normal', 'large']
      const spacings: SectionSpacing[] = ['compact', 'normal', 'airy']

      if (heroLayouts.includes(args.heroLayout as HeroLayout)) {
        next.design.heroLayout = args.heroLayout as HeroLayout
      }
      if (catalogLayouts.includes(args.catalogLayout as CatalogLayout)) {
        next.design.catalogLayout = args.catalogLayout as CatalogLayout
      }
      if (radii.includes(args.cardRadius as CardRadius)) {
        next.design.cardRadius = args.cardRadius as CardRadius
      }
      if (styles.includes(args.cardStyle as CardStyle)) {
        next.design.cardStyle = args.cardStyle as CardStyle
      }
      if (fonts.includes(args.fontStyle as FontStyle)) {
        next.design.fontStyle = args.fontStyle as FontStyle
      }
      if (scales.includes(args.fontScale as FontScale)) {
        next.design.fontScale = args.fontScale as FontScale
      }
      if (spacings.includes(args.sectionSpacing as SectionSpacing)) {
        next.design.sectionSpacing = args.sectionSpacing as SectionSpacing
      }
      if (typeof args.cardElevation === 'boolean') {
        next.design.cardElevation = args.cardElevation
      }
      break
    }

    case 'configure_sections': {
      const valid: SectionKey[] = [
        'promoBanner',
        'hero',
        'highlights',
        'catalog',
        'story',
        'testimonials',
        'contact'
      ]
      if (Array.isArray(args.sectionOrder)) {
        const cleaned = args.sectionOrder.filter((s): s is SectionKey =>
          valid.includes(s as SectionKey)
        )
        if (!cleaned.includes('catalog')) cleaned.push('catalog')
        if (!cleaned.includes('contact')) cleaned.push('contact')
        next.sectionOrder = Array.from(new Set(cleaned))
      }
      if (Array.isArray(args.hiddenSections)) {
        next.hiddenSections = args.hiddenSections.filter((s): s is SectionKey =>
          valid.includes(s as SectionKey)
        )
      }
      break
    }

    case 'update_hero_content': {
      if (typeof args.heroBadge === 'string') next.heroBadge = args.heroBadge
      if (typeof args.heroTitle === 'string' && args.heroTitle.trim()) {
        next.heroTitle = args.heroTitle.trim()
      }
      if (typeof args.heroSubtitle === 'string') next.heroSubtitle = args.heroSubtitle.trim()
      if (typeof args.buttonText === 'string' && args.buttonText.trim()) {
        next.buttonText = args.buttonText.trim()
      }
      if (typeof args.secondaryButtonText === 'string') {
        next.secondaryButtonText = args.secondaryButtonText.trim()
      }
      break
    }

    case 'set_promo_banner': {
      if (typeof args.promoText === 'string' && args.promoText.trim()) {
        next.promoText = args.promoText.trim()
      }
      if (typeof args.promoBgColor === 'string') {
        next.promoBgColor = safeHex(args.promoBgColor, next.promoBgColor)
      }
      if (!next.sectionOrder.includes('promoBanner')) {
        next.sectionOrder = ['promoBanner', ...next.sectionOrder]
      }
      next.hiddenSections = next.hiddenSections.filter((s) => s !== 'promoBanner')
      break
    }

    case 'set_highlights': {
      if (Array.isArray(args.highlights)) {
        next.highlights = args.highlights.slice(0, 4).map((raw, idx) => {
          const item = raw as { emoji?: string; title?: string; detail?: string }
          return {
            id: `hl-${Date.now().toString(36)}-${idx}`,
            emoji: (item.emoji || '✨').slice(0, 4),
            title: item.title || 'Beneficio',
            detail: item.detail || ''
          }
        })
        if (!next.sectionOrder.includes('highlights')) {
          const heroIdx = next.sectionOrder.indexOf('hero')
          next.sectionOrder.splice(heroIdx >= 0 ? heroIdx + 1 : 0, 0, 'highlights')
        }
        next.hiddenSections = next.hiddenSections.filter((s) => s !== 'highlights')
      }
      break
    }

    case 'set_story_section': {
      if (typeof args.storyTitle === 'string' && args.storyTitle.trim()) {
        next.storyTitle = args.storyTitle.trim()
      }
      if (typeof args.storyText === 'string' && args.storyText.trim()) {
        next.storyText = args.storyText.trim()
      }
      if (!next.sectionOrder.includes('story')) {
        const contactIdx = next.sectionOrder.indexOf('contact')
        next.sectionOrder.splice(
          contactIdx >= 0 ? contactIdx : next.sectionOrder.length,
          0,
          'story'
        )
      }
      next.hiddenSections = next.hiddenSections.filter((s) => s !== 'story')
      break
    }

    case 'set_testimonials': {
      if (Array.isArray(args.testimonials)) {
        next.testimonials = args.testimonials.slice(0, 3).map((raw, idx) => {
          const t = raw as { author?: string; quote?: string }
          return {
            id: `test-${Date.now().toString(36)}-${idx}`,
            author: t.author || 'Cliente',
            quote: t.quote || ''
          }
        })
        if (!next.sectionOrder.includes('testimonials')) {
          const contactIdx = next.sectionOrder.indexOf('contact')
          next.sectionOrder.splice(
            contactIdx >= 0 ? contactIdx : next.sectionOrder.length,
            0,
            'testimonials'
          )
        }
        next.hiddenSections = next.hiddenSections.filter((s) => s !== 'testimonials')
      }
      break
    }

    case 'configure_catalog_vocabulary': {
      if (typeof args.catalogTitle === 'string' && args.catalogTitle.trim()) {
        next.catalogTitle = args.catalogTitle.trim()
      }
      if (typeof args.itemSingular === 'string' && args.itemSingular.trim()) {
        next.itemSingular = args.itemSingular.trim().toLowerCase()
      }
      if (typeof args.itemPlural === 'string' && args.itemPlural.trim()) {
        next.itemPlural = args.itemPlural.trim().toLowerCase()
      }
      if (typeof args.orderAction === 'string' && args.orderAction.trim()) {
        next.orderAction = args.orderAction.trim()
      }
      if (typeof args.featuredBadge === 'string' && args.featuredBadge.trim()) {
        next.featuredBadge = args.featuredBadge.trim()
      }
      if (Array.isArray(args.categories) && args.categories.length > 0) {
        next.categories = args.categories
          .map((c) => String(c).trim())
          .filter(Boolean)
          .slice(0, 5)
      }
      break
    }

    case 'set_contact_details': {
      if (typeof args.contactTitle === 'string' && args.contactTitle.trim()) {
        next.contactTitle = args.contactTitle.trim()
      }
      if (Array.isArray(args.paymentMethods) && args.paymentMethods.length > 0) {
        next.paymentMethods = args.paymentMethods.map((p) => String(p).trim()).filter(Boolean)
      }
      break
    }
  }

  return next
}

async function runGeminiToolLoop(params: {
  branch: BranchSiteState
  prompt: string
  allowedTools?: string[]
  maxTurns?: number
}): Promise<{ branch: BranchSiteState; appliedLabels: string[]; summary: string }> {
  let workingBranch: BranchSiteState = {
    ...params.branch,
    design: { ...params.branch.design }
  }
  const appliedToolNames: string[] = []
  let finalSummary = ''

  const contents: GeminiContent[] = [
    {
      role: 'user',
      parts: [{ text: params.prompt }]
    }
  ]

  const turns = params.maxTurns ?? 3
  const filteredDecls = params.allowedTools
    ? MAKIT_DESIGN_TOOLS.filter((t) => params.allowedTools!.includes(t.name))
    : MAKIT_DESIGN_TOOLS

  for (let turn = 0; turn < turns; turn++) {
    const resData = await executeGeminiRequest({
      systemInstruction: {
        parts: [
          {
            text: `${SYSTEM_BASE}
Cuando uses herramientas, invoca varias en paralelo en un mismo turno para moldear la web de forma completa y coherente.`
          }
        ]
      },
      contents,
      tools: [{ functionDeclarations: filteredDecls }],
      toolConfig: {
        functionCallingConfig: {
          mode: turn === 0 ? 'ANY' : 'AUTO',
          ...(turn === 0 && params.allowedTools
            ? { allowedFunctionNames: params.allowedTools }
            : {})
        }
      },
      generationConfig: {
        temperature: 0.85
      }
    })

    const candidates = resData.candidates as { content?: GeminiContent }[] | undefined
    const modelContent = candidates?.[0]?.content
    if (!modelContent || !Array.isArray(modelContent.parts)) break

    contents.push(modelContent)

    const functionCalls = modelContent.parts
      .map((p) => p.functionCall)
      .filter((fc): fc is GeminiFunctionCall => Boolean(fc && fc.name))

    const textParts = modelContent.parts
      .map((p) => p.text)
      .filter((t): t is string => Boolean(t))
    if (textParts.length > 0) {
      finalSummary = textParts.join(' ').trim()
    }

    if (functionCalls.length === 0) {
      break
    }

    const responseParts: GeminiPart[] = []
    for (const fc of functionCalls) {
      workingBranch = applyToolCallToBranch(workingBranch, fc.name, fc.args || {})
      if (!appliedToolNames.includes(fc.name)) {
        appliedToolNames.push(fc.name)
      }
      responseParts.push({
        functionResponse: {
          name: fc.name,
          response: { ok: true, status: 'applied_to_live_canvas' }
        }
      })
    }

    contents.push({
      role: 'user',
      parts: responseParts
    })
  }

  const appliedLabels = appliedToolNames.map((n) => TOOL_LABELS[n] || n)
  workingBranch.lastMoldedSummary =
    appliedLabels.length > 0
      ? `Moldeado por IA: ${appliedLabels.join(', ')}`
      : workingBranch.lastMoldedSummary

  return {
    branch: workingBranch,
    appliedLabels,
    summary: finalSummary
  }
}

// =========================================================================
// PUBLIC ZERO-PROMPT AI CAPABILITIES
// =========================================================================

/**
 * Molds an entire custom website visually using Gemini's design tools.
 * Intentionally leaves `items` empty so the merchant builds their own catalog.
 */
export async function moldInitialSiteWithAI(
  branch: BranchSiteState
): Promise<{ branch: BranchSiteState; appliedLabels: string[] }> {
  const invisiblePrompt = `
Un pequeño comerciante quiere crear su página web desde cero.
Datos que compartió:
- Nombre del negocio: "${branch.businessName || 'Mi Negocio'}"
- Qué ofrece o vende: "${branch.businessConcept || 'Negocio local de venta y atención directa por WhatsApp'}"
- Vibra / estilo que le atrae: "${branch.personalityMood || 'Moderno y limpio'}"
- Horario / zona: "${branch.addressOrHours || 'No especificado'}"

Usa TUS HERRAMIENTAS DE DISEÑO (llama múltiples en paralelo) para moldear toda la apariencia y estructura de su web:
1. "set_color_palette": Crea una paleta de colores única y armoniosa para ESTE tipo de negocio (por ejemplo, tonos cálidos crema/terracota para panadería, verdes frescos para florería, oscuro elegante para barbería, etc. — nunca uses siempre los mismos colores).
2. "set_layout_and_typography": Elige el heroLayout, catalogLayout, cardRadius, cardStyle y fontStyle ideales.
3. "update_hero_content": Escribe heroBadge, heroTitle, heroSubtitle y buttonText específicos para su giro y nombre.
4. "set_promo_banner" y "set_highlights": Crea una franja superior útil y 3 puntos fuertes reales para su tipo de negocio.
5. "set_story_section": Escribe una breve presentación ("Sobre nosotros") cercana y auténtica.
6. "configure_catalog_vocabulary": Adapta catalogTitle, itemSingular, itemPlural, orderAction y categories a su giro (NO crees productos falsos; el catálogo lo llenará la persona).
7. "configure_sections": Ordena las secciones que mejor luzcan (ej. promoBanner, hero, highlights, catalog, story, contact).

Ejecuta las herramientas ahora y luego resume brevemente en 1 línea qué estilo creaste.`

  const res = await runGeminiToolLoop({
    branch,
    prompt: invisiblePrompt,
    maxTurns: 3
  })

  return { branch: res.branch, appliedLabels: res.appliedLabels }
}

/**
 * Freely molds a selected section OR the overall visual design via AI tools
 * when the user taps an intention chip on the canvas / companion.
 */
export async function moldElementOrStyleWithAI(input: {
  branch: BranchSiteState
  element: SelectedElementKey | 'wholePage'
  intent: string
}): Promise<{ branch: BranchSiteState; appliedLabels: string[] }> {
  const b = input.branch

  const toolHintsByElement: Record<string, string[]> = {
    wholePage: [
      'set_color_palette',
      'set_layout_and_typography',
      'configure_sections',
      'update_hero_content'
    ],
    navbar: ['set_color_palette'],
    brand: ['set_color_palette'],
    promoBanner: ['set_promo_banner'],
    heroSection: ['set_color_palette', 'set_layout_and_typography', 'update_hero_content'],
    heroBadge: ['update_hero_content'],
    heroTitle: ['update_hero_content'],
    heroSubtitle: ['update_hero_content'],
    ctaButton: ['update_hero_content', 'set_color_palette'],
    highlightsSection: ['set_highlights', 'set_layout_and_typography'],
    catalogSection: ['configure_catalog_vocabulary', 'set_layout_and_typography', 'set_color_palette'],
    storySection: ['set_story_section'],
    testimonialsSection: ['set_testimonials'],
    contactSection: ['set_contact_details']
  }

  const allowedTools = toolHintsByElement[input.element] || toolHintsByElement.wholePage

  const invisiblePrompt = `
El comerciante está editando directamente su página web y seleccionó: "${input.element}".
Contexto actual de su web:
- Nombre: "${b.businessName || 'Mi Negocio'}"
- Giro: "${b.businessConcept || 'Comercio local'}"
- Paleta actual: pageBg=${b.design.pageBg}, heroBg=${b.design.heroBg}, accent=${b.design.accentColor}
- Layout actual: heroLayout=${b.design.heroLayout}, catalogLayout=${b.design.catalogLayout}, font=${b.design.fontStyle}, cardStyle=${b.design.cardStyle}
- Hero actual: badge="${b.heroBadge}" | título="${b.heroTitle}" | subtítulo="${b.heroSubtitle}" | botón="${b.buttonText}"
- Secciones actuales: ${b.sectionOrder.join(', ')}

Intención elegida por la persona (sin escribir prompt): "${input.intent}".

Usa las herramientas disponibles para transformar visualmente y/o redactar lo necesario cumpliendo exactamente esa intención, respetando la identidad real de su negocio.`

  const res = await runGeminiToolLoop({
    branch: b,
    prompt: invisiblePrompt,
    allowedTools,
    maxTurns: 2
  })

  return { branch: res.branch, appliedLabels: res.appliedLabels }
}

/**
 * Generates 3 tailored text alternatives for whichever text element is clicked.
 */
export async function generateElementSuggestionsWithAI(input: {
  element: SelectedElementKey
  intent: string
  branch: BranchSiteState
}): Promise<string[]> {
  const b = input.branch
  const itemNames = b.items.slice(0, 5).map((i) => i.name).join(', ')

  const fieldContextMap: Record<string, { fieldName: string; currentValue: string; rule: string }> = {
    brand: {
      fieldName: 'Nombre o firma de marca',
      currentValue: b.businessName,
      rule: 'Mantén la esencia de su nombre comercial, máximo 4 palabras.'
    },
    promoBanner: {
      fieldName: 'Franja superior de anuncio',
      currentValue: b.promoText,
      rule: '1 frase corta con 1 emoji, máximo 10 palabras.'
    },
    heroBadge: {
      fieldName: 'Etiqueta superior de portada',
      currentValue: b.heroBadge,
      rule: '2 a 5 palabras cortas.'
    },
    heroTitle: {
      fieldName: 'Título principal de la portada',
      currentValue: b.heroTitle,
      rule: 'Máximo 8 palabras, potente y claro.'
    },
    heroSubtitle: {
      fieldName: 'Subtítulo de bienvenida',
      currentValue: b.heroSubtitle,
      rule: 'Máximo 18 palabras.'
    },
    ctaButton: {
      fieldName: 'Texto del botón principal',
      currentValue: b.buttonText,
      rule: '2 a 4 palabras orientadas a acción en WhatsApp.'
    },
    catalogSection: {
      fieldName: 'Título del catálogo',
      currentValue: b.catalogTitle,
      rule: '2 a 4 palabras claras.'
    }
  }

  const target = fieldContextMap[input.element] || fieldContextMap.heroTitle

  const invisiblePrompt = `
El comerciante seleccionó "${target.fieldName}" en su web.
Negocio: "${b.businessName || 'Mi Negocio'}" — "${b.businessConcept || 'Comercio local'}"
Ítems cargados: ${itemNames || 'Aún ninguno'}
Texto actual: "${target.currentValue}"
Intención elegida: "${input.intent}"

Regla: ${target.rule}
Devuelve JSON exacto: {"options": ["opción 1", "opción 2", "opción 3"]}`

  const res = await callGeminiJSON<{ options: string[] }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return Array.isArray(res.options) ? res.options.slice(0, 3) : []
}

export async function suggestBusinessNamesWithAI(input: {
  businessConcept: string
  personalityMood: string
}): Promise<string[]> {
  const invisiblePrompt = `
Un emprendedor busca ideas de nombre para su negocio.
- Qué ofrece: "${input.businessConcept || 'Negocio local'}"
- Vibra / estilo: "${input.personalityMood}"

Genera 3 nombres cortos, memorables y atractivos (máximo 4 palabras cada uno).
Devuelve JSON: {"names": ["Nombre 1", "Nombre 2", "Nombre 3"]}`

  const res = await callGeminiJSON<{ names: string[] }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.9
  })

  return Array.isArray(res.names) ? res.names.slice(0, 3) : []
}

export async function improveProductWithAI(input: {
  item: CatalogItem
  intent: string
  branch: BranchSiteState
}): Promise<{ name: string; description: string; badge?: string }> {
  const b = input.branch
  const invisiblePrompt = `
El comerciante seleccionó un ${b.itemSingular} de su catálogo para mejorarlo con IA.
Negocio: "${b.businessName || 'Mi Negocio'}" (${b.businessConcept || 'Comercio local'})
Ítem actual:
- Nombre: "${input.item.name}"
- Precio: S/. ${input.item.price}
- Descripción actual: "${input.item.description}"
- Categoría: "${input.item.category}"

Intención: "${input.intent}"

Devuelve JSON con:
- "name": nombre mejorado (manteniendo qué producto es, máximo 7 palabras)
- "description": descripción atractiva, clara y vendedora (máximo 24 palabras)
- "badge": etiqueta corta opcional de 1-2 palabras si aplica, o cadena vacía ""`

  return callGeminiJSON<{ name: string; description: string; badge?: string }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.8
  })
}

export async function improveAllCatalogItemsWithAI(
  branch: BranchSiteState
): Promise<{ id: string; description: string }[]> {
  if (branch.items.length === 0) return []
  const itemsPayload = branch.items
    .map((i) => `id="${i.id}" | nombre="${i.name}" | precio=S/.${i.price} | actual="${i.description}"`)
    .join('\n')

  const invisiblePrompt = `
Mejora las descripciones de los ${branch.itemPlural} de "${branch.businessName || 'Mi Negocio'}" (${branch.businessConcept || 'Comercio local'}) con tono "${branch.personalityMood}".
Hazlas claras, naturales y vendedoras en máximo 20 palabras cada una.
Ítems:
${itemsPayload}

Devuelve JSON: {"items": [{"id": "...", "description": "..."}]}`

  const res = await callGeminiJSON<{ items: { id: string; description: string }[] }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.8
  })

  return Array.isArray(res.items) ? res.items : []
}

export async function analyzeProductImageWithAI(input: {
  imageDataUrl: string
  branch: BranchSiteState
}): Promise<{ name: string; description: string; category: string; suggestedPrice: number }> {
  const b = input.branch
  const cats = b.categories.length > 0 ? b.categories : ['Destacados', 'General']

  const invisiblePrompt = `
El comerciante subió una foto real de su ${b.itemSingular} para agregarlo a su página web.
Negocio: "${b.businessName || 'Mi Negocio'}" (${b.businessConcept || 'Comercio local'})
Categorías actuales: ${cats.join(', ')}

Observa la imagen adjunta y devuelve JSON exacto:
- "name": nombre claro y atractivo de lo que se ve en la foto (máximo 6 palabras)
- "description": descripción breve destacando lo que se aprecia (máximo 22 palabras)
- "category": la categoría más adecuada entre [${cats.map((c) => `"${c}"`).join(', ')}] (o una nueva corta de 1-2 palabras si ninguna encaja)
- "suggestedPrice": precio estimado razonable en Soles peruanos (número entero)`

  return callGeminiJSON<{
    name: string
    description: string
    category: string
    suggestedPrice: number
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    imageDataUrl: input.imageDataUrl,
    temperature: 0.65
  })
}

export async function suggestMoreCatalogItemsWithAI(
  branch: BranchSiteState
): Promise<
  {
    name: string
    price: number
    description: string
    category: string
    emoji: string
  }[]
> {
  const existing = branch.items.map((i) => `${i.name} (S/. ${i.price})`).join('; ')
  const cats = branch.categories.length > 0 ? branch.categories : ['General']

  const invisiblePrompt = `
Negocio: "${branch.businessName || 'Mi Negocio'}"
Qué ofrece: "${branch.businessConcept || 'Comercio local'}"
Ítems que ya agregó el dueño: ${existing || 'Ninguno aún'}

El dueño pidió ideas opcionales para ampliar su catálogo de ${branch.itemPlural}.
Sugiere 3 ${branch.itemPlural} realistas y variados para ESTE negocio que no repitan los existentes.
Devuelve JSON:
{
  "suggestions": [
    {
      "name": "...",
      "price": 30,
      "description": "máximo 20 palabras",
      "category": "${cats[0]}",
      "emoji": "1 emoji representativo"
    }
  ]
}`

  const res = await callGeminiJSON<{
    suggestions: {
      name: string
      price: number
      description: string
      category: string
      emoji: string
    }[]
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : []
}

/**
 * Generates an alternative branch in the Version Tree using Gemini's full design tools.
 */
export async function generateAlternativeBranchWithAI(input: {
  principalBranch: BranchSiteState
  direction: string
}): Promise<{ branch: BranchSiteState; reason: string }> {
  const p = input.principalBranch
  const invisiblePrompt = `
El comerciante quiere crear una Rama Alternativa en su Árbol de Versiones para comparar un diseño distinto, manteniendo sus productos intactos.
Negocio: "${p.businessName || 'Mi Negocio'}" (${p.businessConcept || 'Comercio local'})
Diseño actual (Rama Principal):
- Fondos actuales: pageBg=${p.design.pageBg}, heroBg=${p.design.heroBg}, accent=${p.design.accentColor}
- Layout actual: heroLayout=${p.design.heroLayout}, catalogLayout=${p.design.catalogLayout}, font=${p.design.fontStyle}
- Título actual: "${p.heroTitle}"

Nueva dirección creativa solicitada para la Rama Alternativa: "${input.direction}".

Usa TUS HERRAMIENTAS DE DISEÑO ("set_color_palette", "set_layout_and_typography", "update_hero_content") para proponer una versión visiblemente distinta (otros colores, otro layout de portada o catálogo, otra tipografía y textos frescos). Luego explica en 1 frase corta por qué esta propuesta alternativa funciona.`

  const res = await runGeminiToolLoop({
    branch: p,
    prompt: invisiblePrompt,
    allowedTools: [
      'set_color_palette',
      'set_layout_and_typography',
      'update_hero_content',
      'set_promo_banner'
    ],
    maxTurns: 2
  })

  return {
    branch: res.branch,
    reason:
      res.summary ||
      'Propuesta visual alternativa creada con una nueva combinación de colores, distribución y enfoque comercial.'
  }
}

export async function compareBranchesWithAI(input: {
  principalBranch: BranchSiteState
  alternativeBranch: BranchSiteState
}): Promise<{ recommended: 'principal' | 'alternativa'; headline: string; reason: string }> {
  const p = input.principalBranch
  const a = input.alternativeBranch
  const invisiblePrompt = `
Compara dos versiones reales de la web de "${p.businessName || 'Mi Negocio'}" (${p.businessConcept || 'Comercio local'}):

Versión A (Rama Principal):
- Colores: fondo ${p.design.pageBg}, acento ${p.design.accentColor}
- Layouts: portada ${p.design.heroLayout}, catálogo ${p.design.catalogLayout}, fuente ${p.design.fontStyle}
- Título: "${p.heroTitle}" | Botón: "${p.buttonText}"

Versión B (Rama Alternativa):
- Colores: fondo ${a.design.pageBg}, acento ${a.design.accentColor}
- Layouts: portada ${a.design.heroLayout}, catálogo ${a.design.catalogLayout}, fuente ${a.design.fontStyle}
- Título: "${a.heroTitle}" | Botón: "${a.buttonText}"

Evalúa cuál comunica mejor valor y resulta más clara y atractiva para sus clientes.
Devuelve JSON:
{
  "recommended": "principal" o "alternativa",
  "headline": "Recomendación en máximo 10 palabras",
  "reason": "Explicación práctica y clara en máximo 35 palabras"
}`

  return callGeminiJSON<{
    recommended: 'principal' | 'alternativa'
    headline: string
    reason: string
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.7
  })
}

export async function completeMissingAuditWithAI(
  branch: BranchSiteState
): Promise<{
  heroSubtitle?: string
  itemDescriptions: { id: string; description: string }[]
}> {
  const missingItems = branch.items.filter((i) => !i.description.trim())

  const invisiblePrompt = `
El comerciante va a publicar su web y le faltan algunos textos. Complétalos por él:
- Negocio: "${branch.businessName || 'Mi Negocio'}" (${branch.businessConcept || 'Comercio local'})
- ¿Falta subtítulo de bienvenida?: ${!branch.heroSubtitle.trim() ? 'SÍ' : 'NO'}
- Ítems sin descripción: ${
    missingItems.length > 0
      ? missingItems.map((i) => `id="${i.id}", nombre="${i.name}", precio=S/.${i.price}`).join(' | ')
      : 'Ninguno'
  }

Devuelve JSON:
{
  "heroSubtitle": "solo si faltaba, máximo 15 palabras, sino cadena vacía",
  "itemDescriptions": [
    { "id": "...", "description": "descripción breve de máximo 20 palabras" }
  ]
}`

  return callGeminiJSON<{
    heroSubtitle?: string
    itemDescriptions: { id: string; description: string }[]
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.75
  })
}

export async function generateWhatsAppLaunchMessageWithAI(input: {
  branch: BranchSiteState
  fullDomain: string
}): Promise<string> {
  const b = input.branch
  const topItems = b.items
    .slice(0, 4)
    .map((i) => `${i.name} (S/. ${i.price.toFixed(2)})`)
    .join(', ')

  const invisiblePrompt = `
Redacta un mensaje corto y entusiasta listo para pegar en WhatsApp (estados o clientes) anunciando la nueva página web del negocio.
- Negocio: "${b.businessName || 'Mi Negocio'}"
- Subtítulo: "${b.heroSubtitle}"
- Destacados: ${topItems || b.businessConcept}
- Link web: https://${input.fullDomain}

Incluye formato WhatsApp (*negritas*) y máximo 4 emojis naturales. Devuelve JSON: {"message": "..."}`

  const res = await callGeminiJSON<{ message: string }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return res.message || ''
}
