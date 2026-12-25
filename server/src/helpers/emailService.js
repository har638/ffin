import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import config from '../config.js';
import logger from './logger.js';

/**
 * EmailService (SDS: isolated so the provider can be replaced — assumption A2).
 *
 * - SMTP configured  -> real delivery through Nodemailer, up to 3 attempts (NFR-R4).
 * - SMTP not set     -> dev mode: the email (with PDF) is written to
 *                       server/data/outbox/ and logged. Nothing is lost, and
 *                       the flow is fully demo-able offline.
 */

const RETRIES = 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isSmtpConfigured() {
  return Boolean(config.smtp.host && config.smtp.user);
}

function transporter() {
  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: { user: config.smtp.user, pass: config.smtp.pass },
  });
}

function safeName(email) {
  return String(email || 'unknown').replace(/[^a-z0-9@._-]/gi, '_').slice(0, 60);
}

async function deliverDev(message) {
  try {
    fs.mkdirSync(config.emailLogDir, { recursive: true });
    const file = path.join(
      config.emailLogDir,
      `${Date.now()}-${safeName(message.to)}.json`
    );
    const record = {
      ...message,
      attachments: (message.attachments || []).map((a) => ({
        filename: a.filename,
        contentBase64: Buffer.from(a.content).toString('base64'),
      })),
      deliveredAt: new Date().toISOString(),
      mode: 'dev (no SMTP configured)',
    };
    fs.writeFileSync(file, JSON.stringify(record, null, 2));
    logger.info(`[email:dev] invoice email for ${message.to} saved to ${file}`);
  } catch (err) {
    logger.warn('[email:dev] could not write outbox file:', err.message);
  }
  return { simulated: true };
}

async function deliverSmtp(message) {
  await transporter().sendMail(message);
  logger.info(`[email] sent to ${message.to}`);
  return { simulated: false };
}

export const EmailService = {
  /** Sends an invoice email with the PDF attached, retrying up to 3 times. */
  async sendInvoiceEmail({ to, subject, text, pdfBuffer, pdfName }) {
    if (!to) throw new Error('Recipient email is missing.');

    const message = {
      from: config.smtp.from || config.smtp.user || 'FreelanceFin <no-reply@freelancefin.local>',
      to,
      subject,
      text,
      attachments: pdfBuffer
        ? [{ filename: pdfName || 'invoice.pdf', content: pdfBuffer }]
        : [],
    };

    let lastError = null;
    for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
      try {
        return isSmtpConfigured() ? await deliverSmtp(message) : await deliverDev(message);
      } catch (err) {
        lastError = err;
        logger.warn(`[email] attempt ${attempt}/${RETRIES} failed for ${to}: ${err.message}`);
        if (attempt < RETRIES) await sleep(400 * attempt);
      }
    }
    throw lastError;
  },

  isConfigured: isSmtpConfigured,
};

export default EmailService;
