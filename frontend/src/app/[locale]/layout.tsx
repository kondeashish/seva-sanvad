import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Devanagari } from 'next/font/google';
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Providers } from '@/components/providers';
import { IntlProvider } from '@/components/i18n/intl-provider';
import { routing, type AppLocale } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3001',
  ),
  title: {
    default: 'Seva Sanvad - Citizen Feedback Platform',
    template: '%s | Seva Sanvad - Government of Maharashtra',
  },
  description:
    'Official citizen feedback platform for Aaple Sarkar Seva Kendra (ASSK) centers in Maharashtra. Submit feedback, track status, and help improve government services.',
  keywords: [
    'Maharashtra Government',
    'Citizen Feedback',
    'ASSK',
    'Aaple Sarkar Seva Kendra',
    'Government Services',
    'Public Service Delivery',
    'E-Governance',
    'Digital Maharashtra',
    'Seva Sanvad',
  ],
  authors: [
    { name: 'Government of Maharashtra', url: 'https://maharashtra.gov.in' },
  ],
  creator: 'Government of Maharashtra IT Department',
  publisher: 'Government of Maharashtra',
  formatDetection: { email: false, address: false, telephone: false },
  category: 'Government',
  classification: 'Government Service',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://seva-sanvad.maharashtra.gov.in',
    siteName: 'Seva Sanvad - Maharashtra Government',
    title: 'Seva Sanvad - Citizen Feedback Platform',
    description:
      'Submit feedback about government services at ASSK centers and help improve public service delivery in Maharashtra.',
    images: [
      {
        url: '/assets/images/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Seva Sanvad - Citizen Feedback Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Seva Sanvad - Citizen Feedback Platform',
    description:
      'Submit feedback about government services at ASSK centers in Maharashtra.',
    images: ['/assets/images/twitter-card.jpg'],
  },
  other: {
    'government-department':
      'Information Technology Department, Government of Maharashtra',
    'compliance-level': 'GIGW 3.0',
    'accessibility-level': 'WCAG 2.1 AA',
    'data-classification': 'Government',
    'language-support': 'English, Marathi',
    'geographic-scope': 'Maharashtra, India',
  },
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
  verification: { google: 'google-site-verification-token' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#3b82f6' },
    { media: '(prefers-color-scheme: dark)', color: '#1e40af' },
  ],
  colorScheme: 'light dark',
};

type LocaleLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const t = await getTranslations('layout');
  const isMarathi = locale === 'mr';

  return (
    <html
      lang={locale}
      dir="ltr"
      className={cn(
        'h-full scroll-smooth antialiased',
        inter.variable,
        notoSansDevanagari.variable,
        isMarathi && 'lang-marathi',
      )}
      suppressHydrationWarning
    >
      <head>
        <link rel="icon" type="image/x-icon" href="/favicon.ico" />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/assets/icons/favicon-16x16.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/assets/icons/favicon-32x32.png"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/assets/icons/apple-touch-icon.png"
        />
        <link
          rel="mask-icon"
          href="/assets/icons/safari-pinned-tab.svg"
          color="#3b82f6"
        />
        <meta
          name="government-dept"
          content="Information Technology Department, Government of Maharashtra"
        />
        <meta name="compliance-standard" content="GIGW 3.0" />
        <meta name="accessibility-standard" content="WCAG 2.1 AA" />
        <meta name="data-classification" content="Government Public" />
        <meta name="geographic-jurisdiction" content="Maharashtra, India" />
        <meta name="service-category" content="Citizen Feedback" />
        <link rel="dns-prefetch" href="//fonts.googleapis.com" />
        <link rel="dns-prefetch" href="//fonts.gstatic.com" />
        <link
          rel="preconnect"
          href="https://fonts.googleapis.com"
          crossOrigin="anonymous"
        />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="alternate"
          hrefLang="en"
          href="https://seva-sanvad.maharashtra.gov.in"
        />
        <link
          rel="alternate"
          hrefLang="mr"
          href="https://mr.seva-sanvad.maharashtra.gov.in"
        />
        <link
          rel="alternate"
          hrefLang="x-default"
          href="https://seva-sanvad.maharashtra.gov.in"
        />
        <link rel="canonical" href="https://seva-sanvad.maharashtra.gov.in" />
      </head>

      <body
        className={cn(
          'min-h-screen bg-background font-sans text-foreground',
          'selection:bg-primary/20 selection:text-primary-foreground',
          isMarathi && 'font-marathi',
        )}
        suppressHydrationWarning
      >
        <a
          href="#main-content"
          className="skip-to-content focus-government"
          tabIndex={1}
        >
          {t('skipToContent')}
        </a>

        {/* <div className="bg-government-navy text-white text-center py-1 text-sm">
          <div className="container-government">{t('governmentBanner')}</div>
        </div> */}

        <div className="relative flex min-h-screen flex-col">
          <IntlProvider locale={locale as AppLocale} messages={messages}>
            <Providers>
              <main
                id="main-content"
                tabIndex={-1}
                className="flex-1 focus:outline-none"
              >
                {children}
              </main>
            </Providers>
          </IntlProvider>
        </div>

        {process.env.NODE_ENV === 'development' && (
          <div className="fixed bottom-4 left-4 z-50 bg-black/80 text-white p-2 rounded text-xs font-mono opacity-50 hover:opacity-100">
            <div>
              Screen: <span className="sm:hidden">XS</span>
              <span className="hidden sm:inline md:hidden">SM</span>
              <span className="hidden md:inline lg:hidden">MD</span>
              <span className="hidden lg:inline xl:hidden">LG</span>
              <span className="hidden xl:inline 2xl:hidden">XL</span>
              <span className="hidden 2xl:inline">2XL</span>
            </div>
            <div>Locale: {locale}</div>
          </div>
        )}
      </body>
    </html>
  );
}
