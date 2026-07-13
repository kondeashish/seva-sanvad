'use client';

import React, { useMemo } from 'react';
import { Link } from '@/i18n/navigation';
import { 
  Users, 
  MessageSquare, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp,
  Calendar,
  MapPin,
  Clock,
  Star,
  Filter,
  Search,
  Eye,
  Edit,
  UserPlus,
  BarChart3,
  Building
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, getStatusVariant, type PriorityType } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DashboardLayout } from './dashboard-layout';
import { FeedbackManagementSection, type FeedbackRow } from './shared';
import { StatsCard, DashboardGrid, BarChart, DoughnutChart, LineChart, chartColors } from '@/components/ui/charts';
import { SkeletonStatCard } from '@/components/ui/skeletons';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations, useLocale } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { timeSeriesToLineChart } from '@/lib/chart-utils';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { formatDateTime, formatRelativeTime, cn } from '@/lib/utils';

// Mock data for VLE dashboard
const mockVLEStats = {
  dailyVisitors: 45,
  feedbackToday: 8,
  pendingFeedback: 12,
  resolvedFeedback: 156,
  averageRating: 4.3,
  centerRating: 4.5,
};

const mockCenterFeedback = [
  {
    id: 'FB123456',
    citizen_name: 'राज पाटील',
    citizen_name_en: 'Raj Patil',
    service: 'Birth Certificate',
    serviceMarathi: 'जन्म प्रमाणपत्र',
    status: 'SUBMITTED',
    rating: 4,
    created_at: '2024-01-15T14:30:00Z',
    comments: 'Service was good, but waiting time was long.',
    priority: 'medium',
  },
  {
    id: 'FB789012',
    citizen_name: 'सुनीता शर्मा',
    citizen_name_en: 'Sunita Sharma',
    service: 'Income Certificate',
    serviceMarathi: 'उत्पन्न प्रमाणपत्र',
    status: 'IN_PROGRESS',
    rating: 3,
    created_at: '2024-01-15T11:15:00Z',
    comments: 'Staff needs to be more helpful.',
    priority: 'high',
  },
  {
    id: 'FB345678',
    citizen_name: 'अमित कुमार',
    citizen_name_en: 'Amit Kumar',
    service: 'Domicile Certificate',
    serviceMarathi: 'अधिवास प्रमाणपत्र',
    status: 'ACKNOWLEDGED',
    rating: 5,
    created_at: '2024-01-15T09:45:00Z',
    comments: 'Excellent service! Very quick process.',
    priority: 'low',
  },
];

const mockServiceStats = {
  labels: ['Birth Cert', 'Income Cert', 'Domicile Cert', 'Caste Cert', 'Other'],
  datasets: [
    {
      label: 'Services This Week',
      data: [15, 12, 8, 6, 4],
      backgroundColor: [
        chartColors.primary,
        chartColors.success,
        chartColors.warning,
        chartColors.info,
        chartColors.gray,
      ],
    },
  ],
};

const mockDailyTrend = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  datasets: [
    {
      label: 'Visitors',
      data: [35, 42, 38, 45, 52, 28],
      borderColor: chartColors.primary,
      backgroundColor: chartColors.primary + '20',
      fill: true,
      tension: 0.4,
    },
    {
      label: 'Feedback',
      data: [5, 8, 6, 9, 12, 4],
      borderColor: chartColors.success,
      backgroundColor: chartColors.success + '20',
      fill: true,
      tension: 0.4,
    },
  ],
};

export function VLEDashboard() {
  const { user } = useAuth();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.vle');
  const tStatus = useTranslations('status');
  const tFeedback = useTranslations('feedback.status');
  const tAdmin = useTranslations('dashboard.admin');
  const { data: dashboardData, isLoading: dashLoading } = useDashboardData();
  const vleStats = (dashboardData?.stats ?? {}) as Record<string, number | string>;

  const serviceChart = useMemo(
    () =>
      (dashboardData?.service_distribution as {
        labels: string[];
        datasets: Array<{ label: string; data: number[]; backgroundColor?: string | string[] }>;
      }) ?? mockServiceStats,
    [dashboardData?.service_distribution]
  );

  const dailyTrendChart = useMemo(
    () =>
      timeSeriesToLineChart(
        dashboardData?.daily_trends as Array<{ date: string; value: number; label?: string }> | undefined,
        t('dailyTrends'),
        chartColors.primary
      ),
    [dashboardData?.daily_trends, t]
  );

  const { trackUserInteraction } = useAnalytics();

  const vleFeedbackRows = useMemo<FeedbackRow[]>(
    () =>
      mockCenterFeedback.map((feedback) => ({
        id: feedback.id,
        applicantName: pickLocalized(locale, feedback.citizen_name_en, feedback.citizen_name),
        vle: user?.name ?? 'VLE',
        kioskId: feedback.id,
        escalated: feedback.priority === 'high',
        rating: feedback.rating,
        status: feedback.status.toLowerCase(),
      })),
    [locale, user?.name]
  );

  return (
    <DashboardLayout
      title={t('welcome', { name: user?.name || t('welcomeFallback') })}
      subtitle={t('subtitle')}
      actions={
        <Button asChild>
          <Link href="/dashboard/qr">
            <Building className="w-4 h-4 mr-2" />
            {t('downloadQr')}
          </Link>
        </Button>
      }
    >
      {/* Stats Overview */}
      {dashLoading ? (
        <DashboardGrid className="mb-8">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonStatCard key={i} />
          ))}
        </DashboardGrid>
      ) : (
      <DashboardGrid className="mb-8">
        <StatsCard
          title={t('todayVisitors')}
          value={vleStats.dailyVisitors ?? vleStats.feedbackToday ?? 0}
          change={{ value: 12, type: 'increase', period: t('fromYesterday') }}
          icon={<Users className="w-6 h-6 text-primary" />}
        />
        
        <StatsCard
          title={t('todayFeedback')}
          value={vleStats.feedbackToday ?? 0}
          change={{ value: 25, type: 'increase', period: t('fromYesterday') }}
          icon={<MessageSquare className="w-6 h-6 text-success" />}
        />
        
        <StatsCard
          title={t('pendingReview')}
          value={vleStats.pendingFeedback ?? vleStats.pending_reviews ?? 0}
          icon={<Clock className="w-6 h-6 text-warning" />}
        />
        
        <StatsCard
          title={t('centerRating')}
          value={vleStats.centerRating ?? vleStats.center_rating ?? '—'}
          change={{ value: 5, type: 'increase', period: tAdmin('periods.thisMonth') }}
          icon={<Star className="w-6 h-6 text-secondary" />}
        />
      </DashboardGrid>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">
            {t('overview')}
          </TabsTrigger>
          <TabsTrigger value="feedback">
            {t('feedbackManagement')}
          </TabsTrigger>
          <TabsTrigger value="analytics">
            {t('analytics')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Service Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  <span>{t('serviceDistribution')}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <BarChart 
                  data={serviceChart}
                  height={250}
                />
              </CardContent>
            </Card>

            {/* Daily Trends */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <span>{t('dailyTrends')}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LineChart 
                  data={dailyTrendChart.labels.length ? dailyTrendChart : mockDailyTrend}
                  height={250}
                />
              </CardContent>
            </Card>
          </div>

          {/* Quick Actions */}
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="border-2 border-dashed border-primary/30 hover:border-primary/50 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <UserPlus className="w-8 h-8 text-primary mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('assistCitizen')}
                </h3>
                <p className="text-sm text-gray-600">
                  {t('assistCitizenDesc')}
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-success/30 hover:border-success/50 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <MessageSquare className="w-8 h-8 text-success mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('collectFeedback')}
                </h3>
                <p className="text-sm text-gray-600">
                  {t('collectFeedbackDesc')}
                </p>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-warning/30 hover:border-warning/50 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <AlertTriangle className="w-8 h-8 text-warning mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('reportIssue')}
                </h3>
                <p className="text-sm text-gray-600">
                  {t('reportIssueDesc')}
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="feedback" className="space-y-6">
          <FeedbackManagementSection
            useLiveData
            hideCitizenPii
            title={t('centerFeedback')}
            icon={<MessageSquare className="w-5 h-5 text-primary" />}
            onViewDetails={(row) => {
              trackUserInteraction('vle_dashboard', 'view_feedback', { feedbackId: row.id });
            }}
          />
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Performance Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>{t('performanceMetrics')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('avgWaitTime')}
                  </span>
                  <span className="font-semibold">15 मिनिटे</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('dailyServiceTarget')}
                  </span>
                  <span className="font-semibold text-green-600">85%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('citizenSatisfaction')}
                  </span>
                  <span className="font-semibold text-green-600">4.3/5</span>
                </div>
              </CardContent>
            </Card>

            {/* Monthly Comparison */}
            <Card>
              <CardHeader>
                <CardTitle>{t('monthlyComparison')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('servicesThisMonth')}
                  </span>
                  <span className="font-semibold">245</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('vsLastMonth')}
                  </span>
                  <span className="font-semibold text-green-600">+18%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">
                    {t('positiveFeedback')}
                  </span>
                  <span className="font-semibold text-green-600">92%</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}