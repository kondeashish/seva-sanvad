import { Router } from 'express';
import { body, query, param, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { asyncHandler } from '../middleware/errorHandler';
import { authMiddleware, requireRole, requirePermission, AuthenticatedRequest } from '../middleware/auth';
import { UserService } from '../services/user.service';
import { logger } from '../utils/logger';

const router = Router();

// Configure multer for profile image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/profiles/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `profile_${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    // Allow only images
    const allowedTypes = /jpeg|jpg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only JPEG, JPG, and PNG images are allowed'));
    }
  }
});

// Validation rules
const createUserValidation = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('mobile')
    .matches(/^[0-9]{10}$/)
    .withMessage('Please provide a valid 10-digit mobile number'),
  body('role')
    .isIn(['VLE', 'TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR', 'ADMIN'])
    .withMessage('Invalid role'),
  body('password')
    .optional()
    .isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character'),
  body('department')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Department must not exceed 100 characters'),
  body('designation')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Designation must not exceed 100 characters'),
  body('district_id')
    .optional()
    .isUUID()
    .withMessage('Valid district ID required'),
  body('taluka_id')
    .optional()
    .isUUID()
    .withMessage('Valid taluka ID required'),
  body('assk_center_id')
    .optional()
    .isUUID()
    .withMessage('Valid ASSK center ID required'),
  body('status')
    .optional()
    .isIn(['active', 'inactive', 'suspended', 'pending'])
    .withMessage('Invalid status'),
  body('language')
    .optional()
    .isIn(['en', 'mr'])
    .withMessage('Invalid language')
];

const updateUserValidation = [
  param('id').isUUID().withMessage('Valid user ID required'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('mobile')
    .optional()
    .matches(/^[0-9]{10}$/)
    .withMessage('Please provide a valid 10-digit mobile number'),
  body('role')
    .optional()
    .isIn(['VLE', 'TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR', 'ADMIN'])
    .withMessage('Invalid role'),
  body('status')
    .optional()
    .isIn(['active', 'inactive', 'suspended', 'pending'])
    .withMessage('Invalid status')
];

const bulkOperationValidation = [
  body('operation_type')
    .isIn(['activate', 'deactivate', 'delete', 'update_role', 'update_permissions'])
    .withMessage('Invalid operation type'),
  body('user_ids')
    .isArray({ min: 1 })
    .withMessage('At least one user ID is required'),
  body('user_ids.*')
    .isUUID()
    .withMessage('Valid user IDs required'),
  body('parameters')
    .optional()
    .isObject()
    .withMessage('Parameters must be an object')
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
 * /users:
 *   get:
 *     summary: Get users list with filters and pagination
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.get('/', 
  authMiddleware,
  requirePermission(['users.read', 'users.manage']),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  // A single selected value arrives as a string (?status=active); wrap it in an
  // array so single-value filters work instead of failing validation.
  query('status').optional().customSanitizer((v) => (Array.isArray(v) ? v : [v])),
  query('role').optional().customSanitizer((v) => (Array.isArray(v) ? v : [v])),
  query('search').optional().trim(),
  query('sort_by').optional().isIn(['name', 'email', 'role', 'created_at', 'last_login_at']),
  query('sort_order').optional().isIn(['asc', 'desc']),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const filters = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      status: req.query.status as string[],
      role: req.query.role as string[],
      search_query: req.query.search as string,
      sort_by: req.query.sort_by as string || 'created_at',
      sort_order: req.query.sort_order as 'asc' | 'desc' || 'desc'
    };

    const result = await userService.getUsers(filters, req.user?.role);

    res.json({
      success: true,
      message: 'Users list retrieved successfully',
      data: result.data,
      pagination: result.pagination
    });
  })
);

/**
 * @swagger
 * /users/analytics:
 *   get:
 *     summary: Get user analytics and statistics
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.get('/analytics', 
  authMiddleware,
  requirePermission(['users.read', 'users.manage', 'analytics.view']),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const analytics = await userService.getUserAnalytics();

    res.json({
      success: true,
      message: 'User analytics retrieved successfully',
      data: analytics
    });
  })
);

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get user details by ID
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.get('/:id', 
  authMiddleware,
  requirePermission(['users.read', 'users.manage']),
  param('id').isUUID().withMessage('Valid user ID required'),
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const user = await userService.getUserById(req.params.id);

    res.json({
      success: true,
      message: 'User details retrieved successfully',
      data: user
    });
  })
);

/**
 * @swagger
 * /users:
 *   post:
 *     summary: Create new user
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.post('/', 
  authMiddleware,
  requirePermission(['users.create', 'users.manage']),
  upload.single('profile_image'),
  createUserValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const userData = {
      ...req.body,
      mobile: req.body.mobile.replace(/\D/g, ''), // Remove non-digits
      created_by: req.user!.id,
      profile_image: req.file ? req.file.path : undefined
    };

    const user = await userService.createUser(userData);

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        ...user,
        temporary_password_note: user.temporary_password ? 
          'Temporary password generated. User must change password on first login.' : 
          undefined
      }
    });

    logger.info('User created via API', {
      userId: user.id,
      email: user.email,
      role: user.role,
      createdBy: req.user!.id
    });
  })
);

/**
 * @swagger
 * /users/{id}:
 *   put:
 *     summary: Update user
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.put('/:id', 
  authMiddleware,
  requirePermission(['users.update', 'users.manage']),
  upload.single('profile_image'),
  updateUserValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const updateData = {
      ...req.body,
      updated_by: req.user!.id,
      profile_image: req.file ? req.file.path : undefined
    };

    // Remove undefined fields
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const user = await userService.updateUser(req.params.id, updateData);

    res.json({
      success: true,
      message: 'User updated successfully',
      data: user
    });

    logger.info('User updated via API', {
      userId: req.params.id,
      updatedBy: req.user!.id,
      changes: Object.keys(updateData).filter(key => key !== 'updated_by')
    });
  })
);

/**
 * @swagger
 * /users/bulk-operation:
 *   post:
 *     summary: Perform bulk operations on users
 *     tags: [User Management]
 *     security:
 *       - BearerAuth: []
 */
router.post('/bulk-operation', 
  authMiddleware,
  requirePermission(['users.update', 'users.manage']),
  bulkOperationValidation,
  handleValidationErrors,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const userService = new UserService(req.app.locals.db);
    
    const operation = {
      type: req.body.operation_type,
      user_ids: req.body.user_ids,
      parameters: req.body.parameters,
      created_by: req.user!.id
    };

    const result = await userService.bulkOperation(operation);

    res.json({
      success: true,
      message: `Bulk ${operation.type} operation completed`,
      data: result
    });

    logger.info('Bulk user operation completed', {
      operation: operation.type,
      userCount: operation.user_ids.length,
      executedBy: req.user!.id,
      successful: result.successful,
      failed: result.failed
    });
  })
);

export default router;