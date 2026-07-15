import { Pool, PoolClient } from 'pg';
import { logger } from '../utils/logger';
import { executeTransaction } from '../config/database';
import { emailService } from './email.service';
import { CitizenProfileService } from './citizen-profile.service';

export interface FeedbackSubmission {
  // Citizen information
  citizen_name: string;
  citizen_mobile: string;
  citizen_email?: string;
  
  // ASSK Center (from QR code or selection)
  assk_center_id: string;
  
  // Service information
  has_availed_service: boolean;
  service_name?: string;
  application_id?: string;
  
  // Questionnaire responses
  information_provided_properly?: boolean;
  rate_chart_displayed?: boolean;
  excess_fee_charged?: boolean;
  receipt_provided?: boolean;
  service_satisfaction?: boolean;
  
  // Rating and comments
  rating: number; // 1-5
  comments?: string;

  // Citizen opted (rating 1-2 only) to escalate to a higher authority
  wants_escalation?: boolean;

  // Metadata
  submission_method?: string;
  ip_address?: string;
  user_agent?: string;
  geolocation?: any;

  // Dynamic questionnaire responses (DB-driven questions)
  responses?: Array<{ question_id: string; response_value: string }>;
}

export interface FeedbackFilter {
  status?: string[];
  rating?: number[];
  assk_center_id?: string[];
  district_id?: string[];
  taluka_id?: string;
  date_range?: {
    start: Date;
    end: Date;
  };
  search_query?: string;
  assigned_to?: string[];
  priority?: string[];
  has_attachments?: boolean;
  kiosk_id?: string;
  vle_name?: string;
  village_name?: string;
  service_name?: string;
  rating_band?: 'low' | 'high';
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface FeedbackUpdate {
  status?: string;
  assigned_to?: string;
  assigned_by?: string;
  priority?: string;
  tags?: string[];
  category?: string;
  follow_up_required?: boolean;
  follow_up_date?: Date;
}

export interface FeedbackAction {
  feedback_id: string;
  action_type: string;
  title: string;
  description: string;
  assigned_to: string;
  assigned_by: string;
  requires_approval?: boolean;
  planned_completion_date?: Date;
  evidence_files?: string[];
  preventive_measures?: string;
  policy_updates?: string;
  impact_description?: string;
  beneficiaries_count?: number;
  cost_involved?: number;
}

export interface FeedbackStats {
  total_feedback: number;
  pending_feedback: number;
  resolved_feedback: number;
  average_rating: number;
  ratings_distribution: { [key: number]: number };
  status_distribution: { [key: string]: number };
  monthly_trends: Array<{
    month: string;
    count: number;
    avg_rating: number;
  }>;
  top_issues: Array<{
    category: string;
    count: number;
    avg_rating: number;
  }>;
  resolution_times: {
    avg_hours: number;
    within_sla: number;
    overdue: number;
  };
}

export class FeedbackService {
  private db: Pool;
  private citizenProfiles: CitizenProfileService;

  constructor(db: Pool) {
    this.db = db;
    this.citizenProfiles = new CitizenProfileService(db);
  }

  /**
   * Submit new feedback
   */
  async submitFeedback(feedbackData: FeedbackSubmission): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      // Recognize the citizen (or create a lightweight, login-less profile) by
      // mobile so returning citizens are linked across submissions.
      const citizen = await this.citizenProfiles.findOrCreateByMobile(
        feedbackData.citizen_mobile,
        feedbackData.citizen_name,
        feedbackData.citizen_email || null,
        client
      );

      // Citizen may only opt into escalation on a negative (1-2) rating
      const citizenRequestedEscalation = Boolean(feedbackData.wants_escalation) && feedbackData.rating <= 2;

      // Insert feedback
      const feedbackResult = await client.query(
        `INSERT INTO feedback (
          citizen_name, citizen_mobile, citizen_email, citizen_id, assk_center_id,
          has_availed_service, service_name, application_id,
          information_provided_properly, rate_chart_displayed,
          excess_fee_charged, receipt_provided, service_satisfaction,
          rating, comments, submission_method, ip_address, user_agent, geolocation,
          citizen_requested_escalation
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20
        ) RETURNING *`,
        [
          feedbackData.citizen_name,
          feedbackData.citizen_mobile,
          feedbackData.citizen_email || null,
          citizen.id,
          feedbackData.assk_center_id,
          feedbackData.has_availed_service,
          feedbackData.service_name || null,
          feedbackData.application_id || null,
          feedbackData.information_provided_properly,
          feedbackData.rate_chart_displayed,
          feedbackData.excess_fee_charged,
          feedbackData.receipt_provided,
          feedbackData.service_satisfaction,
          feedbackData.rating,
          feedbackData.comments || null,
          feedbackData.submission_method || 'qr_code',
          feedbackData.ip_address,
          feedbackData.user_agent,
          feedbackData.geolocation || null,
          citizenRequestedEscalation
        ]
      );

      const feedback = feedbackResult.rows[0];

      // Store dynamic questionnaire responses (DB-driven questions), if provided
      if (Array.isArray(feedbackData.responses) && feedbackData.responses.length > 0) {
        for (const r of feedbackData.responses) {
          if (!r || !r.question_id) continue;
          await client.query(
            `INSERT INTO feedback_question_responses (feedback_id, question_id, response_value)
             VALUES ($1, $2, $3)
             ON CONFLICT (feedback_id, question_id) DO UPDATE SET response_value = EXCLUDED.response_value`,
            [feedback.id, r.question_id, r.response_value != null ? String(r.response_value) : null]
          );
        }
      }

      // Get ASSK center details for assignment
      const asskResult = await client.query(
        `SELECT ac.*, v.taluka_id, t.district_id
         FROM assk_centers ac
         JOIN villages v ON ac.village_id = v.id
         JOIN talukas t ON v.taluka_id = t.id
         WHERE ac.id = $1`,
        [feedbackData.assk_center_id]
      );

      if (asskResult.rows.length === 0) {
        throw new Error('ASSK Center not found');
      }

      const asskCenter = asskResult.rows[0];

      // Auto-assign to Tahsildar based on ASSK center location
      const tahsildarResult = await client.query(
        `SELECT id FROM users 
         WHERE role = 'TAHSILDAR' 
           AND taluka_id = $1 
           AND status = 'active' 
         LIMIT 1`,
        [asskCenter.taluka_id]
      );

      if (tahsildarResult.rows.length > 0) {
        const tahsildarId = tahsildarResult.rows[0].id;
        
        await client.query(
          `UPDATE feedback 
           SET assigned_to = $1, assigned_at = NOW(), status = 'acknowledged'
           WHERE id = $2`,
          [tahsildarId, feedback.id]
        );

        feedback.assigned_to = tahsildarId;
        feedback.status = 'acknowledged';
      }

      // Citizen opted to escalate (rating 1-2): trigger the same real effect as an
      // official escalation — status -> 'escalated' + an escalation_history row.
      if (citizenRequestedEscalation && feedback.assigned_to) {
        await client.query(
          `INSERT INTO escalation_history (
            feedback_id, escalation_level, escalation_type,
            escalated_to, reason, trigger_condition
          ) VALUES ($1, 1, 'complaint', $2, $3, 'citizen_complaint')`,
          [
            feedback.id,
            feedback.assigned_to,
            'Citizen requested escalation to higher authority at submission time.',
          ]
        );

        await client.query(
          `UPDATE feedback SET status = 'escalated', updated_at = NOW() WHERE id = $1`,
          [feedback.id]
        );

        feedback.status = 'escalated';
      }

      // Create notification for assigned official
      if (feedback.assigned_to) {
        await client.query(
          `INSERT INTO notifications (
            user_id, type, title, message, category, 
            related_type, related_id, channels, priority
          ) VALUES (
            $1, 'feedback_assigned', 'New Feedback Assigned', 
            'A new feedback has been assigned to you from ' || $2,
            'feedback', 'feedback', $3, ARRAY['in_app', 'email'], 
            CASE WHEN $4 <= 2 THEN 'urgent' ELSE 'normal' END
          )`,
          [
            feedback.assigned_to,
            asskCenter.name,
            feedback.id,
            feedback.rating
          ]
        );
      }

      // Create notification for citizen (confirmation)
      await this.createCitizenNotification(client, feedback);

      logger.info('Feedback submitted successfully', {
        feedbackId: feedback.feedback_id,
        asskCenterId: feedbackData.assk_center_id,
        rating: feedbackData.rating,
        citizenMobile: feedbackData.citizen_mobile
      });

      return {
        id: feedback.id,
        feedback_id: feedback.feedback_id,
        status: feedback.status,
        submitted_at: feedback.submitted_at,
        assigned_to: feedback.assigned_to,
        assk_center: {
          id: asskCenter.id,
          name: asskCenter.name,
          kiosk_id: asskCenter.kiosk_id
        }
      };
    });
  }

  /**
   * Get feedback by ID
   */
  async getFeedbackById(feedbackId: string, userId?: string, userRole?: string): Promise<any> {
    const client = await this.db.connect();
    
    try {
      let query = `
        SELECT 
          f.*,
          ac.name as assk_center_name,
          ac.kiosk_id,
          ac.address as assk_address,
          v.name as village_name,
          t.name as taluka_name,
          d.name as district_name,
          assigned_user.name as assigned_to_name,
          assigned_user.designation as assigned_to_designation,
          creator.name as assigned_by_name
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        LEFT JOIN users assigned_user ON f.assigned_to = assigned_user.id
        LEFT JOIN users creator ON f.assigned_by = creator.id
        WHERE f.id = $1 AND f.is_active = true
      `;

      const params = [feedbackId];

      // Add jurisdiction filters based on user role
      if (userId && userRole && userRole !== 'ADMIN') {
        query += this.buildJurisdictionFilter(userRole, params.length);
        params.push(userId);
      }

      const result = await client.query(query, params);

      if (result.rows.length === 0) {
        throw new Error('Feedback not found or access denied');
      }

      const feedback = result.rows[0];

      // Get attachments
      const attachmentsResult = await client.query(
        'SELECT * FROM feedback_attachments WHERE feedback_id = $1 ORDER BY uploaded_at',
        [feedbackId]
      );

      // Get actions
      const actionsResult = await client.query(
        `SELECT fa.*, 
           assigned_user.name as assigned_to_name,
           creator.name as created_by_name
         FROM feedback_actions fa
         LEFT JOIN users assigned_user ON fa.assigned_to = assigned_user.id
         LEFT JOIN users creator ON fa.created_by = creator.id
         WHERE fa.feedback_id = $1
         ORDER BY fa.created_at DESC`,
        [feedbackId]
      );

      // Get escalation history
      const escalationResult = await client.query(
        `SELECT eh.*,
           from_user.name as escalated_from_name,
           to_user.name as escalated_to_name,
           by_user.name as escalated_by_name
         FROM escalation_history eh
         LEFT JOIN users from_user ON eh.escalated_from = from_user.id
         LEFT JOIN users to_user ON eh.escalated_to = to_user.id
         LEFT JOIN users by_user ON eh.escalated_by = by_user.id
         WHERE eh.feedback_id = $1
         ORDER BY eh.created_at DESC`,
        [feedbackId]
      );

      // Get dynamic questionnaire responses (question + citizen's answer)
      const questionResponsesResult = await client.query(
        `SELECT
           qq.question_order,
           qq.question_en,
           qq.question_mr,
           qq.question_type,
           fqr.response_value
         FROM feedback_question_responses fqr
         JOIN questionnaire_questions qq ON fqr.question_id = qq.id
         WHERE fqr.feedback_id = $1
         ORDER BY qq.question_order ASC`,
        [feedbackId]
      );

      return {
        ...feedback,
        attachments: attachmentsResult.rows,
        actions: actionsResult.rows,
        escalation_history: escalationResult.rows,
        question_responses: questionResponsesResult.rows
      };

    } finally {
      client.release();
    }
  }

  /**
   * Get feedback list with filters
   */
  async getFeedbackList(filters: FeedbackFilter, userId?: string, userRole?: string): Promise<any> {
    const client = await this.db.connect();
    
    try {
      const page = filters.page || 1;
      const limit = Math.min(filters.limit || 20, 100);
      const offset = (page - 1) * limit;

      let whereConditions = ['f.is_active = true'];
      let params: any[] = [];
      let paramIndex = 1;

      // Add jurisdiction filters
      if (userId && userRole && userRole !== 'ADMIN') {
        const jurisdictionFilter = this.buildJurisdictionFilter(userRole, paramIndex);
        whereConditions.push(jurisdictionFilter);
        params.push(userId);
        paramIndex++;
      }

      // Apply filters
      if (filters.status?.length) {
        whereConditions.push(`f.status = ANY($${paramIndex})`);
        params.push(filters.status);
        paramIndex++;
      }

      if (filters.rating?.length) {
        whereConditions.push(`f.rating = ANY($${paramIndex})`);
        params.push(filters.rating);
        paramIndex++;
      }

      if (filters.assk_center_id?.length) {
        whereConditions.push(`f.assk_center_id = ANY($${paramIndex})`);
        params.push(filters.assk_center_id);
        paramIndex++;
      }

      if (filters.date_range) {
        whereConditions.push(`f.submitted_at BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        params.push(filters.date_range.start, filters.date_range.end);
        paramIndex += 2;
      }

      if (filters.search_query) {
        whereConditions.push(`(
          f.citizen_name ILIKE $${paramIndex} OR 
          f.comments ILIKE $${paramIndex} OR 
          ac.name ILIKE $${paramIndex} OR
          ac.vle_name ILIKE $${paramIndex} OR
          ac.kiosk_id ILIKE $${paramIndex} OR
          v.name ILIKE $${paramIndex} OR
          f.service_name ILIKE $${paramIndex} OR
          f.feedback_id ILIKE $${paramIndex}
        )`);
        params.push(`%${filters.search_query}%`);
        paramIndex++;
      }

      if (filters.kiosk_id) {
        whereConditions.push(`ac.kiosk_id ILIKE $${paramIndex}`);
        params.push(`%${filters.kiosk_id}%`);
        paramIndex++;
      }

      if (filters.vle_name) {
        whereConditions.push(`ac.vle_name ILIKE $${paramIndex}`);
        params.push(`%${filters.vle_name}%`);
        paramIndex++;
      }

      if (filters.village_name) {
        whereConditions.push(`v.name ILIKE $${paramIndex}`);
        params.push(`%${filters.village_name}%`);
        paramIndex++;
      }

      if (filters.service_name) {
        whereConditions.push(`f.service_name ILIKE $${paramIndex}`);
        params.push(`%${filters.service_name}%`);
        paramIndex++;
      }

      if (filters.taluka_id) {
        whereConditions.push(`t.id = $${paramIndex}`);
        params.push(filters.taluka_id);
        paramIndex++;
      }

      if (filters.rating_band === 'low') {
        whereConditions.push(`f.rating <= 3`);
      } else if (filters.rating_band === 'high') {
        whereConditions.push(`f.rating >= 3`);
      }

      if (filters.assigned_to?.length) {
        whereConditions.push(`f.assigned_to = ANY($${paramIndex})`);
        params.push(filters.assigned_to);
        paramIndex++;
      }

      if (filters.priority?.length) {
        whereConditions.push(`f.priority = ANY($${paramIndex})`);
        params.push(filters.priority);
        paramIndex++;
      }

      // Build ORDER BY clause
      const sortBy = filters.sort_by || 'submitted_at';
      const sortOrder = filters.sort_order || 'desc';
      const orderBy = `ORDER BY f.${sortBy} ${sortOrder.toUpperCase()}`;

      // Main query
      const query = `
        SELECT 
          f.id, f.feedback_id, f.citizen_name, f.citizen_mobile, 
          f.rating, f.status, f.priority, f.submitted_at, f.assigned_at,
          f.resolved_at, f.comments, f.category, f.tags,
          ac.name as assk_center_name, ac.kiosk_id,
          v.name as village_name, t.name as taluka_name, d.name as district_name,
          assigned_user.name as assigned_to_name,
          assigned_user.designation as assigned_to_designation,
          ac.vle_name,
          f.service_name,
          EXTRACT(DAY FROM NOW() - f.submitted_at)::int as aging_days,
          CASE WHEN f.resolved_at IS NOT NULL
            THEN EXTRACT(DAY FROM f.resolved_at - f.submitted_at)::int
            ELSE NULL END as resolution_days,
          CASE 
            WHEN f.status IN ('submitted', 'acknowledged') AND f.submitted_at < NOW() - INTERVAL '24 hours' 
            THEN true ELSE false 
          END as is_overdue,
          (SELECT COUNT(*) FROM feedback_attachments WHERE feedback_id = f.id) as attachment_count,
          (SELECT COUNT(*) FROM feedback_actions WHERE feedback_id = f.id) as action_count
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        LEFT JOIN users assigned_user ON f.assigned_to = assigned_user.id
        WHERE ${whereConditions.join(' AND ')}
        ${orderBy}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);

      // Count query for pagination
      const countQuery = `
        SELECT COUNT(*) as total
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        WHERE ${whereConditions.join(' AND ')}
      `;

      const [feedbackResult, countResult] = await Promise.all([
        client.query(query, params),
        client.query(countQuery, params.slice(0, -2)) // Remove limit and offset for count
      ]);

      const total = parseInt(countResult.rows[0].total);
      const totalPages = Math.ceil(total / limit);

      const rows = feedbackResult.rows.map((row) => {
        if (userRole === 'VLE') {
          return {
            ...row,
            citizen_name: 'Citizen',
            citizen_mobile: null,
            citizen_email: null,
          };
        }
        return row;
      });

      return {
        data: rows,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      };

    } finally {
      client.release();
    }
  }

  /**
   * Update feedback
   */
  async updateFeedback(feedbackId: string, updates: FeedbackUpdate, userId: string): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      // Build update fields
      const updateFields = [];
      const params: any[] = [feedbackId];
      let paramIndex = 2;

      if (updates.status !== undefined) {
        updateFields.push(`status = $${paramIndex}`);
        params.push(updates.status);
        paramIndex++;

        // Set resolved_at if status is resolved
        if (updates.status === 'resolved') {
          updateFields.push(`resolved_at = NOW()`);
        }
      }

      if (updates.assigned_to !== undefined) {
        updateFields.push(`assigned_to = $${paramIndex}`);
        params.push(updates.assigned_to);
        paramIndex++;
        
        updateFields.push(`assigned_by = $${paramIndex}`);
        params.push(userId);
        paramIndex++;
        
        updateFields.push(`assigned_at = NOW()`);
      }

      if (updates.priority !== undefined) {
        updateFields.push(`priority = $${paramIndex}`);
        params.push(updates.priority);
        paramIndex++;
      }

      if (updates.tags !== undefined) {
        updateFields.push(`tags = $${paramIndex}`);
        params.push(updates.tags);
        paramIndex++;
      }

      if (updates.category !== undefined) {
        updateFields.push(`category = $${paramIndex}`);
        params.push(updates.category);
        paramIndex++;
      }

      if (updates.follow_up_required !== undefined) {
        updateFields.push(`follow_up_required = $${paramIndex}`);
        params.push(updates.follow_up_required);
        paramIndex++;
      }

      if (updates.follow_up_date !== undefined) {
        updateFields.push(`follow_up_date = $${paramIndex}`);
        params.push(updates.follow_up_date);
        paramIndex++;
      }

      if (updateFields.length === 0) {
        throw new Error('No valid update fields provided');
      }

      const query = `
        UPDATE feedback 
        SET ${updateFields.join(', ')}, updated_at = NOW()
        WHERE id = $1 AND is_active = true
        RETURNING *
      `;

      const result = await client.query(query, params);

      if (result.rows.length === 0) {
        throw new Error('Feedback not found or access denied');
      }

      const feedback = result.rows[0];

      // Create notifications for status changes
      if (updates.status && updates.assigned_to) {
        await client.query(
          `INSERT INTO notifications (
            user_id, type, title, message, category, 
            related_type, related_id, channels, priority
          ) VALUES (
            $1, 'feedback_status_updated', 'Feedback Status Updated', 
            'Feedback ' || $2 || ' status changed to ' || $3,
            'feedback', 'feedback', $4, ARRAY['in_app', 'email'], 'normal'
          )`,
          [updates.assigned_to, feedback.feedback_id, updates.status, feedback.id]
        );
      }

      logger.info('Feedback updated successfully', {
        feedbackId: feedback.feedback_id,
        updatedBy: userId,
        updates: Object.keys(updates)
      });

      return feedback;
    });
  }

  /**
   * Add action to feedback
   */
  async addFeedbackAction(actionData: FeedbackAction): Promise<any> {
    return executeTransaction(async (client: PoolClient) => {
      const result = await client.query(
        `INSERT INTO feedback_actions (
          feedback_id, action_type, title, description, assigned_to, assigned_by,
          requires_approval, planned_completion_date, evidence_files,
          preventive_measures, policy_updates, impact_description,
          beneficiaries_count, cost_involved, created_by
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $6
        ) RETURNING *`,
        [
          actionData.feedback_id,
          actionData.action_type,
          actionData.title,
          actionData.description,
          actionData.assigned_to,
          actionData.assigned_by,
          actionData.requires_approval || false,
          actionData.planned_completion_date,
          actionData.evidence_files || [],
          actionData.preventive_measures,
          actionData.policy_updates,
          actionData.impact_description,
          actionData.beneficiaries_count,
          actionData.cost_involved
        ]
      );

      const action = result.rows[0];

      // Update feedback status to in_progress
      await client.query(
        'UPDATE feedback SET status = $1 WHERE id = $2',
        ['in_progress', actionData.feedback_id]
      );

      // Create notification for assigned user
      await client.query(
        `INSERT INTO notifications (
          user_id, type, title, message, category,
          related_type, related_id, channels, priority
        ) VALUES (
          $1, 'action_assigned', 'New Action Assigned',
          'A new action has been assigned to you: ' || $2,
          'feedback', 'feedback_action', $3, ARRAY['in_app', 'email'], 'high'
        )`,
        [actionData.assigned_to, actionData.title, action.id]
      );

      logger.info('Feedback action added', {
        actionId: action.id,
        feedbackId: actionData.feedback_id,
        actionType: actionData.action_type,
        assignedTo: actionData.assigned_to
      });

      return action;
    });
  }

  /**
   * Get feedback statistics
   */
  async getFeedbackStats(filters: any, userId?: string, userRole?: string): Promise<FeedbackStats> {
    const client = await this.db.connect();
    
    try {
      let whereConditions = ['f.is_active = true'];
      let params: any[] = [];
      let paramIndex = 1;

      // Add jurisdiction filters
      if (userId && userRole && userRole !== 'ADMIN') {
        const jurisdictionFilter = this.buildJurisdictionFilter(userRole, paramIndex);
        whereConditions.push(jurisdictionFilter);
        params.push(userId);
        paramIndex++;
      }

      // Add date range if provided
      if (filters.date_range) {
        whereConditions.push(`f.submitted_at BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        params.push(filters.date_range.start, filters.date_range.end);
        paramIndex += 2;
      }

      const whereClause = whereConditions.join(' AND ');

      // Basic stats
      const statsQuery = `
        SELECT 
          COUNT(*) as total_feedback,
          COUNT(CASE WHEN f.status IN ('submitted', 'acknowledged', 'in_progress') THEN 1 END) as pending_feedback,
          COUNT(CASE WHEN f.status = 'resolved' THEN 1 END) as resolved_feedback,
          ROUND(AVG(f.rating)::numeric, 2) as average_rating
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        WHERE ${whereClause}
      `;

      const statsResult = await client.query(statsQuery, params);
      const stats = statsResult.rows[0];

      // Rating distribution
      const ratingQuery = `
        SELECT f.rating AS rating, COUNT(*) as count
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        WHERE ${whereClause}
        GROUP BY f.rating
        ORDER BY f.rating
      `;

      const ratingResult = await client.query(ratingQuery, params);
      const ratingsDistribution = ratingResult.rows.reduce((acc, row) => {
        acc[row.rating] = parseInt(row.count);
        return acc;
      }, {});

      // Status distribution
      const statusQuery = `
        SELECT f.status AS status, COUNT(*) as count
        FROM feedback f
        JOIN assk_centers ac ON f.assk_center_id = ac.id
        JOIN villages v ON ac.village_id = v.id
        JOIN talukas t ON v.taluka_id = t.id
        JOIN districts d ON t.district_id = d.id
        WHERE ${whereClause}
        GROUP BY f.status
        ORDER BY f.status
      `;

      const statusResult = await client.query(statusQuery, params);
      const statusDistribution = statusResult.rows.reduce((acc, row) => {
        acc[row.status] = parseInt(row.count);
        return acc;
      }, {});

      return {
        total_feedback: parseInt(stats.total_feedback),
        pending_feedback: parseInt(stats.pending_feedback),
        resolved_feedback: parseInt(stats.resolved_feedback),
        average_rating: parseFloat(stats.average_rating) || 0,
        ratings_distribution: ratingsDistribution,
        status_distribution: statusDistribution,
        monthly_trends: [], // TODO: Implement monthly trends
        top_issues: [], // TODO: Implement top issues
        resolution_times: {
          avg_hours: 0, // TODO: Implement resolution time calculation
          within_sla: 0,
          overdue: 0
        }
      };

    } finally {
      client.release();
    }
  }

  // ========================================
  // PRIVATE HELPER METHODS
  // ========================================

  private buildJurisdictionFilter(userRole: string, paramIndex: number): string {
    switch (userRole) {
      case 'VLE':
        return `f.assk_center_id = (SELECT assk_center_id FROM users WHERE id = $${paramIndex})`;
      case 'TAHSILDAR':
        return `t.id = (SELECT taluka_id FROM users WHERE id = $${paramIndex})`;
      case 'SDO':
      case 'COLLECTOR':
      case 'DY_COLLECTOR':
        return `d.id = (SELECT district_id FROM users WHERE id = $${paramIndex})`;
      default:
        return 'true';
    }
  }

  private async createCitizenNotification(client: PoolClient, feedback: any): Promise<void> {
    if (feedback.citizen_email) {
      await emailService.sendFeedbackConfirmation(
        feedback.citizen_email,
        feedback.citizen_name,
        feedback.feedback_id
      );
    }
    logger.info('Citizen notification created', {
      feedbackId: feedback.feedback_id,
      citizenMobile: feedback.citizen_mobile,
      type: 'feedback_confirmation'
    });
  }
}