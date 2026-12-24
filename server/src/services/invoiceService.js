import { Invoice, Project, Client, User, Transaction } from '../models/index.js';
import { withTransaction } from '../db/withTransaction.js';
import { generateInvoicePdf } from '../helpers/pdfService.js';
import { EmailService } from '../helpers/emailService.js';
import { nextInvoiceNumber } from '../helpers/slug.js';
import { badRequest, notFound } from '../helpers/errors.js';
import { formatMoney } from '../helpers/format.js';
import logger from '../helpers/logger.js';

async function loadInvoiceContext(userId, invoice) {
  const [user, client, project] = await Promise.all([
    User.findById(userId),
    Client.findOne({ _id: invoice.clientId, userId }),
    Project.findOne({ _id: invoice.projectId, userId }),
  ]);
  if (!user || !client || !project) throw notFound('Invoice context not found.');
  return { user, client, project };
}

async function buildPdf(invoice, client, project, user) {
  return generateInvoicePdf({
    invoice,
    client,
    project,
    freelancer: user,
    paymentDetails: user.paymentDetails || {},
    currency: user.currency || 'USD',
  });
}

function emailText(invoice, client, project, user) {
  const amount = formatMoney(invoice.amount, user.currency || 'USD');
  const details = user.paymentDetails || {};
  const payLines = [
    details.bankName && `Bank: ${details.bankName}`,
    details.accountTitle && `Account title: ${details.accountTitle}`,
    details.accountNumber && `Account number: ${details.accountNumber}`,
    details.notes && `Note: ${details.notes}`,
  ].filter(Boolean);

  return [
    `Hi ${client.name || 'there'},`,
    '',
    `Please find attached invoice ${invoice.invoiceNumber} for the project "${project.title}".`,
    `Amount due: ${amount}`,
    '',
    payLines.length ? 'Payment details:' : 'Payment details will be shared by the freelancer.',
    ...payLines.map((l) => `  ${l}`),
    '',
    'You can pay directly via bank transfer or mobile wallet. Once the payment is received, the freelancer will confirm it.',
    '',
    `Best regards,`,
    user.name,
  ].join('\n');
}

async function sendInvoiceEmail(invoice, client, project, user) {
  const pdfBuffer = await buildPdf(invoice, client, project, user);
  await EmailService.sendInvoiceEmail({
    to: client.email,
    subject: `Invoice ${invoice.invoiceNumber} from ${user.name}`,
    text: emailText(invoice, client, project, user),
    pdfBuffer,
    pdfName: `${invoice.invoiceNumber}.pdf`,
  });
}

/** FR-10: create invoice for a completed project, generate PDF, email client. */
export async function createInvoice(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw notFound('Project not found.');
  if (project.status !== 'Completed') {
    throw badRequest('Mark the project as completed before sending an invoice.');
  }

  const existing = await Invoice.findOne({ userId, projectId });
  if (existing) {
    throw badRequest('An invoice already exists for this project. Use Resend to send it again.');
  }

  const client = await Client.findOne({ _id: project.clientId, userId });
  if (!client) throw notFound('Client not found.');

  const numbers = await Invoice.find({ userId }).select({ invoiceNumber: 1 });
  const invoiceNumber = nextInvoiceNumber(numbers.map((i) => i.invoiceNumber));

  const invoice = await Invoice.create({
    userId,
    invoiceNumber,
    clientId: String(client._id),
    projectId: String(project._id),
    amount: project.amount || 0,
    issueDate: new Date(),
    paymentStatus: 'Unpaid',
    emailStatus: 'Pending',
    paidAt: null,
    emailSentDate: null,
  });

  // D8: send during the request, keep the record whatever happens (NFR-R4)
  let emailSent = false;
  let emailError = null;
  try {
    await sendInvoiceEmail(invoice, client, project, await User.findById(userId));
    await Invoice.updateOne(
      { _id: invoice._id, userId },
      { $set: { emailStatus: 'Sent', emailSentDate: new Date() } }
    );
    invoice.emailStatus = 'Sent';
    invoice.emailSentDate = new Date();
    emailSent = true;
  } catch (err) {
    await Invoice.updateOne({ _id: invoice._id, userId }, { $set: { emailStatus: 'Failed' } });
    invoice.emailStatus = 'Failed';
    emailError = 'The invoice was saved but the email could not be sent. Use Resend to try again.';
    logger.warn(`invoice email failed for ${invoice.invoiceNumber}: ${err.message}`);
  }

  return { invoice, emailSent, emailError };
}

/** FR-10: resend a failed email — never creates a second invoice. */
export async function resendInvoice(userId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, userId });
  if (!invoice) throw notFound('Invoice not found.');

  const { user, client, project } = await loadInvoiceContext(userId, invoice);

  try {
    await sendInvoiceEmail(invoice, client, project, user);
    await Invoice.updateOne(
      { _id: invoice._id, userId },
      { $set: { emailStatus: 'Sent', emailSentDate: new Date() } }
    );
    invoice.emailStatus = 'Sent';
    invoice.emailSentDate = new Date();
    return { invoice, emailSent: true };
  } catch (err) {
    await Invoice.updateOne({ _id: invoice._id, userId }, { $set: { emailStatus: 'Failed' } });
    invoice.emailStatus = 'Failed';
    logger.warn(`invoice resend failed for ${invoice.invoiceNumber}: ${err.message}`);
    throw badRequest('The email could not be sent. Please check the client email address and try again.');
  }
}

/** FR-11: mark paid (money moves outside the app) + record income (SDS Table 18). */
export async function markPaid(userId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, userId });
  if (!invoice) throw notFound('Invoice not found.');
  if (invoice.paymentStatus === 'Paid') {
    throw badRequest('This invoice is already marked as paid.');
  }

  return withTransaction(async (session) => {
    const opts = session ? { session } : {};
    const paidAt = new Date();
    const updated = await Invoice.findOneAndUpdate(
      { _id: invoice._id, userId, paymentStatus: 'Unpaid' },
      { $set: { paymentStatus: 'Paid', paidAt } },
      { new: true, ...opts }
    );
    if (!updated) throw badRequest('This invoice is already marked as paid.');

    const transaction = await Transaction.create(
      {
        userId,
        type: 'Income',
        amount: invoice.amount,
        date: paidAt,
        clientId: invoice.clientId,
        projectId: invoice.projectId,
        category: 'Income',
        description: `Payment received for ${invoice.invoiceNumber}`,
      },
      opts
    );

    return { invoice: updated, transaction };
  });
}

/** Invoice list with resolved names (FR-10, FR-11). */
export async function listInvoices(userId, { paymentStatus } = {}) {
  const filter = { userId };
  if (paymentStatus === 'Unpaid' || paymentStatus === 'Paid') {
    filter.paymentStatus = paymentStatus;
  }

  const invoices = await Invoice.find(filter).sort({ createdAt: -1 });

  const clientIds = [...new Set(invoices.map((i) => String(i.clientId)))];
  const projectIds = [...new Set(invoices.map((i) => String(i.projectId)))];
  const [clients, projects] = await Promise.all([
    clientIds.length ? Client.find({ _id: { $in: clientIds }, userId }) : [],
    projectIds.length ? Project.find({ _id: { $in: projectIds }, userId }) : [],
  ]);
  const clientName = new Map(clients.map((c) => [String(c._id), c.name]));
  const projectTitle = new Map(projects.map((p) => [String(p._id), p.title]));

  const items = invoices.map((inv) => ({
    ...inv,
    clientName: clientName.get(String(inv.clientId)) || '—',
    projectTitle: projectTitle.get(String(inv.projectId)) || '—',
  }));

  return { invoices: items };
}

/** Download the PDF for an invoice (regenerated on demand — D7). */
export async function getInvoicePdf(userId, invoiceId) {
  const invoice = await Invoice.findOne({ _id: invoiceId, userId });
  if (!invoice) throw notFound('Invoice not found.');
  const { user, client, project } = await loadInvoiceContext(userId, invoice);
  const buffer = await buildPdf(invoice, client, project, user);
  return { buffer, filename: `${invoice.invoiceNumber}.pdf` };
}
