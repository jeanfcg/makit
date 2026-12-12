export type StepNumber = 1 | 2 | 3 | 4 | 5

export type BusinessType = 'restaurante' | 'tienda' | 'servicios'

export type StyleTheme = 'moderno' | 'rustico' | 'urbano'

export type PersonalityTone = 'cercano' | 'tradicional' | 'moderno' | 'promocional'

export type ActiveBranch = 'principal' | 'alternativa'

export type SectionKey = 'hero' | 'catalog' | 'contact'

export type PreviewMode = 'edit' | 'customer'

export type DeviceViewport = 'desktop' | 'mobile'

export type SelectedElementKey =
  | 'brand'
  | 'heroTitle'
  | 'heroSubtitle'
  | 'ctaButton'
  | 'catalogSection'
  | 'contactSection'
  | `item:${string}`

export interface CatalogItem {
  id: string
  name: string
  price: number
  wholesalePrice?: number | null
  wholesaleLabel?: string
  description: string
  image: string // 'illustration:<key>' or 'data:image/...'
  category: string
  isFeatured?: boolean
  badge?: string
}

export interface BranchSiteState {
  businessName: string
  businessConcept: string // Plain-language description of what the business sells/does
  personalityTone: PersonalityTone
  slogan: string
  whatsappNumber: string // 9 digits without +51
  addressOrHours: string // Optional short location/schedule shown in contact section
  logoDataUrl?: string // Optional uploaded business logo
  styleTheme: StyleTheme
  heroTitle: string
  heroSubtitle: string
  buttonText: string
  buttonBgColor: string
  accentColor: string
  brandColor: string
  titleColor: string
  fontFamily: 'sans' | 'serif' | 'display'
  fontSize: 'sm' | 'md' | 'lg'
  cardSize: 'compact' | 'normal' | 'large'
  cardElevation: boolean
  sectionOrder: SectionKey[]
  hiddenSections: SectionKey[]
  items: CatalogItem[]
}

export interface ProjectState {
  version: number
  currentStep: StepNumber
  businessType: BusinessType | null
  activeBranch: ActiveBranch
  hasAlternativeBranch: boolean
  branches: {
    principal: BranchSiteState
    alternativa: BranchSiteState | null
  }
  domainExtension: '.pe' | '.mak-it.app'
  customSlug: string
  isPublished: boolean
  publishedAt?: string
}

export interface AuditCheck {
  id: string
  label: string
  detail: string
  ok: boolean
  fixStep?: StepNumber
  canAutoFixWithAI?: boolean
}
