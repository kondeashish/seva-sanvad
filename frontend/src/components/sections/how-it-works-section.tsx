'use client';

import { QrCode, MessageSquare, Search, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Reveal } from '@/components/ui/reveal';

const steps = [
  { icon: QrCode, number: 1, titleKey: 'step1Title', descKey: 'step1Desc' },
  { icon: MessageSquare, number: 2, titleKey: 'step2Title', descKey: 'step2Desc' },
  { icon: Search, number: 3, titleKey: 'step3Title', descKey: 'step3Desc' },
  { icon: TrendingUp, number: 4, titleKey: 'step4Title', descKey: 'step4Desc' },
] as const;

export function HowItWorksSection() {
  const t = useTranslations('home.sections');

  return (
    <section className="bg-muted/30 py-16 sm:py-20" id="how-it-works">
      <div className="container-government">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('howItWorks')}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t('howItWorksDesc')}</p>
        </Reveal>

        <div className="relative mt-14">
          {/* Connector line (desktop) — spans between the first and last icon centers */}
          <div
            className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-0.5 bg-gradient-to-r from-primary/30 via-primary/50 to-primary/30 lg:block"
            aria-hidden
          />

          <ol className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ icon: Icon, number, titleKey, descKey }, i) => (
              <Reveal
                as="li"
                key={number}
                delay={i * 120}
                className="relative flex flex-col items-center text-center"
              >
                <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-primary-700 text-white shadow-lg shadow-primary/30 transition-transform duration-300 hover:scale-110">
                  <Icon className="h-6 w-6" aria-hidden />
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-secondary-500 text-[10px] font-bold text-secondary-950 shadow ring-2 ring-white">
                    {number}
                  </span>
                </div>
                <span className="mt-4 text-xs font-semibold uppercase tracking-wide text-primary">
                  {t('stepNumber', { number })}
                </span>
                <h3 className="mt-1 text-lg font-semibold text-foreground">{t(titleKey)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(descKey)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
