'use client';

import { ArrowRight, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { AshokaChakra } from '@/components/ui/ashoka-chakra';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';

export function CTASection() {
  const t = useTranslations('home.sections');
  const tNav = useTranslations('nav');

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary-700 via-primary to-primary-900 py-20 text-white">
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.07]" aria-hidden />
      <AshokaChakra
        className="pointer-events-none absolute -left-20 top-1/2 hidden h-[30rem] w-[30rem] -translate-y-1/2 animate-[spin_90s_linear_infinite] text-white/[0.06] md:block"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-secondary/30 blur-3xl animate-blob" />
        <div className="absolute -left-16 bottom-0 h-72 w-72 rounded-full bg-fuchsia-400/20 blur-3xl animate-blob animation-delay-2000" />
      </div>

      <div className="container-government relative">
        <Reveal className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('ctaTitle')}</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-white/80">{t('ctaDesc')}</p>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:justify-center">
            <Button
              size="xl"
              asChild
              className="bg-white text-primary shadow-xl shadow-primary-950/30 hover:bg-white/90 hover:text-primary-700"
            >
              <Link href="/feedback/submit">
                <Smartphone className="mr-2 h-5 w-5" />
                {tNav('submitFeedback')}
                <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button
              size="xl"
              variant="outline"
              asChild
              className="border-white/40 bg-white/10 text-white backdrop-blur hover:border-white/60 hover:bg-white/20 hover:text-white"
            >
              <Link href="/feedback/track">{tNav('track')}</Link>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
