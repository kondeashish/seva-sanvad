import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, optionalAuth, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { AsskService } from '../services/assk.service';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors.array() } });
  }
  next();
};

router.get('/',
  optionalAuth,
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().trim(),
  query('district_id').optional().isUUID(),
  query('taluka_id').optional().isUUID(),
  query('village_id').optional().isUUID(),
  query('kiosk_id').optional().trim(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AsskService(req.app.locals.db);
    const result = await service.listCenters({
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      search: req.query.search as string,
      district_id: req.query.district_id as string,
      taluka_id: req.query.taluka_id as string,
      village_id: req.query.village_id as string,
      kiosk_id: req.query.kiosk_id as string,
      sort_by: req.query.sort_by as string,
      sort_order: req.query.sort_order as 'asc' | 'desc',
    }, req.user?.role, req.user?.id);

    res.json({ success: true, message: 'ASSK centers retrieved', data: result.data, pagination: result.pagination });
  })
);

router.get('/kiosk/:kioskId',
  asyncHandler(async (req, res) => {
    const service = new AsskService(req.app.locals.db);
    const center = await service.getCenterByKioskId(req.params.kioskId);
    if (!center) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Center not found' } });
    }
    res.json({ success: true, data: center });
  })
);

router.get('/:id',
  authMiddleware,
  requirePermission(['assk.read', 'assk.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AsskService(req.app.locals.db);
    const center = await service.getCenterById(req.params.id);
    if (!center) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Center not found' } });
    }
    res.json({ success: true, data: center });
  })
);

router.post('/',
  authMiddleware,
  requirePermission(['assk.create', 'assk.manage']),
  body('kiosk_id').trim().notEmpty(),
  body('village_id').isUUID(),
  body('name').trim().notEmpty(),
  body('address').trim().notEmpty(),
  body('vle_name').trim().notEmpty(),
  body('vle_mobile').matches(/^[0-9]{10}$/),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AsskService(req.app.locals.db);
    const center = await service.createCenter({ ...req.body, created_by: req.user!.id });
    res.status(201).json({ success: true, message: 'ASSK center created', data: center });
  })
);

router.put('/:id',
  authMiddleware,
  requirePermission(['assk.update', 'assk.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AsskService(req.app.locals.db);
    const center = await service.updateCenter(req.params.id, req.body);
    res.json({ success: true, message: 'ASSK center updated', data: center });
  })
);

router.post('/:id/activate',
  authMiddleware,
  requirePermission(['assk.update', 'assk.manage']),
  param('id').isUUID(),
  body('active').isBoolean(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AsskService(req.app.locals.db);
    const center = await service.activateCenter(req.params.id, req.body.active);
    res.json({ success: true, message: `Center ${req.body.active ? 'activated' : 'deactivated'}`, data: center });
  })
);

export default router;
