import type { Metadata, Viewport } from 'next'
import './globals.css'
import { GazeTrackerProvider } from '@/components/gaze/GazeTrackerProvider'

export const metadata: Metadata = {
  title: 'Makit - Creador de Sitios Web con IA',
  description:
    'Plataforma guiada por IA para pequeños comerciantes. Chat creativo con Gemini, manipulación directa en vivo y línea del tiempo de versiones.'
}

export const viewport: Viewport = {
  themeColor: '#7c3aed',
  width: 'device-width',
  initialScale: 1
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es">
      <body className="antialiased bg-slate-50 min-h-screen text-slate-800">
        <GazeTrackerProvider>{children}</GazeTrackerProvider>
      </body>
    </html>
  )
}
