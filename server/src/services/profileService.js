import { User } from '../models/index.js';
import { badRequest, notFound } from '../helpers/errors.js';
import { publicUser } from './authService.js';

/** FR-3: read profile (includes the public request link slug). */
export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw notFound('Account not found.');
  return publicUser(user);
}

/** Profile info update (name, currency preference). */
export async function updateProfile(userId, { name, currency }) {
  const update = {};
  if (name !== undefined) {
    const clean = String(name).trim();
    if (clean.length < 1 || clean.length > 100) {
      throw badRequest('Please enter a valid name (1–100 characters).');
    }
    update.name = clean;
  }
  if (currency !== undefined) {
    if (!['USD', 'PKR', 'EUR', 'GBP', 'AED'].includes(currency)) {
      throw badRequest('Unsupported currency.');
    }
    update.currency = currency;
  }
  if (!Object.keys(update).length) throw badRequest('Nothing to update.');

  const user = await User.findOneAndUpdate({ _id: userId }, { $set: update }, { new: true });
  if (!user) throw notFound('Account not found.');
  return publicUser(user);
}

/** FR-3: payment details shown in invoice emails. Validated before saving. */
export async function updatePaymentDetails(userId, details = {}) {
  const bankName = String(details.bankName || '').trim().slice(0, 120);
  const accountTitle = String(details.accountTitle || '').trim().slice(0, 120);
  const accountNumber = String(details.accountNumber || '').trim().slice(0, 60);
  const notes = String(details.notes || '').trim().slice(0, 300);

  if (!accountTitle || accountTitle.length < 2) {
    throw badRequest('Please provide the account title (at least 2 characters).');
  }
  if (!accountNumber || accountNumber.length < 4) {
    throw badRequest('Please provide a valid account number / IBAN / wallet number.');
  }

  const paymentDetails = { bankName, accountTitle, accountNumber, notes };
  const user = await User.findOneAndUpdate(
    { _id: userId },
    { $set: { paymentDetails } },
    { new: true }
  );
  if (!user) throw notFound('Account not found.');
  return publicUser(user);
}

/** Public request link for Settings (FR-3). */
export function buildRequestLink(userId, slug, origin) {
  const base = (origin || '').replace(/\/$/, '');
  return `${base}/request/${slug}`;
}
