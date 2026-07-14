'use client';

import { Suspense } from 'react';
import { useLocale } from 'next-intl';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { FeedbackQuestionnaireForm } from '@/components/feedback/feedback-questionnaire-form';
import { SectionLoader } from '@/components/ui/spinner';

export default function FeedbackSubmitPage() {
  const locale = useLocale();
  return (
    <>
      <Header hideLanguageToggle />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<SectionLoader minHeightClassName="min-h-[60vh]" />}>
          <FeedbackQuestionnaireForm locale={locale} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
