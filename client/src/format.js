/**
 * Client-side formatting helpers.
 * All money values arriving from the API are INTEGER CENTS (design D9).
 */
const SYMBOLS = { USD: '$', PKR: 'PKR ', EUR: '€', GBP: '£', AED: 'AED ' };

export function fmtMoney(cents, currency = 'USD') {
  const n = Number(cents || 0) / 100;
  const sym = SYMBOLS[currency] || `${currency} `;
  const digits = currency === 'PKR' ? 0 : 2;
  return `${sym}${n.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function toCents(value) {
  return Math.round(Number(value || 0) * 100);
}

export function fmtDate(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function monthStr(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month) {
  const [y, m] = String(month || '').split('-').map(Number);
  if (!y || !m) return month;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function monthOptions(count = 12) {
  const out = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(monthStr(d));
  }
  return out;
}
