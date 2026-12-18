import { BranchSiteState, DesignTokens } from './types'

export const INSPIRATION_CHIPS: string[] = [
  'Pastelería y tortas personalizadas',
  'Restaurante / comida criolla',
  'Barbería y estética',
  'Tienda de ropa y accesorios',
  'Cevichería y mariscos',
  'Reparación / servicio técnico',
  'Florería y regalos',
  'Bodega / minimarket'
]

export const PERSONALITY_VIBES: {
  id: string
  label: string
  emoji: string
  hint: string
}[] = [
  {
    id: 'Cálido y artesanal',
    label: 'Cálido y artesanal',
    emoji: '🤝',
    hint: 'Acogedor, cercano y hecho con cuidado'
  },
  {
    id: 'Moderno y limpio',
    label: 'Moderno y limpio',
    emoji: '✨',
    hint: 'Ordenado, fresco y muy claro de leer'
  },
  {
    id: 'Vibrante y llamativo',
    label: 'Vibrante y directo',
    emoji: '🔥',
    hint: 'Alto contraste, energía y ofertas visibles'
  },
  {
    id: 'Elegante y exclusivo',
    label: 'Elegante y cuidado',
    emoji: '🌿',
    hint: 'Refinado, confiable y con aire boutique'
  }
]

export const CURATED_COLORS = [
  '#b45309',
  '#0f766e',
  '#1c1917',
  '#be123c',
  '#047857',
  '#1d4ed8',
  '#9a3412',
  '#4338ca'
]

export const DEFAULT_PAYMENT_OPTIONS = ['Yape', 'Plin', 'Efectivo', 'Tarjeta']

export const GALLERY_ICONS: { id: string; label: string; image: string }[] = [
  { id: 'emoji-plate', label: 'Comida', image: 'emoji:🍽️' },
  { id: 'emoji-cake', label: 'Postre', image: 'emoji:🎂' },
  { id: 'emoji-coffee', label: 'Café', image: 'emoji:☕' },
  { id: 'emoji-shirt', label: 'Ropa', image: 'emoji:👕' },
  { id: 'emoji-gift', label: 'Regalo', image: 'emoji:🎁' },
  { id: 'emoji-scissors', label: 'Corte', image: 'emoji:✂️' },
  { id: 'emoji-flower', label: 'Flores', image: 'emoji:💐' },
  { id: 'emoji-tools', label: 'Servicio', image: 'emoji:🛠️' },
  { id: 'emoji-sparkles', label: 'Belleza', image: 'emoji:✨' },
  { id: 'lomo-saltado', label: 'Plato Wok', image: 'illustration:lomo-saltado' },
  { id: 'ceviche', label: 'Marino', image: 'illustration:ceviche' },
  { id: 'mandil', label: 'Textil', image: 'illustration:mandil' },
  { id: 'polo', label: 'Polo', image: 'illustration:polo' },
  { id: 'bolso', label: 'Bolso', image: 'illustration:bolso' },
  { id: 'visita-tecnica', label: 'Domicilio', image: 'illustration:visita-tecnica' },
  { id: 'taller', label: 'Taller', image: 'illustration:taller' },
  { id: 'asesoria', label: 'Asesoría', image: 'illustration:asesoria' },
  { id: 'paquete-servicio', label: 'Pack', image: 'illustration:paquete-servicio' }
]

export interface SaaspoDesignPreset {
  id: string
  name: string
  tagline: string
  design: Partial<DesignTokens>
  promoBgColor?: string
}

export const SAASPO_DESIGN_PRESETS: SaaspoDesignPreset[] = [
  {
    id: 'bento-studio',
    name: 'Bento Editorial',
    tagline: 'Estilo Saaspo con grilla asimétrica, bordes finos y aire cálido',
    promoBgColor: '#1c1917',
    design: {
      pageBg: '#faf9f6',
      surfaceBg: '#ffffff',
      navbarBg: '#ffffff',
      navbarTextColor: '#1c1917',
      heroBg: 'linear-gradient(145deg, #faf8f3 0%, #f3efe6 55%, #ede6d8 100%)',
      heroTextColor: '#1c1917',
      textColor: '#1c1917',
      mutedTextColor: '#57534e',
      accentColor: '#b45309',
      borderColor: '#e5dfd5',
      fontStyle: 'serif',
      heroLayout: 'bento-hero',
      catalogLayout: 'grid-2',
      cardRadius: 'rounded',
      cardStyle: 'elevated',
      sectionSpacing: 'airy'
    }
  },
  {
    id: 'saas-noir',
    name: 'Noir Moderno',
    tagline: 'Inspirado en landings dark-mode de alto contraste con acento esmeralda',
    promoBgColor: '#059669',
    design: {
      pageBg: '#09090b',
      surfaceBg: '#18181b',
      navbarBg: '#09090b',
      navbarTextColor: '#fafafa',
      heroBg: 'linear-gradient(140deg, #09090b 0%, #18181b 55%, #064e3b 100%)',
      heroTextColor: '#fafafa',
      textColor: '#fafafa',
      mutedTextColor: '#a1a1aa',
      accentColor: '#10b981',
      borderColor: '#27272a',
      fontStyle: 'display',
      heroLayout: 'bento-hero',
      catalogLayout: 'grid-2',
      cardRadius: 'rounded',
      cardStyle: 'outlined',
      sectionSpacing: 'airy'
    }
  },
  {
    id: 'swiss-minimal',
    name: 'Minimal Suizo',
    tagline: 'Superficie limpia ultra legible, grilla precisa y foco comercial',
    promoBgColor: '#1d4ed8',
    design: {
      pageBg: '#f8fafc',
      surfaceBg: '#ffffff',
      navbarBg: '#ffffff',
      navbarTextColor: '#0f172a',
      heroBg: 'linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)',
      heroTextColor: '#0f172a',
      textColor: '#0f172a',
      mutedTextColor: '#475569',
      accentColor: '#1d4ed8',
      borderColor: '#e2e8f0',
      fontStyle: 'sans',
      heroLayout: 'centered',
      catalogLayout: 'grid-3',
      cardRadius: 'medium',
      cardStyle: 'outlined',
      sectionSpacing: 'normal'
    }
  },
  {
    id: 'botanical-craft',
    name: 'Estudio Botánico',
    tagline: 'Tonos salvia y cremas suaves para marcas artesanales y bienestar',
    promoBgColor: '#0f766e',
    design: {
      pageBg: '#f4f7f5',
      surfaceBg: '#ffffff',
      navbarBg: '#ffffff',
      navbarTextColor: '#132a24',
      heroBg: 'linear-gradient(135deg, #ecfdf5 0%, #f4f7f5 60%, #e6f4ef 100%)',
      heroTextColor: '#132a24',
      textColor: '#132a24',
      mutedTextColor: '#4a655e',
      accentColor: '#0f766e',
      borderColor: '#d1e3dc',
      fontStyle: 'serif',
      heroLayout: 'split-left',
      catalogLayout: 'showcase',
      cardRadius: 'rounded',
      cardStyle: 'soft',
      sectionSpacing: 'airy'
    }
  }
]

export function createDefaultDesignTokens(): DesignTokens {
  return {
    pageBg: '#faf9f6',
    surfaceBg: '#ffffff',
    navbarBg: '#ffffff',
    navbarTextColor: '#1c1917',
    heroBg: 'linear-gradient(145deg, #faf8f3 0%, #f3efe6 55%, #ede6d8 100%)',
    heroTextColor: '#1c1917',
    textColor: '#1c1917',
    mutedTextColor: '#57534e',
    accentColor: '#b45309',
    borderColor: '#e7e5e0',
    fontStyle: 'serif',
    fontScale: 'normal',
    heroLayout: 'bento-hero',
    catalogLayout: 'grid-2',
    cardRadius: 'rounded',
    cardStyle: 'elevated',
    sectionSpacing: 'airy',
    cardElevation: true
  }
}

/**
 * Clean starting canvas: NO canned menus or pre-filled fake products.
 * The merchant and AI mold the page together from scratch.
 */
export function createBlankBranchState(): BranchSiteState {
  return {
    businessName: '',
    businessConcept: '',
    personalityMood: 'Moderno y limpio',
    whatsappNumber: '',
    addressOrHours: '',
    paymentMethods: ['Yape', 'Plin', 'Efectivo'],
    logoDataUrl: undefined,

    catalogTitle: 'Nuestro Catálogo',
    itemSingular: 'producto',
    itemPlural: 'productos',
    orderAction: 'Pedir por WhatsApp',
    featuredBadge: 'Destacado',
    categories: ['Destacados', 'General'],

    sectionOrder: ['promoBanner', 'hero', 'highlights', 'catalog', 'story', 'contact'],
    hiddenSections: [],

    promoText: 'Atención directa por WhatsApp · Pedidos y consultas sin intermediarios',
    promoBgColor: '#1c1917',

    heroBadge: 'Calidad local y trato directo',
    heroTitle: 'Tu escaparate digital listo para recibir clientes',
    heroSubtitle: 'Cuéntame qué vendes en el chat o toca cualquier sección de esta página para darle tu estilo propio, precios claros y pedidos por WhatsApp.',
    buttonText: 'Hacer pedido por WhatsApp',
    secondaryButtonText: 'Ver catálogo',
    heroImageDataUrl: undefined,

    highlights: [
      {
        id: 'hl-1',
        emoji: '',
        title: 'Atención inmediata',
        detail: 'Consultas y cotizaciones directas a tu WhatsApp'
      },
      {
        id: 'hl-2',
        emoji: '',
        title: 'Pagos flexibles',
        detail: 'Aceptamos Yape, Plin, efectivo y transferencia'
      },
      {
        id: 'hl-3',
        emoji: '',
        title: 'Precios claros',
        detail: 'Sin recargos ocultos ni intermediarios'
      }
    ],

    storyTitle: 'Sobre nosotros',
    storyText: 'Cuidamos cada detalle para brindarte una excelente atención y productos hechos con dedicación.',
    storyImageDataUrl: undefined,

    testimonials: [
      {
        id: 'test-1',
        author: 'Cliente frecuente',
        quote: 'Excelente atención y entrega puntual. Muy fácil pedir por WhatsApp.'
      }
    ],

    contactTitle: 'Atención directa por WhatsApp',

    // Starts EMPTY so the person builds their own real catalog!
    items: [],

    design: createDefaultDesignTokens(),
    lastMoldedSummary: undefined
  }
}
