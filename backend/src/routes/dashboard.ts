import { Router } from 'express';
import { query, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { DashboardService } from '../services/dashboard.service';
import { logger } from '../utils/logger';

const router = Router();

// Helper function to handle validation errors
const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: errors.array()
      }
    });
  }
  next();
};

// Common query parameter validations
const dashboardQueryValidation = [
  query('date_from').optional().isISO8601().toDate(),
  query('date_to').optional().isISO8601().toDate(),
  query('time_period').optional().isIn(['today', 'week', 'month', 'quarter', 'year']),
  query('district_id').optional().isUUID(),
  query('taluka_id').optional().isUUID(),
  query('assk_center_id').optional().isUUID()
];

// Helper to build filters from query parameters
const buildFilters = (query: any) => {
  const filters: any = {};
  
  if (query.date_from && query.date_to) {
    filters.date_range = {
      start: query.date_from,
      end: query.date_to
    };
  }
  
  if (query.time_period) {
    filters.time_period = query.time_period;
  }
  
  if (query.district_id) filters.district_id = query.district_id;
  if (query.taluka_id) filters.taluka_id = query.taluka_id;
  if (query.assk_center_id) filters.assk_center_id = query.assk_center_id;
  
  return filters;
};

/**
 * @swagger
 * /dashboard:
 *   get:
 *     summary: Get role-based dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - BearerAuth: []
 */
router.get('/', 
  authMiddleware,
  dashboardQueryValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const dashboardService = new DashboardService(req.app.locals.db);
    const filters = buildFilters(req.query);
    
    let dashboardData;
    
    switch (req.user!.role) {
      case 'VLE':
        dashboardData = await dashboardService.getVLEDashboard(req.user!.id, filters);
        break;
        
      case 'TAHSILDAR':
        dashboardData = await dashboardService.getTahsildarDashboard(req.user!.id, filters);
        break;
        
      case 'SDO':
        dashboardData = await dashboardService.getSDODashboard(req.user!.id, filters);
        break;
        
      case 'COLLECTOR':
      case 'DY_COLLECTOR':
        dashboardData = await dashboardService.getCollectorDashboard(req.user!.id, filters);
        break;
        
      case 'ADMIN':
        dashboardData = await dashboardService.getAdminDashboard(filters);
        break;
        
      default:
        return res.status(403).json({
          success: false,
          error: {
            code: 'ROLE_NOT_SUPPORTED',
            message: 'Dashboard not available for this role'
          }
        });
    }

    res.json({
      success: true,
      message: 'Dashboard data retrieved successfully',
      data: {
        role: req.user!.role,
        user: {
          id: req.user!.id,
          name: req.user!.name,
          designation: req.user!.designation
        },
        dashboard: dashboardData,
        filters_applied: filters,
        generated_at: new Date().toISOString()
      }
    });

    logger.info('Dashboard data retrieved', {
      userId: req.user!.id,
      role: req.user!.role,
      filters
    });
  })
);

/**
 * @swagger
 * /dashboard/stats:
 *   get:
 *     summary: Get aggregated statistics for charts
 *     tags: [Dashboard]
 *     security:
 *       - BearerAuth: []
 */
router.get('/stats',
  authMiddleware,
  query('type').isIn(['feedback_trends', 'rating_distribution', 'status_distribution', 'service_distribution']),
  query('period').optional().isIn(['daily', 'weekly', 'monthly']),
  query('status').optional(),
  query('rating').optional(),
  dashboardQueryValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const client = await req.app.locals.db.connect();

    try {
      const type = req.query.type as string;
      const period = (req.query.period as string) || 'monthly';
      // Map the API period to a Postgres DATE_TRUNC unit ('monthly' -> 'month').
      // Whitelisted, so safe to interpolate into the query string.
      const truncUnit = ({ daily: 'day', weekly: 'week', monthly: 'month' } as Record<string, string>)[period] || 'month';

      // Build a parameterized WHERE clause shared across all chart types so the
      // Analytics filters (date range, district/taluka, status, rating) apply.
      const conditions: string[] = [];
      const params: any[] = [];
      let idx = 1;

      if (req.query.date_from) {
        conditions.push(`f.submitted_at >= $${idx++}`);
        params.push(req.query.date_from);
      }
      if (req.query.date_to) {
        conditions.push(`f.submitted_at <= $${idx++}`);
        params.push(req.query.date_to);
      }
      if (!req.query.date_from && !req.query.date_to) {
        conditions.push(`f.submitted_at >= CURRENT_DATE - INTERVAL '12 months'`);
      }

      const needsGeoJoin = Boolean(req.query.district_id || req.query.taluka_id);
      if (req.query.district_id) {
        conditions.push(`t.district_id = $${idx++}`);
        params.push(req.query.district_id);
      }
      if (req.query.taluka_id) {
        conditions.push(`v.taluka_id = $${idx++}`);
        params.push(req.query.taluka_id);
      }

      const statusVal = req.query.status;
      if (statusVal) {
        const statusArr = Array.isArray(statusVal) ? statusVal : [statusVal];
        conditions.push(`f.status = ANY($${idx++})`);
        params.push(statusArr);
      }

      const ratingVal = req.query.rating;
      if (ratingVal) {
        const ratingArr = (Array.isArray(ratingVal) ? ratingVal : [ratingVal]).map(Number);
        conditions.push(`f.rating = ANY($${idx++})`);
        params.push(ratingArr);
      }

      const fromClause = needsGeoJoin
        ? `FROM feedback f
           JOIN assk_centers ac ON f.assk_center_id = ac.id
           JOIN villages v ON ac.village_id = v.id
           JOIN talukas t ON v.taluka_id = t.id`
        : `FROM feedback f`;
      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      let data: any = {};

      switch (type) {
        case 'feedback_trends': {
          const trendsQuery = `
            SELECT
              DATE_TRUNC('${truncUnit}', f.submitted_at) as period,
              COUNT(*) as count,
              AVG(f.rating) as avg_rating
            ${fromClause}
            ${whereClause}
            GROUP BY DATE_TRUNC('${truncUnit}', f.submitted_at)
            ORDER BY period
          `;
          const trendsResult = await client.query(trendsQuery, params);
          data = {
            labels: trendsResult.rows.map(row => new Date(row.period).toLocaleDateString()),
            datasets: [
              {
                label: 'Feedback Count',
                data: trendsResult.rows.map(row => parseInt(row.count)),
                backgroundColor: '#7c3aed'
              },
              {
                label: 'Average Rating',
                data: trendsResult.rows.map(row => parseFloat(row.avg_rating) || 0),
                backgroundColor: '#f59e0b'
              }
            ]
          };
          break;
        }

        case 'rating_distribution': {
          const ratingQuery = `
            SELECT f.rating, COUNT(*) as count
            ${fromClause}
            ${whereClause}
            GROUP BY f.rating
            ORDER BY f.rating
          `;
          const ratingResult = await client.query(ratingQuery, params);
          data = {
            labels: ratingResult.rows.map(row => `${row.rating} Star${Number(row.rating) !== 1 ? 's' : ''}`),
            datasets: [{
              data: ratingResult.rows.map(row => parseInt(row.count)),
              backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#7c3aed']
            }]
          };
          break;
        }

        case 'status_distribution': {
          const statusQuery = `
            SELECT
              CASE
                WHEN f.status = 'submitted' THEN 'Submitted'
                WHEN f.status = 'acknowledged' THEN 'Acknowledged'
                WHEN f.status = 'in_progress' THEN 'In Progress'
                WHEN f.status = 'resolved' THEN 'Resolved'
                WHEN f.status = 'closed' THEN 'Closed'
                WHEN f.status = 'escalated' THEN 'Escalated'
                ELSE f.status
              END as status_label,
              COUNT(*) as count
            ${fromClause}
            ${whereClause}
            GROUP BY f.status
            ORDER BY count DESC
          `;
          const statusResult = await client.query(statusQuery, params);
          data = {
            labels: statusResult.rows.map(row => row.status_label),
            datasets: [{
              data: statusResult.rows.map(row => parseInt(row.count)),
              backgroundColor: ['#0ea5e9', '#f59e0b', '#f97316', '#10b981', '#94a3b8', '#ef4444']
            }]
          };
          break;
        }

        case 'service_distribution': {
          const serviceQuery = `
            SELECT COALESCE(f.service_name, 'General Service') as service_name, COUNT(*) as count
            ${fromClause}
            ${whereClause}
            GROUP BY f.service_name
            ORDER BY count DESC
            LIMIT 10
          `;
          const serviceResult = await client.query(serviceQuery, params);
          data = {
            labels: serviceResult.rows.map(row => row.service_name),
            datasets: [{
              label: 'Feedback',
              data: serviceResult.rows.map(row => parseInt(row.count)),
              backgroundColor: '#7c3aed'
            }]
          };
          break;
        }
      }

      res.json({
        success: true,
        message: `${type} data retrieved successfully`,
        data: {
          type,
          period,
          chart_data: data,
          generated_at: new Date().toISOString()
        }
      });

    } finally {
      client.release();
    }
  })
);

export default router;