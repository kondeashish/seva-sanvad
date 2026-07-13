'use client';

import React, { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { 
  Map, 
  Building2, 
  Users, 
  MessageSquare, 
  AlertTriangle, 
  TrendingUp,
  FileText,
  CheckCircle,
  Clock,
  Award,
  Filter,
  Eye,
  BarChart3,
  Target,
  Settings,
  Download,
  Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from 'react-query';
import { toast } from 'sonner';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { escalationService } from '@/services/data-service';
import { timeSeriesToLineChart } from '@/lib/chart-utils';
import { DashboardLayout } from './dashboard-layout';
import { FeedbackManagementSection, MOCK_FEEDBACK_ROWS } from './shared';
import { StatsCard, DashboardGrid, BarChart, DoughnutChart, LineChart, chartColors, ChartContainer } from '@/components/ui/charts';
import { SkeletonStatCard } from '@/components/ui/skeletons';
import { useTranslations, useLocale } from 'next-intl';
import { useAuth } from '@/contexts/auth-context';
import { useAnalytics } from '@/contexts/analytics-context';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { formatDateTime, cn } from '@/lib/utils';

// Mock data for SDO dashboard
const mockSDOStats = {
  totalTalukas: 4,
  totalCenters: 28,
  activeCenters: 26,
  totalFeedback: 4875,
  escalatedIssues: 23,
  avgResolutionTime: '2.8 days',
  citizenSatisfaction: 4.2,
  monthlyGrowth: 12,
};

const mockTalukaPerformance = [
  {
    id: 'TAL001',
    name: 'Pune City',
    nameMarathi: 'पुणे शहर',
    tahsildar: 'श्री राजेश पाटील',
    tahsildar_en: 'Shri Rajesh Patil',
    centers: 8,
    activeCenters: 8,
    feedback: { total: 1245, resolved: 1156, pending: 89 },
    rating: 4.3,
    performance: 'excellent',
    lastUpdated: '2024-01-15T14:30:00Z',
  },
  {
    id: 'TAL002',
    name: 'Baramati',
    nameMarathi: 'बारामती',
    tahsildar: 'श्रीमती सुनीता देशमुख',
    tahsildar_en: 'Smt. Sunita Deshmukh',
    centers: 7,
    activeCenters: 6,
    feedback: { total: 892, resolved: 810, pending: 82 },
    rating: 4.1,
    performance: 'good',
    lastUpdated: '2024-01-15T13:15:00Z',
  },
  {
    id: 'TAL003',
    name: 'Maval',
    nameMarathi: 'मावळ',
    tahsildar: 'श्री अमित कुमार',
    tahsildar_en: 'Shri Amit Kumar',
    centers: 6,
    activeCenters: 6,
    feedback: { total: 678, resolved: 589, pending: 89 },
    rating: 4.0,
    performance: 'good',
    lastUpdated: '2024-01-15T12:45:00Z',
  },
  {
    id: 'TAL004',
    name: 'Khed',
    nameMarathi: 'खेड',
    tahsildar: 'श्री विकास शर्मा',
    tahsildar_en: 'Shri Vikas Sharma',
    centers: 7,
    activeCenters: 6,
    feedback: { total: 567, resolved: 498, pending: 69 },
    rating: 3.9,
    performance: 'needs_improvement',
    lastUpdated: '2024-01-15T11:30:00Z',
  },
];

const mockRegionalDistribution = {
  labels: ['Pune City', 'Baramati', 'Maval', 'Khed'],
  datasets: [
    {
      label: 'Total Feedback',
      data: [1245, 892, 678, 567],
      backgroundColor: chartColors.chart.slice(0, 4),
    },
  ],
};

const mockPerformanceTrend = {
  labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
  datasets: [
    {
      label: 'Citizen Satisfaction',
      data: [3.8, 3.9, 4.0, 4.1, 4.2, 4.2],
      borderColor: chartColors.success,
      backgroundColor: chartColors.success + '20',
      fill: true,
      tension: 0.4,
    },
    {
      label: 'Resolution Rate',
      data: [85, 87, 89, 91, 93, 94],
      borderColor: chartColors.primary,
      backgroundColor: chartColors.primary + '20',
      fill: true,
      tension: 0.4,
    },
  ],
};

const mockServiceDistribution = {
  labels: ['Birth Certificate', 'Income Certificate', 'Domicile Certificate', 'Caste Certificate', 'Other'],
  datasets: [
    {
      data: [1245, 987, 756, 543, 344],
      backgroundColor: chartColors.chart.slice(0, 5),
    },
  ],
};

/** Live SDO view: cases the Tahsildar has not actioned within SLA, with a Remind action. */
function OverdueCasesSection() {
  const locale = useLocale() as AppLocale;
  const tShared = useTranslations('dashboard.shared');
  const [remindingId, setRemindingId] = useState<string | null>(null);

  const { data: rows = [], isLoading, refetch } = useQuery(
    ['sdo-overdue'],
    async () => {
      const res = await escalationService.getOverdue();
      if (!res.success) throw new Error('Failed to load overdue cases');
      return (res.data as Record<string, unknown>[]) ?? [];
    }
  );

  const handleRemind = async (feedbackUuid: string) => {
    setRemindingId(feedbackUuid);
    try {
      const res = await escalationService.remind(feedbackUuid);
      if (res.success) toast.success(locale === 'mr' ? 'तहसीलदारांना स्मरणपत्र पाठवले' : 'Reminder sent to Tahsildar');
      else toast.error(locale === 'mr' ? 'स्मरणपत्र पाठवता आले नाही' : 'Failed to send reminder');
    } finally {
      setRemindingId(null);
      void refetch();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <AlertTriangle className="w-5 h-5 text-red-500" />
          <span>{locale === 'mr' ? 'कार्यवाही प्रलंबित (मुदतबाह्य) प्रकरणे' : 'Overdue Cases (Action Pending)'}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{tShared('loading')}</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {locale === 'mr' ? 'कोणतीही मुदतबाह्य प्रकरणे नाहीत' : 'No overdue cases — all caught up.'}
          </p>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => {
              const id = String(row.id);
              const fid = String(row.feedback_id ?? id);
              const aging = Number(row.aging_days ?? 0);
              return (
                <div key={id} className="border-l-4 border-red-500 bg-red-50 rounded-lg p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">{fid}</h3>
                        <Badge variant="destructive">{tShared('rating')}: {String(row.rating ?? '—')}</Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600">
                        <span>{tShared('kioskId')}: {String(row.kiosk_id ?? '—')}</span>
                        <span>{tShared('vleLabel')}: {String(row.vle_name ?? '—')}</span>
                        <span className="flex items-center"><Clock className="w-3 h-3 mr-1" />{aging} {tShared('agingDays')}</span>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => handleRemind(id)} disabled={remindingId === id}>
                      <Zap className="w-3 h-3 mr-1" />
                      {locale === 'mr' ? 'स्मरणपत्र' : 'Remind'}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SDODashboard() {
  const { user } = useAuth();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.sdo');
  const tStatus = useTranslations('status');
  const tFiles = useTranslations('files');
  const { trackUserInteraction } = useAnalytics();
  const { data: dashboardData, isLoading: dashLoading } = useDashboardData();
  const sdoStats = (dashboardData?.stats ?? mockSDOStats) as Record<string, number | string>;
  const performanceTrend = timeSeriesToLineChart(
    dashboardData?.performance_trends as Array<{ date: string; value: number; label?: string }> | undefined,
    t('performanceTrends')
  );
  
  const [talukaFilter, setTalukaFilter] = useState('all');
  const [performanceFilter, setPerformanceFilter] = useState('all');

  const getPerformanceBadge = (performance: string) => {
    const performanceConfig = {
      excellent: { 
        variant: 'success' as const,
        color: 'bg-green-100 text-green-800 border-green-200'
      },
      good: { 
        variant: 'secondary' as const,
        color: 'bg-blue-100 text-blue-800 border-blue-200'
      },
      needs_improvement: { 
        variant: 'warning' as const,
        color: 'bg-yellow-100 text-yellow-800 border-yellow-200'
      },
    };

    const config = performanceConfig[performance as keyof typeof performanceConfig];
    return config ? (
      <div className={cn('px-2 py-1 rounded-full text-xs font-medium border', config.color)}>
        {tStatus(performance as 'excellent' | 'good' | 'needs_improvement')}
      </div>
    ) : null;
  };

  return (
    <DashboardLayout
      title={t('title', { district: (user as { district?: string } | null)?.district || t('titleFallbackDistrict') })}
      subtitle={t('subtitle')}
      actions={
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            {t('actions.annualReport')}
          </Button>
          <Button variant="outline">
            <Settings className="w-4 h-4 mr-2" />
            {t('actions.configuration')}
          </Button>
          <Button>
            <BarChart3 className="w-4 h-4 mr-2" />
            {t('actions.performanceAnalytics')}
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
          title={t('stats.totalTalukas')}
          value={sdoStats.total_talukas ?? sdoStats.totalTalukas ?? 0}
          icon={<Map className="w-6 h-6 text-primary" />}
        />
        
        <StatsCard
          title={t('stats.activeCenters')}
          value={`${sdoStats.active_centers ?? sdoStats.activeCenters ?? 0}/${sdoStats.total_centers ?? sdoStats.totalCenters ?? 0}`}
          change={{ value: 5, type: 'increase', period: t('periods.thisMonth') }}
          icon={<Building2 className="w-6 h-6 text-success" />}
        />
        
        <StatsCard
          title={t('stats.totalFeedback')}
          value={Number(sdoStats.total_feedback ?? sdoStats.totalFeedback ?? 0).toLocaleString()}
          change={{ value: mockSDOStats.monthlyGrowth, type: 'increase', period: t('periods.thisMonth') }}
          icon={<MessageSquare className="w-6 h-6 text-info" />}
        />
        
        <StatsCard
          title={t('stats.citizenSatisfaction')}
          value={sdoStats.citizen_satisfaction ?? sdoStats.citizenSatisfaction ?? 0}
          change={{ value: 3, type: 'increase', period: t('periods.thisMonth') }}
          icon={<Award className="w-6 h-6 text-secondary" />}
        />
      </DashboardGrid>
      )}

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <TabsTrigger value="overview">
            {t('tabs.overview')}
          </TabsTrigger>
          <TabsTrigger value="feedback">
            {t('tabs.feedback')}
          </TabsTrigger>
          <TabsTrigger value="talukas">
            {t('tabs.talukas')}
          </TabsTrigger>
          <TabsTrigger value="critical">
            {t('tabs.critical')}
          </TabsTrigger>
          <TabsTrigger value="analytics">
            {t('tabs.analytics')}
          </TabsTrigger>
          <TabsTrigger value="reports">
            {t('tabs.reports')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {/* Regional Distribution */}
            <ChartContainer title={t('charts.regionalDistribution')}>
              <BarChart data={mockRegionalDistribution} height={250} />
            </ChartContainer>

            {/* Service Distribution */}
            <ChartContainer title={t('charts.serviceDistribution')}>
              <DoughnutChart data={mockServiceDistribution} height={250} />
            </ChartContainer>

            {/* Performance Trend */}
            <ChartContainer 
              title={t('charts.performanceTrend')}
              className="xl:col-span-1"
            >
              <LineChart data={performanceTrend.labels.length ? performanceTrend : mockPerformanceTrend} height={250} />
            </ChartContainer>
          </div>

          {/* Key Metrics Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-primary" />
                <span>{t('metrics.keySummary')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border">
                  <div className="text-2xl font-bold text-blue-600">{mockSDOStats.avgResolutionTime}</div>
                  <div className="text-sm text-blue-700">
                    {t('metrics.avgResolutionTime')}
                  </div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border">
                  <div className="text-2xl font-bold text-green-600">93%</div>
                  <div className="text-sm text-green-700">
                    {t('metrics.resolutionRate')}
                  </div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-lg border">
                  <div className="text-2xl font-bold text-orange-600">{mockSDOStats.escalatedIssues}</div>
                  <div className="text-sm text-orange-700">
                    {t('metrics.escalatedIssues')}
                  </div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border">
                  <div className="text-2xl font-bold text-purple-600">96%</div>
                  <div className="text-sm text-purple-700">
                    {t('metrics.centerUptime')}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback" className="space-y-6">
          <FeedbackManagementSection useLiveData
            title={t('tabs.feedback')}
            icon={<MessageSquare className="w-5 h-5 text-primary" />}
          />
        </TabsContent>

        <TabsContent value="talukas" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center space-x-2">
                  <Map className="w-5 h-5 text-primary" />
                  <span>{t('talukas.performance')}</span>
                </CardTitle>
                
                <div className="flex items-center space-x-2">
                  <Select value={performanceFilter} onValueChange={setPerformanceFilter}>
                    <SelectTrigger className="w-40">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t('performance.all')}
                      </SelectItem>
                      <SelectItem value="excellent">
                        {tStatus('excellent')}
                      </SelectItem>
                      <SelectItem value="good">
                        {tStatus('good')}
                      </SelectItem>
                      <SelectItem value="needs_improvement">
                        {tStatus('needs_improvement')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-6">
                {mockTalukaPerformance.map((taluka) => (
                  <div
                    key={taluka.id}
                    className="border rounded-lg p-6 hover:shadow-md transition-shadow bg-white"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {pickLocalized(locale, taluka.name, taluka.nameMarathi)}
                          </h3>
                          {getPerformanceBadge(taluka.performance)}
                        </div>
                        <p className="text-sm text-gray-600 mb-3">
                          {t('talukas.tahsildar')} {pickLocalized(locale, taluka.tahsildar_en, taluka.tahsildar)}
                        </p>
                        
                        <div className="grid md:grid-cols-4 gap-4">
                          <div className="text-center p-3 bg-blue-50 rounded-lg">
                            <div className="text-lg font-bold text-blue-600">{taluka.activeCenters}/{taluka.centers}</div>
                            <div className="text-xs text-blue-700">
                              {t('talukas.activeCenters')}
                            </div>
                          </div>
                          <div className="text-center p-3 bg-green-50 rounded-lg">
                            <div className="text-lg font-bold text-green-600">{taluka.feedback.total}</div>
                            <div className="text-xs text-green-700">
                              {t('talukas.totalFeedback')}
                            </div>
                          </div>
                          <div className="text-center p-3 bg-yellow-50 rounded-lg">
                            <div className="text-lg font-bold text-yellow-600">{taluka.feedback.resolved}</div>
                            <div className="text-xs text-yellow-700">
                              {t('talukas.resolved')}
                            </div>
                          </div>
                          <div className="text-center p-3 bg-purple-50 rounded-lg">
                            <div className="text-lg font-bold text-purple-600">{taluka.rating}/5</div>
                            <div className="text-xs text-purple-700">
                              {t('talukas.rating')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-4 border-t">
                      <div className="text-xs text-gray-500">
                        {t('labels.lastUpdated')} {formatDateTime(taluka.lastUpdated)}
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm">
                          <Eye className="w-3 h-3 mr-1" />
                          {t('talukas.viewDetails')}
                        </Button>
                        <Button variant="outline" size="sm">
                          <BarChart3 className="w-3 h-3 mr-1" />
                          {t('talukas.reports')}
                        </Button>
                        <Button size="sm">
                          <Settings className="w-3 h-3 mr-1" />
                          {t('talukas.manage')}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="critical" className="space-y-6">
          <OverdueCasesSection />
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Comparative Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.comparativeAnalysis')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.bestPerformingTaluka')}
                  </span>
                  <span className="font-semibold text-green-600">Pune City (4.3/5)</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.needsImprovement')}
                  </span>
                  <span className="font-semibold text-yellow-600">Khed (3.9/5)</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.avgResponseTime')}
                  </span>
                  <span className="font-semibold">{mockSDOStats.avgResolutionTime}</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.overallCenterAvailability')}
                  </span>
                  <span className="font-semibold text-green-600">96%</span>
                </div>
              </CardContent>
            </Card>

            {/* Resource Utilization */}
            <Card>
              <CardHeader>
                <CardTitle>{t('analytics.resourceUtilization')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.staffAvailability')}
                  </span>
                  <span className="font-semibold text-green-600">94%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.equipmentOperational')}
                  </span>
                  <span className="font-semibold text-green-600">97%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.budgetUtilization')}
                  </span>
                  <span className="font-semibold text-blue-600">87%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">
                    {t('analytics.trainingCompliance')}
                  </span>
                  <span className="font-semibold text-green-600">92%</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="reports" className="space-y-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Monthly Report */}
            <Card className="border-2 border-dashed border-blue-200 hover:border-blue-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <FileText className="w-8 h-8 text-blue-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('reportsSection.monthlyReport')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('reportsSection.monthlyReportDescription')}
                </p>
                <Button variant="outline" className="w-full">
                  <Download className="w-3 h-3 mr-1" />
                  {tFiles('download')}
                </Button>
              </CardContent>
            </Card>

            {/* Quarterly Analysis */}
            <Card className="border-2 border-dashed border-green-200 hover:border-green-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <BarChart3 className="w-8 h-8 text-green-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('reportsSection.quarterlyAnalysis')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('reportsSection.quarterlyAnalysisDescription')}
                </p>
                <Button variant="outline" className="w-full">
                  <Download className="w-3 h-3 mr-1" />
                  {tFiles('download')}
                </Button>
              </CardContent>
            </Card>

            {/* Annual Summary */}
            <Card className="border-2 border-dashed border-purple-200 hover:border-purple-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <Award className="w-8 h-8 text-purple-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('reportsSection.annualSummary')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('reportsSection.annualSummaryDescription')}
                </p>
                <Button variant="outline" className="w-full">
                  <Download className="w-3 h-3 mr-1" />
                  {tFiles('download')}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}