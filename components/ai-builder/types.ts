export type StepNumber = 1 | 2 | 3 | 4 | 5

export type WorkspaceTab = 'chat' | 'design' | 'catalog' | 'publish'

export type VersionSource = 'init' | 'ai-chat' | 'ai-action' | 'manual' | 'branch'

export type MilestoneGroup =
  | 'init'
  | 'identity'
  | 'hero'
  | 'style'
  | 'catalog'
  | 'sections'
  | 'contact'
  | 'branch'
  | 'mixed'

export type BranchColor = 'violet' | 'orange' | 'emerald' | 'sky' | 'rose'

export type SectionKey =
  | 'promoBanner'
  | 'hero'
  | 'highlights'
  | 'catalog'
  | 'story'
  | 'testimonials'
  | 'contact'

export type HeroLayout = 'bento-hero' | 'split-left' | 'centered' | 'banner-card' | 'minimal'

export type CatalogLayout = 'grid-2' | 'list' | 'grid-3' | 'showcase'

export type CardRadius = 'sharp' | 'medium' | 'rounded' | 'pill'

export type CardStyle = 'outlined' | 'elevated' | 'soft' | 'minimal'

export type FontStyle = 'sans' | 'serif' | 'display' | 'rounded'

export type FontScale = 'compact' | 'normal' | 'large'

export type SectionSpacing = 'compact' | 'normal' | 'airy'

export interface SectionDimensions {
  heroHeightPx?: number
  heroMediaWidthPct?: number
  heroImageHeightPx?: number
  highlightsHeightPx?: number
  catalogHeightPx?: number
  storyHeightPx?: number
  testimonialsHeightPx?: number
  contactHeightPx?: number
}

export type PreviewMode = 'edit' | 'customer'

export type DeviceViewport = 'desktop' | 'mobile'

export type SelectedElementKey =
  | 'navbar'
  | 'brand'
  | 'promoBanner'
  | 'heroSection'
  | 'heroBadge'
  | 'heroTitle'
  | 'heroSubtitle'
  | 'ctaButton'
  | 'highlightsSection'
  | 'catalogSection'
  | 'storySection'
  | 'testimonialsSection'
  | 'contactSection'
  | `item:${string}`

export interface CatalogItem {
  id: string
  name: string
  price: number
  wholesalePrice?: number | null
  wholesaleLabel?: string
  description: string
  image: string // 'data:image/...', 'emoji:...', or 'illustration:<key>'
  category: string
  isFeatured?: boolean
  badge?: string
}

export interface HighlightItem {
  id: string
  emoji: string
  title: string
  detail: string
}

export interface TestimonialItem {
  id: string
  author: string
  quote: string
}

export interface DesignTokens {
  pageBg: string
  surfaceBg: string
  navbarBg: string
  navbarTextColor: string
  heroBg: string // Solid hex or CSS gradient
  heroTextColor: string
  textColor: string
  mutedTextColor: string
  accentColor: string
  borderColor: string
  fontStyle: FontStyle
  fontScale: FontScale
  heroLayout: HeroLayout
  catalogLayout: CatalogLayout
  cardRadius: CardRadius
  cardStyle: CardStyle
  sectionSpacing: SectionSpacing
  cardElevation: boolean
  sectionDimensions?: SectionDimensions
}

export interface BranchSiteState {
  // Identity (100% open, no 3-rubro limits)
  businessName: string
  businessConcept: string
  personalityMood: string
  whatsappNumber: string // 9 digits without +51
  addressOrHours: string
  paymentMethods: string[]
  logoDataUrl?: string

  // Dynamic vocabulary tailored to the merchant's business
  catalogTitle: string
  itemSingular: string
  itemPlural: string
  orderAction: string
  featuredBadge: string
  categories: string[]

  // Modular sections & content
  sectionOrder: SectionKey[]
  hiddenSections: SectionKey[]

  promoText: string
  promoBgColor: string

  heroBadge: string
  heroTitle: string
  heroSubtitle: string
  buttonText: string
  secondaryButtonText?: string
  heroImageDataUrl?: string

  highlights: HighlightItem[]

  storyTitle: string
  storyText: string
  storyImageDataUrl?: string

  testimonials: TestimonialItem[]

  contactTitle: string

  // User-created catalog (starts empty!)
  items: CatalogItem[]

  // Free visual tokens molded by AI tools & direct manipulation
  design: DesignTokens
  lastMoldedSummary?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  createdAt: number
  targetElement?: SelectedElementKey | 'wholePage'
  appliedChanges?: string[]
  suggestions?: string[]
  /** Short 1-2 word reusable intent label shown as a DirectGPT action pill */
  reusableActionLabel?: string
  /** Optional everyday-Spanish explanation of *why* the change helps the page */
  learningNote?: string
  versionId?: string
  versionSeq?: number
}

export interface VersionNode {
  id: string
  seq: number
  parentId: string | null
  branchId: string
  label: string
  summary?: string
  /** Concrete list of changes grouped into this milestone for clear hover inspection */
  changes?: string[]
  milestoneGroup?: MilestoneGroup
  editCount?: number
  source: VersionSource
  targetElement?: SelectedElementKey | 'wholePage'
  snapshot: BranchSiteState
  createdAt: number
}

export interface VersionBranch {
  id: string
  name: string
  color: BranchColor
  originVersionId: string | null
  headVersionId: string
  messages: ChatMessage[]
}

export interface ProjectState {
  version: number
  activeTab: WorkspaceTab
  activeBranchId: string
  currentVersionId: string
  nextSeq: number
  versions: Record<string, VersionNode>
  versionOrder: string[]
  branches: VersionBranch[]
  compareMode: boolean
  compareBranchIds: [string, string] | null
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
  fixTab?: WorkspaceTab
  canAutoFixWithAI?: boolean
}
