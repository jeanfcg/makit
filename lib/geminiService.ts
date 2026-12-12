import {
  BranchSiteState,
  BusinessType,
  CatalogItem,
  PersonalityTone,
  SelectedElementKey,
  StyleTheme
} from '@/components/ai-builder/types'
import { RUBRO_TEMPLATES } from '@/components/ai-builder/rubroConfig'

const GEMINI_KEY_STORAGE = 'makit_gemini_api_key'
const GEMINI_MODEL_STORAGE = 'makit_gemini_model'
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta'

const PREFERRED_MODELS = [
  'models/gemini-2.5-flash',
  'models/gemini-2.5-flash-lite',
  'models/gemini-2.0-flash',
  'models/gemini-2.0-flash-lite',
  'models/gemini-flash-latest',
  'models/gemini-1.5-flash',
  'models/gemini-1.5-flash-latest',
  'models/gemini-2.5-pro',
  'models/gemini-1.5-pro'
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

  const ordered: string[] = []
  for (const pref of PREFERRED_MODELS) {
    if (usable.includes(pref)) ordered.push(pref)
  }
  for (const name of usable) {
    if (!ordered.includes(name) && name.includes('flash')) ordered.push(name)
  }
  for (const name of usable) {
    if (!ordered.includes(name)) ordered.push(name)
  }

  return ordered.length > 0 ? ordered : PREFERRED_MODELS
}

interface GeminiPart {
  text?: string
  inlineData?: {
    mimeType: string
    data: string
  }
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

async function callGeminiJSON<T>(params: {
  systemInstruction: string
  prompt: string
  imageDataUrl?: string
  temperature?: number
}): Promise<T> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) {
    throw new GeminiNotConfiguredError()
  }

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

  const requestBody: Record<string, unknown> = {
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
  }

  const cached = getCachedModel()
  let candidates = cached ? [cached] : await discoverCandidateModels(apiKey)

  let lastResponse: Response | null = null
  for (let i = 0; i < candidates.length; i++) {
    const modelName = candidates[i]
    const res = await postGenerateContent(apiKey, modelName, requestBody)

    if (res.ok) {
      setCachedModel(modelName)
      const data = await res.json()
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!text) {
        throw new Error('Gemini no devolvió contenido utilizable. Intenta de nuevo.')
      }
      return extractJsonFromText<T>(text)
    }

    lastResponse = res
    // If cached model returned 404, refresh candidate list from API once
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
    for (const modelName of candidates.slice(0, 4)) {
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

const SYSTEM_BASE = `Eres Makit IA, un diseñador y redactor comercial experto en ayudar a pequeños comerciantes y emprendedores de Perú y Latinoamérica a crear su página web de ventas por WhatsApp.
Reglas obligatorias:
- Escribe en español natural, cálido, claro y orientado a vender sin sonar robótico ni usar jerga de marketing compleja.
- Usa precios realistas en Soles peruanos (S/.) cuando se soliciten precios.
- Devuelve SIEMPRE JSON válido exactamente con la estructura pedida.`

export interface InitialAISitePayload {
  heroTitle: string
  slogan: string
  buttonText: string
  recommendedTheme: StyleTheme
  items: {
    name: string
    price: number
    description: string
    category: string
    isFeatured: boolean
    imageKey: string
  }[]
}

/**
 * Invisible prompt #1: Builds an entire first draft of the merchant's website
 * from simple answers (rubro, concept, name, personality) without asking for prompts.
 */
export async function generateInitialSiteWithAI(input: {
  businessType: BusinessType
  businessName: string
  businessConcept: string
  personalityTone: PersonalityTone
}): Promise<InitialAISitePayload> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const validKeys = tpl.galleryOptions.map((g) => g.image.replace('illustration:', ''))
  const toneLabels: Record<PersonalityTone, string> = {
    cercano: 'cálido, amigable, familiar y cercano',
    moderno: 'fresco, limpio, ordenado y profesional',
    promocional: 'llamativo, directo, energético y enfocado en ofertas/combos',
    tradicional: 'artesanal, clásico, con historia y mucha confianza'
  }

  const invisiblePrompt = `
Un comerciante pequeño quiere crear su página web. Sus datos son:
- Rubro general: ${tpl.label}
- Lo que vende o describe: "${input.businessConcept || tpl.description}"
- Nombre del negocio: "${input.businessName || tpl.defaultBusinessName}"
- Personalidad elegida: ${toneLabels[input.personalityTone]}
- Categorías sugeridas: ${tpl.defaultCategories.join(', ')}
- Claves visuales disponibles para los ítems (elige la más cercana para cada uno): ${validKeys.join(', ')}

Genera:
1. "heroTitle": Titular corto y potente para la portada (máximo 7 palabras).
2. "slogan": Subtítulo/eslogan claro que explique su valor y cómo pedir (máximo 15 palabras).
3. "buttonText": Texto corto para el botón principal (2 a 4 palabras, ej. "Pedir por WhatsApp", "Ver carta", "Agendar cita").
4. "recommendedTheme": Uno de ["moderno", "rustico", "urbano"] que mejor encaje con la personalidad y el negocio.
5. "items": Lista de 4 productos o servicios realistas específicamente acordes a "${input.businessConcept || tpl.label}" (NO copies genéricos si el comerciante especificó un giro concreto como pollería, pastelería, barbería, etc.). Cada ítem debe tener:
   - "name": nombre atractivo del ${tpl.terms.itemSingular}
   - "price": número realista en soles (ej: 25, 38, 50)
   - "description": descripción breve y vendedora de máximo 22 palabras
   - "category": una de [${tpl.defaultCategories.map((c) => `"${c}"`).join(', ')}]
   - "isFeatured": true para los 2 más atractivos, false para los demás
   - "imageKey": una de [${validKeys.map((k) => `"${k}"`).join(', ')}]

Devuelve únicamente JSON con esa estructura exacta.`

  return callGeminiJSON<InitialAISitePayload>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.8
  })
}

/**
 * Invisible prompt #2: Context-aware 3 suggestions when the user selects any block
 * in the live preview and taps an intention chip (no prompt writing required).
 */
export async function generateElementSuggestionsWithAI(input: {
  element: SelectedElementKey
  intent: string
  branch: BranchSiteState
  businessType: BusinessType
}): Promise<string[]> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const itemNames = input.branch.items.slice(0, 5).map((i) => i.name).join(', ')

  const fieldContextMap: Record<string, { fieldName: string; currentValue: string; rule: string }> = {
    brand: {
      fieldName: 'Etiqueta o subtítulo corto junto a la marca',
      currentValue: input.branch.businessName,
      rule: 'Mantén la esencia del nombre del negocio si ya tiene uno, máximo 4 palabras.'
    },
    heroTitle: {
      fieldName: 'Título principal de la portada',
      currentValue: input.branch.heroTitle,
      rule: 'Máximo 7 palabras, directo y atractivo.'
    },
    heroSubtitle: {
      fieldName: 'Subtítulo / Eslogan de bienvenida',
      currentValue: input.branch.heroSubtitle,
      rule: 'Máximo 16 palabras, claro y convincente.'
    },
    ctaButton: {
      fieldName: 'Texto del botón principal de acción',
      currentValue: input.branch.buttonText,
      rule: '2 a 4 palabras orientadas a acción en WhatsApp.'
    }
  }

  const target = fieldContextMap[input.element] || fieldContextMap.heroTitle

  const invisiblePrompt = `
El comerciante seleccionó en su página web el elemento "${target.fieldName}".
Contexto del negocio:
- Nombre: "${input.branch.businessName || tpl.defaultBusinessName}"
- Giro/Descripción: "${input.branch.businessConcept || tpl.label}"
- Productos/Servicios actuales: ${itemNames || 'Sin ítems aún'}
- Texto actual del elemento: "${target.currentValue}"
- Intención elegida por el usuario (sin escribir prompt): "${input.intent}"

Regla del campo: ${target.rule}

Genera exactamente 3 alternativas distintas que cumplan esa intención y estén personalizadas para ESTE negocio específico.
Devuelve JSON: {"options": ["opción 1", "opción 2", "opción 3"]}`

  const res = await callGeminiJSON<{ options: string[] }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return Array.isArray(res.options) ? res.options.slice(0, 3) : []
}

/**
 * Invisible prompt #3: Improves a specific product/service card when selected directly
 * on the preview or edited in the catalog.
 */
export async function improveProductWithAI(input: {
  item: CatalogItem
  intent: string
  branch: BranchSiteState
  businessType: BusinessType
}): Promise<{ name: string; description: string; badge?: string }> {
  const tpl = RUBRO_TEMPLATES[input.businessType]

  const invisiblePrompt = `
El comerciante seleccionó un ${tpl.terms.itemSingular} de su catálogo para mejorarlo con IA.
Negocio: "${input.branch.businessName || tpl.defaultBusinessName}" (${input.branch.businessConcept || tpl.label})
Ítem actual:
- Nombre: "${input.item.name}"
- Precio: S/. ${input.item.price}
- Descripción actual: "${input.item.description}"
- Categoría: "${input.item.category}"

Intención seleccionada por el usuario: "${input.intent}"

Devuelve JSON con:
- "name": nombre mejorado (manteniendo qué producto es, máximo 7 palabras)
- "description": descripción atractiva, clara y vendedora (máximo 24 palabras)
- "badge": opcional, etiqueta corta de 1-2 palabras si aplica (ej: "Recomendado", "Promo") o cadena vacía ""`

  return callGeminiJSON<{ name: string; description: string; badge?: string }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.8
  })
}

/**
 * Invisible prompt #4: Multimodal photo analysis - merchant uploads a photo of
 * their product/dish/craft and Gemini fills name, description, category & suggested price.
 */
export async function analyzeProductImageWithAI(input: {
  imageDataUrl: string
  branch: BranchSiteState
  businessType: BusinessType
}): Promise<{ name: string; description: string; category: string; suggestedPrice: number }> {
  const tpl = RUBRO_TEMPLATES[input.businessType]

  const invisiblePrompt = `
El comerciante subió una foto real de su ${tpl.terms.itemSingular} para publicarlo en su web sin tener que redactar todo.
Contexto del negocio: "${input.branch.businessName || tpl.defaultBusinessName}" (${input.branch.businessConcept || tpl.label})
Categorías disponibles: ${tpl.defaultCategories.join(', ')}

Observa la imagen adjunta y devuelve JSON exacto con:
- "name": nombre claro y vendedor de lo que se ve en la foto (máximo 6 palabras)
- "description": descripción breve y atractiva destacando lo que se aprecia (máximo 22 palabras)
- "category": la categoría más adecuada entre [${tpl.defaultCategories.map((c) => `"${c}"`).join(', ')}]
- "suggestedPrice": precio estimado razonable en Soles peruanos (número entero, ej: 28)`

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

/**
 * Invisible prompt #5: Suggests 3 complementary items based on current catalog.
 */
export async function suggestMoreCatalogItemsWithAI(input: {
  branch: BranchSiteState
  businessType: BusinessType
}): Promise<
  {
    name: string
    price: number
    description: string
    category: string
    imageKey: string
  }[]
> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const validKeys = tpl.galleryOptions.map((g) => g.image.replace('illustration:', ''))
  const existing = input.branch.items.map((i) => `${i.name} (S/. ${i.price})`).join('; ')

  const invisiblePrompt = `
Negocio: "${input.branch.businessName || tpl.defaultBusinessName}"
Giro: "${input.branch.businessConcept || tpl.label}"
Ítems que ya tiene en su catálogo: ${existing || 'Ninguno aún'}

Sugiere exactamente 3 ${tpl.terms.itemPlural} NUEVOS y complementarios que no repitan los ya existentes y ayuden a vender más (por ejemplo combos, acompañamientos, versiones especiales o paquetes).
Devuelve JSON:
{
  "suggestions": [
    {
      "name": "...",
      "price": 30,
      "description": "máximo 20 palabras",
      "category": "${tpl.defaultCategories[0]}",
      "imageKey": "una de [${validKeys.join(', ')}]"
    }
  ]
}`

  const res = await callGeminiJSON<{
    suggestions: {
      name: string
      price: number
      description: string
      category: string
      imageKey: string
    }[]
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : []
}

/**
 * Invisible prompt #6: Creates an alternative version in the Version Tree
 * with a distinct visual/copy direction while keeping all products intact.
 */
export async function generateAlternativeBranchWithAI(input: {
  principalBranch: BranchSiteState
  direction: 'elegante' | 'promocional' | 'cercano'
  businessType: BusinessType
}): Promise<{
  styleTheme: StyleTheme
  heroTitle: string
  heroSubtitle: string
  buttonText: string
  reason: string
}> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const dirDescriptions = {
    elegante: 'más elegante, sobrio y de alta confianza (preferiblemente moderno o rústico limpio)',
    promocional: 'más llamativo, energético y enfocado en ventas rápidas y promociones (ideal urbano o contraste alto)',
    cercano: 'más cálido, familiar, de barrio y acogedor (ideal rústico cálido o moderno suave)'
  }

  const invisiblePrompt = `
El comerciante quiere probar una versión alternativa de su página web en su Árbol de Versiones, manteniendo intactos sus productos.
Versión actual (Rama Principal):
- Negocio: "${input.principalBranch.businessName}"
- Giro: "${input.principalBranch.businessConcept || tpl.label}"
- Estilo actual: "${input.principalBranch.styleTheme}"
- Título actual: "${input.principalBranch.heroTitle}"
- Subtítulo actual: "${input.principalBranch.heroSubtitle}"
- Botón actual: "${input.principalBranch.buttonText}"

Nueva dirección solicitada para la Rama Alternativa: ${dirDescriptions[input.direction]}

Genera JSON con:
- "styleTheme": uno de ["moderno", "rustico", "urbano"] (intenta que sea diferente a "${input.principalBranch.styleTheme}" si encaja)
- "heroTitle": nuevo título principal distinto (máximo 7 palabras)
- "heroSubtitle": nuevo subtítulo distinto (máximo 15 palabras)
- "buttonText": nuevo texto de botón (2 a 4 palabras)
- "reason": explicación breve en 1 frase de por qué esta versión alternativa podría gustarle a sus clientes.`

  return callGeminiJSON<{
    styleTheme: StyleTheme
    heroTitle: string
    heroSubtitle: string
    buttonText: string
    reason: string
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })
}

/**
 * Invisible prompt #7: Auto-completes missing slogan or item descriptions before publishing.
 */
export async function completeMissingAuditWithAI(input: {
  branch: BranchSiteState
  businessType: BusinessType
}): Promise<{
  slogan?: string
  itemDescriptions: { id: string; description: string }[]
}> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const missingItems = input.branch.items.filter((i) => !i.description.trim())

  const invisiblePrompt = `
El comerciante va a publicar su web y le faltan algunos textos. Complétalos por él:
- Negocio: "${input.branch.businessName || tpl.defaultBusinessName}" (${input.branch.businessConcept || tpl.label})
- ¿Falta eslogan?: ${!input.branch.slogan.trim() ? 'SÍ' : 'NO (ya tiene: ' + input.branch.slogan + ')'}
- Ítems sin descripción: ${
    missingItems.length > 0
      ? missingItems.map((i) => `id="${i.id}", nombre="${i.name}", precio=S/.${i.price}`).join(' | ')
      : 'Ninguno'
  }

Devuelve JSON:
{
  "slogan": "solo si faltaba, máximo 14 palabras, sino cadena vacía",
  "itemDescriptions": [
    { "id": "...", "description": "descripción breve y atractiva de máximo 20 palabras" }
  ]
}`

  return callGeminiJSON<{
    slogan?: string
    itemDescriptions: { id: string; description: string }[]
  }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.75
  })
}

/**
 * Invisible prompt #8: Generates an engaging WhatsApp broadcast/status message.
 */
export async function generateWhatsAppLaunchMessageWithAI(input: {
  branch: BranchSiteState
  businessType: BusinessType
  fullDomain: string
}): Promise<string> {
  const tpl = RUBRO_TEMPLATES[input.businessType]
  const topItems = input.branch.items
    .slice(0, 4)
    .map((i) => `${i.name} (S/. ${i.price.toFixed(2)})`)
    .join(', ')

  const invisiblePrompt = `
Redacta un mensaje corto y entusiasta listo para pegar en WhatsApp (estados o clientes frecuentes) anunciando la nueva página web del negocio.
- Negocio: "${input.branch.businessName || tpl.defaultBusinessName}"
- Eslogan: "${input.branch.slogan}"
- Destacados: ${topItems}
- Link web: https://${input.fullDomain}

Incluye formato WhatsApp (*negritas*) y máximo 4 emojis naturales. Devuelve JSON: {"message": "..."}`

  const res = await callGeminiJSON<{ message: string }>({
    systemInstruction: SYSTEM_BASE,
    prompt: invisiblePrompt,
    temperature: 0.85
  })

  return res.message || ''
}
