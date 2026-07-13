'use client';

import { MapPin, Users, ThumbsUp, Clock, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Reveal } from '@/components/ui/reveal';
import { useCountUp } from '@/hooks/use-count-up';
import { cn } from '@/lib/utils';

type Stat = {
  value: number;
  suffix: string;
  decimals?: number;
  icon: LucideIcon;
  accent: string;
  labelKey: string;
  descKey: string;
};

// One canonical set of figures (placeholder marketing values — confirm with stakeholders).
const stats: Stat[] = [
  {
    value: 128,
    suffix: '+',
    icon: MapPin,
    accent: 'bg-primary/10 text-primary',
    labelKey: 'asskCenters',
    descKey: 'asskCentersDesc',
  },
  {
    value: 10000,
    suffix: '+',
    icon: Users,
    accent: 'bg-info-500/10 text-info-600',
    labelKey: 'citizensServed',
    descKey: 'citizensServedDesc',
  },
  {
    value: 95,
    suffix: '%',
    icon: ThumbsUp,
    accent: 'bg-secondary-400/20 text-secondary-700',
    labelKey: 'satisfactionRate',
    descKey: 'satisfactionRateDesc',
  },
  {
    value: 24,
    suffix: '/7',
    icon: Clock,
    accent: 'bg-success-500/10 text-success-600',
    labelKey: 'available',
    descKey: 'availableDesc',
  },
];

function StatTile({ stat }: { stat: Stat }) {
  const tStats = useTranslations('home.hero.stats');
  const Icon = stat.icon;
  const decimals = stat.decimals ?? 0;
  const { ref, value } = useCountUp<HTMLDivElement>(stat.value, { decimals });
  const formatted = value.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <div className="group h-full rounded-2xl border bg-card p-6 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg sm:text-left">
      <div
        className={cn(
          'mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 sm:mx-0',
          stat.accent,
        )}
      >
        <Icon className="h-6 w-6" />
      </div>
      <div ref={ref} className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
        {formatted}
        <span className="text-primary">{stat.suffix}</span>
      </div>
      <div className="mt-1 text-sm font-semibold text-foreground">{tStats(stat.labelKey)}</div>
      <div className="text-xs text-muted-foreground">{tStats(stat.descKey)}</div>
    </div>
  );
}

export function StatsSection() {
  const t = useTranslations('home.sections');

  return (
    <section className="py-16 sm:py-20">
      <div className="container-government">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('stats')}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t('statsDesc')}</p>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat, i) => (
            <Reveal key={stat.labelKey} delay={i * 100} className="h-full">
              <StatTile stat={stat} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
