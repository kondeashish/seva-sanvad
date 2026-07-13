import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, Globe, QrCode, Shield } from 'lucide-react';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages.about');
  return { title: t('title'), description: t('subtitle') };
}

export default async function AboutPage() {
  const t = await getTranslations('pages.about');

  const features = [
    { icon: QrCode, text: t('feature1') },
    { icon: CheckCircle, text: t('feature2') },
    { icon: Globe, text: t('feature3') },
    { icon: Shield, text: t('feature4') },
  ];

  return (
    <>
      <Header />
      <main id="main-content" className="flex-1 py-12 sm:py-16">
        <div className="container-government">
          <div className="mx-auto max-w-3xl text-center mb-12">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('title')}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{t('subtitle')}</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle>{t('missionTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">{t('missionDesc')}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('visionTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground leading-relaxed">{t('visionDesc')}</p>
              </CardContent>
            </Card>
          </div>

          <Card className="mt-8 max-w-4xl mx-auto">
            <CardHeader>
              <CardTitle>{t('featuresTitle')}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-4 sm:grid-cols-2">
                {features.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-start gap-3">
                    <Icon className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden />
                    <span className="text-muted-foreground">{text}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="mt-8 max-w-4xl mx-auto border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" aria-hidden />
                {t('complianceTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground leading-relaxed">{t('complianceDesc')}</p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </>
  );
}
