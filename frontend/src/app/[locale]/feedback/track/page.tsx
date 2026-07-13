'use client';

import React, { useState, useCallback, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { getPathname } from '@/i18n/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { SectionLoader } from '@/components/ui/spinner';
import { Search, Clock, CheckCircle, AlertCircle, ArrowUp, Phone, MessageSquare, Calendar, User, MapPin, Star, FileText, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAnalytics } from '@/contexts/analytics-context';
import { cn, formatDateTime, formatRelativeTime } from '@/lib/utils';
import { toast } from 'sonner';
import { feedbackService } from '@/services/feedback-service';

// Types for feedback data
interface FeedbackStatus {
  id: string;
  status: string;
  citizen_name?: string;
  citizen_mobile?: string;
  assk_center_name?: string;
  assk_center_location?: string;
  kiosk_id?: string;
  service_name?: string;
  rating?: number;
  comments?: string;
  created_at: string;
  updated_at?: string;
  assigned_officer?: string;
}

interface StatusUpdate {
  id: string;
  status: string;
  comments?: string;
  updated_by: string;
  updated_at: string;
}

function normalizeStatus(status: string): string {
  return status.toUpperCase().replace(/-/g, '_');
}

type FeedbackStatusKey = 'submitted' | 'acknowledged' | 'in_progress' | 'escalated' | 'resolved' | 'closed';

const statusConfig: Record<string, { statusKey: FeedbackStatusKey; color: string; icon: typeof Clock }> = {
  SUBMITTED: { statusKey: 'submitted', color: 'blue', icon: Clock },
  ACKNOWLEDGED: { statusKey: 'acknowledged', color: 'yellow', icon: CheckCircle },
  IN_PROGRESS: { statusKey: 'in_progress', color: 'orange', icon: Clock },
  ESCALATED: { statusKey: 'escalated', color: 'red', icon: ArrowUp },
  RESOLVED: { statusKey: 'resolved', color: 'green', icon: CheckCircle },
  CLOSED: { statusKey: 'closed', color: 'gray', icon: CheckCircle },
};

function FeedbackTrackPageContent() {
  const searchParams = useSearchParams();
  const locale = useLocale();
  const t = useTranslations('feedback');
  const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  
  const [feedbackId, setFeedbackId] = useState(searchParams?.get('id') || '');
  const [feedbackData, setFeedbackData] = useState<FeedbackStatus | null>(null);
  const [statusHistory, setStatusHistory] = useState<StatusUpdate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getStatusLabel = useCallback(
    (status: string) => {
      const normalized = normalizeStatus(status);
      const config = statusConfig[normalized];
      if (!config) return status;
      return t(`status.${config.statusKey}`);
    },
    [t]
  );

  // Search for feedback
  const searchFeedback = useCallback(async (id: string) => {
    if (!id.trim()) {
      setError(t('enterFeedbackId'));
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      trackUserInteraction('feedback_track', 'search_attempted', { feedback_id: id });
      
      const response = await feedbackService.track(id.trim());
      
      if (response.success && response.data) {
        const data = response.data as Record<string, unknown>;
        const assk = data.assk_center as Record<string, string> | undefined;
        const assigned = data.assigned_to as Record<string, string> | undefined;
        const timeline = (data.timeline as Array<Record<string, string>>) || [];

        const feedback: FeedbackStatus = {
          id: String(data.feedback_id || id),
          status: normalizeStatus(String(data.status || 'submitted')),
          created_at: String(data.submitted_at || new Date().toISOString()),
          ...(data.citizen_name ? { citizen_name: String(data.citizen_name) } : {}),
          ...(data.citizen_mobile ? { citizen_mobile: String(data.citizen_mobile) } : {}),
          ...(data.service_name ? { service_name: String(data.service_name) } : {}),
          ...(data.rating != null ? { rating: Number(data.rating) } : {}),
          ...(data.comments ? { comments: String(data.comments) } : {}),
          ...(assk?.name ? { assk_center_name: assk.name } : {}),
          ...(assk?.location ? { assk_center_location: assk.location } : {}),
          ...(assk?.kiosk_id ? { kiosk_id: assk.kiosk_id } : {}),
          ...(data.updated_at ? { updated_at: String(data.updated_at) } : {}),
          ...(assigned
            ? {
                assigned_officer: `${assigned.name}${assigned.designation ? `, ${assigned.designation}` : ''}`,
              }
            : {}),
        };
        setFeedbackData(feedback);

        setStatusHistory(
          timeline.map((event, index) => ({
            id: String(index),
            status: normalizeStatus(String(event.event_type || 'submitted')),
            ...(event.event_description ? { comments: event.event_description } : {}),
            updated_by: 'System',
            updated_at: String(event.event_time || new Date().toISOString()),
          }))
        );
        trackUserInteraction('feedback_track', 'search_success', { feedback_id: id });
      } else {
        const message = 'error' in response ? response.error?.message : undefined;
        setError(message || t('feedbackNotFound'));
        setFeedbackData(null);
        setStatusHistory([]);
        trackUserInteraction('feedback_track', 'search_failed', { feedback_id: id });
      }
    } catch (error) {
      console.error('Search error:', error);
      setError(t('searchError'));
      trackUserInteraction('feedback_track', 'search_error', { feedback_id: id });
    } finally {
      setLoading(false);
    }
  }, [t, trackUserInteraction]);

  // Auto-search if ID is provided in URL
  useEffect(() => {
    const id = searchParams?.get('id');
    if (id) {
      setFeedbackId(id);
      searchFeedback(id);
    }
  }, [searchParams, searchFeedback]);

  const handleSearch = useCallback(() => {
    searchFeedback(feedbackId);
  }, [feedbackId, searchFeedback]);

  const handleKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  }, [handleSearch]);

  const getStatusBadge = (status: string) => (
    <StatusBadge
      status={getStatusVariant(status)}
      label={getStatusLabel(status)}
    />
  );

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container-government max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {t('trackTitle')}
          </h1>
          <p className="text-gray-600">
            {t('trackSubtitle')}
          </p>
        </div>

        {/* Search Section */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Search className="h-5 w-5 text-primary" />
              <span>
                {t('searchFeedbackId')}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <Input
                  placeholder={t('searchPlaceholder')}
                  value={feedbackId}
                  onChange={(e) => setFeedbackId(e.target.value.toUpperCase())}
                  onKeyPress={handleKeyPress}
                  icon={<Search className="h-4 w-4" />}
                />
              </div>
              <Button
                onClick={handleSearch}
                disabled={loading || !feedbackId.trim()}
                loading={loading}
                loadingText={t('searching')}
              >
                {tCommon('search')}
              </Button>
            </div>
            
            {error && (
              <Alert className="mt-4" variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="mt-4 text-sm text-gray-600">
              <p>{t('smsTip')}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Use the Feedback ID from your SMS/email (format: FB-YYYY-NNNNNN)
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Feedback Details */}
        {feedbackData && (
          <div className="space-y-6">
            {/* Feedback Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    <MessageSquare className="h-5 w-5 text-primary" />
                    <span>
                      {t('feedbackDetails')}
                    </span>
                  </CardTitle>
                  {getStatusBadge(feedbackData.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    {feedbackData.citizen_name && (
                    <div className="flex items-center space-x-2 text-sm">
                      <User className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelCitizen')}</span>
                      <span className="font-medium">{feedbackData.citizen_name}</span>
                    </div>
                    )}
                    
                    {feedbackData.citizen_mobile && (
                    <div className="flex items-center space-x-2 text-sm">
                      <Phone className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelMobile')}</span>
                      <span className="font-medium">{feedbackData.citizen_mobile}</span>
                    </div>
                    )}
                    
                    <div className="flex items-center space-x-2 text-sm">
                      <MapPin className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelCenter')}</span>
                      <span className="font-medium">
                        {feedbackData.assk_center_name}
                        {feedbackData.kiosk_id ? ` (${feedbackData.kiosk_id})` : ''}
                      </span>
                    </div>
                    {feedbackData.assk_center_location && (
                      <p className="text-xs text-gray-500 ml-6">{feedbackData.assk_center_location}</p>
                    )}
                  </div>
                  
                  <div className="space-y-3">
                    {feedbackData.service_name && (
                    <div className="flex items-center space-x-2 text-sm">
                      <FileText className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelService')}</span>
                      <span className="font-medium">{feedbackData.service_name}</span>
                    </div>
                    )}
                    
                    {feedbackData.rating != null && (
                    <div className="flex items-center space-x-2 text-sm">
                      <Star className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelRating')}</span>
                      <div className="flex items-center">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              'h-3 w-3',
                              i < (feedbackData.rating ?? 0)
                                ? 'text-yellow-500 fill-current'
                                : 'text-gray-300'
                            )}
                          />
                        ))}
                        <span className="ml-1 text-sm font-medium">
                          {feedbackData.rating}/5
                        </span>
                      </div>
                    </div>
                    )}
                    
                    <div className="flex items-center space-x-2 text-sm">
                      <Calendar className="h-4 w-4 text-gray-500" />
                      <span className="text-gray-600">{t('labelSubmitted')}</span>
                      <span className="font-medium">
                        {formatDateTime(feedbackData.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
                
                {feedbackData.comments && (
                <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-2">{t('feedbackComments')}</h4>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-md">
                    {feedbackData.comments}
                  </p>
                </div>
                </>
                )}
                
                {feedbackData.assigned_officer && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm text-blue-800">
                      <strong>{t('assignedOfficer')}</strong>{' '}
                      {feedbackData.assigned_officer}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Status Timeline */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Clock className="h-5 w-5 text-primary" />
                  <span>
                    {t('statusTimeline')}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative">
                  {statusHistory.map((update, index) => {
                    const config = statusConfig[update.status as keyof typeof statusConfig];
                    const Icon = config?.icon || Clock;
                    const isLast = index === statusHistory.length - 1;
                    
                    return (
                      <div key={update.id} className="flex space-x-4 pb-6">
                        {/* Timeline line and icon */}
                        <div className="relative flex flex-col items-center">
                          <div
                            className={cn(
                              'flex items-center justify-center w-8 h-8 rounded-full border-2 bg-white z-10',
                              config?.color === 'blue' && 'border-blue-500 text-blue-500',
                              config?.color === 'yellow' && 'border-yellow-500 text-yellow-500',
                              config?.color === 'orange' && 'border-orange-500 text-orange-500',
                              config?.color === 'red' && 'border-red-500 text-red-500',
                              config?.color === 'green' && 'border-green-500 text-green-500',
                              config?.color === 'gray' && 'border-gray-500 text-gray-500'
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          {!isLast && (
                            <div className="w-0.5 h-full bg-gray-300 mt-1 absolute top-8"></div>
                          )}
                        </div>
                        
                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-1">
                            {config && getStatusBadge(update.status)}
                            <span className="text-xs text-gray-500">
                              {formatRelativeTime(update.updated_at)}
                            </span>
                          </div>
                          
                          <p className="text-sm text-gray-900 mb-1">
                            {update.comments}
                          </p>
                          
                          <p className="text-xs text-gray-500">
                            {t('updatedBy')} {update.updated_by}
                          </p>
                          
                          <p className="text-xs text-gray-400">
                            {formatDateTime(update.updated_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(feedbackData.id);
                      toast.success(t('idCopied'));
                    }}
                  >
                    {t('copyId')}
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={() => window.print()}
                  >
                    {t('print')}
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={() => {
                      const url = `${window.location.origin}${getPathname({
                        locale,
                        href: `/feedback/track?id=${feedbackData.id}`,
                      })}`;
                      navigator.clipboard.writeText(url);
                      toast.success(t('linkCopied'));
                    }}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    {t('shareLink')}
                  </Button>
                </div>
                
                <div className="mt-4 text-sm text-gray-600">
                  <p>
                    {t('bookmarkTip')}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Help Section */}
        {!feedbackData && !loading && (
          <Card>
            <CardHeader>
              <CardTitle>
                {t('needHelp')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold mb-2">
                    {t('howToGetId')}
                  </h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>{t('helpSmsAfterSubmit')}</li>
                    <li>{t('helpIdFormat')}</li>
                    <li>{t('helpIdExample')}</li>
                  </ul>
                </div>
                
                <div>
                  <h4 className="font-semibold mb-2">
                    {t('contactSupport')}
                  </h4>
                  <div className="text-sm text-gray-600 space-y-1">
                    <div className="flex items-center space-x-2">
                      <Phone className="h-3 w-3" />
                      <span>+91-22-2202-0000</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <MessageSquare className="h-3 w-3" />
                      <span>support@seva-sanvad.maharashtra.gov.in</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

export default function FeedbackTrackPage() {
  return (
    <>
      <Header />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<SectionLoader minHeightClassName="min-h-screen" />}>
          <FeedbackTrackPageContent />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
