/**
 * Formatting helpers (SDS A7: dates and currency are kept in one helper
 * so localization can be added later).
 *
 * IMPORTANT: every money value in FreelanceFin is an INTEGER in minor units
 * (cents) — design decision D9. These helpers convert cents to display text.
 */

const CURRENCY_SYMBOLS = { USD: '$', PKR: 'PKR ', EUR: '€', GBP: '£', AED: 'AED ' };

export function formatMoney(cents, currency = 'USD') {
  const n = Number(cents || 0) / 100;
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const formatted = n.toLocaleString('en-US', {
    minimumFractionDigits: currency === 'PKR' ? 0 : 2,
    maximumFractionDigits: currency === 'PKR' ? 0 : 2,
  });
  return `${symbol}${formatted}`;
}

export function centsToDecimal(cents) {
  return Number(cents || 0) / 100;
}

export function decimalToCents(value) {
  return Math.round(Number(value) * 100);
}

export function formatDate(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(date) {
  if (!date) return '—';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/** 'YYYY-MM' -> { start: Date, end: Date } half-open UTC range. */
export function monthBounds(month) {
  const m = /^\d{4}-\d{2}$/.test(month || '') ? month : currentMonthStr();
  const [y, mo] = m.split('-').map(Number);
  return {
    start: new Date(Date.UTC(y, mo - 1, 1)),
    end: new Date(Date.UTC(y, mo, 1)),
  };
}

export function currentMonthStr(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month) {
  const [y, m] = (month || '').split('-').map(Number);
  if (!y || !m) return month;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}
