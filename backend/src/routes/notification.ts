import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth';
import { NotificationService } from '../services/notification.service';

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
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('is_read').optional().isBoolean().toBoolean(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new NotificationService(req.app.locals.db);
    const result = await service.list(req.user!.id, {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      is_read: req.query.is_read !== undefined ? req.query.is_read === 'true' : undefined,
      type: req.query.type as string,
    });
    res.json({ success: true, data: result.data, unread_count: result.unread_count, pagination: result.pagination });
  })
);

router.put('/:id/read',
  authMiddleware,
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new NotificationService(req.app.locals.db);
    const notification = await service.markRead(req.user!.id, req.params.id);
    res.json({ success: true, data: notification });
  })
);

router.put('/read-all',
  authMiddleware,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new NotificationService(req.app.locals.db);
    await service.markAllRead(req.user!.id);
    res.json({ success: true, message: 'All notifications marked as read' });
  })
);

router.get('/preferences',
  authMiddleware,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new NotificationService(req.app.locals.db);
    const prefs = await service.getPreferences(req.user!.id);
    res.json({ success: true, data: prefs });
  })
);

router.put('/preferences',
  authMiddleware,
  body('email_enabled').optional().isBoolean(),
  body('sms_enabled').optional().isBoolean(),
  body('push_enabled').optional().isBoolean(),
  body('in_app_enabled').optional().isBoolean(),
  body('feedback_notifications').optional().isBoolean(),
  body('escalation_notifications').optional().isBoolean(),
  body('system_notifications').optional().isBoolean(),
  body('report_notifications').optional().isBoolean(),
  body('reminder_notifications').optional().isBoolean(),
  body('assignment_notifications').optional().isBoolean(),
  body('quiet_hours_enabled').optional().isBoolean(),
  body('quiet_hours_start').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('quiet_hours_end').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('sound_enabled').optional().isBoolean(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new NotificationService(req.app.locals.db);
    const prefs = await service.updatePreferences(req.user!.id, req.body);
    res.json({ success: true, data: prefs });
  })
);

export default router;
