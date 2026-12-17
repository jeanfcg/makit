import type { Metadata, Viewport } from 'next'
import { Playfair_Display, Plus_Jakarta_Sans, Sora } from 'next/font/google'
import './globals.css'
import { GazeTrackerProvider } from '@/components/gaze/GazeTrackerProvider'

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap'
})

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-playfair',
  display: 'swap'
})

const sora = Sora({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-sora',
  display: 'swap'
})

export const metadata: Metadata = {
  title: 'Makit Studio - Creador de Páginas Web',
  description:
    'Diseña tu página web en vivo con manipulación directa, asistente conversacional por voz y árbol visual de versiones.'
}

export const viewport: Viewport = {
  themeColor: '#1c1917',
  width: 'device-width',
  initialScale: 1
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${playfair.variable} ${sora.variable}`}
    >
      <body className="antialiased bg-[#f5f4f0] min-h-screen text-stone-900 font-sans">
        <GazeTrackerProvider>{children}</GazeTrackerProvider>
      </body>
    </html>
  )
}
