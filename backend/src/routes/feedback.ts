import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, optionalAuth, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { FeedbackService } from '../services/feedback.service';
import { logger } from '../utils/logger';
import { config } from '../config/config';

const router = Router();

// Configure multer for file uploads
const feedbackUploadDir = path.join(config.upload.path, 'feedback');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(feedbackUploadDir)) {
      fs.mkdirSync(feedbackUploadDir, { recursive: true });
    }
    cb(null, feedbackUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5 // Maximum 5 files
  },
  fileFilter: (req, file, cb) => {
    // Allow images and PDFs
    const allowedTypes = /jpeg|jpg|png|gif|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only images (JPEG, PNG, GIF) and PDF files are allowed'));
    }
  }
});

// Validation rules
const submitFeedbackValidation = [
  body('citizen_name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Citizen name must be between 2 and 100 characters'),
  body('citizen_mobile')
    .matches(/^[0-9]{10}$/)
    .withMessage('Please provide a valid 10-digit mobile number'),
  body('citizen_email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('assk_center_id')
    .isUUID()
    .withMessage('Valid ASSK center ID is required'),
  body('has_availed_service')
    .isBoolean()
    .withMessage('Please specify if service was availed'),
  body('service_name')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Service name must not exceed 200 characters'),
  body('application_id')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Application ID must not exceed 100 characters'),
  body('information_provided_properly')
    .optional()
    .isBoolean(),
  body('rate_chart_displayed')
    .optional()
    .isBoolean(),
  body('excess_fee_charged')
    .optional()
    .isBoolean(),
  body('receipt_provided')
    .optional()
    .isBoolean(),
  body('service_satisfaction')
    .optional()
    .isBoolean(),
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('comments')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Comments must not exceed 500 characters'),
  body('wants_escalation')
    .optional()
    .isBoolean()
];

const updateFeedbackValidation = [
  param('id').isUUID().withMessage('Valid feedback ID is required'),
  body('status')
    .optional()
    .isIn(['submitted', 'acknowledged', 'in_progress', 'resolved', 'closed', 'escalated'])
    .withMessage('Invalid status'),
  body('assigned_to')
    .optional()
    .isUUID()
    .withMessage('Valid user ID required for assignment'),
  body('priority')
    .optional()
    .isIn(['low', 'normal', 'high', 'urgent'])
    .withMessage('Invalid priority'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('category')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Category must not exceed 100 characters'),
  body('follow_up_required')
    .optional()
    .isBoolean(),
  body('follow_up_date')
    .optional()
    .isISO8601()
    .withMessage('Valid date required for follow-up')
];

// Parse multipart boolean strings before validation
const parseMultipartBooleans = (req: any, _res: any, next: any) => {
  const booleanFields = [
    'has_availed_service',
    'information_provided_properly',
    'rate_chart_displayed',
    'excess_fee_charged',
    'receipt_provided',
    'service_satisfaction',
    'follow_up_required',
    'wants_escalation',
  ];

  for (const field of booleanFields) {
    if (req.body[field] !== undefined && typeof req.body[field] === 'string') {
      req.body[field] = req.body[field] === 'true';
    }
  }
  next();
};

const addActionValidation = [
  param('id').isUUID().withMessage('Valid feedback ID is required'),
  body('action_type')
    .isIn(['investigation', 'corrective_measure', 'policy_change', 'training_intervention', 'response'])
    .withMessage('Invalid action type'),
  body('title')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Action title must be between 5 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Action description must be between 10 and 1000 characters'),
  body('assigned_to')
    .isUUID()
    .withMessage('Valid user ID required for assignment'),
  body('planned_completion_date')
    .optional()
    .isISO8601()
    .withMessage('Valid completion date required')
];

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

/**
 * @swagger
 * /feedback:
 *   post:
 *     summary: Submit new feedback (Public endpoint)
 *     tags: [Feedback]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - citizen_name
 *               - citizen_mobile
 *               - assk_center_id
 *               - has_availed_service
 *               - rating
 *             properties:
 *               citizen_name:
 *                 type: string
 *                 example: "राज पाटील"
 *               citizen_mobile:
 *                 type: string
 *                 example: "9876543210"
 *               citizen_email:
 *                 type: string
 *                 example: "raj@example.com"
 *               assk_center_id:
 *                 type: string
 *                 format: uuid
 *               has_availed_service:
 *                 type: boolean
 *                 example: true
 *               service_name:
 *                 type: string
 *                 example: "Income Certificate"
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 4
 *               comments:
 *                 type: string
 *                 example: "Good service, but waiting time was long"
 *               attachments:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 */
router.post('/', 
  upload.array('attachments', 5),
  parseMultipartBooleans,
  submitFeedbackValidation,
  handleValidationErrors,
  asyncHandler(async (req, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    // Process uploaded files
    const attachments = req.files as Express.Multer.File[] || [];
    
    const feedbackData = {
      ...req.body,
      citizen_mobile: req.body.citizen_mobile.replace(/\D/g, ''), // Remove non-digits
      submission_method: 'web',
      ip_address: req.ip,
      user_agent: req.get('User-Agent'),
      geolocation: req.body.geolocation ? JSON.parse(req.body.geolocation) : null,
      responses: req.body.responses
        ? (typeof req.body.responses === 'string' ? JSON.parse(req.body.responses) : req.body.responses)
        : undefined,
    };

    const feedback = await feedbackService.submitFeedback(feedbackData);

    // Save attachment references if any
    if (attachments.length > 0) {
      const client = await req.app.locals.db.connect();
      try {
        for (const file of attachments) {
          await client.query(
            `INSERT INTO feedback_attachments (
              feedback_id, file_name, original_name, file_path, 
              file_size, mime_type, uploaded_by
            ) VALUES ($1, $2, $3, $4, $5, $6, 'citizen')`,
            [
              feedback.id,
              file.filename,
              file.originalname,
              file.path,
              file.size,
              file.mimetype
            ]
          );
        }
      } finally {
        client.release();
      }
    }

    res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully',
      data: {
        feedback_id: feedback.feedback_id,
        status: feedback.status,
        submitted_at: feedback.submitted_at,
        tracking_info: {
          id: feedback.feedback_id,
          status: feedback.status,
          assk_center: feedback.assk_center
        }
      }
    });

    logger.info('Feedback submitted via API', {
      feedbackId: feedback.feedback_id,
      citizenMobile: req.body.citizen_mobile,
      rating: req.body.rating,
      ipAddress: req.ip
    });
  })
);

/**
 * @swagger
 * /feedback:
 *   get:
 *     summary: Get feedback list (Authenticated)
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *       - in: query
 *         name: status
 *         schema:
 *           type: array
 *           items:
 *             type: string
 *             enum: [submitted, acknowledged, in_progress, resolved, closed, escalated]
 *       - in: query
 *         name: rating
 *         schema:
 *           type: array
 *           items:
 *             type: integer
 *             minimum: 1
 *             maximum: 5
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: sort_by
 *         schema:
 *           type: string
 *           enum: [submitted_at, rating, status]
 *           default: submitted_at
 *       - in: query
 *         name: sort_order
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *           default: desc
 */
router.get('/', 
  authMiddleware,
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  // A single selected value arrives as a string (?status=resolved); wrap it in
  // an array so single-value filters work instead of failing validation.
  query('status').optional().customSanitizer((v) => (Array.isArray(v) ? v : [v])),
  query('rating').optional().customSanitizer((v) => (Array.isArray(v) ? v : [v])),
  query('search').optional().trim(),
  query('sort_by').optional().isIn(['submitted_at', 'rating', 'status']),
  query('sort_order').optional().isIn(['asc', 'desc']),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    const filters = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      status: req.query.status as string[],
      rating: req.query.rating ? (req.query.rating as string[]).map(Number) : undefined,
      search_query: req.query.search as string,
      kiosk_id: req.query.kiosk_id as string,
      vle_name: req.query.vle_name as string,
      village_name: req.query.village_name as string,
      service_name: req.query.service_name as string,
      taluka_id: req.query.taluka_id as string,
      rating_band: req.query.rating_band as 'low' | 'high',
      sort_by: req.query.sort_by as string || 'submitted_at',
      sort_order: req.query.sort_order as 'asc' | 'desc' || 'desc'
    };

    const result = await feedbackService.getFeedbackList(
      filters,
      req.user?.id,
      req.user?.role
    );

    res.json({
      success: true,
      message: 'Feedback list retrieved successfully',
      data: result.data,
      pagination: result.pagination
    });
  })
);

/**
 * @swagger
 * /feedback/stats:
 *   get:
 *     summary: Get feedback statistics
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 */
router.get('/stats', 
  authMiddleware,
  query('date_from').optional().isISO8601().toDate(),
  query('date_to').optional().isISO8601().toDate(),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    const filters: any = {};
    
    if (req.query.date_from || req.query.date_to) {
      filters.date_range = {
        start: req.query.date_from || new Date('2024-01-01'),
        end: req.query.date_to || new Date()
      };
    }

    const stats = await feedbackService.getFeedbackStats(
      filters,
      req.user?.id,
      req.user?.role
    );

    res.json({
      success: true,
      message: 'Feedback statistics retrieved successfully',
      data: stats
    });
  })
);

/**
 * @swagger
 * /feedback/track/{feedbackId}:
 *   get:
 *     summary: Track feedback by ID (Public endpoint)
 *     tags: [Feedback]
 *     parameters:
 *       - in: path
 *         name: feedbackId
 *         required: true
 *         schema:
 *           type: string
 *         description: Feedback ID (e.g., FB-2024-001234)
 */
router.get('/track/:feedbackId', 
  optionalAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    // Get feedback by feedback_id (not UUID)
    const client = await req.app.locals.db.connect();
    
    try {
      const result = await client.query(
        `SELECT
          f.id, f.feedback_id, f.status, f.submitted_at, f.updated_at,
          f.acknowledged_at, f.resolved_at, f.rating, f.priority,
          f.citizen_name, f.citizen_mobile, f.service_name, f.comments,
          ac.name as assk_center_name, ac.kiosk_id,
          v.name as village_name, t.name as taluka_name, d.name as district_name,
          assigned_user.name as assigned_to_name,
          assigned_user.designation as assigned_to_designation,
          (SELECT COUNT(*) FROM feedback_actions WHERE feedback_id = f.id) as action_count
         FROM feedback f
         JOIN assk_centers ac ON f.assk_center_id = ac.id
         JOIN villages v ON ac.village_id = v.id
         JOIN talukas t ON v.taluka_id = t.id
         JOIN districts d ON t.district_id = d.id
         LEFT JOIN users assigned_user ON f.assigned_to = assigned_user.id
         WHERE f.feedback_id = $1 AND f.is_active = true`,
        [req.params.feedbackId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'FEEDBACK_NOT_FOUND',
            message: 'Feedback not found with the provided ID'
          }
        });
      }

      const feedback = result.rows[0];

      // Get timeline for public tracking
      const timelineResult = await client.query(
        `SELECT 
           'submitted' as event_type, submitted_at as event_time, 'Feedback submitted' as event_description
         FROM feedback WHERE id = $1
         UNION ALL
         SELECT 
           'acknowledged' as event_type, acknowledged_at as event_time, 'Feedback acknowledged by official' as event_description
         FROM feedback WHERE id = $1 AND acknowledged_at IS NOT NULL
         UNION ALL
         SELECT 
           'in_progress' as event_type, fa.created_at as event_time, 
           'Action initiated: ' || fa.title as event_description
         FROM feedback_actions fa WHERE fa.feedback_id = $1
         UNION ALL
         SELECT 
           'resolved' as event_type, resolved_at as event_time, 'Feedback resolved' as event_description
         FROM feedback WHERE id = $1 AND resolved_at IS NOT NULL
         ORDER BY event_time ASC`,
        [feedback.id]
      );

      res.json({
        success: true,
        message: 'Feedback tracking information retrieved successfully',
        data: {
          feedback_id: feedback.feedback_id,
          status: feedback.status,
          priority: feedback.priority,
          submitted_at: feedback.submitted_at,
          updated_at: feedback.updated_at,
          citizen_name: feedback.citizen_name,
          citizen_mobile: feedback.citizen_mobile,
          service_name: feedback.service_name,
          rating: feedback.rating,
          comments: feedback.comments,
          assk_center: {
            name: feedback.assk_center_name,
            kiosk_id: feedback.kiosk_id,
            location: `${feedback.village_name}, ${feedback.taluka_name}, ${feedback.district_name}`
          },
          assigned_to: feedback.assigned_to_name ? {
            name: feedback.assigned_to_name,
            designation: feedback.assigned_to_designation
          } : null,
          timeline: timelineResult.rows,
          action_count: parseInt(feedback.action_count)
        }
      });

    } finally {
      client.release();
    }
  })
);

/**
 * @swagger
 * /feedback/{id}:
 *   get:
 *     summary: Get feedback details
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 */
router.get('/:id', 
  authMiddleware,
  param('id').isUUID().withMessage('Valid feedback ID required'),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    const feedback = await feedbackService.getFeedbackById(
      req.params.id,
      req.user?.id,
      req.user?.role
    );

    res.json({
      success: true,
      message: 'Feedback details retrieved successfully',
      data: feedback
    });
  })
);

/**
 * @swagger
 * /feedback/{id}:
 *   put:
 *     summary: Update feedback
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 */
router.put('/:id', 
  authMiddleware,
  requirePermission(['feedback.update']),
  updateFeedbackValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    const feedback = await feedbackService.updateFeedback(
      req.params.id,
      req.body,
      req.user!.id
    );

    res.json({
      success: true,
      message: 'Feedback updated successfully',
      data: feedback
    });

    logger.info('Feedback updated', {
      feedbackId: feedback.feedback_id,
      updatedBy: req.user!.id,
      updates: Object.keys(req.body)
    });
  })
);

/**
 * @swagger
 * /feedback/{id}/actions:
 *   post:
 *     summary: Add action to feedback
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 */
router.post('/:id/actions', 
  authMiddleware,
  requirePermission(['feedback.update']),
  upload.single('evidence'),
  param('id').isUUID().withMessage('Valid feedback ID is required'),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    const remarks = (req.body.remarks || req.body.description || '').trim();
    const isResolution =
      req.body.action_type === 'resolution' ||
      req.body.action_type === 'response' ||
      Boolean(remarks);

    if (isResolution) {
      if (remarks.length < 10) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Remarks must be at least 10 characters',
          },
        });
      }

      const actionData = {
        feedback_id: req.params.id,
        action_type: 'response',
        title: req.body.title?.trim() || 'Official action taken',
        description: remarks,
        assigned_to: req.user!.id,
        assigned_by: req.user!.id,
        evidence_files: req.file ? [req.file.path] : [],
      };

      const action = await feedbackService.addFeedbackAction(actionData);

      if (req.body.status === 'resolved' || req.body.action_type === 'resolution') {
        await feedbackService.updateFeedback(
          req.params.id,
          { status: 'resolved' },
          req.user!.id
        );
      }

      return res.status(201).json({
        success: true,
        message: 'Feedback action added successfully',
        data: action,
      });
    }

    const actionData = {
      ...req.body,
      feedback_id: req.params.id,
      assigned_by: req.user!.id,
      assigned_to: req.body.assigned_to || req.user!.id,
      evidence_files: req.file ? [req.file.path] : req.body.evidence_files,
    };

    const action = await feedbackService.addFeedbackAction(actionData);

    res.status(201).json({
      success: true,
      message: 'Feedback action added successfully',
      data: action
    });

    logger.info('Feedback action added', {
      feedbackId: req.params.id,
      actionType: req.body.action_type,
      assignedTo: actionData.assigned_to,
      createdBy: req.user!.id
    });
  })
);

/**
 * @swagger
 * /feedback/bulk-update:
 *   post:
 *     summary: Bulk update feedback
 *     tags: [Feedback]
 *     security:
 *       - BearerAuth: []
 */
router.post('/bulk-update', 
  authMiddleware,
  requirePermission(['feedback.update']),
  body('feedback_ids').isArray().withMessage('Feedback IDs array is required'),
  body('updates').isObject().withMessage('Updates object is required'),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const feedbackService = new FeedbackService(req.app.locals.db);
    
    const { feedback_ids, updates } = req.body;
    const results = [];
    
    // Process each feedback update
    for (const feedbackId of feedback_ids) {
      try {
        const feedback = await feedbackService.updateFeedback(
          feedbackId,
          updates,
          req.user!.id
        );
        results.push({ id: feedbackId, success: true, data: feedback });
      } catch (error) {
        results.push({ 
          id: feedbackId, 
          success: false, 
          error: error instanceof Error ? error.message : 'Update failed' 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    res.json({
      success: true,
      message: `Bulk update completed: ${successCount} successful, ${failureCount} failed`,
      data: {
        results,
        summary: {
          total: feedback_ids.length,
          successful: successCount,
          failed: failureCount
        }
      }
    });

    logger.info('Bulk feedback update', {
      updatedBy: req.user!.id,
      total: feedback_ids.length,
      successful: successCount,
      failed: failureCount
    });
  })
);

export default router;