'use client';

import { Quote, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Reveal } from '@/components/ui/reveal';

const testimonialKeys = ['item1', 'item2', 'item3'] as const;

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();
}

export function TestimonialsSection() {
  const t = useTranslations('home.sections');
  const tItems = useTranslations('home.sections.testimonialItems');

  return (
    <section className="bg-muted/30 py-16 sm:py-20">
      <div className="container-government">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t('testimonials')}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{tItems('desc')}</p>
        </Reveal>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {testimonialKeys.map((key, i) => {
            const name = tItems(`${key}.name`);
            return (
              <Reveal key={key} delay={i * 120} className="h-full">
                <figure className="relative flex h-full flex-col rounded-2xl border bg-card p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                  <Quote className="h-8 w-8 text-primary/30" aria-hidden />
                  <blockquote className="mt-4 flex-1 leading-relaxed text-muted-foreground">
                    &ldquo;{tItems(`${key}.quote`)}&rdquo;
                  </blockquote>
                  <div className="mt-5 flex items-center gap-0.5" aria-hidden>
                    {[...Array(5)].map((_, s) => (
                      <Star key={s} className="h-4 w-4 fill-current text-secondary-500" />
                    ))}
                  </div>
                  <figcaption className="mt-4 flex items-center gap-3 border-t pt-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-700 text-sm font-semibold text-white">
                      {initialsOf(name)}
                    </div>
                    <div>
                      <div className="font-semibold text-foreground">{name}</div>
                      <div className="text-sm text-muted-foreground">{tItems(`${key}.location`)}</div>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
