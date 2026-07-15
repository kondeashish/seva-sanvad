import { Pool, PoolClient } from 'pg';
import { logger } from '../utils/logger';

export interface DashboardStats {
  total_feedback: number;
  pending_feedback: number;
  resolved_feedback: number;
  average_rating: number;
  daily_visitors?: number;
  feedback_today?: number;
  pending_reviews?: number;
  center_rating?: number;
  escalated_issues?: number;
  citizen_satisfaction?: number;
}

export interface ChartData {
  labels: string[];
  datasets: Array<{
    label: string;
    data: number[];
    backgroundColor?: string | string[];
    borderColor?: string;
    borderWidth?: number;
  }>;
}

export interface TimeSeriesData {
  date: string;
  value: number;
  label?: string;
}

export interface PerformanceMetric {
  name: string;
  current: number;
  previous: number;
  change: number;
  changePercent: number;
  trend: 'up' | 'down' | 'stable';
}

export interface DashboardFilter {
  date_range?: {
    start: Date;
    end: Date;
  };
  district_id?: string;
  taluka_id?: string;
  assk_center_id?: string;
  time_period?: 'today' | 'week' | 'month' | 'quarter' | 'year';
}

export class DashboardService {
  private db: Pool;

  constructor(db: Pool) {
    this.db = db;
  }

  /**
   * Get VLE Dashboard Data
   */
  async getVLEDashboard(userId: string, filters: DashboardFilter = {}): Promise<any> {
    const client = await this.db.connect();
    
    try {
      // Get VLE's ASSK center
      const centerResult = await client.query(
        `SELECT u.assk_center_id, ac.name as center_name, ac.kiosk_id
         FROM users u
         JOIN assk_centers ac ON u.assk_center_id = ac.id
         WHERE u.id = $1`,
        [userId]
      );

      if (centerResult.rows.length === 0) {
        throw new Error('ASSK center not found for VLE');
      }

      const asskCenterId = centerResult.rows[0].assk_center_id;

      // Get feedback statistics for this center
      const statsQuery = `
        SELECT 
          COUNT(*) as total_feedback,
          COUNT(CASE WHEN status IN ('submitted', 'acknowledged') THEN 1 END) as pending_reviews,
          COUNT(CASE WHEN submitted_at >= CURRENT_DATE THEN 1 END) as feedback_today,
          ROUND(AVG(rating)::numeric, 2) as center_rating,
          COUNT(DISTINCT DATE(submitted_at)) as active_days,
          COUNT(CASE WHEN submitted_at >= CURRENT_DATE THEN 1 END) as daily_visitors
        FROM feedback 
        WHERE assk_center_id = $1
        ${this.buildDateFilter(filters, 'submitted_at', 1)}
      `;

      const statsResult = await client.query(statsQuery, [asskCenterId]);
      const stats = statsResult.rows[0];

      // Get service distribution
      const serviceQuery = `
        SELECT 
          COALESCE(service_name, 'General Service') as service_name,
          COUNT(*) as count,
          ROUND(AVG(rating)::numeric, 2) as avg_rating
        FROM feedback
        WHERE assk_center_id = $1
          AND service_name IS NOT NULL
        GROUP BY service_name
        ORDER BY count DESC
        LIMIT 10
      `;

      const serviceResult = await client.query(serviceQuery, [asskCenterId]);

      // Get daily trends (last 30 days)
      const dailyTrendsQuery = `
        SELECT 
          DATE(submitted_at) as date,
          COUNT(*) as count,
          ROUND(AVG(rating)::numeric, 2) as avg_rating
        FROM feedback
        WHERE assk_center_id = $1
          AND submitted_at >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY DATE(submitted_at)
        ORDER BY date
      `;

      const dailyTrendsResult = await client.query(dailyTrendsQuery, [asskCenterId]);

      // Get feedback management data
      const managementQuery = `
        SELECT 
          f.feedback_id, f.citizen_name, f.rating, f.status, 
          f.submitted_at, f.priority, f.comments,
          CASE 
            WHEN f.status = 'submitted' AND f.submitted_at < NOW() - INTERVAL '24 hours' 
            THEN true ELSE false 
          END as is_overdue
        FROM feedback f
        WHERE f.assk_center_id = $1
          AND f.status IN ('submitted', 'acknowledged', 'in_progress')
        ORDER BY f.priority DESC, f.submitted_at ASC
        LIMIT 20
      `;

      const managementResult = await client.query(managementQuery, [asskCenterId]);

      return {
        center_info: centerResult.rows[0],
        stats: {
          daily_visitors: parseInt(stats.daily_visitors) || 0,
          feedback_today: parseInt(stats.feedback_today) || 0,
          pending_reviews: parseInt(stats.pending_reviews) || 0,
          center_rating: parseFloat(stats.center_rating) || 0,
          total_feedback: parseInt(stats.total_feedback) || 0
        },
        service_distribution: this.formatChartData(
          serviceResult.rows, 
          'service_name', 
          'count',
          'Service Distribution'
        ),
        daily_trends: this.formatTimeSeriesData(dailyTrendsResult.rows, 'date', 'count'),
        rating_trends: this.formatTimeSeriesData(dailyTrendsResult.rows, 'date', 'avg_rating'),
        feedback_management: managementResult.rows,
        performance_metrics: await this.getVLEPerformanceMetrics(client, asskCenterId, filters)
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get Tahsildar Dashboard Data
   */
  async getTahsildarDashboard(userId: string, filters: DashboardFilter = {}): Promise<any> {
    const client = await this.db.connect();
    
    try {
      // Get Tahsildar's jurisdiction
      const jurisdictionResult = await client.query(
        `SELECT u.taluka_id, t.name as taluka_name, d.name as district_name
         FROM users u
         JOIN talukas t ON u.taluka_id = t.id
         JOIN districts d ON t.district_id = d.id
         WHERE u.id = $1`,
        [userId]
      );

      if (jurisdictionResult.rows.length === 0) {
        throw new Error('Jurisdiction not found for Tahsildar');
      }

      const talukaId = jurisdictionResult.rows[0].taluka_id;

      // Get statistics for all ASSK centers in this taluka
      const statsQuery = `
        SELECT 
          COUNT(DISTINCT ac.id) as total_centers,
          COUNT(f.*) as total_feedback,
          COUNT(CASE WHEN f.status IN ('submitted', 'acknowledged') THEN 1 END) as pending_feedback,
          COUNT(CASE WHEN f.status = 'escalated' THEN 1 END) as escalated_issues,
          ROUND(AVG(f.rating)::numeric, 2) as citizen_satisfaction
        FROM villages v
        LEFT JOIN assk_centers ac ON v.id = ac.village_id AND ac.is_active = true
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE v.taluka_id = $1
      `;

      const statsResult = await client.query(statsQuery, [talukaId]);
      const stats = statsResult.rows[0];

      // Get center performance within taluka
      const centerPerformanceQuery = `
        SELECT 
          ac.name as center_name,
          ac.kiosk_id,
          v.name as village_name,
          COUNT(f.*) as feedback_count,
          ROUND(AVG(f.rating)::numeric, 2) as avg_rating,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count,
          COUNT(CASE WHEN f.rating <= 2 THEN 1 END) as poor_ratings,
          AVG(CASE 
            WHEN f.resolved_at IS NOT NULL AND f.submitted_at IS NOT NULL 
            THEN EXTRACT(EPOCH FROM (f.resolved_at - f.submitted_at))/3600 
          END) as avg_resolution_hours
        FROM villages v
        JOIN assk_centers ac ON v.id = ac.village_id
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE v.taluka_id = $1 AND ac.is_active = true
        GROUP BY ac.id, ac.name, ac.kiosk_id, v.name
        ORDER BY feedback_count DESC, avg_rating DESC
      `;

      const centerPerformanceResult = await client.query(centerPerformanceQuery, [talukaId]);

      // Get escalated issues
      const escalationQuery = `
        SELECT 
          f.feedback_id, f.citizen_name, f.rating, f.priority,
          f.submitted_at, ac.name as center_name,
          eh.escalation_level, eh.reason, eh.created_at as escalated_at
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN escalation_history eh ON f.id = eh.feedback_id
        WHERE v.taluka_id = $1 AND eh.resolved_at IS NULL
        ORDER BY eh.escalation_level DESC, f.priority DESC, eh.created_at DESC
        LIMIT 10
      `;

      const escalationResult = await client.query(escalationQuery, [talukaId]);

      // Get regional performance trends
      const trendsQuery = `
        SELECT 
          DATE_TRUNC('week', f.submitted_at) as week,
          COUNT(*) as feedback_count,
          ROUND(AVG(f.rating)::numeric, 2) as avg_rating,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        WHERE v.taluka_id = $1
          AND f.submitted_at >= CURRENT_DATE - INTERVAL '12 weeks'
        GROUP BY DATE_TRUNC('week', f.submitted_at)
        ORDER BY week
      `;

      const trendsResult = await client.query(trendsQuery, [talukaId]);

      return {
        jurisdiction: jurisdictionResult.rows[0],
        stats: {
          total_centers: parseInt(stats.total_centers) || 0,
          total_feedback: parseInt(stats.total_feedback) || 0,
          pending_feedback: parseInt(stats.pending_feedback) || 0,
          escalated_issues: parseInt(stats.escalated_issues) || 0,
          citizen_satisfaction: parseFloat(stats.citizen_satisfaction) || 0
        },
        center_performance: centerPerformanceResult.rows,
        escalated_issues: escalationResult.rows,
        performance_trends: this.formatTimeSeriesData(trendsResult.rows, 'week', 'feedback_count'),
        satisfaction_trends: this.formatTimeSeriesData(trendsResult.rows, 'week', 'avg_rating'),
        kpis: await this.getTahsildarKPIs(client, talukaId, filters)
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get SDO Dashboard Data
   */
  async getSDODashboard(userId: string, filters: DashboardFilter = {}): Promise<any> {
    const client = await this.db.connect();
    
    try {
      // Get SDO's jurisdiction (district level)
      const jurisdictionResult = await client.query(
        `SELECT u.district_id, d.name as district_name
         FROM users u
         JOIN districts d ON u.district_id = d.id
         WHERE u.id = $1`,
        [userId]
      );

      if (jurisdictionResult.rows.length === 0) {
        throw new Error('Jurisdiction not found for SDO');
      }

      const districtId = jurisdictionResult.rows[0].district_id;

      // Get sub-divisional statistics
      const statsQuery = `
        SELECT 
          COUNT(DISTINCT t.id) as total_talukas,
          COUNT(DISTINCT ac.id) as active_centers,
          COUNT(f.*) as total_feedback,
          ROUND(AVG(f.rating)::numeric, 2) as citizen_satisfaction
        FROM districts d
        JOIN talukas t ON d.id = t.district_id
        LEFT JOIN villages v ON t.id = v.taluka_id
        LEFT JOIN assk_centers ac ON v.id = ac.village_id AND ac.is_active = true
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE d.id = $1
      `;

      const statsResult = await client.query(statsQuery, [districtId]);
      const stats = statsResult.rows[0];

      // Get taluka performance
      const talukaPerformanceQuery = `
        SELECT 
          t.name as taluka_name,
          COUNT(DISTINCT ac.id) as center_count,
          COUNT(f.*) as feedback_count,
          ROUND(AVG(f.rating)::numeric, 2) as avg_rating,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count,
          COUNT(CASE WHEN f.priority = 'urgent' THEN 1 END) as critical_issues
        FROM talukas t
        LEFT JOIN villages v ON t.id = v.taluka_id
        LEFT JOIN assk_centers ac ON v.id = ac.village_id AND ac.is_active = true
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE t.district_id = $1
        GROUP BY t.id, t.name
        ORDER BY feedback_count DESC, avg_rating DESC
      `;

      const talukaPerformanceResult = await client.query(talukaPerformanceQuery, [districtId]);

      // Get critical issues
      const criticalIssuesQuery = `
        SELECT 
          f.feedback_id, f.citizen_name, f.rating, f.priority,
          f.submitted_at, ac.name as center_name, t.name as taluka_name,
          f.status, f.comments
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        WHERE t.district_id = $1 
          AND (f.priority = 'urgent' OR f.rating <= 2)
          AND f.status NOT IN ('resolved', 'closed')
        ORDER BY f.priority DESC, f.submitted_at ASC
        LIMIT 15
      `;

      const criticalIssuesResult = await client.query(criticalIssuesQuery, [districtId]);

      return {
        jurisdiction: jurisdictionResult.rows[0],
        stats: {
          total_talukas: parseInt(stats.total_talukas) || 0,
          active_centers: parseInt(stats.active_centers) || 0,
          total_feedback: parseInt(stats.total_feedback) || 0,
          citizen_satisfaction: parseFloat(stats.citizen_satisfaction) || 0
        },
        taluka_performance: talukaPerformanceResult.rows,
        critical_issues: criticalIssuesResult.rows,
        regional_distribution: await this.getRegionalDistribution(client, districtId, filters),
        analytics: await this.getSDOAnalytics(client, districtId, filters)
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get Collector/Deputy Collector Dashboard Data
   */
  async getCollectorDashboard(userId: string, filters: DashboardFilter = {}): Promise<any> {
    const client = await this.db.connect();
    
    try {
      // Get Collector's jurisdiction (district level)
      const jurisdictionResult = await client.query(
        `SELECT u.district_id, d.name as district_name, u.role
         FROM users u
         JOIN districts d ON u.district_id = d.id
         WHERE u.id = $1`,
        [userId]
      );

      if (jurisdictionResult.rows.length === 0) {
        throw new Error('Jurisdiction not found for Collector');
      }

      const districtId = jurisdictionResult.rows[0].district_id;

      // Get executive summary statistics
      const execStatsQuery = `
        SELECT 
          COUNT(DISTINCT t.id) as total_divisions,
          COUNT(DISTINCT ac.id) as total_centers,
          COUNT(f.*) as total_feedback,
          COUNT(CASE WHEN f.submitted_at >= date_trunc('month', CURRENT_DATE) THEN 1 END) as feedback_this_month,
          ROUND(AVG(f.rating)::numeric, 2) as overall_satisfaction,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_feedback,
          COUNT(CASE WHEN f.priority = 'urgent' AND f.status NOT IN ('resolved', 'closed') THEN 1 END) as urgent_issues
        FROM districts d
        JOIN talukas t ON d.id = t.district_id
        LEFT JOIN villages v ON t.id = v.taluka_id
        LEFT JOIN assk_centers ac ON v.id = ac.village_id AND ac.is_active = true
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE d.id = $1
      `;

      const execStatsResult = await client.query(execStatsQuery, [districtId]);
      const execStats = execStatsResult.rows[0];

      // Get sub-division performance
      const divisionPerformanceQuery = `
        SELECT 
          t.name as division_name,
          COUNT(DISTINCT ac.id) as center_count,
          COUNT(f.*) as feedback_count,
          ROUND(AVG(f.rating)::numeric, 2) as avg_rating,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_count,
          AVG(CASE
            WHEN f.resolved_at IS NOT NULL AND f.submitted_at IS NOT NULL 
            THEN EXTRACT(EPOCH FROM (f.resolved_at - f.submitted_at))/3600 
          END) as avg_resolution_hours,
          COUNT(CASE WHEN f.priority = 'urgent' THEN 1 END) as urgent_count
        FROM talukas t
        LEFT JOIN villages v ON t.id = v.taluka_id
        LEFT JOIN assk_centers ac ON v.id = ac.village_id AND ac.is_active = true
        LEFT JOIN feedback f ON ac.id = f.assk_center_id ${this.buildDateFilter(filters, 'f.submitted_at')}
        WHERE t.district_id = $1
        GROUP BY t.id, t.name
        ORDER BY feedback_count DESC
      `;

      const divisionPerformanceResult = await client.query(divisionPerformanceQuery, [districtId]);

      // Get district-level issues
      const districtIssuesQuery = `
        SELECT 
          f.feedback_id, f.citizen_name, f.rating, f.priority,
          f.submitted_at, f.status, ac.name as center_name, 
          t.name as division_name, f.comments
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        WHERE t.district_id = $1 
          AND f.priority IN ('urgent', 'high')
          AND f.status NOT IN ('resolved', 'closed')
        ORDER BY 
          CASE f.priority 
            WHEN 'urgent' THEN 1 
            WHEN 'high' THEN 2 
            ELSE 3 
          END, 
          f.submitted_at ASC
        LIMIT 20
      `;

      const districtIssuesResult = await client.query(districtIssuesQuery, [districtId]);

      return {
        jurisdiction: jurisdictionResult.rows[0],
        executive_summary: {
          total_divisions: parseInt(execStats.total_divisions) || 0,
          total_centers: parseInt(execStats.total_centers) || 0,
          total_feedback: parseInt(execStats.total_feedback) || 0,
          feedback_this_month: parseInt(execStats.feedback_this_month) || 0,
          overall_satisfaction: parseFloat(execStats.overall_satisfaction) || 0,
          resolved_feedback: parseInt(execStats.resolved_feedback) || 0,
          urgent_issues: parseInt(execStats.urgent_issues) || 0,
          resolution_rate: execStats.total_feedback > 0 ? 
            (parseInt(execStats.resolved_feedback) / parseInt(execStats.total_feedback) * 100).toFixed(1) : '0'
        },
        division_performance: divisionPerformanceResult.rows,
        district_issues: districtIssuesResult.rows,
        strategic_metrics: await this.getStrategicMetrics(client, districtId, filters),
        policy_compliance: await this.getPolicyCompliance(client, districtId, filters)
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get Admin Dashboard Data
   */
  async getAdminDashboard(filters: DashboardFilter = {}): Promise<any> {
    const client = await this.db.connect();
    
    try {
      // System overview statistics
      const systemStatsQuery = `
        SELECT 
          (SELECT COUNT(*) FROM users WHERE is_active = true) as total_users,
          (SELECT COUNT(*) FROM users WHERE is_active = true AND status = 'active') as active_users,
          (SELECT COUNT(*) FROM feedback) as total_feedback,
          (SELECT COUNT(*) FROM assk_centers WHERE is_active = true) as total_centers,
          (SELECT COUNT(*) FROM feedback WHERE submitted_at >= CURRENT_DATE) as feedback_today,
          (SELECT COUNT(*) FROM users WHERE created_at >= date_trunc('month', CURRENT_DATE)) as new_users_this_month
      `;

      const systemStatsResult = await client.query(systemStatsQuery);
      const systemStats = systemStatsResult.rows[0];

      // User growth trends
      const userGrowthQuery = `
        SELECT 
          DATE_TRUNC('month', created_at) as month,
          COUNT(*) as new_users
        FROM users 
        WHERE created_at >= CURRENT_DATE - INTERVAL '12 months'
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY month
      `;

      const userGrowthResult = await client.query(userGrowthQuery);

      // Role distribution
      const roleDistributionQuery = `
        SELECT role, COUNT(*) as count
        FROM users 
        WHERE is_active = true
        GROUP BY role
        ORDER BY count DESC
      `;

      const roleDistributionResult = await client.query(roleDistributionQuery);

      // System health metrics
      const healthQuery = `
        SELECT 
          (SELECT COUNT(*) FROM feedback WHERE status = 'submitted' AND submitted_at < NOW() - INTERVAL '24 hours') as overdue_feedback,
          (SELECT COUNT(*) FROM users WHERE failed_login_attempts >= 3) as security_alerts,
          (SELECT COUNT(*) FROM feedback WHERE rating <= 2 AND status NOT IN ('resolved', 'closed')) as critical_feedback,
          (SELECT ROUND(AVG(rating)::numeric, 2) FROM feedback WHERE submitted_at >= CURRENT_DATE - INTERVAL '30 days') as recent_avg_rating
      `;

      const healthResult = await client.query(healthQuery);
      const health = healthResult.rows[0];

      // User activity
      const activityQuery = `
        SELECT 
          u.id, u.name, u.email, u.role, u.last_login_at, u.login_count,
          COUNT(al.id) as recent_actions
        FROM users u
        LEFT JOIN audit_logs al ON u.id = al.user_id AND al.created_at >= CURRENT_DATE - INTERVAL '7 days'
        WHERE u.is_active = true AND u.status = 'active'
        GROUP BY u.id, u.name, u.email, u.role, u.last_login_at, u.login_count
        ORDER BY u.last_activity_at DESC NULLS LAST
        LIMIT 20
      `;

      const activityResult = await client.query(activityQuery);

      return {
        system_overview: {
          total_users: parseInt(systemStats.total_users) || 0,
          active_users: parseInt(systemStats.active_users) || 0,
          total_feedback: parseInt(systemStats.total_feedback) || 0,
          total_centers: parseInt(systemStats.total_centers) || 0,
          feedback_today: parseInt(systemStats.feedback_today) || 0,
          new_users_this_month: parseInt(systemStats.new_users_this_month) || 0
        },
        user_growth: this.formatTimeSeriesData(userGrowthResult.rows, 'month', 'new_users'),
        role_distribution: this.formatDistributionData(roleDistributionResult.rows, 'role', 'count'),
        system_health: {
          overdue_feedback: parseInt(health.overdue_feedback) || 0,
          security_alerts: parseInt(health.security_alerts) || 0,
          critical_feedback: parseInt(health.critical_feedback) || 0,
          recent_avg_rating: parseFloat(health.recent_avg_rating) || 0,
          uptime: '99.8%', // Mock data
          response_time: '1.2s' // Mock data
        },
        user_activity: activityResult.rows,
        performance_metrics: await this.getSystemPerformanceMetrics(client, filters),
        security_metrics: await this.getSecurityMetrics(client, filters)
      };

    } finally {
      client.release();
    }
  }

  // ========================================
  // PRIVATE HELPER METHODS
  // ========================================

  private buildDateFilter(filters: DashboardFilter, dateField: string, paramOffset = 0): string {
    if (!filters.date_range && !filters.time_period) return '';

    if (filters.date_range) {
      return `AND ${dateField} BETWEEN $${paramOffset + 1} AND $${paramOffset + 2}`;
    }

    switch (filters.time_period) {
      case 'today':
        return `AND ${dateField} >= CURRENT_DATE`;
      case 'week':
        return `AND ${dateField} >= CURRENT_DATE - INTERVAL '7 days'`;
      case 'month':
        return `AND ${dateField} >= CURRENT_DATE - INTERVAL '30 days'`;
      case 'quarter':
        return `AND ${dateField} >= CURRENT_DATE - INTERVAL '90 days'`;
      case 'year':
        return `AND ${dateField} >= CURRENT_DATE - INTERVAL '365 days'`;
      default:
        return '';
    }
  }

  private formatTimeSeriesData(rows: any[], dateField: string, valueField: string): TimeSeriesData[] {
    return rows.map(row => ({
      date: row[dateField],
      value: parseFloat(row[valueField]) || 0,
      label: new Date(row[dateField]).toLocaleDateString()
    }));
  }

  private formatDistributionData(rows: any[], labelField: string, valueField: string): any {
    const data = rows.reduce((acc, row) => {
      acc[row[labelField]] = parseInt(row[valueField]) || 0;
      return acc;
    }, {});

    return {
      labels: Object.keys(data),
      datasets: [{
        data: Object.values(data),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
          '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
        ]
      }]
    };
  }

  private formatChartData(rows: any[], labelField: string, valueField: string, label: string): ChartData {
    return {
      labels: rows.map(row => row[labelField]),
      datasets: [{
        label,
        data: rows.map(row => parseInt(row[valueField]) || 0),
        backgroundColor: '#36A2EB',
        borderColor: '#36A2EB',
        borderWidth: 1
      }]
    };
  }

  private async getVLEPerformanceMetrics(client: PoolClient, asskCenterId: string, filters: DashboardFilter): Promise<PerformanceMetric[]> {
    // Mock implementation - would calculate actual performance metrics
    return [
      {
        name: 'Response Time',
        current: 2.3,
        previous: 2.8,
        change: -0.5,
        changePercent: -17.9,
        trend: 'up'
      },
      {
        name: 'Satisfaction Rate',
        current: 4.2,
        previous: 3.9,
        change: 0.3,
        changePercent: 7.7,
        trend: 'up'
      }
    ];
  }

  private async getTahsildarKPIs(client: PoolClient, talukaId: string, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would calculate KPIs
    return {
      sla_compliance: 89.5,
      resolution_rate: 94.2,
      escalation_rate: 5.8,
      citizen_satisfaction: 4.3
    };
  }

  private async getRegionalDistribution(client: PoolClient, districtId: string, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would get regional performance distribution
    return {
      high_performers: 12,
      average_performers: 8,
      needs_attention: 3
    };
  }

  private async getSDOAnalytics(client: PoolClient, districtId: string, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would get SDO-specific analytics
    return {
      resource_utilization: 78.5,
      staff_efficiency: 85.2,
      budget_utilization: 92.1
    };
  }

  private async getStrategicMetrics(client: PoolClient, districtId: string, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would calculate strategic metrics
    return {
      digital_adoption: 87.3,
      process_efficiency: 91.8,
      citizen_engagement: 84.5
    };
  }

  private async getPolicyCompliance(client: PoolClient, districtId: string, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would check policy compliance
    return {
      gigw_compliance: 98.5,
      data_protection: 96.2,
      service_standards: 94.8
    };
  }

  private async getSystemPerformanceMetrics(client: PoolClient, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would get system performance metrics
    return {
      api_response_time: 245,
      database_performance: 98.2,
      cache_hit_rate: 94.5,
      error_rate: 0.02
    };
  }

  private async getSecurityMetrics(client: PoolClient, filters: DashboardFilter): Promise<any> {
    // Mock implementation - would get security metrics
    return {
      failed_login_attempts: 23,
      suspicious_activities: 2,
      blocked_requests: 15,
      security_score: 97.8
    };
  }
}