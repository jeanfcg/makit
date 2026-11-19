import { Dish } from './types'

export const INITIAL_DISHES: Dish[] = [
  {
    id: 'lomo-saltado',
    name: 'Lomo Saltado Tradicional',
    price: 'S/. 38.00',
    description: 'Jugoso lomo fino salteado al wok con cebolla morada, tomate crujiente y ají amarillo, servido con papas fritas doradas y arroz con choclo.',
    image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=80',
    category: 'Fondos',
    isFeatured: true,
    badge: 'Más pedido'
  },
  {
    id: 'ceviche',
    name: 'Ceviche Clásico Carretillero',
    price: 'S/. 35.00',
    description: 'Pesca del día marinada al instante en jugo de limón recién exprimido, leche de tigre aromática, cebolla en juliana, choclo desgranado y camote glaseado.',
    image: 'https://images.unsplash.com/photo-1535400255456-984241443b29?auto=format&fit=crop&w=600&q=80',
    category: 'Marinos'
  },
  {
    id: 'aji-gallina',
    name: 'Ají de Gallina Cremoso',
    price: 'S/. 30.00',
    description: 'Pechuga deshilachada en suave crema de ají amarillo peruano, nueces tostadas y queso fresco, acompañada de papas amarillas y aceituna botija.',
    image: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=600&q=80',
    category: 'Criollos'
  },
  {
    id: 'causa-limena',
    name: 'Causa Limeña de Cangrejo',
    price: 'S/. 24.00',
    description: 'Fina masa de papa amarilla prensada con gotas de limón y pasta de ají amarillo, rellena con pulpa de cangrejo y palta fuerte en su punto.',
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
    category: 'Entradas'
  },
  {
    id: 'suspiro-limeno',
    name: 'Suspiro a la Limeña de Antaño',
    price: 'S/. 15.00',
    description: 'Delicado manjar blanco de yemas cocido a fuego lento, coronado con merengue al oporto y un suave toque de canela molida.',
    image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80',
    category: 'Postres'
  }
]

export const AI_TITLE_VARIATIONS = [
  'Cocina peruana, estilo moderno',
  'Auténtica sazón criolla contemporánea',
  'El verdadero sabor de Lima en tu mesa',
  'Cocina peruana, sabor de casa',
  'Tradición culinaria hecha con pasión'
]

export const COLOR_PALETTES = [
  { id: 'lila', name: 'Lila Moderno', primary: '#8b5cf6', bg: '#f5f3ff', border: '#ddd6fe' },
  { id: 'terracota', name: 'Terracota Cálido', primary: '#c2410c', bg: '#fff7ed', border: '#fed7aa' },
  { id: 'esmeralda', name: 'Verde Andino', primary: '#059669', bg: '#ecfdf5', border: '#a7f3d0' },
  { id: 'dorado', name: 'Ocre Limeño', primary: '#d97706', bg: '#fffbeb', border: '#fde68a' }
]
