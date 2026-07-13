'use client';

import React, { useState } from 'react';
import { 
  Building2, 
  Users, 
  MessageSquare, 
  AlertTriangle, 
  FileText,
  CheckCircle,
  Clock,
  Award,
  Filter,
  Eye,
  BarChart3,
  Target,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge, getStatusVariant, type PriorityType } from '@/components/ui/status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DashboardLayout } from './dashboard-layout';
import {
  FeedbackManagementSection,
  MOCK_FEEDBACK_ROWS,
} from './shared';
import { StatsCard, DashboardGrid, BarChart, DoughnutChart, LineChart, chartColors, ChartContainer } from '@/components/ui/charts';
import { SkeletonStatCard } from '@/components/ui/skeletons';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations, useLocale } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { timeSeriesToLineChart } from '@/lib/chart-utils';
import { formatDateTime } from '@/lib/utils';

// Mock data for Tahsildar dashboard
const mockTahsildarStats = {
  totalCenters: 8,
  activeCenters: 7,
  totalFeedback: 1245,
  escalatedIssues: 15,
  avgResolutionTime: '3.2 days',
  citizenSatisfaction: 4.1,
};

const mockCenterPerformance = [
  {
    id: 'ASSK001',
    name: 'Pune FC Road Center',
    nameMarathi: 'पुणे एफसी रोड केंद्र',
    vle: 'राम पाटील',
    vle_en: 'Ram Patil',
    status: 'active',
    dailyVisitors: 45,
    feedback: { total: 125, positive: 98, negative: 27 },
    rating: 4.3,
    lastUpdated: '2024-01-15T14:30:00Z',
  },
  {
    id: 'ASSK002',
    name: 'Pune Shivajinagar Center',
    nameMarathi: 'पुणे शिवाजीनगर केंद्र',
    vle: 'सुनीता शर्मा',
    vle_en: 'Sunita Sharma',
    status: 'active',
    dailyVisitors: 38,
    feedback: { total: 89, positive: 76, negative: 13 },
    rating: 4.5,
    lastUpdated: '2024-01-15T13:15:00Z',
  },
  {
    id: 'ASSK003',
    name: 'Pune Katraj Center',
    nameMarathi: 'पुणे कातराज केंद्र',
    status: 'inactive',
    vle: 'अमित कुमार',
    vle_en: 'Amit Kumar',
    dailyVisitors: 0,
    feedback: { total: 45, positive: 32, negative: 13 },
    rating: 3.8,
    lastUpdated: '2024-01-14T09:45:00Z',
  },
];

const mockEscalatedIssues = [
  {
    id: 'ESC001',
    feedbackId: 'FB123456',
    issue: 'Repeated delays in service delivery',
    issueMarathi: 'सेवा वितरणात वारंवार विलंब',
    center: 'Pune FC Road Center',
    priority: 'high',
    assignedTo: 'SDO Office',
    created_at: '2024-01-15T10:30:00Z',
    daysOpen: 2,
  },
  {
    id: 'ESC002',
    feedbackId: 'FB789012',
    issue: 'Staff behavior complaint',
    issueMarathi: 'कर्मचारी वर्तन तक्रार',
    center: 'Pune Shivajinagar Center',
    priority: 'medium',
    assignedTo: 'HR Department',
    created_at: '2024-01-14T15:20:00Z',
    daysOpen: 3,
  },
];

const mockRegionalStats = {
  labels: ['Pune FC Road', 'Shivajinagar', 'Katraj', 'Kothrud', 'Hadapsar'],
  datasets: [
    {
      label: 'Feedback Count',
      data: [125, 89, 45, 78, 92],
      backgroundColor: chartColors.chart,
    },
  ],
};

const mockTrendData = {
  labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
  datasets: [
    {
      label: 'Total Feedback',
      data: [245, 267, 234, 298],
      borderColor: chartColors.primary,
      backgroundColor: chartColors.primary + '20',
      fill: true,
    },
    {
      label: 'Resolved',
      data: [220, 245, 210, 275],
      borderColor: chartColors.success,
      backgroundColor: chartColors.success + '20',
      fill: true,
    },
    {
      label: 'Escalated',
      data: [8, 12, 15, 10],
      borderColor: chartColors.error,
      backgroundColor: chartColors.error + '20',
      fill: true,
    },
  ],
};

export function TahsildarDashboard() {
  const { user } = useAuth();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.tahsildar');
  const tAdmin = useTranslations('dashboard.admin');
  const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  const { data: dashboardData, isLoading: dashLoading } = useDashboardData();
  const tahsildarStats = (dashboardData?.stats ?? mockTahsildarStats) as Record<string, number>;
  const trendChart = timeSeriesToLineChart(
    dashboardData?.performance_trends as Array<{ date: string; value: number; label?: string }> | undefined,
    t('trendAnalysis')
  );
  
  const [statusFilter, setStatusFilter] = useState('all');
  const centerPerformance = (dashboardData?.center_performance as Record<string, unknown>[] | undefined) ?? [];
  const escalatedIssues = (dashboardData?.escalated_issues as Record<string, unknown>[] | undefined) ?? [];

  const handleViewFeedback = (row: { id: string }) => {
    trackUserInteraction('feedback_table', 'view_details', { feedbackId: row.id });
  };

  return (
    <DashboardLayout
      title={t('title', { taluka: (user as { district?: string } | null)?.district || t('talukaFallback') })}
      subtitle={t('subtitleTaluka')}
      actions={
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <FileText className="w-4 h-4 mr-2" />
            {t('exportReport')}
          </Button>
          <Button>
            <BarChart3 className="w-4 h-4 mr-2" />
            {t('detailedAnalytics')}
          </Button>
        </div>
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
          title={t('totalCenters')}
          value={tahsildarStats.total_centers ?? tahsildarStats.totalCenters ?? 0}
          icon={<Building2 className="w-6 h-6 text-primary" />}
        />
        
        <StatsCard
          title={t('totalFeedback')}
          value={tahsildarStats.total_feedback ?? tahsildarStats.totalFeedback ?? 0}
          change={{ value: 8, type: 'increase', period: tAdmin('periods.thisMonth') }}
          icon={<MessageSquare className="w-6 h-6 text-success" />}
        />
        
        <StatsCard
          title={t('escalatedIssues')}
          value={tahsildarStats.escalated_issues ?? tahsildarStats.escalatedIssues ?? 0}
          icon={<AlertTriangle className="w-6 h-6 text-warning" />}
        />
        
        <StatsCard
          title={t('citizenSatisfaction')}
          value={tahsildarStats.citizen_satisfaction ?? tahsildarStats.citizenSatisfaction ?? 0}
          change={{ value: 3, type: 'increase', period: tAdmin('periods.thisMonth') }}
          icon={<Award className="w-6 h-6 text-secondary" />}
        />
      </DashboardGrid>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <TabsTrigger value="overview">
            {t('overview')}
          </TabsTrigger>
          <TabsTrigger value="feedback">
            {t('feedback')}
          </TabsTrigger>
          <TabsTrigger value="centers">
            {t('centerManagement')}
          </TabsTrigger>
          <TabsTrigger value="escalations">
            {t('escalations')}
          </TabsTrigger>
          <TabsTrigger value="analytics">
            {t('analytics')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Regional Performance */}
            <ChartContainer title={t('centerPerformance')}>
              <BarChart data={mockRegionalStats} height={250} />
            </ChartContainer>

            {/* Trend Analysis */}
            <ChartContainer title={t('trendAnalysis')}>
              <LineChart data={trendChart.labels.length ? trendChart : mockTrendData} height={250} />
            </ChartContainer>
          </div>

          {/* Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-primary" />
                <span>{t('performanceSummary')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">87%</div>
                  <div className="text-sm text-green-700">
                    {t('targetAchievement')}
                  </div>
                </div>
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">3.2</div>
                  <div className="text-sm text-blue-700">
                    {t('avgResponseTime')}
                  </div>
                </div>
                <div className="text-center p-4 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">92%</div>
                  <div className="text-sm text-yellow-700">
                    {t('onTimeResolution')}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback" className="space-y-6">
          <FeedbackManagementSection
            useLiveData
            ratingBand="high"
            showExtendedFilters
            title={t('positiveFeedback') || 'Ratings 3-5 (Positive)'}
            icon={<MessageSquare className="w-5 h-5 text-green-600" />}
            onViewDetails={handleViewFeedback}
          />
          <FeedbackManagementSection
            useLiveData
            ratingBand="low"
            showExtendedFilters
            allowActions
            title={t('negativeFeedback') || 'Ratings 1-2 (Action Required)'}
            icon={<AlertTriangle className="w-5 h-5 text-red-600" />}
            onViewDetails={handleViewFeedback}
          />
        </TabsContent>

        <TabsContent value="centers" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center space-x-2">
                  <Building2 className="w-5 h-5 text-primary" />
                  <span>{t('asskCenters')}</span>
                </CardTitle>
                
                <div className="flex items-center space-x-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-32">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t('allCenters')}
                      </SelectItem>
                      <SelectItem value="active">
                        {t('active')}
                      </SelectItem>
                      <SelectItem value="inactive">
                        {t('inactive')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-4">
                {centerPerformance.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {locale === 'mr' ? 'कोणतीही केंद्रे आढळली नाहीत' : 'No centers found'}
                  </p>
                ) : centerPerformance.map((center, i) => {
                  const name = String(center.center_name ?? '—');
                  const kiosk = String(center.kiosk_id ?? '');
                  const village = String(center.village_name ?? '');
                  const count = Number(center.feedback_count ?? 0);
                  const rating = Number(center.avg_rating ?? 0);
                  const resolved = Number(center.resolved_count ?? 0);
                  const poor = Number(center.poor_ratings ?? 0);
                  return (
                    <div key={kiosk || i} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h3 className="font-semibold text-gray-900">{name}</h3>
                          <p className="text-sm text-gray-600">{'ID:'} {kiosk}{village ? ` • ${village}` : ''}</p>
                        </div>
                        <Button variant="outline" size="sm">
                          <Eye className="w-3 h-3 mr-1" />
                          {t('details')}
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <span className="flex items-center text-blue-600">
                          <MessageSquare className="w-3 h-3 mr-1" />{count} {t('totalFeedback')}
                        </span>
                        <span className="flex items-center text-green-600">
                          <CheckCircle className="w-3 h-3 mr-1" />{resolved} {locale === 'mr' ? 'निराकरण' : 'resolved'}
                        </span>
                        <span className="flex items-center text-yellow-600">
                          <Award className="w-3 h-3 mr-1" />{rating ? rating.toFixed(1) : '—'}/5 {t('rating')}
                        </span>
                        <span className="flex items-center text-red-600">
                          <AlertTriangle className="w-3 h-3 mr-1" />{poor} (1-2★)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="escalations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-warning" />
                <span>{t('escalatedIssues')}</span>
              </CardTitle>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-4">
                {escalatedIssues.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {locale === 'mr' ? 'कोणतीही एस्केलेटेड प्रकरणे नाहीत' : 'No escalated issues'}
                  </p>
                ) : escalatedIssues.map((issue, i) => {
                  const fid = String(issue.feedback_id ?? i);
                  const center = String(issue.center_name ?? '');
                  const reason = String(issue.reason ?? '');
                  const level = Number(issue.escalation_level ?? 0);
                  return (
                    <div key={fid} className="border border-orange-200 rounded-lg p-4 bg-orange-50">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-gray-900">{fid}</h3>
                            <StatusBadge status={getStatusVariant('escalated')} label={`L${level}`} />
                          </div>
                          {reason && <p className="text-sm text-gray-600 mb-1">{reason}</p>}
                          <p className="text-xs text-gray-500">{t('center')} {center}</p>
                        </div>
                        <Button size="sm">
                          <Zap className="w-3 h-3 mr-1" />
                          {t('takeAction')}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Key Performance Indicators */}
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle>{t('kpi')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">3.2</div>
                    <div className="text-sm text-blue-700">
                      {t('avgResolutionTime')}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">94%</div>
                    <div className="text-sm text-green-700">
                      {t('slaCompliance')}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <div className="text-2xl font-bold text-purple-600">4.1</div>
                    <div className="text-sm text-purple-700">
                      {t('averageRating')}
                    </div>
                  </div>
                  <div className="text-center p-4 bg-orange-50 rounded-lg">
                    <div className="text-2xl font-bold text-orange-600">87%</div>
                    <div className="text-sm text-orange-700">
                      {t('centerAvailability')}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}