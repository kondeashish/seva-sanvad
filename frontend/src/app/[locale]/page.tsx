import { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { HeroSection } from '@/components/sections/hero-section';
import { FeaturesSection } from '@/components/sections/features-section';
import { HowItWorksSection } from '@/components/sections/how-it-works-section';
import { StatsSection } from '@/components/sections/stats-section';
import { TestimonialsSection } from '@/components/sections/testimonials-section';
import { CTASection } from '@/components/sections/cta-section';
import { IntlErrorBoundary } from '@/components/i18n/intl-error-boundary';
import { routing, type AppLocale } from '@/i18n/routing';

type HomePageProps = {
  params: Promise<{ locale: string }>;
};

export const metadata: Metadata = {
  title: 'Seva Sanvad - Citizen Feedback Platform | Government of Maharashtra',
  description: 'Submit feedback about government services at Aaple Sarkar Seva Kendra (ASSK) centers across Maharashtra. Help us improve public service delivery through your valuable feedback.',
  keywords: [
    'Maharashtra Government',
    'Citizen Feedback',
    'ASSK Centers',
    'Government Services',
    'Public Service Delivery',
    'Seva Sanvad',
    'Digital Maharashtra',
    'E-Governance',
  ],
  openGraph: {
    title: 'Seva Sanvad - Citizen Feedback Platform',
    description: 'Submit feedback about government services and help improve public service delivery in Maharashtra.',
    type: 'website',
    url: 'https://seva-sanvad.maharashtra.gov.in',
    images: [
      {
        url: '/assets/images/og-home.jpg',
        width: 1200,
        height: 630,
        alt: 'Seva Sanvad - Citizen Feedback Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Seva Sanvad - Citizen Feedback Platform',
    description: 'Submit feedback about government services and help improve public service delivery in Maharashtra.',
    images: ['/assets/images/twitter-home.jpg'],
  },
  alternates: {
    canonical: 'https://seva-sanvad.maharashtra.gov.in',
    languages: {
      'en': 'https://seva-sanvad.maharashtra.gov.in',
      'mr': 'https://mr.seva-sanvad.maharashtra.gov.in',
    },
  },
};

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;

  if (routing.locales.includes(locale as AppLocale)) {
    setRequestLocale(locale);
  }

  return (
    <>
      <Header />

      <div className="flex-1">
        {/* Hero Section */}
        <HeroSection />

        {/* Statistics Section */}
        <IntlErrorBoundary sectionName="Statistics">
          <StatsSection />
        </IntlErrorBoundary>

        {/* How It Works Section */}
        <IntlErrorBoundary sectionName="How It Works">
          <HowItWorksSection />
        </IntlErrorBoundary>

        {/* Features Section */}
        <IntlErrorBoundary sectionName="Features">
          <FeaturesSection />
        </IntlErrorBoundary>

        {/* Testimonials Section */}
        <IntlErrorBoundary sectionName="Testimonials">
          <TestimonialsSection />
        </IntlErrorBoundary>

        {/* Call to Action Section */}
        <CTASection />
      </div>

      <Footer />

      {/* Structured Data for Government Organization */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'GovernmentOrganization',
            name: 'Seva Sanvad - Government of Maharashtra',
            description: 'Citizen feedback platform for Aaple Sarkar Seva Kendra centers in Maharashtra',
            url: 'https://seva-sanvad.maharashtra.gov.in',
            logo: {
              '@type': 'ImageObject',
              url: 'https://seva-sanvad.maharashtra.gov.in/assets/images/logo.png',
              width: 300,
              height: 100,
            },
            image: [
              'https://seva-sanvad.maharashtra.gov.in/assets/images/hero-image.jpg',
              'https://seva-sanvad.maharashtra.gov.in/assets/images/features-image.jpg',
            ],
            address: {
              '@type': 'PostalAddress',
              streetAddress: 'Maharashtra Secretariat',
              addressLocality: 'Mumbai',
              addressRegion: 'Maharashtra',
              postalCode: '400032',
              addressCountry: 'IN',
            },
            contactPoint: [
              {
                '@type': 'ContactPoint',
                telephone: '+91-22-2202-0000',
                contactType: 'customer service',
                availableLanguage: ['English', 'Marathi'],
                areaServed: 'Maharashtra',
                hoursAvailable: [
                  {
                    '@type': 'OpeningHoursSpecification',
                    dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
                    opens: '10:00',
                    closes: '18:00',
                  },
                  {
                    '@type': 'OpeningHoursSpecification',
                    dayOfWeek: 'Saturday',
                    opens: '10:00',
                    closes: '14:00',
                  },
                ],
              },
            ],
            sameAs: [
              'https://maharashtra.gov.in',
              'https://twitter.com/MahGovt',
              'https://facebook.com/MaharashtraGovernment',
            ],
            parentOrganization: {
              '@type': 'GovernmentOrganization',
              name: 'Government of Maharashtra',
              url: 'https://maharashtra.gov.in',
            },
            serviceArea: {
              '@type': 'AdministrativeArea',
              name: 'Maharashtra',
              containedInPlace: {
                '@type': 'Country',
                name: 'India',
              },
            },
            knowsAbout: [
              'Public Service Delivery',
              'Citizen Feedback',
              'Government Services',
              'Digital Governance',
              'Transparency',
              'Accountability',
            ],
            founder: {
              '@type': 'GovernmentOrganization',
              name: 'Government of Maharashtra',
            },
            foundingDate: '2024',
            slogan: 'Your Voice, Our Commitment',
            mission: 'To improve public service delivery through citizen feedback and transparent governance',
            hasOfferCatalog: {
              '@type': 'OfferCatalog',
              name: 'Government Services Feedback',
              itemListElement: [
                {
                  '@type': 'Offer',
                  name: 'Feedback Submission',
                  description: 'Submit feedback about government services',
                  availability: 'InStock',
                  priceCurrency: 'INR',
                  price: '0',
                },
                {
                  '@type': 'Offer',
                  name: 'Complaint Tracking',
                  description: 'Track status of your complaints and feedback',
                  availability: 'InStock',
                  priceCurrency: 'INR',
                  price: '0',
                },
                {
                  '@type': 'Offer',
                  name: 'Service Quality Improvement',
                  description: 'Contribute to improving government service quality',
                  availability: 'InStock',
                  priceCurrency: 'INR',
                  price: '0',
                },
              ],
            },
          }),
        }}
      />

      {/* Breadcrumb Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: 'https://seva-sanvad.maharashtra.gov.in',
              },
            ],
          }),
        }}
      />

      {/* FAQ Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'What is Seva Sanvad?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Seva Sanvad is the official citizen feedback platform for Aaple Sarkar Seva Kendra (ASSK) centers across Maharashtra. It enables citizens to submit feedback about government services and helps improve public service delivery.',
                },
              },
              {
                '@type': 'Question',
                name: 'How do I submit feedback?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'You can submit feedback by scanning the QR code at any ASSK center or by visiting the Seva Sanvad website. Simply fill out the feedback form with your experience and rating of the service received.',
                },
              },
              {
                '@type': 'Question',
                name: 'Can I track my feedback?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes, you can track the status of your feedback using the feedback ID provided when you submit your feedback. You will receive SMS updates on the progress of your feedback.',
                },
              },
              {
                '@type': 'Question',
                name: 'Is my feedback anonymous?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'While we collect your contact information for follow-up purposes, your feedback is handled confidentially and used solely for improving service quality. Personal information is protected as per government data protection policies.',
                },
              },
            ],
          }),
        }}
      />
    </>
  );
}