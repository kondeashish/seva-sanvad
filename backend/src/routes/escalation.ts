import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { EscalationService } from '../services/escalation.service';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors.array() } });
  }
  next();
};

router.get('/',
  authMiddleware,
  requirePermission(['feedback.read', 'feedback.manage']),
  query('page').optional().isInt({ min: 1 }).toInt(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new EscalationService(req.app.locals.db);
    const result = await service.list({
      page: parseInt(req.query.page as string) || 1,
      userRole: req.user!.role,
      userId: req.user!.id,
    });
    res.json({ success: true, data: result.data, pagination: result.pagination });
  })
);

router.get('/overdue',
  authMiddleware,
  requirePermission(['feedback.read', 'feedback.manage']),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new EscalationService(req.app.locals.db);
    const cases = await service.getOverdueCases(req.user!.role, req.user!.id);
    res.json({ success: true, data: cases });
  })
);

router.post('/',
  authMiddleware,
  requirePermission(['feedback.update', 'feedback.manage']),
  body('feedback_id').isUUID(),
  body('escalated_to').isUUID(),
  body('reason').trim().notEmpty(),
  body('escalation_level').optional().isInt({ min: 1, max: 4 }),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new EscalationService(req.app.locals.db);
    const escalation = await service.createEscalation({
      feedback_id: req.body.feedback_id,
      escalation_level: req.body.escalation_level || 2,
      escalation_type: req.body.escalation_type || 'manual',
      escalated_from: req.user!.id,
      escalated_to: req.body.escalated_to,
      escalated_by: req.user!.id,
      reason: req.body.reason,
      trigger_condition: req.body.trigger_condition,
    });
    res.status(201).json({ success: true, data: escalation });
  })
);

router.post('/:id/resolve',
  authMiddleware,
  requirePermission(['feedback.update', 'feedback.manage']),
  param('id').isUUID(),
  body('resolution_notes').optional().trim(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new EscalationService(req.app.locals.db);
    const result = await service.resolveEscalation(req.params.id, req.user!.id, req.body.resolution_notes);
    res.json({ success: true, data: result });
  })
);

router.post('/remind/:feedbackId',
  authMiddleware,
  requirePermission(['feedback.update', 'feedback.manage']),
  param('feedbackId').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new EscalationService(req.app.locals.db);
    const result = await service.remindTahsildar(req.params.feedbackId, req.user!.id);
    res.json({ success: true, data: result });
  })
);

export default router;
