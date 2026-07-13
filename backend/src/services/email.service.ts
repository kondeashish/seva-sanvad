import nodemailer from 'nodemailer';
import { config } from '../config/config';
import { logger } from '../utils/logger';

export class EmailService {
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    if (config.email.apiKey && config.email.apiUrl) {
      this.transporter = nodemailer.createTransport({
        host: config.email.apiUrl,
        port: 587,
        secure: false,
        auth: {
          user: config.email.from,
          pass: config.email.apiKey,
        },
      });
    }
  }

  async sendFeedbackConfirmation(
    email: string,
    citizenName: string,
    feedbackId: string
  ): Promise<void> {
    const subject = `Seva Sanvad - Feedback Submitted (${feedbackId})`;
    const html = `
      <p>Dear ${citizenName},</p>
      <p>Thank you for submitting your feedback to Seva Sanvad.</p>
      <p><strong>Feedback ID:</strong> ${feedbackId}</p>
      <p>You can track your feedback status using this ID on the Seva Sanvad portal.</p>
      <p>Regards,<br/>Government of Maharashtra</p>
    `;

    await this.send(email, subject, html);
  }

  async sendPasswordReset(email: string, name: string, resetUrl: string): Promise<void> {
    const subject = 'Seva Sanvad - Password Reset';
    const html = `
      <p>Dear ${name},</p>
      <p>Click the link below to reset your password:</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>This link expires in 1 hour.</p>
    `;
    await this.send(email, subject, html);
  }

  async sendStatusUpdate(
    email: string,
    citizenName: string,
    feedbackId: string,
    status: string
  ): Promise<void> {
    const subject = `Seva Sanvad - Feedback Status Update (${feedbackId})`;
    const html = `
      <p>Dear ${citizenName},</p>
      <p>Your feedback <strong>${feedbackId}</strong> status has been updated to: <strong>${status}</strong></p>
    `;
    await this.send(email, subject, html);
  }

  async sendEscalationReminder(
    email: string,
    officialName: string,
    feedbackId: string,
    daysPending: number
  ): Promise<void> {
    const subject = `Seva Sanvad - Action Required: ${feedbackId}`;
    const html = `
      <p>Dear ${officialName},</p>
      <p>Feedback <strong>${feedbackId}</strong> has been pending for ${daysPending} days and requires your action.</p>
    `;
    await this.send(email, subject, html);
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    if (!this.transporter) {
      logger.info('Email (log-only mode)', { to, subject });
      return;
    }

    try {
      await this.transporter.sendMail({
        from: `"${config.email.fromName}" <${config.email.from}>`,
        to,
        subject,
        html,
      });
      logger.info('Email sent', { to, subject });
    } catch (error) {
      logger.error('Email send failed', { to, subject, error });
    }
  }
}

export const emailService = new EmailService();
