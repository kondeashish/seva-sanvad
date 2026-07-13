import { z } from 'zod';
import { UserRole, FeedbackStatus, FeedbackPriority } from './enums';

// Common validation schemas
export const UUIDSchema = z.string().uuid();
export const EmailSchema = z.string().email();
export const MobileSchema = z.string().regex(/^[6-9]\d{9}$/, 'Invalid mobile number');
export const PincodeSchema = z.string().regex(/^\d{6}$/, 'Invalid pincode');
export const AadharSchema = z.string().regex(/^\d{12}$/, 'Invalid Aadhar number');
export const PANSchema = z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN number');

// Password validation
export const PasswordSchema = z.string()
  .min(12, 'Password must be at least 12 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/\d/, 'Password must contain at least one number')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain at least one special character');

// User validation schemas
export const LoginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
  remember_me: z.boolean().optional()
});

export const CreateUserSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: EmailSchema,
  mobile: MobileSchema,
  name: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.nativeEnum(UserRole),
  password: PasswordSchema,
  district_id: UUIDSchema.optional(),
  taluka_id: UUIDSchema.optional(),
  assk_center_id: UUIDSchema.optional()
});

export const UpdateUserSchema = CreateUserSchema.partial().omit({ username: true, password: true });

export const ChangePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: PasswordSchema
});

// Feedback validation schemas
export const FeedbackRatingSchema = z.number().min(1).max(5, 'Rating must be between 1 and 5');

export const SubmitFeedbackSchema = z.object({
  assk_center_id: UUIDSchema,
  service_id: UUIDSchema.optional(),
  citizen_name: z.string().min(2, 'Name must be at least 2 characters'),
  citizen_mobile: MobileSchema,
  citizen_email: EmailSchema.optional(),
  service_name: z.string().optional(),
  application_id: z.string().optional(),
  rating: FeedbackRatingSchema,
  questions_responses: z.record(z.any()),
  comments: z.string().max(2000, 'Comments cannot exceed 2000 characters').optional(),
  submission_source: z.string(),
  qr_code_scanned: z.boolean()
});

export const UpdateFeedbackSchema = z.object({
  status: z.nativeEnum(FeedbackStatus).optional(),
  priority: z.nativeEnum(FeedbackPriority).optional(),
  assigned_to: UUIDSchema.optional(),
  remarks: z.string().max(2000, 'Remarks cannot exceed 2000 characters').optional(),
  attachments: z.array(z.any()).optional()
});

export const FeedbackQuerySchema = z.object({
  assk_center_id: UUIDSchema.optional(),
  status: z.nativeEnum(FeedbackStatus).optional(),
  priority: z.nativeEnum(FeedbackPriority).optional(),
  assigned_to: UUIDSchema.optional(),
  from_date: z.string().datetime().optional(),
  to_date: z.string().datetime().optional(),
  rating_min: z.number().min(1).max(5).optional(),
  rating_max: z.number().min(1).max(5).optional(),
  page: z.number().positive().default(1),
  limit: z.number().positive().max(100).default(10),
  sort_by: z.string().optional(),
  sort_order: z.enum(['asc', 'desc']).default('desc')
});

// ASSK Center validation schemas
export const CreateASSKCenterSchema = z.object({
  village_id: UUIDSchema,
  center_name: z.string().min(2, 'Center name must be at least 2 characters'),
  kiosk_id: z.string().min(1, 'Kiosk ID is required'),
  address: z.string().min(10, 'Address must be at least 10 characters'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  contact_mobile: MobileSchema.optional(),
  contact_email: EmailSchema.optional(),
  operational_hours: z.record(z.any()).optional(),
  services_offered: z.array(z.string()).optional()
});

export const UpdateASSKCenterSchema = CreateASSKCenterSchema.partial().omit({ village_id: true });

// VLE validation schemas
export const CreateVLESchema = z.object({
  assk_center_id: UUIDSchema,
  name: z.string().min(2, 'Name must be at least 2 characters'),
  mobile: MobileSchema,
  email: EmailSchema.optional(),
  address: z.string().optional(),
  aadhar_number: AadharSchema.optional(),
  pan_number: PANSchema.optional(),
  bank_account_number: z.string().optional(),
  ifsc_code: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code').optional()
});

export const UpdateVLESchema = CreateVLESchema.partial().omit({ assk_center_id: true });

// Escalation validation schemas
export const EscalateSchema = z.object({
  escalation_reason: z.string().min(10, 'Escalation reason must be at least 10 characters'),
  escalation_notes: z.string().max(2000, 'Notes cannot exceed 2000 characters').optional()
});

// Notification validation schemas
export const SendNotificationSchema = z.object({
  feedback_id: UUIDSchema.optional(),
  user_id: UUIDSchema.optional(),
  notification_type: z.enum(['SMS', 'EMAIL', 'PUSH', 'SYSTEM']),
  recipient_mobile: MobileSchema.optional(),
  recipient_email: EmailSchema.optional(),
  subject: z.string().optional(),
  message_content: z.string().min(1, 'Message content is required'),
  template_name: z.string().optional(),
  template_data: z.record(z.any()).optional(),
  scheduled_at: z.string().datetime().optional()
});

// QR Code validation schemas
export const GenerateQRCodeSchema = z.object({
  assk_center_id: UUIDSchema,
  service_id: UUIDSchema.optional(),
  custom_data: z.record(z.any()).optional()
});

// Report validation schemas
export const GenerateReportSchema = z.object({
  report_type: z.enum(['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'ANNUAL', 'CUSTOM']),
  from_date: z.string().datetime(),
  to_date: z.string().datetime(),
  filters: z.object({
    district_id: UUIDSchema.optional(),
    taluka_id: UUIDSchema.optional(),
    assk_center_id: UUIDSchema.optional(),
    status: z.array(z.nativeEnum(FeedbackStatus)).optional(),
    priority: z.array(z.nativeEnum(FeedbackPriority)).optional(),
    rating_min: z.number().min(1).max(5).optional(),
    rating_max: z.number().min(1).max(5).optional()
  }).optional(),
  format: z.enum(['PDF', 'EXCEL', 'CSV'])
});

// Search validation schemas
export const SearchSchema = z.object({
  query: z.string().min(1, 'Search query is required'),
  entity_types: z.array(z.string()).optional(),
  filters: z.record(z.any()).optional(),
  page: z.number().positive().default(1),
  limit: z.number().positive().max(100).default(10)
});

// Pagination validation schema
export const PaginationSchema = z.object({
  page: z.number().positive().default(1),
  limit: z.number().positive().max(100).default(10)
});

// File upload validation schemas
export const FileUploadSchema = z.object({
  filename: z.string(),
  mimetype: z.string().refine(
    (type) => ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(type),
    'File type not supported'
  ),
  size: z.number().max(10485760, 'File size cannot exceed 10MB')
});

// Geographic validation schemas
export const LocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180)
});

// Date range validation schema
export const DateRangeSchema = z.object({
  from_date: z.string().datetime(),
  to_date: z.string().datetime()
}).refine(
  (data) => new Date(data.from_date) <= new Date(data.to_date),
  'End date must be after start date'
);

// Custom validation functions
export const validateIndianMobile = (mobile: string): boolean => {
  return /^[6-9]\d{9}$/.test(mobile);
};

export const validateAadhar = (aadhar: string): boolean => {
  return /^\d{12}$/.test(aadhar);
};

export const validatePAN = (pan: string): boolean => {
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(pan);
};

export const validateIFSC = (ifsc: string): boolean => {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc);
};

export const validatePincode = (pincode: string): boolean => {
  return /^\d{6}$/.test(pincode);
};

// Sanitization functions
export const sanitizeString = (input: string): string => {
  return input.trim().replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
};

export const sanitizeMobile = (mobile: string): string => {
  return mobile.replace(/\D/g, '').slice(-10);
};

// Export all schemas for validation
export const ValidationSchemas = {
  Login: LoginSchema,
  CreateUser: CreateUserSchema,
  UpdateUser: UpdateUserSchema,
  ChangePassword: ChangePasswordSchema,
  SubmitFeedback: SubmitFeedbackSchema,
  UpdateFeedback: UpdateFeedbackSchema,
  FeedbackQuery: FeedbackQuerySchema,
  CreateASSKCenter: CreateASSKCenterSchema,
  UpdateASSKCenter: UpdateASSKCenterSchema,
  CreateVLE: CreateVLESchema,
  UpdateVLE: UpdateVLESchema,
  Escalate: EscalateSchema,
  SendNotification: SendNotificationSchema,
  GenerateQRCode: GenerateQRCodeSchema,
  GenerateReport: GenerateReportSchema,
  Search: SearchSchema,
  Pagination: PaginationSchema,
  FileUpload: FileUploadSchema,
  Location: LocationSchema,
  DateRange: DateRangeSchema
};

export type ValidationSchemaKeys = keyof typeof ValidationSchemas;