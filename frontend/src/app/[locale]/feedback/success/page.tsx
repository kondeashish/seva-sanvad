'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { Link, useRouter, getPathname } from '@/i18n/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { SectionLoader } from '@/components/ui/spinner';
import { CheckCircle, Copy, Share2, MessageSquare, BarChart3, Home, Download, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAnalytics } from '@/contexts/analytics-context';
import { toast } from 'sonner';

function FeedbackSuccessPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('feedback');
  const tCommon = useTranslations('common');
  const tForm = useTranslations('form');
  const tAuth = useTranslations('auth');
  const { trackFeedbackFlow } = useAnalytics();
  
  const [feedbackId, setFeedbackId] = useState<string | null>(null);
  const [trackingUrl, setTrackingUrl] = useState<string>('');

  useEffect(() => {
    const id = searchParams?.get('id');
    if (id) {
      setFeedbackId(id);
      const url = `${window.location.origin}${getPathname({
        locale,
        href: `/feedback/track?id=${id}`,
      })}`;
      setTrackingUrl(url);
      trackFeedbackFlow('success_page_viewed', { feedback_id: id });
    } else {
      // Redirect to home if no feedback ID provided
      router.push('/');
    }
  }, [searchParams, router, trackFeedbackFlow, locale]);

  const copyFeedbackId = () => {
    if (feedbackId) {
      navigator.clipboard.writeText(feedbackId);
      toast.success(t('idCopiedSuccess'));
      trackFeedbackFlow('feedback_id_copied', { feedback_id: feedbackId });
    }
  };

  const shareTrackingLink = () => {
    if (trackingUrl) {
      navigator.clipboard.writeText(trackingUrl);
      toast.success(t('linkCopiedSuccess'));
      trackFeedbackFlow('tracking_link_shared', { feedback_id: feedbackId });
    }
  };

  const downloadReceipt = () => {
    // In a real app, this would generate and download a PDF receipt
    toast.info(t('receiptComingSoon'));
    trackFeedbackFlow('receipt_download_attempted', { feedback_id: feedbackId });
  };

  if (!feedbackId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-gray-600">
            {tCommon('loading')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container-government max-w-2xl">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {t('successTitle')}
          </h1>
          <p className="text-gray-600">
            {t('successSubtitle')}
          </p>
        </div>

        {/* Feedback ID Card */}
        <Card className="mb-6 border-green-200 bg-green-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-center text-green-800">
              {t('yourFeedbackId')}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <div className="bg-white rounded-lg p-4 mb-4">
              <div className="text-3xl font-bold text-primary mb-2 font-mono">
                {feedbackId}
              </div>
              <p className="text-sm text-gray-600">
                {t('useIdToTrack')}
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={copyFeedbackId}
                className="flex items-center space-x-2"
              >
                <Copy className="w-4 h-4" />
                <span>{t('copyId')}</span>
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                onClick={shareTrackingLink}
                className="flex items-center space-x-2"
              >
                <Share2 className="w-4 h-4" />
                <span>{t('shareLink')}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* SMS Notification Alert */}
        <Alert className="mb-6" variant="info">
          <MessageSquare className="h-4 w-4" />
          <AlertDescription>
            {t('smsNotification')}
          </AlertDescription>
        </Alert>

        {/* What's Next Section */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>
              {t('whatsNext')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  1
                </div>
                <div>
                  <h4 className="font-medium text-gray-900">
                    {t('nextAcknowledgment')}
                  </h4>
                  <p className="text-sm text-gray-600">
                    {t('nextAcknowledgmentDesc')}
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  2
                </div>
                <div>
                  <h4 className="font-medium text-gray-900">
                    {t('nextReviewAction')}
                  </h4>
                  <p className="text-sm text-gray-600">
                    {t('nextReviewActionDesc')}
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3">
                <div className="flex-shrink-0 w-6 h-6 bg-primary text-white rounded-full flex items-center justify-center text-sm font-bold">
                  3
                </div>
                <div>
                  <h4 className="font-medium text-gray-900">
                    {t('nextResolution')}
                  </h4>
                  <p className="text-sm text-gray-600">
                    {t('nextResolutionDesc')}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <Button
              asChild
              className="w-full"
              variant="default"
            >
              <Link href={`/feedback/track?id=${feedbackId}`}>
                <BarChart3 className="w-4 h-4 mr-2" />
                {t('track')}
              </Link>
            </Button>

            <Button
              asChild
              className="w-full"
              variant="outline"
            >
              <Link href="/feedback/submit">
                <MessageSquare className="w-4 h-4 mr-2" />
                {t('submitNewFeedback')}
              </Link>
            </Button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <Button
              onClick={downloadReceipt}
              className="w-full"
              variant="outline"
            >
              <Download className="w-4 h-4 mr-2" />
              {t('downloadReceipt')}
            </Button>

            <Button
              asChild
              className="w-full"
              variant="outline"
            >
              <Link href="/">
                <Home className="w-4 h-4 mr-2" />
                {t('goToHome')}
              </Link>
            </Button>
          </div>
        </div>

        {/* Additional Information */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>
              {t('forMoreInfo')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 text-sm">
              <div className="flex items-center space-x-3">
                <Phone className="w-4 h-4 text-gray-500" />
                <span className="text-gray-600">
                  {t('helpline')}
                </span>
                <span className="font-medium">+91-22-2202-0000</span>
              </div>

              <div className="flex items-center space-x-3">
                <Mail className="w-4 h-4 text-gray-500" />
                <span className="text-gray-600">
                  {tForm('email')}:
                </span>
                <span className="font-medium">support@seva-sanvad.maharashtra.gov.in</span>
              </div>

              <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-blue-800 text-xs">
                  {t('saveIdNote')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            {t('thankYouFooter')}
          </p>
          <p className="mt-1 text-xs">
            {tAuth('governmentOfMaharashtra')} | 
            {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function FeedbackSuccessPage() {
  return (
    <>
      <Header />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<SectionLoader minHeightClassName="min-h-screen" />}>
          <FeedbackSuccessPageContent />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
