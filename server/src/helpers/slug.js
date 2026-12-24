import crypto from 'crypto';

/** URL-safe slug for the public request link. */
export function makeSlug(name = '') {
  const base = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const tail = crypto.randomBytes(3).toString('hex');
  return base ? `${base}-${tail}` : `freelancer-${tail}`;
}

/** Next invoice number for a user: INV-0001, INV-0002, ... (unique per user). */
export function nextInvoiceNumber(existingNumbers = []) {
  let max = 0;
  for (const num of existingNumbers) {
    const m = /^INV-(\d+)$/.exec(String(num || ''));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `INV-${String(max + 1).padStart(4, '0')}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmail(value) {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value.trim());
}

export function slugTaken() {
  return makeSlug;
}
