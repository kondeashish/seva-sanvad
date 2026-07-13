import { Router } from 'express';
import { spawn } from 'child_process';
import { existsSync, readdirSync } from 'fs';
import path from 'path';
import { body, query, param, validationResult } from 'express-validator';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { AdminService } from '../services/admin.service';
import { AsskService } from '../services/assk.service';
import { QrService } from '../services/qr.service';
import { UserService } from '../services/user.service';
import { VleService } from '../services/vle.service';
import { config } from '../config/config';
import { logger } from '../utils/logger';

const router = Router();

const handleValidationErrors = (req: any, res: any, next: any) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: errors.array() } });
  }
  next();
};

router.get('/overview',
  authMiddleware,
  requirePermission(['system.manage', 'analytics.view']),
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const overview = await service.getSystemOverview();
    res.json({ success: true, data: overview });
  })
);

// District master
router.get('/districts',
  authMiddleware,
  query('search').optional().trim(),
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const districts = await service.listDistricts(req.query.search as string);
    res.json({ success: true, data: districts });
  })
);

router.post('/districts',
  authMiddleware,
  requirePermission(['districts.manage', 'system.manage']),
  body('name').trim().notEmpty(),
  body('code').trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AdminService(req.app.locals.db);
    const district = await service.createDistrict(req.body, req.user!.id);
    res.status(201).json({ success: true, data: district });
  })
);

router.put('/districts/:id',
  authMiddleware,
  requirePermission(['districts.manage', 'system.manage']),
  param('id').isUUID(),
  body('name').optional().trim().notEmpty(),
  body('code').optional().trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const district = await service.updateDistrict(req.params.id, req.body);
    res.json({ success: true, data: district });
  })
);

router.delete('/districts/:id',
  authMiddleware,
  requirePermission(['districts.manage', 'system.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const district = await service.deleteDistrict(req.params.id);
    res.json({ success: true, data: district });
  })
);

// Taluka master
router.get('/talukas',
  authMiddleware,
  query('district_id').optional().isUUID(),
  query('search').optional().trim(),
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const talukas = await service.listTalukas(req.query.district_id as string, req.query.search as string);
    res.json({ success: true, data: talukas });
  })
);

router.post('/talukas',
  authMiddleware,
  requirePermission(['talukas.manage', 'system.manage']),
  body('district_id').isUUID(),
  body('name').trim().notEmpty(),
  body('code').trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AdminService(req.app.locals.db);
    const taluka = await service.createTaluka(req.body, req.user!.id);
    res.status(201).json({ success: true, data: taluka });
  })
);

router.put('/talukas/:id',
  authMiddleware,
  requirePermission(['talukas.manage', 'system.manage']),
  param('id').isUUID(),
  body('district_id').optional().isUUID(),
  body('name').optional().trim().notEmpty(),
  body('code').optional().trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const taluka = await service.updateTaluka(req.params.id, req.body);
    res.json({ success: true, data: taluka });
  })
);

router.delete('/talukas/:id',
  authMiddleware,
  requirePermission(['talukas.manage', 'system.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const taluka = await service.deleteTaluka(req.params.id);
    res.json({ success: true, data: taluka });
  })
);

// Village master
router.get('/villages',
  authMiddleware,
  query('taluka_id').optional().isUUID(),
  query('search').optional().trim(),
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const villages = await service.listVillages(req.query.taluka_id as string, req.query.search as string);
    res.json({ success: true, data: villages });
  })
);

router.post('/villages',
  authMiddleware,
  requirePermission(['villages.manage', 'system.manage']),
  body('taluka_id').isUUID(),
  body('name').trim().notEmpty(),
  body('code').trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AdminService(req.app.locals.db);
    const village = await service.createVillage(req.body, req.user!.id);
    res.status(201).json({ success: true, data: village });
  })
);

router.put('/villages/:id',
  authMiddleware,
  requirePermission(['villages.manage', 'system.manage']),
  param('id').isUUID(),
  body('taluka_id').optional().isUUID(),
  body('name').optional().trim().notEmpty(),
  body('code').optional().trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const village = await service.updateVillage(req.params.id, req.body);
    res.json({ success: true, data: village });
  })
);

router.delete('/villages/:id',
  authMiddleware,
  requirePermission(['villages.manage', 'system.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const village = await service.deleteVillage(req.params.id);
    res.json({ success: true, data: village });
  })
);

// Questionnaire management
router.get('/questions',
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const questions = await service.listQuestions();
    res.json({ success: true, data: questions });
  })
);

router.post('/questions',
  authMiddleware,
  requirePermission(['questions.manage', 'system.manage']),
  body('question_en').trim().notEmpty(),
  body('question_mr').trim().notEmpty(),
  body('question_type').isIn(['yes_no', 'text', 'rating', 'select']),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AdminService(req.app.locals.db);
    const question = await service.createQuestion(req.body, req.user!.id);
    res.status(201).json({ success: true, data: question });
  })
);

router.put('/questions/:id',
  authMiddleware,
  requirePermission(['questions.manage', 'system.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const question = await service.updateQuestion(req.params.id, req.body);
    res.json({ success: true, data: question });
  })
);

router.delete('/questions/:id',
  authMiddleware,
  requirePermission(['questions.manage', 'system.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const question = await service.deleteQuestion(req.params.id);
    res.json({ success: true, data: question });
  })
);

// Services catalog
router.get('/services',
  asyncHandler(async (req, res) => {
    const service = new AdminService(req.app.locals.db);
    const services = await service.listServices();
    res.json({ success: true, data: services });
  })
);

// ---------------------------------------------------------------------------
// VLE management (one VLE may operate many ASSK centers)
// ---------------------------------------------------------------------------

router.get('/vles',
  authMiddleware,
  requirePermission(['users.read', 'users.manage']),
  query('search').optional().trim(),
  asyncHandler(async (req, res) => {
    const vleService = new VleService(req.app.locals.db);
    const vles = await vleService.listVles(req.query.search as string);
    res.json({ success: true, data: vles });
  })
);

router.get('/vle/:id',
  authMiddleware,
  requirePermission(['users.read', 'users.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const vleService = new VleService(req.app.locals.db);
    const vle = await vleService.getVleById(req.params.id);
    if (!vle) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'VLE not found' } });
    res.json({ success: true, data: vle });
  })
);

// Create a VLE + first ASSK center (+ login) and generate the QR code.
router.post('/vle',
  authMiddleware,
  requirePermission(['users.create', 'users.manage']),
  body('name').trim().notEmpty(),
  body('email').isEmail(),
  body('mobile').matches(/^\+?[0-9]{10,15}$/),
  body('kiosk_id').trim().notEmpty(),
  body('village_id').isUUID(),
  body('center_name').trim().notEmpty(),
  body('center_address').trim().notEmpty(),
  body('latitude').isFloat({ min: -90, max: 90 }),
  body('longitude').isFloat({ min: -180, max: 180 }),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const db = req.app.locals.db;
    const asskService = new AsskService(db);
    const userService = new UserService(db);
    const qrService = new QrService(db);
    const vleService = new VleService(db);

    // 1) Create or reuse the VLE (idempotent by mobile)
    const vle = await vleService.createOrGetVle({
      name: req.body.name,
      name_mr: req.body.name_mr,
      mobile: req.body.mobile,
      email: req.body.email,
      address: req.body.address,
      created_by: req.user!.id,
    });

    // 2) Create the ASSK center linked to the VLE
    const center = await asskService.createCenter({
      kiosk_id: req.body.kiosk_id,
      village_id: req.body.village_id,
      name: req.body.center_name,
      address: req.body.center_address,
      vle_id: vle.id,
      vle_name: vle.name,
      vle_name_mr: vle.name_mr,
      vle_mobile: vle.mobile,
      vle_email: vle.email,
      vle_address: vle.address,
      latitude: req.body.latitude,
      longitude: req.body.longitude,
      created_by: req.user!.id,
    });

    // 3) Ensure a VLE login exists and is linked to the VLE
    let user = (await db.query(
      `SELECT id, name, email FROM users WHERE lower(email) = lower($1)`,
      [req.body.email]
    )).rows[0];
    if (!user) {
      user = await userService.createUser({
        name: req.body.name,
        email: req.body.email,
        mobile: req.body.mobile,
        role: 'VLE',
        password: req.body.password || 'Temp@1234',
        assk_center_id: center.id,
        // Coerce empty strings to undefined so they land as NULL, not ''::uuid.
        district_id: req.body.district_id || undefined,
        taluka_id: req.body.taluka_id || undefined,
        created_by: req.user!.id,
      });
    }
    if (user && !vle.user_id) {
      await vleService.linkUser(vle.id, user.id);
    }

    // 4) Generate the QR for the new center
    const qr = await qrService.generateForCenter(center.id);

    res.status(201).json({
      success: true,
      message: 'VLE and ASSK center created with QR code',
      data: { vle, center, user: { id: user.id, name: user.name, email: user.email }, qr },
    });
  })
);

// Add another ASSK center to an existing VLE (+ QR).
router.post('/vle/:id/centers',
  authMiddleware,
  requirePermission(['assk.create', 'assk.manage', 'users.manage']),
  param('id').isUUID(),
  body('kiosk_id').trim().notEmpty(),
  body('village_id').isUUID(),
  body('center_name').trim().notEmpty(),
  body('center_address').trim().notEmpty(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const db = req.app.locals.db;
    const vleService = new VleService(db);
    const asskService = new AsskService(db);
    const qrService = new QrService(db);

    const vle = await vleService.getVleById(req.params.id);
    if (!vle) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'VLE not found' } });

    const center = await asskService.createCenter({
      kiosk_id: req.body.kiosk_id,
      village_id: req.body.village_id,
      name: req.body.center_name,
      address: req.body.center_address,
      vle_id: vle.id,
      vle_name: vle.name,
      vle_name_mr: vle.name_mr,
      vle_mobile: vle.mobile,
      vle_email: vle.email,
      vle_address: vle.address,
      latitude: req.body.latitude,
      longitude: req.body.longitude,
      created_by: req.user!.id,
    });
    const qr = await qrService.generateForCenter(center.id);
    res.status(201).json({ success: true, message: 'Center added to VLE', data: { center, qr } });
  })
);

router.put('/vle/:id',
  authMiddleware,
  requirePermission(['users.update', 'users.manage']),
  param('id').isUUID(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const vleService = new VleService(req.app.locals.db);
    const vle = await vleService.updateVle(req.params.id, req.body);
    res.json({ success: true, data: vle });
  })
);

router.post('/vle/:id/activate',
  authMiddleware,
  requirePermission(['users.update', 'users.manage']),
  param('id').isUUID(),
  body('active').isBoolean(),
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const vleService = new VleService(req.app.locals.db);
    const vle = await vleService.setActive(req.params.id, req.body.active);
    res.json({ success: true, data: vle });
  })
);

router.post('/verify-feedback',
  authMiddleware,
  requirePermission(['feedback.update', 'feedback.manage']),
  body('feedback_id').isUUID(),
  body('verification_status').isIn(['approved', 'rejected', 'needs_review']),
  body('remarks').optional().trim(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const service = new AdminService(req.app.locals.db);
    const result = await service.verifyFeedback(
      req.body.feedback_id,
      req.user!.id,
      req.body.verification_status,
      req.body.remarks
    );
    res.json({ success: true, data: result });
  })
);

// Resolves the pg_dump binary: PG_DUMP_PATH (config) override → common Windows
// install dirs (highest version) → fall back to "pg_dump" on PATH.
const resolvePgDump = (): string => {
  // Explicit PG_DUMP_PATH wins — honored as-is so prod can point at the server's
  // real binary (absolute path or a bare command resolved via PATH).
  const configured = config.database.pgDumpPath;
  if (configured) return configured;
  if (process.platform === 'win32') {
    const baseDirs = ['C:\\Program Files\\PostgreSQL', 'C:\\Program Files (x86)\\PostgreSQL'];
    const candidates: { version: number; exe: string }[] = [];
    for (const base of baseDirs) {
      if (!existsSync(base)) continue;
      for (const entry of readdirSync(base)) {
        const exe = path.join(base, entry, 'bin', 'pg_dump.exe');
        if (existsSync(exe)) candidates.push({ version: parseInt(entry, 10) || 0, exe });
      }
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => b.version - a.version);
      return candidates[0].exe;
    }
  }
  return 'pg_dump';
};

// System backup — streams a pg_dump SQL file to the admin for download.
// Needs the `pg_dump` binary (auto-resolved, or set PG_DUMP_PATH).
router.get('/backup',
  authMiddleware,
  requirePermission(['system.manage']),
  asyncHandler(async (_req: AuthenticatedRequest, res) => {
    const db = config.database;
    const stamp = new Date().toISOString().replace(/:/g, '-').replace(/\..+/, '').replace('T', '-').slice(0, 16);
    const filename = `seva-sanvad-backup-${stamp}.sql`;

    const args = [
      '-h', db.host,
      '-p', String(db.port),
      '-U', db.username,
      '-d', db.database,
      '--no-owner',
      '--no-privileges',
    ];

    const child = spawn(resolvePgDump(), args, {
      env: { ...process.env, PGPASSWORD: db.password },
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    // Failed to spawn (e.g. pg_dump not installed) — emitted before any stdout data.
    child.on('error', (err: NodeJS.ErrnoException) => {
      logger.error('pg_dump failed to start:', err);
      if (res.headersSent) { res.destroy(); return; }
      const message = err.code === 'ENOENT'
        ? 'pg_dump not found. Install the PostgreSQL client tools or set PG_DUMP_PATH to the pg_dump executable.'
        : `Backup failed to start: ${err.message}`;
      res.status(500).json({ success: false, error: { code: 'BACKUP_ERROR', message } });
    });

    // Set download headers only once real data arrives, then stream the rest.
    child.stdout.once('data', (chunk: Buffer) => {
      res.setHeader('Content-Type', 'application/sql');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.write(chunk);
      child.stdout.pipe(res);
    });

    child.on('close', (code) => {
      if (code === 0) {
        if (!res.headersSent) {
          // Dump produced no output but exited cleanly — return an empty file.
          res.setHeader('Content-Type', 'application/sql');
          res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
          res.end('-- Seva Sanvad backup (empty)\n');
        }
        return;
      }
      logger.error(`pg_dump exited with code ${code}: ${stderr}`);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: { code: 'BACKUP_ERROR', message: `Backup failed (exit ${code}). ${stderr.slice(0, 500)}` },
        });
      } else {
        res.destroy();
      }
    });
  })
);

export default router;
