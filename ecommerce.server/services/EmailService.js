const nodemailer = require('nodemailer');
const { config } = require('../../Shared/API/config/config');
const { Response: ApiResponse } = require('../../Shared/API/wrappers/Response');

/**
 * Base SMTP Email Service.
 *
 * Reads credentials from (in priority order):
 *   1. Mail Setup (DB MailConfig, encrypted) — managed on /portal/mail-setup
 *   2. Shared/API/config/config.js (env-driven):
 *      SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM
 *
 * The transporter is created lazily on first use, so the server can boot
 * even when the email credentials are not configured yet.
 */
class EmailService {
  constructor() {
    this.transporter = null;
    // DB-driven override loaded from MailConfig (Mail Setup page).
    // null = fall back to env-driven config.
    this.runtimeConfig = null;
  }

  /**
   * Effective mail settings: an active DB Mail Setup record takes
   * priority over the env-driven config.
   */
  getMailConfig() {
    return this.runtimeConfig || config.mail;
  }

  /**
   * True when SMTP credentials are present (DB Mail Setup or environment).
   */
  isConfigured() {
    const mail = this.getMailConfig();
    return Boolean(mail.host && mail.user && mail.password);
  }

  /**
   * Load the active SMTP settings from the database (Mail Setup page),
   * decrypting credentials, and force a transporter rebuild.
   * Falls back to env config when no active DB record exists.
   */
  async refreshFromDatabase() {
    try {
      const { MailConfig } = require('../models/database/MailConfig');
      const { decryptSecret } = require('../utils/cryptoHelper');
      const doc = await MailConfig.findOne({ key: 'smtp' }).lean();

      if (doc && doc.enabled && doc.host) {
        this.runtimeConfig = {
          host: doc.host,
          port: doc.port || 587,
          secure: Boolean(doc.secure),
          user: decryptSecret(doc.userEncrypted),
          password: decryptSecret(doc.passEncrypted),
          from: doc.from || config.mail.from,
        };
      } else {
        this.runtimeConfig = null;
      }
      // Force transporter rebuild so the latest credentials are used
      this.transporter = null;
    } catch (error) {
      console.error('[EmailService] Failed to refresh mail config from DB:', error.message);
    }
  }

  /**
   * Lazily create (and cache) the nodemailer SMTP transporter.
   */
  getTransporter() {
    if (this.transporter) {
      return this.transporter;
    }

    if (!this.isConfigured()) {
      throw new Error(
        'Email service is not configured. Save SMTP settings in Mail Setup or set SMTP_HOST, SMTP_USER and SMTP_PASS in the environment.'
      );
    }

    const mail = this.getMailConfig();
    this.transporter = nodemailer.createTransport({
      host: mail.host,
      port: mail.port,
      secure: mail.secure, // true for 465 (TLS), false for 587 (STARTTLS)
      auth: {
        user: mail.user,
        pass: mail.password,
      },
    });

    return this.transporter;
  }

  /**
   * Verify the SMTP connection (host/port/auth) without sending anything.
   * Useful as a health check once credentials are added.
   */
  async verifyConnection() {
    try {
      const transporter = this.getTransporter();
      await transporter.verify();
      console.log('[EmailService] SMTP connection verified successfully');
      return ApiResponse.success({ connected: true }, ['SMTP connection verified']);
    } catch (error) {
      console.error('[EmailService] SMTP verify error:', error.message);
      // Reset cached transporter so a later config change is picked up
      this.transporter = null;
      return ApiResponse.fail(`SMTP connection failed: ${error.message}`, [error.message], 500);
    }
  }

  /**
   * Send a single email.
   *
   * @param {Object} options
   * @param {string|string[]} options.to      Recipient(s)
   * @param {string} options.subject          Email subject
   * @param {string} [options.html]           HTML body
   * @param {string} [options.text]           Plain-text body (fallback / alternative)
   * @param {string} [options.cc]             CC recipient(s)
   * @param {string} [options.bcc]            BCC recipient(s)
   * @param {string} [options.from]           Sender override (defaults to SMTP_FROM)
   * @param {Array}  [options.attachments]    Nodemailer attachments
   * @param {string} [options.replyTo]        Reply-To address
   * @param {string} [options.subjectTag]     Prefix added to subject, e.g. "[Store]"
   * @returns {Promise<Object>} ApiResponse wrapper around nodemailer info
   */
  async sendMail({
    to,
    subject,
    html,
    text,
    cc,
    bcc,
    from,
    attachments,
    replyTo,
    subjectTag,
  }) {
    try {
      if (!to || !subject || (!html && !text)) {
        return ApiResponse.fail(
          'Email requires at least "to", "subject" and one of "html"/"text"',
          [],
          400
        );
      }

      const transporter = this.getTransporter();

      const mailOptions = {
        from: from || this.getMailConfig().from,
        to,
        subject: subjectTag ? `${subjectTag} ${subject}` : subject,
        html,
        text,
        cc,
        bcc,
        replyTo,
        attachments,
      };

      const info = await transporter.sendMail(mailOptions);
      console.log(`[EmailService] Email sent to ${to}: messageId=${info.messageId}`);

      return ApiResponse.success(
        {
          messageId: info.messageId,
          accepted: info.accepted,
          rejected: info.rejected,
        },
        ['Email sent successfully']
      );
    } catch (error) {
      console.error('[EmailService] Send error:', error.message);
      return ApiResponse.fail(`Failed to send email: ${error.message}`, [error.message], 500);
    }
  }

  /**
   * Send the same email to multiple recipients (each in its own SMTP envelope,
   * so recipients are not exposed to each other).
   *
   * @param {string[]} recipients List of recipient addresses
   * @param {Object} options Same options as sendMail (minus "to")
   * @returns {Promise<Object>} ApiResponse with per-recipient results
   */
  async sendBulkMail(recipients = [], options) {
    try {
      if (!Array.isArray(recipients) || recipients.length === 0) {
        return ApiResponse.fail('sendBulkMail requires a non-empty recipients array', [], 400);
      }

      const results = await Promise.allSettled(
        recipients.map((to) => this.sendMail({ ...options, to }))
      );

      const summary = results.map((result, index) => ({
        to: recipients[index],
        success: result.status === 'fulfilled' && result.value.success === true,
        error: result.status === 'rejected' ? result.reason.message : undefined,
      }));

      const failed = summary.filter((r) => !r.success);
      if (failed.length > 0) {
        return ApiResponse.fail(
          `${failed.length}/${recipients.length} emails failed to send`,
          failed.map((f) => `${f.to}: ${f.error || 'unknown error'}`),
          500
        );
      }

      return ApiResponse.success(
        { sentCount: summary.length },
        [`All ${summary.length} emails sent successfully`]
      );
    } catch (error) {
      console.error('[EmailService] Bulk send error:', error.message);
      return ApiResponse.fail(`Failed to send bulk email: ${error.message}`, [error.message], 500);
    }
  }
}

// Singleton instance — reuse the same transporter across the app
const emailService = new EmailService();

module.exports = { EmailService, emailService };