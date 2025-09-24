// Root Layout - Global Layout for the entire application
import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/toaster';

// Configure Inter font with preload for better performance
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
  preload: true,
});

// SEO and Meta Configuration
export const metadata: Metadata = {
  title: {
    default: 'Salon Excellence - Premium Coiffeur Zürich',
    template: '%s | Salon Excellence',
  },
  description: 'Premium Coiffeur-Salon in Zürich mit professioneller Haarpflege, Styling und Beauty-Treatments. Online-Buchung verfügbar.',
  keywords: [
    'Coiffeur Zürich',
    'Friseur Zürich',
    'Haarstylist',
    'Haarschnitt',
    'Färben',
    'Beauty Salon',
    'Online Terminbuchung',
    'Schweiz',
  ],
  authors: [{ name: 'Salon Excellence Team' }],
  creator: 'Salon Excellence',
  publisher: 'Salon Excellence',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://salon-excellence.ch'),
  alternates: {
    canonical: '/',
    languages: {
      'de-CH': '/',
      'fr-CH': '/fr',
      'it-CH': '/it',
    },
  },
  openGraph: {
    type: 'website',
    locale: 'de_CH',
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://salon-excellence.ch',
    siteName: 'Salon Excellence',
    title: 'Salon Excellence - Premium Coiffeur Zürich',
    description: 'Premium Coiffeur-Salon in Zürich mit professioneller Haarpflege, Styling und Beauty-Treatments.',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Salon Excellence - Premium Coiffeur Zürich',
        type: 'image/jpeg',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@salonexcellence',
    creator: '@salonexcellence',
    title: 'Salon Excellence - Premium Coiffeur Zürich',
    description: 'Premium Coiffeur-Salon in Zürich mit professioneller Haarpflege, Styling und Beauty-Treatments.',
    images: ['/og-image.jpg'],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', type: 'image/png', sizes: '16x16' },
      { url: '/favicon-32x32.png', type: 'image/png', sizes: '32x32' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180' },
    ],
    other: [
      {
        rel: 'mask-icon',
        url: '/safari-pinned-tab.svg',
      },
    ],
  },
  manifest: '/site.webmanifest',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    yandex: process.env.YANDEX_VERIFICATION,
    yahoo: process.env.YAHOO_VERIFICATION,
  },
};

// Viewport Configuration for Mobile Optimization
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
  colorScheme: 'light dark',
};

interface RootLayoutProps {
  children: React.ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="de-CH"
      className={inter.variable}
      suppressHydrationWarning
    >
      <head>
        {/* Preconnect to external domains for better performance */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {process.env.NODE_ENV === 'production' && (
          <>
            <link rel="preconnect" href="https://api.stripe.com" />
            <link rel="preconnect" href="https://m.stripe.network" />
            <link rel="dns-prefetch" href="https://api.sumup.com" />
          </>
        )}

        {/* Structured Data for Local Business */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'HairSalon',
              name: 'Salon Excellence',
              description: 'Premium Coiffeur-Salon in Zürich',
              address: {
                '@type': 'PostalAddress',
                streetAddress: 'Bahnhofstrasse 1',
                addressLocality: 'Zürich',
                postalCode: '8001',
                addressCountry: 'CH',
              },
              telephone: '+41 44 123 45 67',
              email: 'info@salon-excellence.ch',
              url: process.env.NEXT_PUBLIC_SITE_URL || 'https://salon-excellence.ch',
              openingHours: [
                'Mo-Fr 09:00-19:00',
                'Sa 09:00-17:00',
              ],
              priceRange: '$$',
              paymentAccepted: 'Cash, Credit Card, TWINT',
              currenciesAccepted: 'CHF',
              areaServed: {
                '@type': 'City',
                name: 'Zürich',
              },
            }),
          }}
        />
      </head>
      <body
        className={`
          min-h-screen bg-background font-sans antialiased
          ${inter.variable}
        `}
        suppressHydrationWarning
      >
        {/* Skip to main content for accessibility */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 z-50 bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium"
        >
          Zum Hauptinhalt springen
        </a>

        <Providers>
          {children}
        </Providers>

        {/* Global Toast Notifications */}
        <Toaster />

        {/* Service Worker Registration for PWA (Production only) */}
        {process.env.NODE_ENV === 'production' && (
          <script
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.register('/sw.js')
                    .then(function(registration) {
                      console.log('SW registered: ', registration);
                    })
                    .catch(function(registrationError) {
                      console.log('SW registration failed: ', registrationError);
                    });
                }
              `,
            }}
          />
        )}

        {/* Performance and Analytics Scripts */}
        {process.env.NODE_ENV === 'production' && (
          <>
            {/* Vercel Analytics */}
            <script
              src="https://va.vercel-scripts.com/v1/script.js"
              data-website-id={process.env.VERCEL_ANALYTICS_ID}
              defer
            />

            {/* Google Analytics if configured */}
            {process.env.NEXT_PUBLIC_GA_ID && (
              <>
                <script
                  async
                  src={`https://www.googletagmanager.com/gtag/js?id=${process.env.NEXT_PUBLIC_GA_ID}`}
                />
                <script
                  dangerouslySetInnerHTML={{
                    __html: `
                      window.dataLayer = window.dataLayer || [];
                      function gtag(){dataLayer.push(arguments);}
                      gtag('js', new Date());
                      gtag('config', '${process.env.NEXT_PUBLIC_GA_ID}', {
                        page_title: document.title,
                        page_location: window.location.href,
                        anonymize_ip: true,
                        allow_google_signals: false,
                        allow_ad_personalization_signals: false
                      });
                    `,
                  }}
                />
              </>
            )}
          </>
        )}
      </body>
    </html>
  );
}