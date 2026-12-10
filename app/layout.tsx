import type { Metadata, Viewport } from 'next'
import './globals.css'
import { GazeTrackerProvider } from '@/components/gaze/GazeTrackerProvider'

export const metadata: Metadata = {
  title: 'Makit - Creador de Sitios Web con IA',
  description:
    'Plataforma asistida por IA para microemprendedores. Creación interactiva en 7 pasos con manipulación directa y ramificación de versiones.'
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
