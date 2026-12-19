import type { Metadata, Viewport } from 'next'
import { DM_Sans, Geist_Mono, JetBrains_Mono, Space_Mono } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono', display: 'swap' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono', display: 'swap' })
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })
const spaceMono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-space-mono', display: 'swap' })

export const metadata: Metadata = {
  title: 'Electro-cálculos | Previsión y dimensionado REBT',
  description: 'Calculadora web para edificios de viviendas según el REBT: previsión de cargas, dimensionado de la LGA y las derivaciones, cuadros interiores, esquema unifilar y memoria ELEC-3.',
  icons: {
    icon: [
      {
        url: '/favicon.png?v=2',
        type: 'image/png',
      },
      {
        url: '/icon.svg?v=2',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

// Static bootstrap script: applies persisted theme/mode before first paint.
// Kept as a module constant so the HTML sink receives a stable, non-user value.
const THEME_BOOTSTRAP_SCRIPT =
  "try{if(localStorage.getItem('electrocalc-theme')==='dark')document.documentElement.classList.add('dark');var m=localStorage.getItem('electrocalc-explanation-mode');document.documentElement.dataset.explanationMode=m==='didactic'?'didactic':'calculation'}catch(e){}"

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // The bootstrap script applies theme and mode before the first paint, so the
  // client <html> may carry class/data attributes that differ from the server.
  // This is intentional: React must not patch these attributes.
  return (
    <html
      lang="es"
      data-explanation-mode="calculation"
      suppressHydrationWarning
      className={`${geistMono.variable} ${jetbrainsMono.variable} ${dmSans.variable} ${spaceMono.variable}`}
    >
      <body className="antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
        {children}
        <Toaster />
      </body>
    </html>
  )
}
