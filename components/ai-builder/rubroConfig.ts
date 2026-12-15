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
  '#6d28d9',
  '#0f766e',
  '#b45309',
  '#be123c',
  '#1d4ed8',
  '#eab308',
  '#0f172a',
  '#059669'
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

export function createDefaultDesignTokens(): DesignTokens {
  return {
    pageBg: '#ffffff',
    surfaceBg: '#f8fafc',
    navbarBg: '#ffffff',
    navbarTextColor: '#0f172a',
    heroBg: 'linear-gradient(135deg, #f5f3ff 0%, #eef2ff 100%)',
    heroTextColor: '#0f172a',
    textColor: '#0f172a',
    mutedTextColor: '#475569',
    accentColor: '#6d28d9',
    borderColor: '#e2e8f0',
    fontStyle: 'sans',
    fontScale: 'normal',
    heroLayout: 'centered',
    catalogLayout: 'grid-2',
    cardRadius: 'rounded',
    cardStyle: 'outlined',
    sectionSpacing: 'normal',
    cardElevation: false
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

    sectionOrder: ['hero', 'catalog', 'contact'],
    hiddenSections: [],

    promoText: '🎉 Atención directa por WhatsApp · Consultas sin compromiso',
    promoBgColor: '#6d28d9',

    heroBadge: 'Bienvenido a nuestra tienda',
    heroTitle: 'Tu página web lista para recibir clientes',
    heroSubtitle: 'Describe qué ofreces en el chat o elige una idea para personalizar colores, secciones y textos a tu medida.',
    buttonText: 'Escribir por WhatsApp',
    secondaryButtonText: '',
    heroImageDataUrl: undefined,

    highlights: [
      {
        id: 'hl-1',
        emoji: '⚡',
        title: 'Atención rápida',
        detail: 'Respuestas y pedidos al instante por WhatsApp'
      },
      {
        id: 'hl-2',
        emoji: '💜',
        title: 'Pagos fáciles',
        detail: 'Aceptamos Yape, Plin y efectivo'
      },
      {
        id: 'hl-3',
        emoji: '🤝',
        title: 'Trato directo',
        detail: 'Sin intermediarios ni comisiones extra'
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
