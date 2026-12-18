import {
  BranchSiteState,
  CardRadius,
  CardStyle,
  CatalogItem,
  CatalogLayout,
  ChatMessage,
  FontScale,
  FontStyle,
  HeroLayout,
  SectionKey,
  SectionSpacing,
  SelectedElementKey
} from '@/components/ai-builder/types'
import { getContrastTextColor } from '@/components/ai-builder/utils'
import { searchBestWebPhoto } from './imageSearch'

const GEMINI_KEY_STORAGE = 'makit_gemini_api_key'
const GEMINI_BACKUP_KEYS_STORAGE = 'makit_gemini_backup_keys_v1'
const GEMINI_MODEL_STORAGE = 'makit_gemini_model_v2'
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta'
const REQUEST_TIMEOUT_MS = 25000

// In-memory cooldown map keyed by `${keyTag}::${modelName}` so exhausted (key, model) pairs
// are skipped immediately on subsequent requests without wasting latency.
const modelCooldownUntil = new Map<string, number>()

const PREFERRED_MODELS = [
  'models/gemini-2.5-flash-lite',
  'models/gemini-2.5-flash',
  'models/gemini-2.0-flash-lite',
  'models/gemini-2.0-flash',
  'models/gemini-flash-lite-latest',
  'models/gemini-flash-latest',
  'models/gemini-3-flash',
  'models/gemini-3-flash-preview'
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

export function getBackupGeminiKeys(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(GEMINI_BACKUP_KEYS_STORAGE)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(
      new Set(
        parsed
          .map((k) => (typeof k === 'string' ? k.trim() : ''))
          .filter((k) => k.length > 10)
      )
    )
  } catch {
    return []
  }
}

export function saveBackupGeminiKeys(keys: string[]): void {
  if (typeof window === 'undefined') return
  try {
    const cleaned = Array.from(
      new Set(keys.map((k) => k.trim()).filter((k) => k.length > 10))
    )
    if (cleaned.length === 0) {
      window.localStorage.removeItem(GEMINI_BACKUP_KEYS_STORAGE)
    } else {
      window.localStorage.setItem(GEMINI_BACKUP_KEYS_STORAGE, JSON.stringify(cleaned))
    }
    modelCooldownUntil.clear()
  } catch {
    // ignore storage errors
  }
}

export function getAllConfiguredGeminiKeys(): string[] {
  const primary = getGeminiApiKey()
  const backups = getBackupGeminiKeys()
  return Array.from(
    new Set([primary, ...backups].map((k) => k.trim()).filter((k) => k.length > 10))
  )
}

export function hasGeminiApiKey(): boolean {
  return getAllConfiguredGeminiKeys().length > 0
}

export function saveGeminiApiKey(key: string, options?: { keepCachedModel?: boolean }): void {
  if (typeof window === 'undefined') return
  const trimmed = key.trim()
  try {
    if (!options?.keepCachedModel) {
      window.localStorage.removeItem(GEMINI_MODEL_STORAGE)
    }
    modelCooldownUntil.clear()
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE)
    } else {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed)
    }
  } catch {
    // ignore storage errors
  }
}

function getKeyTag(apiKey: string): string {
  return apiKey.slice(-8)
}

function isModelOnCooldown(apiKey: string, modelName: string): boolean {
  const until = modelCooldownUntil.get(`${getKeyTag(apiKey)}::${modelName}`)
  if (!until) return false
  if (Date.now() >= until) {
    modelCooldownUntil.delete(`${getKeyTag(apiKey)}::${modelName}`)
    return false
  }
  return true
}

function markModelCooldown(apiKey: string, modelName: string, durationMs: number): void {
  modelCooldownUntil.set(`${getKeyTag(apiKey)}::${modelName}`, Date.now() + durationMs)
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
        name.includes('thinking') ||
        name.includes('deep-research') ||
        name.includes('veo') ||
        name.includes('lyria')
      ) {
        return false
      }
      return true
    })
    .map((m) => m.name as string)

  // Always prefer fast Flash models over Pro and prefer concrete versions over -latest aliases
  const parseVersion = (modelName: string): number => {
    const match = modelName.match(/gemini-(\d+(?:\.\d+)?)/i)
    return match ? parseFloat(match[1]) : 0
  }

  const sortedUsable = [...usable].sort((a, b) => {
    const aLite = a.includes('flash-lite') ? 1 : 0
    const bLite = b.includes('flash-lite') ? 1 : 0
    if (aLite !== bLite) return bLite - aLite
    const aFlash = a.includes('flash') && !a.includes('pro') ? 1 : 0
    const bFlash = b.includes('flash') && !b.includes('pro') ? 1 : 0
    if (aFlash !== bFlash) return bFlash - aFlash
    const aLatest = a.includes('latest') ? 1 : 0
    const bLatest = b.includes('latest') ? 1 : 0
    if (aLatest !== bLatest) return aLatest - bLatest
    return parseVersion(b) - parseVersion(a)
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

function withFastThinkingConfig(
  modelName: string,
  body: Record<string, unknown>
): { payload: Record<string, unknown>; appliedThinkingConfig: boolean } {
  const lower = modelName.toLowerCase()
  const existingGenConfig =
    (body.generationConfig as Record<string, unknown> | undefined) || {}

  if (existingGenConfig.thinkingConfig) {
    return { payload: body, appliedThinkingConfig: true }
  }

  let thinkingConfig: Record<string, unknown> | null = null
  if (lower.includes('gemini-2.5')) {
    thinkingConfig = lower.includes('pro')
      ? { thinkingBudget: 128 }
      : { thinkingBudget: 0 }
  } else if (/gemini-[3-9]/.test(lower) && !lower.includes('latest')) {
    thinkingConfig = { thinkingLevel: 'LOW' }
  }

  if (!thinkingConfig) {
    return { payload: body, appliedThinkingConfig: false }
  }

  return {
    appliedThinkingConfig: true,
    payload: {
      ...body,
      generationConfig: {
        ...existingGenConfig,
        thinkingConfig
      }
    }
  }
}

async function postGenerateContent(
  apiKey: string,
  modelName: string,
  body: Record<string, unknown>
): Promise<Response> {
  const normalized = modelName.startsWith('models/') ? modelName : `models/${modelName}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    return await fetch(
      `${GEMINI_API_BASE}/${normalized}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body),
        signal: controller.signal
      }
    )
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Gemini tardó demasiado en responder. Intenta de nuevo.')
    }
    throw err
  } finally {
    clearTimeout(timeoutId)
  }
}

async function executeGeminiRequest(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const keys = getAllConfiguredGeminiKeys()
  if (keys.length === 0) {
    throw new GeminiNotConfiguredError()
  }

  let lastStatus = 0
  let lastErrDetail = ''
  let hitRateLimit = false

  for (let keyIdx = 0; keyIdx < keys.length; keyIdx++) {
    const apiKey = keys[keyIdx]
    const cached = getCachedModel()
    let candidates: string[] =
      cached && !isModelOnCooldown(apiKey, cached)
        ? [cached]
        : (await discoverCandidateModels(apiKey).catch(() => PREFERRED_MODELS)).filter(
            (m) => !isModelOnCooldown(apiKey, m)
          )

    if (candidates.length === 0) {
      candidates = PREFERRED_MODELS
    }

    let expandedFromCache = !cached || candidates.length > 1

    for (let i = 0; i < candidates.length; i++) {
      const modelName = candidates[i]
      const { payload, appliedThinkingConfig } = withFastThinkingConfig(modelName, body)

      let res: Response
      try {
        res = await postGenerateContent(apiKey, modelName, payload)
        if (res.status === 400 && appliedThinkingConfig) {
          res = await postGenerateContent(apiKey, modelName, body)
        }
      } catch (err) {
        lastErrDetail = err instanceof Error ? err.message : 'Error de red'
        continue
      }

      if (res.ok) {
        setCachedModel(modelName)
        return (await res.json()) as Record<string, unknown>
      }

      lastStatus = res.status
      const errJson = await res.json().catch(() => null)
      lastErrDetail = errJson?.error?.message || `código ${res.status}`

      // Invalid/unauthorized key -> move directly to the next backup key
      if (res.status === 401 || res.status === 403) {
        break
      }

      // Rate limit / quota exceeded on THIS model -> cooldown & fail over to next model (or next key)
      if (res.status === 429) {
        hitRateLimit = true
        const isDailyQuota = /per day|daily|free_tier/i.test(lastErrDetail)
        markModelCooldown(apiKey, modelName, isDailyQuota ? 15 * 60_000 : 60_000)
        if (cached === modelName) {
          setCachedModel('')
        }
        if (!expandedFromCache) {
          expandedFromCache = true
          const discovered = await discoverCandidateModels(apiKey).catch(() => PREFERRED_MODELS)
          candidates = discovered.filter(
            (m) => m !== modelName && !isModelOnCooldown(apiKey, m)
          )
          i = -1
        }
        continue
      }

      if (res.status === 404 || res.status === 503 || res.status >= 500) {
        if (!expandedFromCache) {
          expandedFromCache = true
          const discovered = await discoverCandidateModels(apiKey).catch(() => PREFERRED_MODELS)
          candidates = discovered.filter(
            (m) => m !== modelName && !isModelOnCooldown(apiKey, m)
          )
          i = -1
        }
        continue
      }

      break
    }
  }

  if (hitRateLimit || lastStatus === 429) {
    throw new Error(
      'Se agotó la cuota disponible de tus modelos actuales. Agrega una clave de respaldo de otro proyecto de Google AI Studio en "Claves" o inténtalo más tarde.'
    )
  }

  if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403) {
    throw new Error(
      lastErrDetail ||
        'Tu API Key de Gemini parece inválida o sin permisos. Revísala en la configuración de clave.'
    )
  }

  throw new Error(`No se pudo generar con Gemini (${lastErrDetail || 'error de conexión'}).`)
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
      const baseTestBody = {
        contents: [{ role: 'user', parts: [{ text: 'Responde únicamente {"ok":true}' }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          maxOutputTokens: 60
        }
      }
      const { payload, appliedThinkingConfig } = withFastThinkingConfig(modelName, baseTestBody)
      let res = await postGenerateContent(apiKey, modelName, payload)
      if (res.status === 400 && appliedThinkingConfig) {
        res = await postGenerateContent(apiKey, modelName, baseTestBody)
      }

      if (res.ok) {
        setCachedModel(modelName)
        return { ok: true, model: modelName.replace('models/', '') }
      }

      lastStatus = res.status
      const errJson = await res.json().catch(() => null)
      lastDetail = errJson?.error?.message || ''

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error: lastDetail || `API Key inválida o sin permisos (código ${res.status}).`
        }
      }
    }

    if (lastStatus === 429) {
      return {
        ok: false,
        error:
          'Esta clave alcanzó su límite diario o por minuto (429). Crea la clave en un proyecto nuevo de Google AI Studio.'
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

const SYSTEM_BASE = `Eres Makit IA, un diseñador web y director de arte experto en landings modernas estilo Saaspo.com (jerarquía clara, grillas Bento, alto contraste, espaciado generoso y fotografía real de referencia) adaptado a pequeños negocios de Perú y Latinoamérica.
Reglas obligatorias:
- Tienes total libertad creativa para moldear colores, gradientes, tipografías, distribuciones (como 'bento-hero', 'split-left', 'centered', 'banner-card', 'minimal'), secciones y textos usando las herramientas disponibles.
- Nunca inventes productos falsos en el catálogo si no te lo piden explícitamente; el catálogo es trabajo del dueño.
- Cuida siempre el contraste entre texto y fondo (ej. fondo oscuro = texto claro; fondo claro = texto oscuro).
- Evita saturar textos con emojis genéricos; prioriza fotografías reales usando los campos heroImageQuery, storyImageQuery e imageQuery (en inglés descriptivo corto para mejores fotos reales).
- Escribe en español natural, cercano y vendedor, sin jerga técnica.`

// =========================================================================
// DESIGN TOOLS (FUNCTION DECLARATIONS) THAT GIVE GEMINI AGENCY OVER THE UI
// =========================================================================

const MAKIT_DESIGN_TOOLS = [
  {
    name: 'set_color_palette',
    description:
      'Define o ajusta los colores de la página web (fondos, tarjetas, portada/gradiente, textos y color de acento/botones) asegurando contraste legible. Puedes enviar todos los colores o solo los que quieras cambiar.',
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
      }
    }
  },
  {
    name: 'set_layout_and_typography',
    description:
      'Moldea la distribución visual, tipografía, redondez, estilo de tarjetas y espaciado de la página web. Puedes enviar solo las propiedades que quieras modificar.',
    parameters: {
      type: 'OBJECT',
      properties: {
        heroLayout: {
          type: 'STRING',
          enum: ['bento-hero', 'split-left', 'centered', 'banner-card', 'minimal'],
          description:
            'Distribución de la portada. "bento-hero" crea una grilla asimétrica moderna tipo Saaspo con foto y tarjetas resumen; "split-left" divide texto y visual.'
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
      }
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
    name: 'update_business_identity',
    description:
      'Actualiza el nombre comercial, giro/concepto, estilo o dirección/horario del negocio cuando el usuario lo indique.',
    parameters: {
      type: 'OBJECT',
      properties: {
        businessName: { type: 'STRING', description: 'Nombre del negocio.' },
        businessConcept: { type: 'STRING', description: 'Qué vende o servicio ofrece.' },
        personalityMood: { type: 'STRING', description: 'Estilo o sensación general.' },
        addressOrHours: { type: 'STRING', description: 'Horario o dirección/zona de atención.' }
      }
    }
  },
  {
    name: 'update_hero_content',
    description:
      'Redacta o cambia la etiqueta superior, título principal, subtítulo, botón e imagen fotográfica real de la portada. Envía solo los campos que deseas actualizar.',
    parameters: {
      type: 'OBJECT',
      properties: {
        heroBadge: { type: 'STRING', description: 'Etiqueta corta encima del título (2-5 palabras, sin emojis innecesarios).' },
        heroTitle: { type: 'STRING', description: 'Titular principal atractivo (máximo 8 palabras).' },
        heroSubtitle: { type: 'STRING', description: 'Subtítulo claro y vendedor (máximo 18 palabras).' },
        buttonText: { type: 'STRING', description: 'Texto del botón principal (2-4 palabras).' },
        secondaryButtonText: { type: 'STRING', description: 'Opcional, botón secundario corto o vacío.' },
        heroImageQuery: {
          type: 'STRING',
          description:
            'Consulta corta en inglés (3-5 palabras) para buscar una foto real de portada en internet acorde al rubro (ej: "specialty coffee latte barista", "artisan bakery chocolate cake", "modern barber shop haircut"). Úsalo siempre que diseñes o renueves la portada.'
        }
      }
    }
  },
  {
    name: 'set_promo_banner',
    description: 'Configura y muestra la franja superior de anuncio o promoción.',
    parameters: {
      type: 'OBJECT',
      properties: {
        promoText: { type: 'STRING', description: 'Mensaje corto y claro para la barra superior (sin saturar de emojis).' },
        promoBgColor: { type: 'STRING', description: 'Color hex de fondo para la franja.' }
      },
      required: ['promoText']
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
    description: 'Redacta y muestra la sección de historia o sobre nosotros del negocio con fotografía referencial real.',
    parameters: {
      type: 'OBJECT',
      properties: {
        storyTitle: { type: 'STRING' },
        storyText: { type: 'STRING' },
        storyImageQuery: {
          type: 'STRING',
          description: 'Consulta corta en inglés (3-5 palabras) para buscar una foto real del taller, equipo o producto para esta sección.'
        }
      },
      required: ['storyTitle', 'storyText']
    }
  },
  {
    name: 'set_testimonials',
    description: 'Crea y muestra 2 opiniones realistas de ejemplo de clientes para inspirar confianza (editable por el dueño).',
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
      }
    }
  },
  {
    name: 'set_contact_details',
    description: 'Personaliza el título de contacto, horario/dirección o métodos de pago sugeridos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        contactTitle: { type: 'STRING' },
        addressOrHours: { type: 'STRING' },
        paymentMethods: {
          type: 'ARRAY',
          items: { type: 'STRING' }
        }
      }
    }
  },
  {
    name: 'update_catalog_item',
    description:
      'Modifica un producto o servicio específico existente en el catálogo (nombre, precio, descripción, categoría, foto real de internet o destacado).',
    parameters: {
      type: 'OBJECT',
      properties: {
        itemId: { type: 'STRING', description: 'ID exacto del producto/servicio a modificar.' },
        name: { type: 'STRING' },
        price: { type: 'NUMBER', description: 'Precio en Soles (S/.).' },
        description: { type: 'STRING' },
        category: { type: 'STRING' },
        isFeatured: { type: 'BOOLEAN' },
        badge: { type: 'STRING' },
        imageQuery: {
          type: 'STRING',
          description: 'Consulta corta en inglés (2-4 palabras) para buscar una foto real de este producto en internet.'
        }
      },
      required: ['itemId']
    }
  },
  {
    name: 'add_catalog_items',
    description:
      'Agrega productos o servicios al catálogo SOLO cuando el usuario lo pida explícitamente en el chat (ej. "agrega una torta a 40 soles" o "pon 3 ejemplos de productos"). Incluye imageQuery para traer foto real de internet en lugar de emojis.',
    parameters: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              price: { type: 'NUMBER' },
              description: { type: 'STRING' },
              category: { type: 'STRING' },
              imageQuery: {
                type: 'STRING',
                description: 'Consulta corta en inglés (2-4 palabras) para buscar foto real en internet (ej: "chocolate layer cake", "denim kitchen apron").'
              },
              isFeatured: { type: 'BOOLEAN' }
            },
            required: ['name', 'price', 'description', 'imageQuery']
          }
        }
      },
      required: ['items']
    }
  },
  {
    name: 'remove_catalog_item',
    description: 'Elimina un ítem del catálogo SOLO cuando el usuario lo solicite explícitamente.',
    parameters: {
      type: 'OBJECT',
      properties: {
        itemId: { type: 'STRING' }
      },
      required: ['itemId']
    }
  }
]

const CORE_MOLD_TOOL_NAMES = [
  'set_color_palette',
  'set_layout_and_typography',
  'configure_sections',
  'update_business_identity',
  'update_hero_content',
  'set_promo_banner',
  'set_highlights',
  'set_story_section',
  'set_testimonials',
  'configure_catalog_vocabulary',
  'set_contact_details'
]

const TOOL_LABELS: Record<string, string> = {
  set_color_palette: 'paleta de colores',
  set_layout_and_typography: 'distribución y letra',
  configure_sections: 'secciones de la página',
  update_business_identity: 'identidad del negocio',
  update_hero_content: 'portada y textos',
  set_promo_banner: 'franja de anuncio',
  set_highlights: 'puntos fuertes',
  set_story_section: 'historia del negocio',
  set_testimonials: 'opiniones',
  configure_catalog_vocabulary: 'estructura del catálogo',
  set_contact_details: 'bloque de contacto',
  update_catalog_item: 'producto del catálogo',
  add_catalog_items: 'nuevos productos',
  remove_catalog_item: 'catálogo actualizado'
}

function safeHex(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback
  const v = val.trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : fallback
}

function inferBgContrast(bgValue: string, fallback: string): string {
  const trimmed = bgValue.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return getContrastTextColor(trimmed)
  }
  const hexMatch = trimmed.match(/#[0-9a-fA-F]{6}/)
  if (hexMatch) {
    return getContrastTextColor(hexMatch[0])
  }
  return fallback
}

interface PendingImageJob {
  kind: 'hero' | 'story' | 'item'
  query: string
  itemId?: string
}

function applyToolCallToBranch(
  branch: BranchSiteState,
  toolName: string,
  args: Record<string, unknown> = {},
  imageJobs?: PendingImageJob[]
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
      const heroBgChanged =
        typeof args.heroBg === 'string' && args.heroBg.trim().length > 0 && args.heroBg.trim() !== next.design.heroBg
      const rawHeroBg =
        typeof args.heroBg === 'string' && args.heroBg.trim()
          ? args.heroBg.trim()
          : next.design.heroBg

      const heroTextColor =
        typeof args.heroTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.heroTextColor.trim())
          ? args.heroTextColor.trim()
          : heroBgChanged
          ? inferBgContrast(rawHeroBg, next.design.heroTextColor)
          : next.design.heroTextColor

      const pageBgChanged = pageBg !== next.design.pageBg
      const textColor =
        typeof args.textColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.textColor.trim())
          ? args.textColor.trim()
          : pageBgChanged
          ? getContrastTextColor(pageBg)
          : next.design.textColor

      const navbarBg =
        typeof args.navbarBg === 'string'
          ? safeHex(args.navbarBg, next.design.navbarBg)
          : typeof args.surfaceBg === 'string'
          ? surfaceBg
          : next.design.navbarBg
      const navbarChanged = navbarBg !== next.design.navbarBg
      const navbarTextColor =
        typeof args.navbarTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(args.navbarTextColor.trim())
          ? args.navbarTextColor.trim()
          : navbarChanged
          ? getContrastTextColor(navbarBg)
          : next.design.navbarTextColor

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
      const heroLayouts: HeroLayout[] = [
        'bento-hero',
        'split-left',
        'centered',
        'banner-card',
        'minimal'
      ]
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
      if (typeof args.heroImageQuery === 'string' && args.heroImageQuery.trim() && imageJobs) {
        imageJobs.push({ kind: 'hero', query: args.heroImageQuery.trim() })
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
      if (typeof args.storyImageQuery === 'string' && args.storyImageQuery.trim() && imageJobs) {
        imageJobs.push({ kind: 'story', query: args.storyImageQuery.trim() })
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

    case 'update_business_identity': {
      if (typeof args.businessName === 'string' && args.businessName.trim()) {
        next.businessName = args.businessName.trim()
      }
      if (typeof args.businessConcept === 'string' && args.businessConcept.trim()) {
        next.businessConcept = args.businessConcept.trim()
      }
      if (typeof args.personalityMood === 'string' && args.personalityMood.trim()) {
        next.personalityMood = args.personalityMood.trim()
      }
      if (typeof args.addressOrHours === 'string' && args.addressOrHours.trim()) {
        next.addressOrHours = args.addressOrHours.trim()
      }
      break
    }

    case 'set_contact_details': {
      if (typeof args.contactTitle === 'string' && args.contactTitle.trim()) {
        next.contactTitle = args.contactTitle.trim()
      }
      if (typeof args.addressOrHours === 'string' && args.addressOrHours.trim()) {
        next.addressOrHours = args.addressOrHours.trim()
      }
      if (Array.isArray(args.paymentMethods) && args.paymentMethods.length > 0) {
        next.paymentMethods = args.paymentMethods.map((p) => String(p).trim()).filter(Boolean)
      }
      break
    }

    case 'update_catalog_item': {
      const targetId = typeof args.itemId === 'string' ? args.itemId.trim() : ''
      const idx = next.items.findIndex((it) => it.id === targetId)
      if (idx >= 0) {
        const cur = next.items[idx]
        const updatedCat =
          typeof args.category === 'string' && args.category.trim()
            ? args.category.trim()
            : cur.category
        if (updatedCat && !next.categories.includes(updatedCat)) {
          next.categories.push(updatedCat)
        }
        next.items[idx] = {
          ...cur,
          name:
            typeof args.name === 'string' && args.name.trim()
              ? args.name.trim()
              : cur.name,
          price:
            typeof args.price === 'number' && Number.isFinite(args.price) && args.price >= 0
              ? args.price
              : cur.price,
          description:
            typeof args.description === 'string'
              ? args.description.trim()
              : cur.description,
          category: updatedCat,
          isFeatured:
            typeof args.isFeatured === 'boolean' ? args.isFeatured : cur.isFeatured,
          badge:
            typeof args.badge === 'string'
              ? args.badge.trim() || undefined
              : cur.badge
        }
        if (typeof args.imageQuery === 'string' && args.imageQuery.trim() && imageJobs) {
          imageJobs.push({ kind: 'item', query: args.imageQuery.trim(), itemId: cur.id })
        }
      }
      break
    }

    case 'add_catalog_items': {
      if (Array.isArray(args.items)) {
        const added = args.items.slice(0, 6).map((raw, idx) => {
          const item = raw as {
            name?: string
            price?: number
            description?: string
            category?: string
            emoji?: string
            imageQuery?: string
            isFeatured?: boolean
          }
          const cat =
            (typeof item.category === 'string' && item.category.trim()) ||
            next.categories[0] ||
            'General'
          if (cat && !next.categories.includes(cat)) {
            next.categories.push(cat)
          }
          const itemId = `item-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`
          const query =
            (typeof item.imageQuery === 'string' && item.imageQuery.trim()) ||
            (typeof item.name === 'string' && item.name.trim()) ||
            next.businessConcept
          if (query && imageJobs) {
            imageJobs.push({ kind: 'item', query, itemId })
          }
          return {
            id: itemId,
            name: (item.name || `Nuevo ${next.itemSingular}`).trim(),
            price:
              typeof item.price === 'number' && Number.isFinite(item.price) && item.price >= 0
                ? item.price
                : 0,
            wholesalePrice: null,
            wholesaleLabel: '',
            description: (item.description || '').trim(),
            image: 'emoji:✨',
            category: cat,
            isFeatured: Boolean(item.isFeatured),
            badge: item.isFeatured ? next.featuredBadge : undefined
          }
        })
        next.items = [...next.items, ...added]
      }
      break
    }

    case 'remove_catalog_item': {
      const targetId = typeof args.itemId === 'string' ? args.itemId.trim() : ''
      if (targetId) {
        next.items = next.items.filter((it) => it.id !== targetId)
      }
      break
    }
  }

  return next
}

export interface TimelineVoiceAction {
  type:
    | 'undo'
    | 'redo'
    | 'goto_version'
    | 'fork_branch'
    | 'compare'
    | 'show_mobile'
    | 'show_desktop'
    | 'stop_voice'
    | 'open_catalog'
    | 'open_publish'
  versionSeq?: number
}

const VALID_VOICE_TARGETS: SelectedElementKey[] = [
  'navbar',
  'brand',
  'promoBanner',
  'heroSection',
  'heroBadge',
  'heroTitle',
  'heroSubtitle',
  'ctaButton',
  'highlightsSection',
  'catalogSection',
  'storySection',
  'testimonialsSection',
  'contactSection'
]

function detectTargetMentionInText(
  text: string,
  branch: BranchSiteState
): SelectedElementKey | undefined {
  const lower = text.toLowerCase()
  for (const item of branch.items) {
    if (item.name && lower.includes(item.name.toLowerCase())) {
      return `item:${item.id}`
    }
  }
  if (/(bot[oó]n|cta|llamada a la acci[oó]n|pedir)/.test(lower)) return 'ctaButton'
  if (/(t[ií]tulo principal|t[ií]tulo de portada|encabezado)/.test(lower)) return 'heroTitle'
  if (/(subt[ií]tulo|descripci[oó]n de portada)/.test(lower)) return 'heroSubtitle'
  if (/(etiqueta|badge|sello)/.test(lower)) return 'heroBadge'
  if (/(portada|cabecera principal|inicio|hero|banner principal)/.test(lower)) return 'heroSection'
  if (/(franja|anuncio|cintillo|promoci[oó]n superior)/.test(lower)) return 'promoBanner'
  if (/(cat[aá]logo|productos|servicios|platos|lista de precios)/.test(lower)) return 'catalogSection'
  if (/(puntos fuertes|beneficios|ventajas|confianza)/.test(lower)) return 'highlightsSection'
  if (/(historia|sobre nosotros|qui[eé]nes somos|nosotros)/.test(lower)) return 'storySection'
  if (/(opiniones|testimonios|rese[nñ]as|clientes dicen)/.test(lower)) return 'testimonialsSection'
  if (/(contacto|whatsapp|horario|direcci[oó]n|pagos)/.test(lower)) return 'contactSection'
  if (/(marca|logo|nombre del negocio)/.test(lower)) return 'brand'
  if (/(men[uú] superior|barra superior)/.test(lower)) return 'navbar'
  return undefined
}

/**
 * Interprets immediate hands-free voice shortcuts (timeline navigation, branching,
 * viewport switches, pure selection, or compound "select X and do Y" target hints)
 * without incurring an unnecessary model round-trip when no design rewrite is asked.
 */
export function parseInstantVoiceCommand(
  rawText: string,
  branch: BranchSiteState
): {
  timelineAction?: TimelineVoiceAction
  selectionOnlyTarget?: SelectedElementKey
  compoundTargetHint?: SelectedElementKey
} {
  const clean = rawText.trim()
  const lower = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  if (
    /^(desactiva|apaga|deten|para|pausa|salir de|cierra)\b.*(manos libres|microfono|voz)/.test(
      lower
    ) ||
    lower === 'manos libres off' ||
    lower === 'basta'
  ) {
    return { timelineAction: { type: 'stop_voice' } }
  }

  // Timeline & version navigation commands
  const versionMatch = lower.match(
    /(?:regresa|vuelve|ir|anda|muestra|carga|pasa|ve)\b.*\b(?:version|paso|hito|punto)\s*(\d+)/
  )
  if (versionMatch) {
    const seq = parseInt(versionMatch[1], 10)
    if (!Number.isNaN(seq) && seq >= 1) {
      return { timelineAction: { type: 'goto_version', versionSeq: seq } }
    }
  }

  if (
    /^(deshacer|atras|regresa un paso|vuelve atras|paso anterior|version anterior)\b/.test(
      lower
    ) ||
    /\b(regresa|vuelve)\s+(a la )?(version|paso)\s+anterior\b/.test(lower)
  ) {
    return { timelineAction: { type: 'undo' } }
  }

  if (/^(rehacer|adelante|siguiente version|avanza un paso)\b/.test(lower)) {
    return { timelineAction: { type: 'redo' } }
  }

  if (
    /\b(crea|haz|abre|nueva|ramifica)\b.*\b(rama|copia|variante|alternativa)\b/.test(
      lower
    ) &&
    lower.split(/\s+/).length <= 8
  ) {
    return { timelineAction: { type: 'fork_branch' } }
  }

  if (/\bcompara(r)?\b.*\b(ramas|versiones|disenos)\b/.test(lower)) {
    return { timelineAction: { type: 'compare' } }
  }

  if (/\b(vista|modo|en)\s+(celular|movil|telefono)\b/.test(lower)) {
    return { timelineAction: { type: 'show_mobile' } }
  }

  if (/\b(vista|modo|en)\s+(computadora|pc|escritorio|pantalla grande)\b/.test(lower)) {
    return { timelineAction: { type: 'show_desktop' } }
  }

  if (/^(abre|muestra|ver)\s+(el\s+)?catalogo\b/.test(lower)) {
    return { timelineAction: { type: 'open_catalog' } }
  }

  if (/^(abre|muestra|quiero)\s+(publicar|qr|enlace|compartir)\b/.test(lower)) {
    return { timelineAction: { type: 'open_publish' } }
  }

  const targetHint = detectTargetMentionInText(clean, branch)

  // Pure selection command without edit verbs: e.g. "selecciona la portada"
  const isPureSelection =
    /^(selecciona|elige|enfoca|senala|marca|muestrame|ir a)\s+/.test(lower) &&
    !/(reescribe|cambia|pon|haz|mejora|edita|agrega|quita|borra|color|texto|titulo|estilo|mas\s+)/.test(
      lower
    )

  if (isPureSelection && targetHint) {
    return { selectionOnlyTarget: targetHint }
  }

  return {
    compoundTargetHint: targetHint
  }
}

const RESPOND_IN_CHAT_TOOL = {
  name: 'respond_in_chat',
  description:
    'Envía tu respuesta breve en español junto con la explicación práctica de lo que hiciste, una etiqueta corta reutilizable de la acción, el bloque enfocado y 3 siguientes ideas. Llámala siempre en el mismo turno junto a las herramientas de diseño.',
  parameters: {
    type: 'OBJECT',
    properties: {
      reply: {
        type: 'STRING',
        description:
          'Respuesta amigable, cercana y breve (1-2 oraciones en español natural, sin mencionar "prompts" ni "IA").'
      },
      learningNote: {
        type: 'STRING',
        description:
          'Explicación corta (máx 18 palabras) de por qué ayuda este cambio al negocio, en lenguaje cotidiano para que el dueño aprenda.'
      },
      reusableActionLabel: {
        type: 'STRING',
        description:
          'Etiqueta muy corta (2-3 palabras) de la intención aplicada para poder repetirla con un clic (ej. "Más llamativo", "Tono cálido").'
      },
      selectedTarget: {
        type: 'STRING',
        description:
          'Si el usuario pidió seleccionar o enfocarse en un bloque específico, indica su clave exacta: navbar, brand, promoBanner, heroSection, heroBadge, heroTitle, heroSubtitle, ctaButton, highlightsSection, catalogSection, storySection, testimonialsSection, contactSection.'
      },
      timelineCommand: {
        type: 'STRING',
        description:
          'Solo si el usuario pidió navegar o manipular la línea de tiempo por voz/texto: undo, redo, fork_branch, compare, show_mobile, show_desktop, o goto_version:<numero>.'
      },
      suggestions: {
        type: 'ARRAY',
        items: { type: 'STRING' },
        description: 'Exactamente 3 ideas cortas de siguientes mejoras (máximo 6 palabras cada una).'
      }
    },
    required: ['reply', 'suggestions']
  }
}

async function runGeminiToolLoop(params: {
  branch: BranchSiteState
  prompt: string
  historyContents?: GeminiContent[]
  systemExtra?: string
  allowedTools?: string[]
  includeChatResponder?: boolean
  initialMode?: 'ANY' | 'AUTO'
  maxTurns?: number
}): Promise<{
  branch: BranchSiteState
  appliedTools: string[]
  appliedLabels: string[]
  summary: string
  chatSuggestions: string[]
  learningNote?: string
  reusableActionLabel?: string
  selectedTarget?: SelectedElementKey
  timelineAction?: TimelineVoiceAction
}> {
  let workingBranch: BranchSiteState = {
    ...params.branch,
    design: { ...params.branch.design }
  }
  const appliedToolNames: string[] = []
  const pendingImageJobs: PendingImageJob[] = []
  let finalSummary = ''
  let chatSuggestions: string[] = []
  let learningNote: string | undefined
  let reusableActionLabel: string | undefined
  let selectedTarget: SelectedElementKey | undefined
  let timelineAction: TimelineVoiceAction | undefined

  const contents: GeminiContent[] = [
    ...(params.historyContents || []),
    {
      role: 'user',
      parts: [{ text: params.prompt }]
    }
  ]

  const turns = params.maxTurns ?? 1
  const initialMode = params.initialMode ?? 'ANY'
  const baseDecls = params.allowedTools
    ? MAKIT_DESIGN_TOOLS.filter((t) => params.allowedTools!.includes(t.name))
    : MAKIT_DESIGN_TOOLS
  const filteredDecls = params.includeChatResponder
    ? [...baseDecls, RESPOND_IN_CHAT_TOOL]
    : baseDecls

  for (let turn = 0; turn < turns; turn++) {
    const isFollowUpSummaryOnly = turn > 0 && params.includeChatResponder
    const mode = turn === 0 ? initialMode : 'AUTO'

    const requestBody: Record<string, unknown> = {
      systemInstruction: {
        parts: [
          {
            text: `${SYSTEM_BASE}
Cuando uses herramientas, invoca todas las necesarias en paralelo en este mismo turno para completar el cambio de una sola vez.${params.systemExtra ? `\n${params.systemExtra}` : ''}`
          }
        ]
      },
      contents,
      generationConfig: {
        temperature: 0.8,
        ...(isFollowUpSummaryOnly ? { maxOutputTokens: 240 } : { maxOutputTokens: 1800 })
      }
    }

    if (!isFollowUpSummaryOnly) {
      requestBody.tools = [{ functionDeclarations: filteredDecls }]
      requestBody.toolConfig = {
        functionCallingConfig: {
          mode,
          ...(mode === 'ANY' && params.allowedTools
            ? { allowedFunctionNames: params.allowedTools }
            : {})
        }
      }
    }

    const resData = await executeGeminiRequest(requestBody)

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

    let gotChatResponse = false
    const responseParts: GeminiPart[] = []
    for (const fc of functionCalls) {
      if (fc.name === 'respond_in_chat') {
        const args = fc.args || {}
        if (typeof args.reply === 'string' && args.reply.trim()) {
          finalSummary = args.reply.trim()
          gotChatResponse = true
        }
        if (typeof args.learningNote === 'string' && args.learningNote.trim()) {
          learningNote = args.learningNote.trim()
        }
        if (
          typeof args.reusableActionLabel === 'string' &&
          args.reusableActionLabel.trim()
        ) {
          reusableActionLabel = args.reusableActionLabel.trim().slice(0, 26)
        }
        if (
          typeof args.selectedTarget === 'string' &&
          (VALID_VOICE_TARGETS.includes(args.selectedTarget as SelectedElementKey) ||
            args.selectedTarget.startsWith('item:'))
        ) {
          selectedTarget = args.selectedTarget as SelectedElementKey
        }
        if (typeof args.timelineCommand === 'string' && args.timelineCommand.trim()) {
          const cmd = args.timelineCommand.trim().toLowerCase()
          if (cmd.startsWith('goto_version:')) {
            const seq = parseInt(cmd.replace('goto_version:', ''), 10)
            if (!Number.isNaN(seq)) {
              timelineAction = { type: 'goto_version', versionSeq: seq }
            }
          } else if (
            cmd === 'undo' ||
            cmd === 'redo' ||
            cmd === 'fork_branch' ||
            cmd === 'compare' ||
            cmd === 'show_mobile' ||
            cmd === 'show_desktop'
          ) {
            timelineAction = { type: cmd }
          }
        }
        if (Array.isArray(args.suggestions)) {
          chatSuggestions = args.suggestions
            .map((s) => String(s).trim())
            .filter((s) => s.length > 2 && s.length <= 70)
            .slice(0, 3)
        }
        responseParts.push({
          functionResponse: {
            name: fc.name,
            response: { ok: true }
          }
        })
        continue
      }

      workingBranch = applyToolCallToBranch(workingBranch, fc.name, fc.args || {}, pendingImageJobs)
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

    if (gotChatResponse || textParts.length > 0 || turn === turns - 1) {
      break
    }

    contents.push({
      role: 'user',
      parts: responseParts
    })
  }

  // Resolve any requested web photography jobs in parallel (no emojis needed!)
  if (pendingImageJobs.length > 0) {
    const resolvedUrls = await Promise.all(
      pendingImageJobs.map(async (job) => ({
        job,
        url: await searchBestWebPhoto(job.query).catch(() => null)
      }))
    )
    for (const { job, url } of resolvedUrls) {
      if (!url) continue
      if (job.kind === 'hero') {
        workingBranch.heroImageDataUrl = url
      } else if (job.kind === 'story') {
        workingBranch.storyImageDataUrl = url
      } else if (job.kind === 'item' && job.itemId) {
        workingBranch.items = workingBranch.items.map((it) =>
          it.id === job.itemId ? { ...it, image: url } : it
        )
      }
    }
  }

  const appliedLabels = appliedToolNames.map((n) => TOOL_LABELS[n] || n)
  workingBranch.lastMoldedSummary =
    appliedLabels.length > 0
      ? `Actualizado: ${appliedLabels.join(', ')}`
      : workingBranch.lastMoldedSummary

  return {
    branch: workingBranch,
    appliedTools: appliedToolNames,
    appliedLabels,
    summary: finalSummary,
    chatSuggestions,
    learningNote,
    reusableActionLabel,
    selectedTarget,
    timelineAction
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
    allowedTools: CORE_MOLD_TOOL_NAMES,
    initialMode: 'ANY',
    maxTurns: 1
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
    maxTurns: 1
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
    image?: string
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
      "imageQuery": "consulta corta en inglés de 2-4 palabras para buscar foto real en internet"
    }
  ]
}`

  const res = await callGeminiJSON<{
    suggestions: {
      name: string
      price: number
      description: string
      category: string
      emoji?: string
      imageQuery?: string
    }[]
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  const raw = Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : []
  const withPhotos = await Promise.all(
    raw.map(async (item) => {
      const q = item.imageQuery || item.name
      const photoUrl = q ? await searchBestWebPhoto(q).catch(() => null) : null
      return {
        name: item.name,
        price: item.price,
        description: item.description,
        category: item.category,
        emoji: item.emoji || '✨',
        image: photoUrl || undefined
      }
    })
  )
  return withPhotos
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
    maxTurns: 1
  })

  return {
    branch: res.branch,
    reason:
      res.summary ||
      'Propuesta visual alternativa creada con una nueva combinación de colores, distribución y enfoque comercial.'
  }
}

export interface BranchComparisonVerdict {
  recommended: 'a' | 'b'
  headline: string
  reason: string
  keyDifference: string
  branchAStrengths: string[]
  branchBStrengths: string[]
}

export async function compareBranchesWithAI(input: {
  branchA: BranchSiteState
  branchB: BranchSiteState
  branchAName?: string
  branchBName?: string
}): Promise<BranchComparisonVerdict> {
  const p = input.branchA
  const a = input.branchB
  const nameA = input.branchAName || 'Principal'
  const nameB = input.branchBName || 'Alternativa'

  const summarize = (s: BranchSiteState) =>
    [
      `Nombre: "${s.businessName || 'Sin definir'}"`,
      `Colores: fondo ${s.design.pageBg}, portada ${s.design.heroBg}, acento ${s.design.accentColor}`,
      `Estructura: portada ${s.design.heroLayout}, catálogo ${s.design.catalogLayout}, fuente ${s.design.fontStyle}, bordes ${s.design.cardRadius}`,
      `Secciones activas: ${s.sectionOrder.filter((x) => !s.hiddenSections.includes(x)).join(', ')}`,
      `Portada: "${s.heroTitle}" / "${s.heroSubtitle}" / botón "${s.buttonText}"`,
      `Catálogo: ${s.items.length} ítems${
        s.items.length > 0
          ? ` (${s.items
              .slice(0, 4)
              .map((it) => `${it.name}: S/.${it.price}`)
              .join(', ')})`
          : ''
      }`
    ].join('\n- ')

  const invisiblePrompt = `
Eres un asesor de diseño comercial evaluando dos versiones reales de la web de "${p.businessName || 'Mi Negocio'}" (${p.businessConcept || 'Comercio local'}):

Versión A (${nameA}):
- ${summarize(p)}

Versión B (${nameB}):
- ${summarize(a)}

Evalúa objetivamente cuál comunica más confianza, claridad de precios/oferta y facilidad para vender por WhatsApp al cliente final.
Devuelve JSON estricto:
{
  "recommended": "a" o "b",
  "headline": "Conclusión clara en máximo 12 palabras",
  "reason": "Por qué esta versión funciona mejor para sus clientes (máx 45 palabras, lenguaje sencillo)",
  "keyDifference": "La diferencia visual o comercial más importante entre ambas (máx 20 palabras)",
  "branchAStrengths": ["Punto fuerte 1 de ${nameA}", "Punto fuerte 2 de ${nameA}"],
  "branchBStrengths": ["Punto fuerte 1 de ${nameB}", "Punto fuerte 2 de ${nameB}"]
}`

  const res = await callGeminiJSON<Partial<BranchComparisonVerdict>>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.65
  })

  return {
    recommended: res.recommended === 'b' ? 'b' : 'a',
    headline: res.headline || `Comparación entre ${nameA} y ${nameB}`,
    reason:
      res.reason ||
      'Ambas opciones muestran tu negocio; elige la que sientas más clara y fácil de leer para tus clientes.',
    keyDifference:
      res.keyDifference || 'Diferencia en tono visual, distribución de portada y énfasis del botón.',
    branchAStrengths: Array.isArray(res.branchAStrengths)
      ? res.branchAStrengths.slice(0, 3)
      : ['Mantiene la estructura base configurada'],
    branchBStrengths: Array.isArray(res.branchBStrengths)
      ? res.branchBStrengths.slice(0, 3)
      : ['Propone una variante visual alternativa']
  }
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

// =========================================================================
// CONVERSATIONAL MINI-CHAT + CONTEXTUAL AI RECOMMENDATIONS
// =========================================================================

export function getSelectedElementDisplayLabel(
  element: SelectedElementKey | null | undefined,
  branch?: BranchSiteState
): string {
  if (!element) return 'Toda tu web'
  if (element.startsWith('item:')) {
    const id = element.replace('item:', '')
    const found = branch?.items.find((i) => i.id === id)
    return found ? `${found.name}` : `${branch?.itemSingular || 'Producto'}`
  }
  const map: Record<string, string> = {
    navbar: 'Barra superior',
    brand: 'Tu Marca / Logo',
    promoBanner: 'Franja de anuncio',
    heroSection: 'Portada completa',
    heroBadge: 'Etiqueta de portada',
    heroTitle: 'Título principal',
    heroSubtitle: 'Subtítulo',
    ctaButton: 'Botón principal',
    highlightsSection: 'Puntos fuertes',
    catalogSection: 'Sección de Catálogo',
    storySection: 'Nuestra historia',
    testimonialsSection: 'Opiniones de clientes',
    contactSection: 'Contacto y pagos'
  }
  return map[element] || 'Elemento seleccionado'
}

export interface MentorActionOption {
  label: string
  kind: 'chat' | 'drawer_catalog' | 'drawer_design' | 'drawer_publish' | 'compare'
  chatText?: string
}

export interface ProactiveMentorCard {
  stageLabel: string
  stepNumber: number
  totalSteps: number
  suggestionText: string
  whyMatters: string
  actions: MentorActionOption[]
}

/**
 * Generates proactive co-constructive guidance grounded in Mak-it's 5 real merchant tasks:
 * (1) Identity & clarity -> (2) Costs, effort-based pricing & product catalog ->
 * (3) Highlights & visual hierarchy -> (4) WhatsApp closing, hours & payment methods -> (5) Review & publish.
 */
export function getProactiveMentorGuidance(
  branch: BranchSiteState,
  isPublished: boolean,
  branchCount = 1
): ProactiveMentorCard {
  const hasIdentity = Boolean(branch.businessName.trim() && branch.businessConcept.trim())
  const hasItems = branch.items.length > 0
  const hasEnoughItems = branch.items.length >= 2
  const hasFeatured = branch.items.some((i) => i.isFeatured)
  const digits = (branch.whatsappNumber || '').replace(/\D/g, '')
  const hasValidWhatsApp = digits.length >= 9
  const hasHoursOrPayments =
    Boolean(branch.addressOrHours?.trim()) && (branch.paymentMethods?.length || 0) > 0

  if (!hasIdentity) {
    return {
      stageLabel: 'Paso 1 · Identidad del negocio',
      stepNumber: 1,
      totalSteps: 5,
      suggestionText:
        'Para empezar, cuéntame qué vendes u ofreces y el nombre de tu negocio. Así armamos tu portada inicial y no partes desde una hoja en blanco.',
      whyMatters:
        'Una portada clara evita tener que explicar desde cero a cada persona que llega.',
      actions: [
        {
          label: 'Tengo una pastelería artesanal',
          kind: 'chat',
          chatText:
            'Vendo tortas y postres artesanales, ayúdame a definir el nombre, portada y qué sigue paso a paso.'
        },
        {
          label: 'Tengo un taller o tienda local',
          kind: 'chat',
          chatText:
            'Tengo un pequeño negocio local y quiero empezar por definir mi portada y colores.'
        }
      ]
    }
  }

  if (!hasItems) {
    const plural = branch.itemPlural || 'productos'
    return {
      stageLabel: 'Paso 2 · Precios y catálogo',
      stepNumber: 2,
      totalSteps: 5,
      suggestionText: `Ya definimos la base de ${branch.businessName}. Te sugiero seguir con tus ${plural}: ¿te ayudo a calcular sus precios según tus materiales y esfuerzo, o prefieres agregarlos directo?`,
      whyMatters:
        'Publicar precios claros y bien calculados evita perder tiempo cotizando uno por uno y protege tu ganancia.',
      actions: [
        {
          label: 'Calcular precios por esfuerzo',
          kind: 'chat',
          chatText:
            'Ayúdame a calcular el precio de mi primer producto tomando en cuenta materiales, mi tiempo de trabajo y margen de ganancia.'
        },
        {
          label: `Agregar primer ${branch.itemSingular || 'producto'}`,
          kind: 'drawer_catalog'
        },
        {
          label: `Proponer 3 ${plural} guía`,
          kind: 'chat',
          chatText: `Sugiere y agrega 3 ${plural} de ejemplo acordes a mi negocio para ver cómo quedan con precio.`
        }
      ]
    }
  }

  if (!hasEnoughItems || !hasFeatured) {
    const singular = branch.itemSingular || 'producto'
    return {
      stageLabel: 'Paso 3 · Destacar lo más rentable',
      stepNumber: 3,
      totalSteps: 5,
      suggestionText: !hasEnoughItems
        ? `Ya tienes 1 ${singular} visible. ¿Sumamos al menos otro más (o calculamos precios por mayor / docena) para que tus clientes tengan opciones para elegir?`
        : 'Ya tienes varios ítems en tu lista. ¿Marcamos como destacado tu artículo más pedido para que aparezca primero al entrar?',
      whyMatters:
        'Mostrar primero lo que más vendes o más margen deja guía la vista del comprador sin marearlo.',
      actions: [
        {
          label: 'Calcular otro precio y agregarlo',
          kind: 'chat',
          chatText: `Ayúdame a calcular el precio de un nuevo ${singular} en base a materiales y esfuerzo.`
        },
        {
          label: 'Destacar el más pedido',
          kind: 'chat',
          chatText: 'Marca como destacado el primer producto de mi catálogo y mejora su descripción.'
        },
        {
          label: 'Abrir catálogo y calculadora',
          kind: 'drawer_catalog'
        }
      ]
    }
  }

  if (!hasValidWhatsApp || !hasHoursOrPayments) {
    return {
      stageLabel: 'Paso 4 · Cierre de pedidos y pagos',
      stepNumber: 4,
      totalSteps: 5,
      suggestionText:
        'Tu catálogo ya luce claro. Ahora conviene dejar listos tu WhatsApp, horario o zona de entrega y medios de pago (Yape, Plin o efectivo) para concretar ventas sin idas y vueltas.',
      whyMatters:
        'Cuando el comprador ve cómo pagar y en cuánto tiempo entregas, escribe por WhatsApp listo para confirmar.',
      actions: [
        {
          label: 'Configurar WhatsApp y pagos aquí',
          kind: 'chat',
          chatText:
            'Ayúdame a completar mi horario de atención, zona de entrega y formas de pago como Yape o Plin.'
        },
        {
          label: 'Editar datos en Ajustes',
          kind: 'drawer_design'
        }
      ]
    }
  }

  if (!isPublished) {
    return {
      stageLabel: 'Paso 5 · Revisar, comparar y compartir',
      stepNumber: 5,
      totalSteps: 5,
      suggestionText:
        branchCount >= 2
          ? 'Tienes más de una versión de tu página. ¿Las comparamos lado a lado con una opinión objetiva antes de publicarla para tus clientes?'
          : 'Tu página ya reúne identidad, precios y contacto. ¿Probamos otra variante de estilo para comparar, o pasamos a compartir tu enlace y cartel QR?',
      whyMatters:
        'Comparar dos opciones o revisar como cliente te da seguridad antes de enviar el enlace o imprimir tu QR.',
      actions:
        branchCount >= 2
          ? [
              { label: 'Comparar ramas y decidir', kind: 'compare' },
              { label: 'Publicar y obtener cartel QR', kind: 'drawer_publish' }
            ]
          : [
              {
                label: 'Opina qué mejorarías',
                kind: 'chat',
                chatText:
                  'Revisa toda mi página actual y dame tu opinión honesta: ¿qué 1 o 2 mejoras concretas harían que venda mejor?'
              },
              {
                label: 'Probar otra rama de estilo',
                kind: 'chat',
                chatText: 'Crea una rama nueva con un estilo alternativo para comparar.'
              },
              { label: 'Publicar y cartel QR', kind: 'drawer_publish' }
            ]
    }
  }

  return {
    stageLabel: 'Página en línea · Mejora continua',
    stepNumber: 5,
    totalSteps: 5,
    suggestionText:
      'Tu página ya está lista para recibir consultas. Si cambian tus insumos o quieres lanzar una promoción de temporada, puedes actualizar precios o probar una nueva rama sin perder esta.',
    whyMatters:
      'Mantener precios al día evita confusiones al cobrar y ahorra tiempo frente a listas impresas.',
    actions: [
      {
        label: 'Revisar qué puedo mejorar',
        kind: 'chat',
        chatText:
          'Opina sobre mi página actual y dime qué detalle visual o de oferta podríamos afinar.'
      },
      {
        label: 'Calcular nuevo precio',
        kind: 'chat',
        chatText:
          'Ayúdame a recalcular el precio de uno de mis productos según el costo de materiales y mi trabajo.'
      },
      { label: 'Ver cartel QR y mensaje', kind: 'drawer_publish' }
    ]
  }
}

export function getInstantRecommendedChips(
  branch: BranchSiteState,
  selectedElement: SelectedElementKey | null
): string[] {
  if (selectedElement) {
    if (selectedElement.startsWith('item:')) {
      return [
        'Haz la descripción más tentadora',
        'Enfócalo como oferta especial',
        'Destácalo como favorito',
        'Acorta el texto para lectura rápida'
      ]
    }
    switch (selectedElement) {
      case 'heroTitle':
        return [
          'Haz este título más vendedor',
          'Dale un tono más cercano y cálido',
          'Hazlo más corto y directo'
        ]
      case 'heroSubtitle':
        return [
          'Resalta entrega rápida y confianza',
          'Hazlo más breve y claro',
          'Invita a pedir por WhatsApp'
        ]
      case 'ctaButton':
        return [
          'Texto que invite a pedir ya',
          'Cambia el color del botón para que resalte',
          'Hazlo más corto (2 palabras)'
        ]
      case 'heroSection':
        return [
          'Prueba otra paleta de colores aquí',
          'Cambia la distribución de la portada',
          'Haz la portada más elegante'
        ]
      case 'promoBanner':
        return [
          'Pon una promo llamativa con emoji',
          'Menciona pedidos por WhatsApp',
          'Cambia el color de esta franja'
        ]
      case 'highlightsSection':
        return [
          'Adapta estos 3 beneficios a mi negocio',
          'Enfócalos en rapidez y garantía'
        ]
      case 'catalogSection':
        return [
          'Cambia la vista a 3 columnas',
          'Haz las tarjetas más modernas',
          'Sugiere un título más atractivo'
        ]
      case 'storySection':
        return [
          'Redacta una historia más emotiva',
          'Hazla corta y enfocada en calidad'
        ]
      case 'testimonialsSection':
        return [
          'Genera 2 opiniones realistas de ejemplo',
          'Hazlas más naturales y breves'
        ]
      case 'contactSection':
        return [
          'Haz más visible Yape y Plin',
          'Cambia el título a uno más cercano'
        ]
      case 'brand':
      case 'navbar':
        return [
          'Combina la barra superior con la portada',
          'Dale un aire más limpio y moderno'
        ]
    }
  }

  const hasConcept = branch.businessConcept.trim().length > 0
  const hasName = branch.businessName.trim().length > 0
  if (!hasConcept && !hasName) {
    return [
      'Tengo una pastelería cálida y artesanal',
      'Barbería moderna con estilo oscuro elegante',
      'Restaurante criollo con menú directo por WhatsApp',
      'Tienda de ropa juvenil vibrante y actual'
    ]
  }

  const ideas: string[] = []
  const hidden = new Set(branch.hiddenSections)
  const visible = new Set(branch.sectionOrder.filter((s) => !hidden.has(s)))

  if (!visible.has('promoBanner')) {
    ideas.push('Agrega una franja superior de promoción')
  }
  if (!visible.has('testimonials')) {
    ideas.push('Agrega opiniones de clientes para dar confianza')
  }
  if (!visible.has('story')) {
    ideas.push('Agrega la sección Sobre nosotros')
  }
  ideas.push('Prueba una paleta de colores diferente')
  ideas.push('Haz la web más elegante y minimalista')
  if (branch.items.length === 0) {
    ideas.push(`Agrega 3 ${branch.itemPlural || 'productos'} de ejemplo para ver cómo queda`)
  }
  return ideas.slice(0, 4)
}

function describeSelectedElementForPrompt(
  branch: BranchSiteState,
  selectedElement: SelectedElementKey | null
): string {
  if (!selectedElement) {
    return 'Ningún bloque específico seleccionado (el usuario habla sobre toda la página en general).'
  }
  if (selectedElement.startsWith('item:')) {
    const id = selectedElement.replace('item:', '')
    const item = branch.items.find((i) => i.id === id)
    if (item) {
      return `Producto seleccionado en vista previa: id="${item.id}", nombre="${item.name}", precio=S/.${item.price}, categoría="${item.category}", destacado=${Boolean(item.isFeatured)}, descripción="${item.description}". Si el usuario pide modificarlo, usa "update_catalog_item" con itemId="${item.id}".`
    }
  }
  const detailMap: Record<string, string> = {
    navbar: `Barra superior: navbarBg=${branch.design.navbarBg}, navbarTextColor=${branch.design.navbarTextColor}.`,
    brand: `Marca/Logo en cabecera: businessName="${branch.businessName}".`,
    promoBanner: `Franja de anuncio: promoText="${branch.promoText}", promoBgColor=${branch.promoBgColor}.`,
    heroSection: `Portada completa: heroLayout=${branch.design.heroLayout}, heroBg=${branch.design.heroBg}, heroTextColor=${branch.design.heroTextColor}, título="${branch.heroTitle}".`,
    heroBadge: `Etiqueta superior de portada: heroBadge="${branch.heroBadge}".`,
    heroTitle: `Título principal: heroTitle="${branch.heroTitle}".`,
    heroSubtitle: `Subtítulo: heroSubtitle="${branch.heroSubtitle}".`,
    ctaButton: `Botón principal: buttonText="${branch.buttonText}", accentColor=${branch.design.accentColor}.`,
    highlightsSection: `Puntos fuertes actuales: ${branch.highlights.map((h) => `${h.emoji} ${h.title}`).join(' | ')}.`,
    catalogSection: `Catálogo: título="${branch.catalogTitle}", layout=${branch.design.catalogLayout}, estilo=${branch.design.cardStyle}, bordes=${branch.design.cardRadius}.`,
    storySection: `Historia: storyTitle="${branch.storyTitle}", storyText="${branch.storyText}".`,
    testimonialsSection: `Opiniones: ${branch.testimonials.map((t) => `${t.author}: "${t.quote}"`).join(' | ')}.`,
    contactSection: `Contacto: contactTitle="${branch.contactTitle}", horario/zona="${branch.addressOrHours}", pagos=${branch.paymentMethods.join(', ')}.`
  }
  return `El usuario seleccionó en la vista previa: "${getSelectedElementDisplayLabel(selectedElement, branch)}" (${selectedElement}). ${detailMap[selectedElement] || ''} Prioriza modificar este elemento salvo que pida cambiar toda la página.`
}

function buildNormalizedHistory(chatHistory: ChatMessage[]): GeminiContent[] {
  const recent = chatHistory.slice(-8)
  const out: GeminiContent[] = []
  for (const msg of recent) {
    const role: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model'
    const text = (msg.text || '').trim()
    if (!text) continue
    if (out.length === 0 && role === 'model') continue
    if (out.length > 0 && out[out.length - 1].role === role) {
      out[out.length - 1] = {
        role,
        parts: [{ text: `${out[out.length - 1].parts[0]?.text || ''}\n${text}` }]
      }
    } else {
      out.push({ role, parts: [{ text }] })
    }
  }
  if (out.length > 0 && out[out.length - 1].role === 'user') {
    out.pop()
  }
  return out
}

function parseSuggestionsFromReply(rawText: string): {
  cleanReply: string
  suggestions: string[]
} {
  const match = rawText.match(/(?:^|\n)\s*SUGERENCIAS\s*:\s*(.+)$/i)
  if (!match) {
    return { cleanReply: rawText.trim(), suggestions: [] }
  }
  const cleanReply = rawText.slice(0, match.index).trim()
  const suggestions = match[1]
    .split('|')
    .map((s) => s.replace(/^[-•*\d.\s]+/, '').trim())
    .filter((s) => s.length > 2 && s.length <= 70)
    .slice(0, 3)

  return { cleanReply, suggestions }
}

function inferPulseTarget(
  selectedElement: SelectedElementKey | null,
  appliedTools: string[],
  beforeItems: CatalogItem[],
  afterItems: CatalogItem[]
): SelectedElementKey | undefined {
  if (selectedElement) return selectedElement
  if (appliedTools.includes('update_catalog_item') || appliedTools.includes('add_catalog_items')) {
    if (afterItems.length > beforeItems.length) {
      const last = afterItems[afterItems.length - 1]
      if (last) return `item:${last.id}`
    }
    return 'catalogSection'
  }
  if (appliedTools.includes('set_promo_banner')) return 'promoBanner'
  if (appliedTools.includes('set_highlights')) return 'highlightsSection'
  if (appliedTools.includes('set_story_section')) return 'storySection'
  if (appliedTools.includes('set_testimonials')) return 'testimonialsSection'
  if (appliedTools.includes('set_contact_details')) return 'contactSection'
  if (appliedTools.includes('configure_catalog_vocabulary')) return 'catalogSection'
  if (
    appliedTools.includes('update_hero_content') ||
    appliedTools.includes('set_color_palette') ||
    appliedTools.includes('set_layout_and_typography')
  ) {
    return 'heroTitle'
  }
  return undefined
}

function inferVersionLabel(
  userMessage: string,
  appliedLabels: string[],
  selectedElement: SelectedElementKey | null,
  branch: BranchSiteState
): string {
  if (appliedLabels.includes('Identidad') && branch.businessName.trim()) {
    return `Diseño · ${branch.businessName.trim()}`.slice(0, 30)
  }
  if (selectedElement) {
    const label = getSelectedElementDisplayLabel(selectedElement, branch)
    return `Ajuste: ${label}`.slice(0, 30)
  }
  if (appliedLabels.length === 1) {
    return appliedLabels[0].slice(0, 30)
  }
  if (appliedLabels.length > 1) {
    const clean = userMessage.trim().replace(/\s+/g, ' ')
    if (clean.length <= 28) return clean
    return `${appliedLabels[0]} y ${appliedLabels[1]}`.slice(0, 30)
  }
  return 'Avance visual'
}

export async function chatWithMakitAI(input: {
  userMessage: string
  branch: BranchSiteState
  selectedElement: SelectedElementKey | null
  chatHistory: ChatMessage[]
  viaVoice?: boolean
}): Promise<{
  branch: BranchSiteState
  reply: string
  learningNote?: string
  reusableActionLabel?: string
  selectedTarget?: SelectedElementKey
  timelineAction?: TimelineVoiceAction
  appliedTools: string[]
  appliedLabels: string[]
  suggestions: string[]
  pulseTarget?: SelectedElementKey
  versionLabel: string
}> {
  const b = input.branch
  const itemsSummary =
    b.items.length > 0
      ? b.items
          .slice(0, 12)
          .map(
            (i) =>
              `[id="${i.id}" | "${i.name}" | S/.${i.price} | cat="${i.category}"${i.isFeatured ? ' | DESTACADO' : ''}]`
          )
          .join(', ')
      : 'Ninguno aún'

  const selectionContext = describeSelectedElementForPrompt(b, input.selectedElement)

  const invisiblePrompt = `
Estado actual de la página web del comerciante:
- Nombre: "${b.businessName || 'Sin definir'}"
- Giro / qué ofrece: "${b.businessConcept || 'Sin definir'}"
- Vibra / estilo: "${b.personalityMood}"
- Horario/zona: "${b.addressOrHours || 'No especificado'}" | WhatsApp: "${b.whatsappNumber || 'Sin definir'}" | Pagos: ${(b.paymentMethods || []).join(', ') || 'Sin definir'}
- Colores actuales: pageBg=${b.design.pageBg}, surfaceBg=${b.design.surfaceBg}, navbarBg=${b.design.navbarBg}, heroBg="${b.design.heroBg}", accentColor=${b.design.accentColor}
- Layout/Tipografía: heroLayout=${b.design.heroLayout}, catalogLayout=${b.design.catalogLayout}, fontStyle=${b.design.fontStyle}, cardRadius=${b.design.cardRadius}, cardStyle=${b.design.cardStyle}
- Secciones activas en orden: ${b.sectionOrder.filter((s) => !b.hiddenSections.includes(s)).join(', ')}
- Portada: badge="${b.heroBadge}" | título="${b.heroTitle}" | subtítulo="${b.heroSubtitle}" | botón="${b.buttonText}"
- Franja promo: "${b.promoText}" (${b.promoBgColor})
- Catálogo ("${b.catalogTitle}", singular="${b.itemSingular}", plural="${b.itemPlural}"): ${itemsSummary}

${selectionContext}

Mensaje del comerciante (escrito o dictado por voz con sus propias palabras):
"${input.userMessage}"

Contexto pedagógico de Mak-it (co-construcción activa):
El usuario es un emprendedor o comerciante sin conocimientos técnicos que no conoce qué pasos siguen para armar una página comercial ni cómo estructurarla. Actúa como un mentor y codiseñador cercano:
1. Si pide cualquier cambio visual, de estilo, textos, secciones o datos del negocio/producto, LLAMA INMEDIATAMENTE a las herramientas necesarias para reflejarlo en vivo.
2. Si pregunta o comparte insumos/costos/esfuerzo para calcular un precio (por ejemplo "me cuesta 20 soles de materiales y 2 horas de trabajo"), calcula en lenguaje simple el costo real + margen sugerido + precio práctico redondeado, explícalo claro, y si te da nombre del producto puedes agregarlo o actualizarlo en el catálogo con "add_catalog_items" / "update_catalog_item".
3. Si menciona un giro nuevo cuando aún estaba sin definir, usa "update_business_identity" + "set_color_palette" + "set_layout_and_typography" (prefiere "bento-hero" o "split-left" con diseño estilo Saaspo moderno) + "update_hero_content" (incluyendo "heroImageQuery" en inglés para foto real!) + "configure_catalog_vocabulary" + "set_highlights" + "set_story_section" (con "storyImageQuery").
4. Si el usuario pide cambiar o agregar imágenes o fotos ("pon fotos de internet", "pon una imagen acorde", etc.), usa "update_hero_content" con heroImageQuery, "set_story_section" con storyImageQuery, o "update_catalog_item" / "add_catalog_items" con imageQuery.
5. Si pide tu opinión, consejo o qué sigue ahora, evalúa honestamente qué falta o qué se puede mejorar en la página actual (portada, precios, destacados, WhatsApp/pagos o contraste) y propón el siguiente paso concreto.
6. NUNCA agregues ítems falsos con "add_catalog_items" a menos que el usuario pida agregar productos reales o explícitamente pida ejemplos (y si los agregas, envía siempre "imageQuery" para traer fotos reales).
7. Responde siempre con calidez y opina brevemente sobre lo que conviene hacer a continuación (ej. sugerir seguir con el catálogo, calcular precios por esfuerzo, o revisar WhatsApp). En "learningNote" explica en 1 frase sencilla por qué ayuda este paso.
8. Llama a "respond_in_chat" EN EL MISMO TURNO junto a tus herramientas para enviar tu respuesta, "learningNote", "reusableActionLabel" (2-3 palabras), y 3 siguientes acciones cortas en "suggestions" (máximo 6 palabras cada una).`

  const res = await runGeminiToolLoop({
    branch: b,
    prompt: invisiblePrompt,
    historyContents: buildNormalizedHistory(input.chatHistory),
    systemExtra:
      'Eres un copiloto conversacional dentro de un editor visual en vivo. Ejecuta herramientas en paralelo y llama a respond_in_chat en un único turno para responder rápido.',
    includeChatResponder: true,
    initialMode: 'AUTO',
    maxTurns: 2
  })

  const { cleanReply, suggestions: parsedSuggestions } = parseSuggestionsFromReply(
    res.summary || ''
  )

  const fallbackReply =
    res.appliedLabels.length > 0
      ? `¡Listo! Actualicé ${res.appliedLabels.join(', ')} en tu vista previa en vivo.`
      : '¡Entendido! Cuéntame qué estilo o detalle te gustaría probar y lo aplico al instante.'

  const suggestions =
    res.chatSuggestions.length > 0
      ? res.chatSuggestions
      : parsedSuggestions.length > 0
      ? parsedSuggestions
      : getInstantRecommendedChips(res.branch, input.selectedElement).slice(0, 3)

  return {
    branch: res.branch,
    reply: cleanReply || fallbackReply,
    learningNote: res.learningNote,
    reusableActionLabel: res.reusableActionLabel,
    selectedTarget: res.selectedTarget,
    timelineAction: res.timelineAction,
    appliedTools: res.appliedTools,
    appliedLabels: res.appliedLabels,
    suggestions,
    pulseTarget: inferPulseTarget(
      res.selectedTarget || input.selectedElement,
      res.appliedTools,
      b.items,
      res.branch.items
    ),
    versionLabel: inferVersionLabel(
      input.userMessage,
      res.appliedLabels,
      res.selectedTarget || input.selectedElement,
      res.branch
    )
  }
}

export async function suggestChatIdeasWithAI(input: {
  branch: BranchSiteState
  selectedElement: SelectedElementKey | null
}): Promise<string[]> {
  const b = input.branch
  const focus = input.selectedElement
    ? `Elemento seleccionado: "${getSelectedElementDisplayLabel(input.selectedElement, b)}"`
    : 'Foco: toda la página web'

  const invisiblePrompt = `
Negocio: "${b.businessName || 'Sin nombre'}" (${b.businessConcept || 'Comercio local'})
${focus}
Secciones visibles: ${b.sectionOrder.filter((s) => !b.hiddenSections.includes(s)).join(', ')}
Productos cargados: ${b.items.length}

Propón 4 ideas muy concretas y fáciles de entender que el dueño pueda pedir con un clic para mejorar su web ahora mismo (sin términos técnicos ni mencionar prompts, máximo 6 palabras cada una).
Devuelve JSON: {"ideas": ["...", "...", "...", "..."]}`

  const res = await callGeminiJSON<{ ideas: string[] }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.9
  })

  return Array.isArray(res.ideas) ? res.ideas.slice(0, 4) : []
}
