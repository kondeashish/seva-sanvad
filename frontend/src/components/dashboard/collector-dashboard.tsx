'use client';

import React, { useMemo, useState } from 'react';
import { 
  MapPin, 
  Building2, 
  MessageSquare, 
  AlertTriangle, 
  CheckCircle,
  Clock,
  Award,
  Filter,
  Eye,
  BarChart3,
  Target,
  Settings,
  Download,
  Zap,
  Calendar,
  Shield,
  Globe,
  Phone
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { timeSeriesToLineChart } from '@/lib/chart-utils';
import { DashboardLayout } from './dashboard-layout';
import { FeedbackManagementSection, MOCK_FEEDBACK_ROWS } from './shared';
import { StatsCard, DashboardGrid, BarChart, DoughnutChart, LineChart, chartColors, ChartContainer } from '@/components/ui/charts';
import { SkeletonStatCard } from '@/components/ui/skeletons';
import { useAuth } from '@/contexts/auth-context';
import { useAnalytics } from '@/contexts/analytics-context';
import { formatDateTime, cn } from '@/lib/utils';

interface CollectorDashboardProps {
  role: 'COLLECTOR' | 'DY_COLLECTOR';
}

const mockCollectorStats = {
  totalDistricts: 1,
  totalSubDivisions: 12,
  totalTalukas: 45,
  totalCenters: 128,
  activeCenters: 124,
  totalFeedback: 18750,
  escalatedIssues: 47,
  criticalIssues: 8,
  avgResolutionTime: '2.1 days',
  citizenSatisfaction: 4.3,
  monthlyGrowth: 15,
  budgetUtilization: 87,
};

const mockSubDivisionPerformance = [
  {
    id: 'SUB001',
    divisionKey: 'pune',
    sdoKey: 'anilDeshmukh',
    talukas: 8,
    centers: 28,
    activeCenters: 26,
    feedback: { total: 4875, resolved: 4650, pending: 225 },
    rating: 4.4,
    performance: 'excellent',
    budgetUtilization: 92,
    lastUpdated: '2024-01-15T14:30:00Z',
  },
  {
    id: 'SUB002',
    divisionKey: 'nashik',
    sdoKey: 'priyaSharma',
    talukas: 6,
    centers: 22,
    activeCenters: 21,
    feedback: { total: 3245, resolved: 3089, pending: 156 },
    rating: 4.2,
    performance: 'good',
    budgetUtilization: 88,
    lastUpdated: '2024-01-15T13:15:00Z',
  },
  {
    id: 'SUB003',
    divisionKey: 'ahmednagar',
    sdoKey: 'rahulPatil',
    talukas: 7,
    centers: 25,
    activeCenters: 24,
    feedback: { total: 2890, resolved: 2678, pending: 212 },
    rating: 4.0,
    performance: 'good',
    budgetUtilization: 84,
    lastUpdated: '2024-01-15T12:45:00Z',
  },
];

const mockDistrictIssues = [
  {
    id: 'DIST001',
    issueKey: 'infrastructure',
    severity: 'high',
    affectedCenters: 12,
    divisionKey: 'nashik',
    budget: '₹25 Lakhs',
    timeline: '3 months',
    assignedTo: 'PWD Department',
    status: 'approved',
    created_at: '2024-01-10T08:30:00Z',
    priority: 'critical',
  },
  {
    id: 'DIST002',
    issueKey: 'training',
    severity: 'medium',
    affectedCenters: 45,
    divisionKey: 'all',
    budget: '₹15 Lakhs',
    timeline: '2 months',
    assignedTo: 'Training Department',
    status: 'in_progress',
    created_at: '2024-01-08T10:15:00Z',
    priority: 'high',
  },
];

const performanceColors = {
  excellent: 'bg-green-100 text-green-800 border-green-200',
  good: 'bg-blue-100 text-blue-800 border-blue-200',
  needs_improvement: 'bg-yellow-100 text-yellow-800 border-yellow-200',
} as const;

type PerformanceLevel = keyof typeof performanceColors;
type StatusLevel = 'approved' | 'in_progress' | 'pending' | 'completed';
type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';

export function CollectorDashboard({ role }: CollectorDashboardProps) {
  const { user } = useAuth();
  const t = useTranslations('dashboard.collector');
  const tCommon = useTranslations('common');
  const tRoles = useTranslations('roles');
  const tStatus = useTranslations('status');
  const tFiles = useTranslations('files');
  const { trackUserInteraction } = useAnalytics();
  const { data: dashboardData, isLoading: dashLoading } = useDashboardData();
  const collectorStats = (dashboardData?.stats ?? mockCollectorStats) as Record<string, number | string>;
  const districtTrends = timeSeriesToLineChart(
    dashboardData?.district_trends as Array<{ date: string; value: number; label?: string }> | undefined,
    t('stats.totalFeedback')
  );
  
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [performanceFilter, setPerformanceFilter] = useState('all');
  const [timeRange, setTimeRange] = useState('monthly');

  const isCollector = role === 'COLLECTOR';
  const roleTitle = tRoles(isCollector ? 'COLLECTOR' : 'DY_COLLECTOR');

  const mockDistrictOverview = useMemo(
    () => ({
      labels: [
        t('mock.divisions.pune'),
        t('mock.divisions.nashik'),
        t('mock.divisions.ahmednagar'),
        t('mock.divisions.other'),
      ],
      datasets: [
        {
          label: t('charts.feedbackVolume'),
          data: [4875, 3245, 2890, 1740],
          backgroundColor: chartColors.chart.slice(0, 4),
        },
      ],
    }),
    [t]
  );

  const mockDistrictTrends = useMemo(
    () => ({
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      datasets: [
        {
          label: t('charts.citizenSatisfaction'),
          data: [4.0, 4.1, 4.2, 4.3],
          borderColor: chartColors.success,
          backgroundColor: chartColors.success + '20',
          fill: true,
          tension: 0.4,
        },
        {
          label: t('charts.resolutionEfficiency'),
          data: [85, 88, 91, 94],
          borderColor: chartColors.primary,
          backgroundColor: chartColors.primary + '20',
          fill: true,
          tension: 0.4,
        },
        {
          label: t('charts.centerUtilization'),
          data: [78, 82, 87, 92],
          borderColor: chartColors.warning,
          backgroundColor: chartColors.warning + '20',
          fill: true,
          tension: 0.4,
        },
      ],
    }),
    [t]
  );

  const mockServiceAnalysis = useMemo(
    () => ({
      labels: [
        t('mock.services.birthCert'),
        t('mock.services.incomeCert'),
        t('mock.services.domicileCert'),
        t('mock.services.casteCert'),
        t('mock.services.propertyReg'),
        t('mock.services.others'),
      ],
      datasets: [
        {
          data: [4200, 3650, 2890, 2340, 1970, 3700],
          backgroundColor: chartColors.chart,
        },
      ],
    }),
    [t]
  );

  const getPerformanceBadge = (performance: string) => {
    const color = performanceColors[performance as PerformanceLevel];
    if (!color) return null;

    return (
      <div className={cn('px-2 py-1 rounded-full text-xs font-medium border', color)}>
        {tStatus(performance as PerformanceLevel)}
      </div>
    );
  };

  const getSeverityBadge = (severity: string) => {
    const severityConfig: Record<SeverityLevel, { variant: 'destructive' | 'warning' | 'secondary' }> = {
      critical: { variant: 'destructive' },
      high: { variant: 'destructive' },
      medium: { variant: 'warning' },
      low: { variant: 'secondary' },
    };

    const config = severityConfig[severity as SeverityLevel];
    return config ? (
      <Badge variant={config.variant}>
        {tStatus(severity as SeverityLevel)}
      </Badge>
    ) : null;
  };

  const getStatusBadge = (status: string) => (
    <StatusBadge
      status={getStatusVariant(status)}
      label={tStatus(status as StatusLevel)}
    />
  );

  return (
    <DashboardLayout
      title={t('title', {
        role: roleTitle,
        district: (user as { district?: string } | null)?.district || t('defaultDistrict'),
      })}
      subtitle={t('subtitle')}
      actions={
        <div className="flex items-center space-x-2">
          <Button variant="outline">
            <Calendar className="w-4 h-4 mr-2" />
            {t('scheduleMeeting')}
          </Button>
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            {t('districtReport')}
          </Button>
          <Button>
            <Shield className="w-4 h-4 mr-2" />
            {t('policyManagement')}
          </Button>
        </div>
      }
    >
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {t('executiveSummary')}
          </h2>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="weekly">{t('timeRange.weekly')}</SelectItem>
              <SelectItem value="monthly">{t('timeRange.monthly')}</SelectItem>
              <SelectItem value="quarterly">{t('timeRange.quarterly')}</SelectItem>
              <SelectItem value="yearly">{t('timeRange.yearly')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        {dashLoading ? (
          <DashboardGrid>
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonStatCard key={i} />
            ))}
          </DashboardGrid>
        ) : (
        <DashboardGrid>
          <StatsCard
            title={t('stats.activeCenters')}
            value={`${collectorStats.active_centers ?? collectorStats.activeCenters ?? 0}/${collectorStats.total_centers ?? collectorStats.totalCenters ?? 0}`}
            change={{ value: 3, type: 'increase', period: t('stats.thisMonth') }}
            icon={<Building2 className="w-6 h-6 text-primary" />}
          />
          
          <StatsCard
            title={t('stats.totalFeedback')}
            value={Number(collectorStats.total_feedback ?? collectorStats.totalFeedback ?? 0).toLocaleString()}
            change={{ value: mockCollectorStats.monthlyGrowth, type: 'increase', period: t('stats.thisMonth') }}
            icon={<MessageSquare className="w-6 h-6 text-success" />}
          />
          
          <StatsCard
            title={t('stats.criticalIssues')}
            value={collectorStats.critical_issues ?? collectorStats.criticalIssues ?? 0}
            icon={<AlertTriangle className="w-6 h-6 text-destructive" />}
          />
          
          <StatsCard
            title={t('stats.citizenSatisfaction')}
            value={collectorStats.citizen_satisfaction ?? collectorStats.citizenSatisfaction ?? 0}
            change={{ value: 5, type: 'increase', period: t('stats.thisMonth') }}
            icon={<Award className="w-6 h-6 text-secondary" />}
          />
        </DashboardGrid>
        )}
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
          <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
          <TabsTrigger value="feedback">{t('tabs.feedback')}</TabsTrigger>
          <TabsTrigger value="divisions">{t('tabs.divisions')}</TabsTrigger>
          <TabsTrigger value="issues">{t('tabs.issues')}</TabsTrigger>
          <TabsTrigger value="analytics">{t('tabs.analytics')}</TabsTrigger>
          <TabsTrigger value="policy">{t('tabs.policy')}</TabsTrigger>
          <TabsTrigger value="reports">{t('tabs.reports')}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid lg:grid-cols-2 xl:grid-cols-3 gap-6">
            <ChartContainer 
              title={t('charts.districtFeedbackDistribution')}
              className="xl:col-span-2"
            >
              <BarChart data={mockDistrictOverview} height={250} />
            </ChartContainer>

            <ChartContainer title={t('charts.serviceAnalysis')}>
              <DoughnutChart 
                data={mockServiceAnalysis} 
                height={250}
                centerText={mockCollectorStats.totalFeedback.toLocaleString()}
              />
            </ChartContainer>
          </div>

          <ChartContainer title={t('charts.performanceTrends')}>
            <LineChart data={districtTrends.labels.length ? districtTrends : mockDistrictTrends} height={300} />
          </ChartContainer>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-primary" />
                <span>{t('kpi.title')}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="text-center p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border">
                  <div className="text-2xl font-bold text-blue-600">{mockCollectorStats.avgResolutionTime}</div>
                  <div className="text-sm text-blue-700">{t('kpi.avgResolutionTime')}</div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border">
                  <div className="text-2xl font-bold text-green-600">96%</div>
                  <div className="text-sm text-green-700">{t('kpi.centerUptime')}</div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-lg border">
                  <div className="text-2xl font-bold text-orange-600">{mockCollectorStats.budgetUtilization}%</div>
                  <div className="text-sm text-orange-700">{t('kpi.budgetUtilization')}</div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg border">
                  <div className="text-2xl font-bold text-purple-600">94%</div>
                  <div className="text-sm text-purple-700">{t('kpi.slaCompliance')}</div>
                </div>
                <div className="text-center p-4 bg-gradient-to-r from-red-50 to-rose-50 rounded-lg border">
                  <div className="text-2xl font-bold text-red-600">98%</div>
                  <div className="text-sm text-red-700">{t('kpi.dataSecurity')}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback" className="space-y-6">
          <FeedbackManagementSection useLiveData showExtendedFilters
            title={t('tabs.feedback')}
            icon={<MessageSquare className="w-5 h-5 text-primary" />}
          />
        </TabsContent>

        <TabsContent value="divisions" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  <span>{t('subDivisionPerformance')}</span>
                </CardTitle>
                
                <div className="flex items-center space-x-2">
                  <Select value={performanceFilter} onValueChange={setPerformanceFilter}>
                    <SelectTrigger className="w-40">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('allDivisions')}</SelectItem>
                      <SelectItem value="excellent">{tStatus('excellent')}</SelectItem>
                      <SelectItem value="good">{tStatus('good')}</SelectItem>
                      <SelectItem value="needs_improvement">{tStatus('needs_improvement')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-6">
                {mockSubDivisionPerformance.map((division) => (
                  <div
                    key={division.id}
                    className="border rounded-lg p-6 hover:shadow-md transition-shadow bg-white"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {t(`mock.divisions.${division.divisionKey}`)}
                          </h3>
                          {getPerformanceBadge(division.performance)}
                        </div>
                        <p className="text-sm text-gray-600 mb-3">
                          {t('sdoLabel')} {t(`mock.sdo.${division.sdoKey}`)}
                        </p>
                        
                        <div className="grid md:grid-cols-5 gap-4">
                          <div className="text-center p-3 bg-blue-50 rounded-lg">
                            <div className="text-lg font-bold text-blue-600">{division.talukas}</div>
                            <div className="text-xs text-blue-700">{t('talukas')}</div>
                          </div>
                          <div className="text-center p-3 bg-green-50 rounded-lg">
                            <div className="text-lg font-bold text-green-600">{division.activeCenters}/{division.centers}</div>
                            <div className="text-xs text-green-700">{t('stats.activeCenters')}</div>
                          </div>
                          <div className="text-center p-3 bg-yellow-50 rounded-lg">
                            <div className="text-lg font-bold text-yellow-600">{division.feedback.total}</div>
                            <div className="text-xs text-yellow-700">{t('stats.totalFeedback')}</div>
                          </div>
                          <div className="text-center p-3 bg-purple-50 rounded-lg">
                            <div className="text-lg font-bold text-purple-600">{division.rating}/5</div>
                            <div className="text-xs text-purple-700">{t('rating')}</div>
                          </div>
                          <div className="text-center p-3 bg-orange-50 rounded-lg">
                            <div className="text-lg font-bold text-orange-600">{division.budgetUtilization}%</div>
                            <div className="text-xs text-orange-700">{t('budgetUsage')}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-4 border-t">
                      <div className="text-xs text-gray-500">
                        {t('lastUpdated')} {formatDateTime(division.lastUpdated)}
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm">
                          <Eye className="w-3 h-3 mr-1" />
                          {t('viewDetails')}
                        </Button>
                        <Button variant="outline" size="sm">
                          <Phone className="w-3 h-3 mr-1" />
                          {t('contact')}
                        </Button>
                        <Button size="sm">
                          <Settings className="w-3 h-3 mr-1" />
                          {t('manage')}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issues" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <span>{t('districtLevelIssues')}</span>
              </CardTitle>
            </CardHeader>
            
            <CardContent>
              <div className="space-y-4">
                {mockDistrictIssues.map((issue) => (
                  <div
                    key={issue.id}
                    className="border-l-4 border-red-500 bg-gradient-to-r from-red-50 to-orange-50 rounded-lg p-6"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900">
                            {t(`mock.issues.${issue.issueKey}.title`)}
                          </h3>
                          {getSeverityBadge(issue.severity)}
                          {getStatusBadge(issue.status)}
                        </div>
                        <p className="text-sm text-gray-700 mb-4">
                          {t(`mock.issues.${issue.issueKey}.description`)}
                        </p>
                        
                        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="flex items-center space-x-2 text-sm">
                            <Building2 className="w-4 h-4 text-blue-600" />
                            <span>
                              {issue.affectedCenters} {t('centersAffected')}
                            </span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <MapPin className="w-4 h-4 text-green-600" />
                            <span>{t(`mock.divisions.${issue.divisionKey}`)}</span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <Target className="w-4 h-4 text-purple-600" />
                            <span>{t('budgetLabel')} {issue.budget}</span>
                          </div>
                          <div className="flex items-center space-x-2 text-sm">
                            <Clock className="w-4 h-4 text-orange-600" />
                            <span>{t('timelineLabel')} {issue.timeline}</span>
                          </div>
                        </div>
                        
                        <div className="mt-3 text-sm text-gray-600">
                          {t('assignedTo')} {issue.assignedTo}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-4 border-t border-red-200">
                      <div className="text-xs text-gray-500">
                        {t('created')} {formatDateTime(issue.created_at)}
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm">
                          <Eye className="w-3 h-3 mr-1" />
                          {t('viewIssueDetails')}
                        </Button>
                        <Button size="sm" variant="destructive">
                          <Zap className="w-3 h-3 mr-1" />
                          {t('takeAction')}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('resourceAllocation')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('humanResources')}</span>
                  <span className="font-semibold text-green-600">95% Utilized</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('technicalResources')}</span>
                  <span className="font-semibold text-blue-600">92% Operational</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('kpi.budgetUtilization')}</span>
                  <span className="font-semibold text-orange-600">{mockCollectorStats.budgetUtilization}%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('infrastructure')}</span>
                  <span className="font-semibold text-purple-600">89% Ready</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('strategicMetrics')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('digitalTransformation')}</span>
                  <span className="font-semibold text-green-600">93%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('citizenEngagement')}</span>
                  <span className="font-semibold text-blue-600">87%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('serviceQuality')}</span>
                  <span className="font-semibold text-purple-600">91%</span>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">{t('innovationIndex')}</span>
                  <span className="font-semibold text-green-600">85%</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="policy" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="w-5 h-5 text-primary" />
                  <span>{t('policyImplementation')}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-l-4 border-green-500 bg-green-50 p-4 rounded">
                  <h4 className="font-semibold text-green-800 mb-2">
                    {t('digitalServicesPolicy')}
                  </h4>
                  <p className="text-sm text-green-700">
                    {t('digitalServicesPolicyDesc')}
                  </p>
                </div>
                <div className="border-l-4 border-blue-500 bg-blue-50 p-4 rounded">
                  <h4 className="font-semibold text-blue-800 mb-2">
                    {t('citizenServiceStandards')}
                  </h4>
                  <p className="text-sm text-blue-700">
                    {t('citizenServiceStandardsDesc')}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CheckCircle className="w-5 h-5 text-success" />
                  <span>{t('complianceStatus')}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">GIGW 3.0</span>
                  <Badge variant="success">98% Compliant</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">Data Protection Act</span>
                  <Badge variant="success">100% Compliant</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">RTI Compliance</span>
                  <Badge variant="success">96% Compliant</Badge>
                </div>
                <div className="flex justify-between items-center py-2">
                  <span className="text-sm text-gray-600">Accessibility Standards</span>
                  <Badge variant="warning">92% Compliant</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="reports" className="space-y-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <Card className="border-2 border-dashed border-purple-200 hover:border-purple-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <Globe className="w-8 h-8 text-purple-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('executiveDashboard')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('executiveDashboardDesc')}
                </p>
                <Button variant="outline" className="w-full">
                  <Eye className="w-3 h-3 mr-1" />
                  {tCommon('view')}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-blue-200 hover:border-blue-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <BarChart3 className="w-8 h-8 text-blue-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('quarterlyReview')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('quarterlyReviewDesc')}
                </p>
                <Button variant="outline" className="w-full">
                  <Download className="w-3 h-3 mr-1" />
                  {tFiles('download')}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-2 border-dashed border-green-200 hover:border-green-400 transition-colors cursor-pointer">
              <CardContent className="p-6 text-center">
                <Shield className="w-8 h-8 text-green-600 mx-auto mb-3" />
                <h3 className="font-semibold text-gray-900 mb-2">
                  {t('policyImpactReport')}
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  {t('policyImpactReportDesc')}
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
