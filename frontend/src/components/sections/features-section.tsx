'use client';

import { QrCode, CheckCircle, Users, Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Reveal } from '@/components/ui/reveal';

const featureItems = [
  { icon: QrCode, key: 'qrFeedback' as const },
  { icon: CheckCircle, key: 'realTimeTracking' as const },
  { icon: Users, key: 'multiLevelResolution' as const },
  { icon: Globe, key: 'bilingualSupport' as const },
];

export function FeaturesSection() {
  const t = useTranslations('home.sections');
  const tFeatures = useTranslations('home.hero.features');

  return (
    <section className="py-16 sm:py-20" id="features">
      <div className="container-government">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('features')}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t('featuresDesc')}</p>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {featureItems.map(({ icon: Icon, key }, i) => (
            <Reveal key={key} delay={i * 100} className="h-full">
              <div className="group h-full rounded-2xl border bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:ring-1 hover:ring-primary/20">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary-700 text-white shadow-md shadow-primary/20 transition-transform duration-300 group-hover:scale-110">
                  <Icon className="h-6 w-6" aria-hidden />
                </div>
                <h3 className="mb-2 text-lg font-semibold text-foreground">
                  {tFeatures(`${key}.title`)}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {tFeatures(`${key}.description`)}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
