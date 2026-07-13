import { Router } from 'express';
import { query, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { ReportService, ReportFilters } from '../services/report.service';
import { renderReport, FORMAT_META, ReportFormat } from '../services/report-exporters';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors.array() } });
  }
  next();
};

const buildFilters = (req: AuthenticatedRequest): ReportFilters => ({
  date_from: req.query.date_from as string,
  date_to: req.query.date_to as string,
  district_id: req.query.district_id as string,
  taluka_id: req.query.taluka_id as string,
});

router.get('/analytics',
  authMiddleware,
  requirePermission(['reports.view', 'reports.generate', 'analytics.view']),
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new ReportService(req.app.locals.db);
    const analytics = await service.getFeedbackAnalytics(req.user!.role, req.user!.id, {
      date_from: req.query.date_from as string,
      date_to: req.query.date_to as string,
      district_id: req.query.district_id as string,
      taluka_id: req.query.taluka_id as string,
      rating: req.query.rating ? (req.query.rating as string).split(',').map(Number) : undefined,
      status: req.query.status ? (req.query.status as string).split(',') : undefined,
    });
    res.json({ success: true, data: analytics });
  })
);

router.get('/sla-compliance',
  authMiddleware,
  requirePermission(['reports.view', 'analytics.view']),
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new ReportService(req.app.locals.db);
    const compliance = await service.getSlaCompliance(req.user!.role, req.user!.id, buildFilters(req));
    res.json({ success: true, data: compliance });
  })
);

// Generate a downloadable report. `type` selects the report, `format` the file.
const REPORT_TYPES = ['feedback', 'sla', 'performance'] as const;
const REPORT_FORMATS = ['csv', 'xlsx', 'pdf'] as const;
const FILE_BASENAME: Record<(typeof REPORT_TYPES)[number], string> = {
  feedback: 'feedback-export',
  sla: 'sla-compliance-report',
  performance: 'performance-summary-report',
};

router.get('/export',
  authMiddleware,
  requirePermission(['reports.generate', 'reports.view']),
  query('type').optional().isIn(REPORT_TYPES),
  query('format').optional().isIn(REPORT_FORMATS),
  query('date_from').optional().isISO8601(),
  query('date_to').optional().isISO8601(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new ReportService(req.app.locals.db);
    const type = ((req.query.type as string) || 'feedback') as (typeof REPORT_TYPES)[number];
    const format = ((req.query.format as string) || 'csv') as ReportFormat;
    const filters = buildFilters(req);

    let doc;
    switch (type) {
      case 'sla':
        doc = await service.buildSlaComplianceDoc(req.user!.role, req.user!.id, filters);
        break;
      case 'performance':
        doc = await service.buildPerformanceSummaryDoc(req.user!.role, req.user!.id, filters);
        break;
      case 'feedback':
      default:
        doc = await service.buildFeedbackExportDoc(req.user!.role, req.user!.id, filters);
        break;
    }

    const output = await renderReport(doc, format);
    const meta = FORMAT_META[format];
    const filename = `${FILE_BASENAME[type]}-${new Date().toISOString().slice(0, 10)}.${meta.ext}`;
    res.setHeader('Content-Type', meta.contentType);
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
    res.send(output);
  })
);

export default router;
