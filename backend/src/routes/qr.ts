import { Router } from 'express';
import { body, param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { QrService } from '../services/qr.service';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors.array() } });
  }
  next();
};

router.post('/generate',
  authMiddleware,
  requirePermission(['assk.update', 'assk.manage']),
  body('center_id').isUUID(),
  body('format').optional().isIn(['png', 'base64']),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new QrService(req.app.locals.db);
    const result = await service.generateForCenter(req.body.center_id, req.body.format || 'png');
    res.json({ success: true, message: 'QR code generated', data: result });
  })
);

router.post('/generate-bulk',
  authMiddleware,
  requirePermission(['assk.manage']),
  body('center_ids').isArray({ min: 1 }),
  body('format').optional().isIn(['png', 'base64']),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new QrService(req.app.locals.db);
    const results = await service.generateBulk(req.body.center_ids, req.body.format || 'base64');
    res.json({ success: true, message: 'Bulk QR generation complete', data: results });
  })
);

router.post('/download-zip',
  authMiddleware,
  requirePermission(['assk.manage']),
  body('center_ids').isArray({ min: 1 }),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new QrService(req.app.locals.db);
    const zipBuffer = await service.generateZip(req.body.center_ids);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="seva-sanvad-qr-codes.zip"');
    res.setHeader('Content-Length', zipBuffer.length);
    res.end(zipBuffer);
  })
);

router.get('/center/:centerId',
  authMiddleware,
  requirePermission(['assk.read', 'assk.manage', 'feedback.read']),
  param('centerId').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new QrService(req.app.locals.db);
    const result = await service.generateForCenter(req.params.centerId, 'base64');
    res.json({ success: true, data: result });
  })
);

router.post('/resolve',
  body('qr_data').trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new QrService(req.app.locals.db);
    const center = await service.resolveKioskFromQrData(req.body.qr_data);
    if (!center) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Invalid QR code' } });
    }
    res.json({ success: true, data: center });
  })
);

export default router;
