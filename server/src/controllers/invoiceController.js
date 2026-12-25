import * as invoiceService from '../services/invoiceService.js';

/** FR-10: create + email an invoice for a completed project. */
export async function create(req, res, next) {
  try {
    const { invoice, emailSent, emailError } = await invoiceService.createInvoice(
      req.user.userId,
      req.body?.projectId
    );
    res.status(201).json({ invoice, emailSent, emailError });
  } catch (err) {
    next(err);
  }
}

/** FR-10: resend the email for an existing invoice (never a duplicate). */
export async function resend(req, res, next) {
  try {
    const { invoice, emailSent } = await invoiceService.resendInvoice(
      req.user.userId,
      req.params.id
    );
    res.json({ invoice, emailSent, message: 'Invoice email sent.' });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const { invoices } = await invoiceService.listInvoices(req.user.userId, {
      paymentStatus: req.query.paymentStatus,
    });
    res.json({ invoices });
  } catch (err) {
    next(err);
  }
}

/** FR-11: mark invoice as paid (records income automatically). */
export async function markPaid(req, res, next) {
  try {
    const { invoice } = await invoiceService.markPaid(req.user.userId, req.params.id);
    res.json({ invoice, message: 'Invoice marked as paid. Income recorded.' });
  } catch (err) {
    next(err);
  }
}

/** PDF download for an invoice. */
export async function getPdf(req, res, next) {
  try {
    const { buffer, filename } = await invoiceService.getInvoicePdf(req.user.userId, req.params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}
