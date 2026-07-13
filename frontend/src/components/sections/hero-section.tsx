'use client';

import React from 'react';
import { ArrowRight, Star, CheckCircle, QrCode, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Reveal } from '@/components/ui/reveal';
import { AshokaChakra } from '@/components/ui/ashoka-chakra';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { cn } from '@/lib/utils';

export function HeroSection() {
  const tHome = useTranslations('home');
  const tHero = useTranslations('home.hero');
  const tNav = useTranslations('nav');
  const { trackUserInteraction } = useAnalytics();

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-primary-700 via-primary to-primary-900 py-20 text-white sm:py-24 lg:py-28">
      {/* Decorative layers */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.07]" aria-hidden />
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.12),transparent_55%)]"
        aria-hidden
      />
      <AshokaChakra
        className="pointer-events-none absolute -right-24 top-1/2 hidden h-[36rem] w-[36rem] -translate-y-1/2 animate-[spin_90s_linear_infinite] text-white/[0.06] lg:block"
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-secondary/30 blur-3xl animate-blob" />
        <div className="absolute -right-10 top-10 h-96 w-96 rounded-full bg-primary-300/30 blur-3xl animate-blob animation-delay-2000" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-fuchsia-400/20 blur-3xl animate-blob animation-delay-4000" />
      </div>

      <div className="container-government relative">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Copy */}
          <Reveal className="text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-medium text-white backdrop-blur">
              <Star className="h-4 w-4 fill-current text-secondary-300" />
              {tHero('badge')}
            </div>

            <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              <span className="block">{tHome('title')}</span>
              <span className="mt-1 block text-gradient-gold animate-gradient-x">
                {tHero('titleHighlight')}
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-white/80 lg:mx-0">
              {tHero('description')}
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:justify-center lg:justify-start">
              <Button
                size="xl"
                asChild
                className="bg-white text-primary shadow-xl shadow-primary-950/30 hover:bg-white/90 hover:text-primary-700"
                onClick={() => trackUserInteraction('hero', 'submit_feedback_click')}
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
                onClick={() => trackUserInteraction('hero', 'track_feedback_click')}
              >
                <Link href="/feedback/track">{tNav('track')}</Link>
              </Button>
            </div>
          </Reveal>

          {/* App mockup */}
          <Reveal direction="left" delay={150} className="relative">
            <div className="relative mx-auto w-full max-w-md">
              <div
                className="absolute inset-0 -z-10 rounded-[2.25rem] bg-gradient-to-tr from-secondary/30 via-white/10 to-transparent blur-2xl"
                aria-hidden
              />

              <div className="relative rounded-[2.25rem] border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-md animate-float">
                <div className="mx-auto w-56 rounded-[1.75rem] bg-gray-900 p-2 shadow-xl">
                  <div className="overflow-hidden rounded-[1.4rem] bg-white">
                    <div className="space-y-4 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-lg bg-primary" />
                          <span className="text-xs font-semibold text-gray-900">
                            {tHome('title')}
                          </span>
                        </div>
                        <span className="h-2 w-2 rounded-full bg-green-500" />
                      </div>

                      <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 ring-1 ring-gray-200">
                        <QrCode className="h-20 w-20 text-gray-800" />
                      </div>

                      <p className="text-center text-xs font-medium text-gray-500">
                        {tHero('scanForFeedback')}
                      </p>

                      <div className="flex justify-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              'h-4 w-4',
                              i < 4 ? 'fill-current text-secondary-500' : 'text-gray-300',
                            )}
                          />
                        ))}
                      </div>

                      <div className="space-y-2">
                        <div className="h-2 w-full rounded bg-gray-100" />
                        <div className="h-2 w-3/4 rounded bg-gray-100" />
                        <div className="h-2 w-1/2 rounded bg-gray-100" />
                      </div>

                      <div className="h-8 rounded-lg bg-primary/90" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating accent cards */}
              <div className="absolute -left-4 top-12 hidden items-center gap-2 rounded-xl border border-black/5 bg-white/95 px-3 py-2 shadow-lg backdrop-blur animate-float-slow sm:flex">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <div className="text-left">
                  <div className="text-[11px] font-semibold leading-tight text-gray-900">
                    {tHero('mockup.statusResolved')}
                  </div>
                  <div className="text-[10px] leading-tight text-gray-500">
                    {tHero('mockup.statusHint')}
                  </div>
                </div>
              </div>

              <div className="absolute -right-3 bottom-14 hidden items-center gap-2 rounded-xl border border-black/5 bg-white/95 px-3 py-2 shadow-lg backdrop-blur animate-float sm:flex">
                <Star className="h-5 w-5 fill-current text-secondary-500" />
                <div className="text-left">
                  <div className="text-[11px] font-semibold leading-tight text-gray-900">4.3 / 5</div>
                  <div className="text-[10px] leading-tight text-gray-500">
                    {tHero('mockup.ratingLabel')}
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>

      {/* Curved divider into the next section */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 leading-[0]" aria-hidden>
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="h-[50px] w-full fill-background sm:h-[80px]"
        >
          <path d="M0,64 C240,120 480,120 720,84 C960,48 1200,48 1440,84 L1440,120 L0,120 Z" />
        </svg>
      </div>
    </section>
  );
}
