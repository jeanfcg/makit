export type StepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type BusinessType = 'restaurante' | 'tienda' | 'servicios'

export type StyleTheme = 'moderno' | 'rustico' | 'urbano'

export type ActiveBranch = 'principal' | 'rustica'

export interface Dish {
  id: string
  name: string
  price: string
  description: string
  image: string
  category: string
  isFeatured?: boolean
  badge?: string
}

export interface DirectEditState {
  heroTitle: string
  heroSubtitle: string
  buttonText: string
  buttonBgColor: string
  cardElevation: boolean
  cardSize: 'normal' | 'large'
  accentColor: string
  fontFamily: 'sans' | 'serif' | 'mono'
  dishes: Dish[]
}

export interface HistoryNode {
  step: StepNumber
  id: string
  title: string
  description: string
  timestamp: string
  branch: ActiveBranch
  isCheckpoint: boolean
}
