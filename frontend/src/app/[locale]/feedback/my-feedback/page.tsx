'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import {
  MessageSquare,
  Plus,
  Search,
  Phone,
  ShieldCheck,
  Star,
  MapPin,
  Calendar,
  LogOut,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { formatDateTime } from '@/lib/utils';
import {
  citizenService,
  CitizenSessionExpiredError,
  type CitizenFeedbackItem,
} from '@/services/citizen-service';

type Step = 'mobile' | 'otp' | 'history';

function RatingStars({ rating }: { rating?: number }) {
  const value = Math.max(0, Math.min(5, Math.round(rating || 0)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-4 w-4 ${i <= value ? 'fill-secondary-500 text-secondary-500' : 'text-muted-foreground/40'}`}
          aria-hidden
        />
      ))}
    </span>
  );
}

export default function MyFeedbackPage() {
  const t = useTranslations('pages.myFeedback');

  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [items, setItems] = useState<CitizenFeedbackItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setError(null);
    try {
      const result = await citizenService.getFeedbackHistory(1, 50);
      setItems(result.data);
      setStep('history');
    } catch (err) {
      if (err instanceof CitizenSessionExpiredError) {
        setStep('mobile');
        setError(t('sessionExpired'));
      } else {
        setError(t('loadError'));
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [t]);

  // Resume an existing verified session on mount.
  useEffect(() => {
    if (citizenService.hasSession()) {
      void loadHistory();
    }
  }, [loadHistory]);

  const handleRequestOtp = useCallback(async () => {
    setError(null);
    setInfo(null);
    if (!/^[0-9]{10}$/.test(mobile)) {
      setError(t('invalidMobile'));
      return;
    }
    setSubmitting(true);
    try {
      await citizenService.requestOtp(mobile);
      setInfo(t('otpSent'));
      setStep('otp');
    } catch {
      setError(t('loadError'));
    } finally {
      setSubmitting(false);
    }
  }, [mobile, t]);

  const handleVerifyOtp = useCallback(async () => {
    setError(null);
    if (!/^[0-9]{6}$/.test(otp)) {
      setError(t('invalidOtp'));
      return;
    }
    setSubmitting(true);
    try {
      await citizenService.verifyOtp(mobile, otp);
      setOtp('');
      await loadHistory();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t('invalidOtp'));
    } finally {
      setSubmitting(false);
    }
  }, [mobile, otp, loadHistory, t]);

  const handleSignOut = useCallback(() => {
    citizenService.clearSession();
    setItems([]);
    setMobile('');
    setOtp('');
    setInfo(null);
    setError(null);
    setStep('mobile');
  }, []);

  const handleChangeNumber = useCallback(() => {
    setOtp('');
    setError(null);
    setInfo(null);
    setStep('mobile');
  }, []);

  return (
    <>
      <Header />
      <main id="main-content" className="flex-1 min-h-screen bg-gray-50 py-8">
      <div className="container-government max-w-4xl">
        {/* Page heading */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{t('title')}</h1>
          <p className="text-gray-600">{t('subtitle')}</p>
        </div>

        {/* Global actions */}
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/feedback/track">
              <Search className="mr-2 h-4 w-4" aria-hidden />
              {t('trackById')}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/feedback/submit">
              <Plus className="mr-2 h-4 w-4" aria-hidden />
              {t('submitNew')}
            </Link>
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Step 1: mobile entry */}
        {step === 'mobile' && (
          <Card className="mx-auto max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="h-5 w-5 text-primary" aria-hidden />
                {t('mobileStepTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('mobileStepDesc')}</p>
              <div className="space-y-1.5">
                <label htmlFor="citizen-mobile" className="text-sm font-medium">
                  {t('mobileLabel')}
                </label>
                <Input
                  id="citizen-mobile"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder={t('mobilePlaceholder')}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && handleRequestOtp()}
                />
              </div>
              <Button
                className="w-full"
                onClick={handleRequestOtp}
                loading={submitting}
                loadingText={t('sending')}
              >
                {t('sendOtp')}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Step 2: OTP entry */}
        {step === 'otp' && (
          <Card className="mx-auto max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
                {t('otpStepTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('otpStepDesc')}</p>
              {info && (
                <Alert>
                  <ShieldCheck className="h-4 w-4" aria-hidden />
                  <AlertDescription>{info}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-1.5">
                <label htmlFor="citizen-otp" className="text-sm font-medium">
                  {t('otpLabel')}
                </label>
                <Input
                  id="citizen-otp"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder={t('otpPlaceholder')}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp()}
                />
              </div>
              <Button
                className="w-full"
                onClick={handleVerifyOtp}
                loading={submitting}
                loadingText={t('verifying')}
              >
                {t('verify')}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={handleRequestOtp}
                  disabled={submitting}
                >
                  {t('resend')}
                </button>
                <button
                  type="button"
                  className="text-muted-foreground hover:underline"
                  onClick={handleChangeNumber}
                  disabled={submitting}
                >
                  {t('changeNumber')}
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: history */}
        {step === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xl font-semibold text-gray-900">
                <MessageSquare className="h-5 w-5 text-primary" aria-hidden />
                {t('historyTitle')}
              </h2>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="mr-2 h-4 w-4" aria-hidden />
                {t('signOut')}
              </Button>
            </div>

            {historyLoading ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  {t('verifying')}
                </CardContent>
              </Card>
            ) : items.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  {t('noFeedback')}
                </CardContent>
              </Card>
            ) : (
              items.map((f) => (
                <Card key={f.id}>
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/feedback/track?id=${encodeURIComponent(f.feedback_id)}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {f.feedback_id}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5" aria-hidden />
                          {t('submittedOn')}: {f.submitted_at ? formatDateTime(f.submitted_at) : '—'}
                        </div>
                      </div>
                      <StatusBadge
                        status={getStatusVariant(f.status || 'submitted')}
                        label={(f.status || 'submitted').replace(/_/g, ' ')}
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{t('ratingLabel')}:</span>
                        <RatingStars rating={f.rating ?? 0} />
                      </div>
                      {f.service_name && (
                        <div>
                          <span className="text-muted-foreground">{t('serviceLabel')}:</span>{' '}
                          {f.service_name}
                        </div>
                      )}
                      {f.assk_center_name && (
                        <div className="flex items-center gap-1.5 sm:col-span-2">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                          <span>
                            {f.assk_center_name}
                            {f.kiosk_id ? ` (${f.kiosk_id})` : ''}
                            {f.village_name ? `, ${f.village_name}` : ''}
                            {f.taluka_name ? `, ${f.taluka_name}` : ''}
                          </span>
                        </div>
                      )}
                      {f.assigned_to_name && (
                        <div className="sm:col-span-2">
                          <span className="text-muted-foreground">{t('assignedTo')}:</span>{' '}
                          {f.assigned_to_name}
                        </div>
                      )}
                    </div>

                    {f.comments && (
                      <p className="mt-3 rounded-md bg-muted/50 p-3 text-sm text-gray-700">
                        {f.comments}
                      </p>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
      </main>
      <Footer />
    </>
  );
}
