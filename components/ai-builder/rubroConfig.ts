import { BranchSiteState, BusinessType, CatalogItem, PersonalityTone, StyleTheme } from './types'

export const PERSONALITY_OPTIONS: {
  id: PersonalityTone
  label: string
  emoji: string
  hint: string
  recommendedTheme: StyleTheme
}[] = [
  {
    id: 'cercano',
    label: 'Cálido y cercano',
    emoji: '🤝',
    hint: 'Amigable, de barrio y con trato familiar',
    recommendedTheme: 'rustico'
  },
  {
    id: 'moderno',
    label: 'Fresco y ordenado',
    emoji: '✨',
    hint: 'Limpio, profesional y fácil de leer',
    recommendedTheme: 'moderno'
  },
  {
    id: 'promocional',
    label: 'Llamativo y directo',
    emoji: '🔥',
    hint: 'Enfocado en ofertas, combos y pedidos rápidos',
    recommendedTheme: 'urbano'
  },
  {
    id: 'tradicional',
    label: 'Artesanal y confiable',
    emoji: '🏺',
    hint: 'Hecho con cuidado, calidad y tradición',
    recommendedTheme: 'rustico'
  }
]

export const QUICK_NICHE_CHIPS: Record<BusinessType, string[]> = {
  restaurante: [
    'Cevichería y mariscos',
    'Menú criollo del día',
    'Pollería y parrillas',
    'Cafetería y pastelería',
    'Juguería y desayunos'
  ],
  tienda: [
    'Ropa y confección',
    'Artesanías y regalos',
    'Bodega / minimarket',
    'Calzado y accesorios',
    'Productos naturales'
  ],
  servicios: [
    'Servicio técnico a domicilio',
    'Barbería / belleza',
    'Asesoría y clases',
    'Limpieza y mantenimiento',
    'Diseño / estampados'
  ]
}

export interface RubroTemplate {
  id: BusinessType
  label: string
  shortLabel: string
  description: string
  exampleHint: string
  defaultBusinessName: string
  defaultSlogan: string
  defaultWhatsapp: string
  defaultHeroTitle: string
  defaultButtonText: string
  defaultCategories: string[]
  terms: {
    itemSingular: string
    itemPlural: string
    catalogTitle: string
    featuredBadge: string
    orderAction: string
    variantLabel: string
    variantPlaceholder: string
    step1Title: string
    step2Heading: string
    step3Heading: string
    namePlaceholder: string
    sloganPlaceholder: string
  }
  starterItems: CatalogItem[]
  galleryOptions: { id: string; label: string; image: string }[]
  aiVariations: {
    heroTitle: string[]
    heroSubtitle: string[]
    ctaButton: string[]
    brandTag: string[]
  }
}

export interface StyleThemePreset {
  id: StyleTheme
  name: string
  shortName: string
  subtitle: string
  description: string
  accentColor: string
  buttonBgColor: string
  brandColor: string
  titleColor: string
  fontFamily: 'sans' | 'serif' | 'display'
  swatchBg: string
  swatchBorder: string
  swatchText: string
  previewLabel: string
}

export const STYLE_THEME_PRESETS: Record<StyleTheme, StyleThemePreset> = {
  moderno: {
    id: 'moderno',
    name: 'Moderno & Minimalista',
    shortName: 'Moderno',
    subtitle: 'Limpio, ordenado y con aire visual',
    description: 'Lila suave y blanco con letra clara, bordes redondeados y buen contraste.',
    accentColor: '#6d28d9',
    buttonBgColor: '#6d28d9',
    brandColor: '#5b21b6',
    titleColor: '#0f172a',
    fontFamily: 'sans',
    swatchBg: 'bg-violet-100',
    swatchBorder: 'border-violet-300',
    swatchText: 'text-violet-900',
    previewLabel: 'Paleta violeta contraste alto + Tipografía limpia'
  },
  rustico: {
    id: 'rustico',
    name: 'Rústico Cálido',
    shortName: 'Rústico Cálido',
    subtitle: 'Acogedor, artesanal y de confianza',
    description: 'Tonos tierra, terracota y crema cálido con tipografía serif tradicional.',
    accentColor: '#9a3412',
    buttonBgColor: '#b45309',
    brandColor: '#fef3c7',
    titleColor: '#fffbeb',
    fontFamily: 'serif',
    swatchBg: 'bg-amber-100',
    swatchBorder: 'border-amber-400',
    swatchText: 'text-amber-950',
    previewLabel: 'Paleta terracota cálida + Tipografía serif clásica'
  },
  urbano: {
    id: 'urbano',
    name: 'Urbano',
    shortName: 'Urbano',
    subtitle: 'Directo, llamativo y de alto impacto',
    description: 'Contraste fuerte en carbón oscuro y amarillo vibrante con títulos de alto peso.',
    accentColor: '#eab308',
    buttonBgColor: '#facc15',
    brandColor: '#fde047',
    titleColor: '#fde047',
    fontFamily: 'display',
    swatchBg: 'bg-slate-900',
    swatchBorder: 'border-slate-800',
    swatchText: 'text-yellow-400',
    previewLabel: 'Carbón de alto contraste + Acento amarillo display'
  }
}

export const ACCENT_SWATCHES = [
  { id: 'violeta', name: 'Violeta', color: '#6d28d9' },
  { id: 'terracota', name: 'Terracota', color: '#b45309' },
  { id: 'esmeralda', name: 'Verde', color: '#047857' },
  { id: 'azul', name: 'Azul', color: '#1d4ed8' },
  { id: 'dorado', name: 'Amarillo', color: '#eab308' },
  { id: 'carbon', name: 'Oscuro', color: '#0f172a' }
]

export const RUBRO_TEMPLATES: Record<BusinessType, RubroTemplate> = {
  restaurante: {
    id: 'restaurante',
    label: 'Restaurante / Comida',
    shortLabel: 'Restaurante',
    description: 'Carta digital, platos del día, destacados y reservas o pedidos por WhatsApp.',
    exampleHint: 'Ej: cevichería, menú criollo, café, juguería',
    defaultBusinessName: 'Sabor Limeño',
    defaultSlogan: 'La sazón de antaño con el toque fresco de hoy',
    defaultWhatsapp: '987654321',
    defaultHeroTitle: 'Cocina peruana hecha al momento',
    defaultButtonText: 'Reservar mesa',
    defaultCategories: ['Clásicos', 'Especiales', 'Promociones'],
    terms: {
      itemSingular: 'platillo',
      itemPlural: 'platillos',
      catalogTitle: 'Nuestra Carta',
      featuredBadge: 'Más pedido',
      orderAction: 'Pedir platillo',
      variantLabel: 'Porción, guarnición o nota (opcional)',
      variantPlaceholder: 'Ej: Sin cebolla, ají aparte, para llevar',
      step1Title: 'Elige tu tipo de negocio y datos base',
      step2Heading: 'Elige el estilo visual de tu restaurante',
      step3Heading: 'Arma tu carta, precios y destacados',
      namePlaceholder: 'Ej: El Buen Sabor, Cevichería Mary',
      sloganPlaceholder: 'Ej: Comida casera recién hecha todos los días'
    },
    starterItems: [
      {
        id: 'lomo-saltado',
        name: 'Lomo Saltado Tradicional',
        price: 38,
        wholesalePrice: null,
        wholesaleLabel: 'x menú grupal',
        description:
          'Lomo fino salteado al wok con cebolla morada, tomate fresco y ají amarillo, acompañado de papas doradas y arroz con choclo.',
        image: 'illustration:lomo-saltado',
        category: 'Clásicos',
        isFeatured: true,
        badge: 'Más pedido'
      },
      {
        id: 'ceviche',
        name: 'Ceviche Clásico Carretillero',
        price: 35,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Pesca del día marinada al instante en limón recién exprimido, leche de tigre aromática, choclo desgranado y camote glaseado.',
        image: 'illustration:ceviche',
        category: 'Clásicos',
        isFeatured: true,
        badge: 'Más pedido'
      },
      {
        id: 'aji-gallina',
        name: 'Ají de Gallina Cremoso',
        price: 30,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Pechuga deshilachada en suave crema de ají amarillo peruano, pecanas tostadas, queso fresco, papa amarilla y aceituna botija.',
        image: 'illustration:aji-gallina',
        category: 'Especiales',
        isFeatured: false
      },
      {
        id: 'causa-limena',
        name: 'Causa Limeña de Pollo o Cangrejo',
        price: 24,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Masa suave de papa amarilla prensada con limón y ají amarillo, rellena con palta cremosa y mayonesa casera.',
        image: 'illustration:causa-limena',
        category: 'Especiales',
        isFeatured: false
      },
      {
        id: 'combo-criollo',
        name: 'Combo Familiar (2 Platos + Suspiro)',
        price: 68,
        wholesalePrice: 60,
        wholesaleLabel: 'x 3 combos',
        description:
          'Ideal para compartir en casa: dos platos de fondo a elección más dos porciones de Suspiro a la Limeña tradicional.',
        image: 'illustration:suspiro-limeno',
        category: 'Promociones',
        isFeatured: false
      }
    ],
    galleryOptions: [
      { id: 'lomo-saltado', label: 'Lomo Saltado', image: 'illustration:lomo-saltado' },
      { id: 'ceviche', label: 'Ceviche', image: 'illustration:ceviche' },
      { id: 'aji-gallina', label: 'Ají de Gallina', image: 'illustration:aji-gallina' },
      { id: 'causa-limena', label: 'Causa Limeña', image: 'illustration:causa-limena' },
      { id: 'suspiro-limeno', label: 'Postre / Suspiro', image: 'illustration:suspiro-limeno' },
      { id: 'anticuchos', label: 'Parrilla / Anticuchos', image: 'illustration:anticuchos' }
    ],
    aiVariations: {
      heroTitle: [
        'Auténtica sazón criolla hecha con cariño',
        'El verdadero sabor de casa en tu mesa',
        'Platos peruanos recién preparados hoy'
      ],
      heroSubtitle: [
        'Ingredientes frescos del mercado cada mañana · Delivery y salón',
        'Pide fácil por WhatsApp o reserva tu mesa en segundos',
        'Porciones generosas y sabor tradicional de barrio'
      ],
      ctaButton: ['Reservar mesa', 'Pedir por WhatsApp', 'Ver carta del día'],
      brandTag: ['Sabor Limeño', 'Cocina Criolla Limeña', 'La Mesa Tradicional']
    }
  },
  tienda: {
    id: 'tienda',
    label: 'Tienda / Confección y Artesanías',
    shortLabel: 'Tienda / Confección',
    description: 'Catálogo con tallas, precio unitario, precio por mayor y cotizaciones rápidas.',
    exampleHint: 'Ej: mandiles, polos, ropa tejida, artesanías',
    defaultBusinessName: 'Taller Textil Sumaq',
    defaultSlogan: 'Mandiles, bordados y prendas hechas a mano con acabado de taller',
    defaultWhatsapp: '984321654',
    defaultHeroTitle: 'Confección peruana con detalle artesanal',
    defaultButtonText: 'Cotizar por WhatsApp',
    defaultCategories: ['Clásicos', 'Especiales', 'Promociones'],
    terms: {
      itemSingular: 'producto',
      itemPlural: 'productos',
      catalogTitle: 'Catálogo de Productos',
      featuredBadge: 'Más vendido',
      orderAction: 'Pedir / Cotizar',
      variantLabel: 'Talla, color o bordado (opcional)',
      variantPlaceholder: 'Ej: Talla M, azul marino, bordado con mi logo',
      step1Title: 'Elige tu tipo de negocio y datos base',
      step2Heading: 'Elige el estilo visual de tu tienda',
      step3Heading: 'Arma tu catálogo, precios y tarifa por mayor',
      namePlaceholder: 'Ej: Taller Textil Sumaq, Artesanías Wari',
      sloganPlaceholder: 'Ej: Prendas duraderas y envíos a todo el Perú'
    },
    starterItems: [
      {
        id: 'mandil-bordado',
        name: 'Mandil de Cocina Bordado Resistente',
        price: 38,
        wholesalePrice: 30,
        wholesaleLabel: 'x docena (12+ und)',
        description:
          'Confeccionado en drill grueso antimanchas con bolsillos amplios, correas regulables y bordado personalizado.',
        image: 'illustration:mandil',
        category: 'Clásicos',
        isFeatured: true,
        badge: 'Más vendido'
      },
      {
        id: 'polo-pima',
        name: 'Polo Algodón Pima Tallas S a XL',
        price: 45,
        wholesalePrice: 34,
        wholesaleLabel: 'x docena',
        description:
          'Tela 100% algodón peruano suave y respirable, costura reforzada en cuello y disponibilidad en 6 colores.',
        image: 'illustration:polo',
        category: 'Clásicos',
        isFeatured: false
      },
      {
        id: 'chompa-alpaca',
        name: 'Chompa Tejida Mezcla Alpaca',
        price: 120,
        wholesalePrice: 98,
        wholesaleLabel: 'x 6 unidades',
        description:
          'Tejido abrigador con diseño geométrico andino, textura suave que no pica y terminaciones hechas a mano.',
        image: 'illustration:chompa',
        category: 'Especiales',
        isFeatured: true,
        badge: 'Más vendido'
      },
      {
        id: 'bolso-telar',
        name: 'Bolso Telar Andino Multiuso',
        price: 52,
        wholesalePrice: 42,
        wholesaleLabel: 'x docena',
        description:
          'Bolso tejido resistente con forro interior, cierre seguro y asa reforzada para uso diario o regalo.',
        image: 'illustration:bolso',
        category: 'Especiales',
        isFeatured: false
      },
      {
        id: 'pack-emprendedor',
        name: 'Pack x3 Mandiles para Negocio',
        price: 99,
        wholesalePrice: 88,
        wholesaleLabel: 'x 4 packs',
        description:
          'Llévate 3 mandiles del mismo color o surtidos con tu nombre bordado listo para atender tu cocina o cafetería.',
        image: 'illustration:pack-textil',
        category: 'Promociones',
        isFeatured: false
      }
    ],
    galleryOptions: [
      { id: 'mandil', label: 'Mandil Bordado', image: 'illustration:mandil' },
      { id: 'polo', label: 'Polo Algodón', image: 'illustration:polo' },
      { id: 'chompa', label: 'Chompa Tejida', image: 'illustration:chompa' },
      { id: 'bolso', label: 'Bolso Artesanal', image: 'illustration:bolso' },
      { id: 'pack-textil', label: 'Pack x Mayor', image: 'illustration:pack-textil' },
      { id: 'gorro', label: 'Gorro / Accesorio', image: 'illustration:gorro' }
    ],
    aiVariations: {
      heroTitle: [
        'Prendas y artesanías directas del taller',
        'Calidad hecha a mano al mejor precio',
        'Viste tu negocio o marca con confección peruana'
      ],
      heroSubtitle: [
        'Venta por unidad y por docena · Envíos seguros a todo el Perú',
        'Elige talla, color y personalización directo por WhatsApp',
        'Costuras reforzadas y entrega puntual desde nuestro taller'
      ],
      ctaButton: ['Cotizar por WhatsApp', 'Pedir precio por mayor', 'Encargar pedido'],
      brandTag: ['Taller Textil Sumaq', 'Creaciones del Taller', 'Moda y Oficio Perú']
    }
  },
  servicios: {
    id: 'servicios',
    label: 'Landing de Servicios',
    shortLabel: 'Servicios',
    description: 'Presenta servicios, tarifas claras, talleres o visitas a domicilio y agenda citas.',
    exampleHint: 'Ej: asesorías, talleres, gasfitería, estética a domicilio',
    defaultBusinessName: 'Soluciones Hogar & Pro',
    defaultSlogan: 'Atención puntual a domicilio, talleres prácticos y garantía real',
    defaultWhatsapp: '976543210',
    defaultHeroTitle: 'Servicios confiables directo a tu puerta',
    defaultButtonText: 'Agendar cita',
    defaultCategories: ['Clásicos', 'Especiales', 'Promociones'],
    terms: {
      itemSingular: 'servicio',
      itemPlural: 'servicios',
      catalogTitle: 'Servicios y Tarifas',
      featuredBadge: 'Más solicitado',
      orderAction: 'Agendar servicio',
      variantLabel: 'Distrito, horario o detalle',
      variantPlaceholder: 'Ej: Distrito Surco, turno tarde, consulta virtual',
      step1Title: 'Elige tu tipo de negocio y datos base',
      step2Heading: 'Elige el estilo visual de tu página de servicios',
      step3Heading: 'Configura tus servicios, precios y destacados',
      namePlaceholder: 'Ej: Estudio Contable Ruiz, Taller Técnico López',
      sloganPlaceholder: 'Ej: Puntualidad, diagnóstico claro y garantía'
    },
    starterItems: [
      {
        id: 'visita-tecnica',
        name: 'Visita Técnica y Diagnóstico a Domicilio',
        price: 50,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Revisión completa en tu domicilio o local con presupuesto transparente antes de realizar cualquier reparación.',
        image: 'illustration:visita-tecnica',
        category: 'Clásicos',
        isFeatured: true,
        badge: 'Más solicitado'
      },
      {
        id: 'mantenimiento',
        name: 'Mantenimiento Preventivo Completo',
        price: 110,
        wholesalePrice: 90,
        wholesaleLabel: 'x 2 equipos',
        description:
          'Limpieza profunda, ajuste de piezas y prueba de funcionamiento con 30 días de garantía por escrito.',
        image: 'illustration:mantenimiento',
        category: 'Clásicos',
        isFeatured: false
      },
      {
        id: 'taller-practico',
        name: 'Taller Práctico Presencial (2 horas)',
        price: 95,
        wholesalePrice: 75,
        wholesaleLabel: 'x grupo (3+ personas)',
        description:
          'Sesión guiada paso a paso con materiales incluidos para aprender habilidades aplicables desde el primer día.',
        image: 'illustration:taller',
        category: 'Especiales',
        isFeatured: true,
        badge: 'Más solicitado'
      },
      {
        id: 'asesoria-express',
        name: 'Asesoría 1 a 1 para Tu Negocio',
        price: 75,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Reunión presencial o por videollamada para ordenar costos, resolver dudas y llevar un plan claro de acción.',
        image: 'illustration:asesoria',
        category: 'Especiales',
        isFeatured: false
      },
      {
        id: 'paquete-mensual',
        name: 'Plan 2 Visitas Programadas al Mes',
        price: 160,
        wholesalePrice: null,
        wholesaleLabel: '',
        description:
          'Ahorra agendando dos visitas mensuales con prioridad de horario y atención preferente por WhatsApp.',
        image: 'illustration:paquete-servicio',
        category: 'Promociones',
        isFeatured: false
      }
    ],
    galleryOptions: [
      { id: 'visita-tecnica', label: 'Visita a Domicilio', image: 'illustration:visita-tecnica' },
      { id: 'mantenimiento', label: 'Mantenimiento', image: 'illustration:mantenimiento' },
      { id: 'taller', label: 'Taller Práctico', image: 'illustration:taller' },
      { id: 'asesoria', label: 'Asesoría 1 a 1', image: 'illustration:asesoria' },
      { id: 'paquete-servicio', label: 'Plan / Paquete', image: 'illustration:paquete-servicio' },
      { id: 'domicilio', label: 'Atención Express', image: 'illustration:domicilio' }
    ],
    aiVariations: {
      heroTitle: [
        'Atención puntual sin complicaciones',
        'Soluciones prácticas con garantía escrita',
        'Agenda tu cita o taller en menos de 1 minuto'
      ],
      heroSubtitle: [
        'Tarifas claras desde el inicio · Atención en tu distrito o virtual',
        'Reserva tu horario directo por WhatsApp sin llamadas largas',
        'Trabajo responsable con herramientas propias y experiencia comprobada'
      ],
      ctaButton: ['Agendar cita', 'Solicitar visita', 'Consultar disponibilidad'],
      brandTag: ['Soluciones Hogar & Pro', 'Asesoría & Oficio', 'Atención Directa Pro']
    }
  }
}

export function createBranchFromRubro(
  type: BusinessType,
  styleTheme: StyleTheme = 'moderno'
): BranchSiteState {
  const tpl = RUBRO_TEMPLATES[type]
  const theme = STYLE_THEME_PRESETS[styleTheme]
  return {
    businessName: tpl.defaultBusinessName,
    businessConcept: '',
    personalityTone: 'cercano',
    slogan: tpl.defaultSlogan,
    whatsappNumber: tpl.defaultWhatsapp,
    addressOrHours: '',
    logoDataUrl: undefined,
    styleTheme,
    heroTitle: tpl.defaultHeroTitle,
    heroSubtitle: tpl.defaultSlogan,
    buttonText: tpl.defaultButtonText,
    buttonBgColor: theme.buttonBgColor,
    accentColor: theme.accentColor,
    brandColor: theme.brandColor,
    titleColor: theme.titleColor,
    fontFamily: theme.fontFamily,
    fontSize: 'md',
    cardSize: 'normal',
    cardElevation: false,
    sectionOrder: ['hero', 'catalog', 'contact'],
    hiddenSections: [],
    items: tpl.starterItems.map((item) => ({ ...item }))
  }
}

export function applyThemeToBranch(
  branch: BranchSiteState,
  themeId: StyleTheme
): BranchSiteState {
  const preset = STYLE_THEME_PRESETS[themeId]
  return {
    ...branch,
    styleTheme: themeId,
    accentColor: preset.accentColor,
    buttonBgColor: preset.buttonBgColor,
    brandColor: preset.brandColor,
    titleColor: preset.titleColor,
    fontFamily: preset.fontFamily
  }
}

export function getContextualAIRecommendation(
  businessType: BusinessType,
  principalTheme: StyleTheme,
  altTheme: StyleTheme
): { recommendedBranch: 'principal' | 'alternativa'; headline: string; reason: string } {
  const rubroLabel = RUBRO_TEMPLATES[businessType].shortLabel

  if (businessType === 'restaurante') {
    if (altTheme === 'rustico' && principalTheme !== 'rustico') {
      return {
        recommendedBranch: 'alternativa',
        headline: 'La IA sugiere la Rama Naranja (Rústico Cálido)',
        reason:
          'Para restaurantes y comida casera, los tonos tierra y crema cálido despiertan más apetito y transmiten sazón tradicional, manteniendo intactos tus platillos y precios.'
      }
    }
    if (principalTheme === 'rustico') {
      return {
        recommendedBranch: 'principal',
        headline: 'La IA sugiere mantener la Rama Principal (Rústico Cálido)',
        reason:
          'Tu versión principal ya usa tonos cálidos que destacan muy bien las fotos de platos y hacen sentir cercanía.'
      }
    }
  }

  if (businessType === 'tienda') {
    if (altTheme === 'moderno' || principalTheme === 'moderno') {
      const rec = altTheme === 'moderno' ? 'alternativa' : 'principal'
      return {
        recommendedBranch: rec,
        headline: `La IA sugiere la versión ${rec === 'alternativa' ? 'Rama Naranja (Moderno)' : 'Rama Principal (Moderno)'}`,
        reason:
          'En catálogos de confección y artesanías, un fondo limpio con buen contraste permite que los colores reales de tus prendas y precios al por mayor resalten sin distracciones.'
      }
    }
  }

  if (businessType === 'servicios') {
    if (altTheme === 'urbano' || altTheme === 'moderno') {
      return {
        recommendedBranch: 'alternativa',
        headline: `La IA sugiere la Rama Naranja (${STYLE_THEME_PRESETS[altTheme].shortName})`,
        reason: `Para ${rubroLabel}, el estilo ${STYLE_THEME_PRESETS[altTheme].name} transmite orden, rapidez y claridad en las tarifas para que el cliente agende sin dudar.`
      }
    }
  }

  return {
    recommendedBranch: 'alternativa',
    headline: `La IA compara ambas para ${rubroLabel}`,
    reason: `La Rama Naranja (${STYLE_THEME_PRESETS[altTheme].name}) aporta un aire distinto a tu marca conservando exactamente los mismos ítems, fotos y precios que ya configuraste.`
  }
}
