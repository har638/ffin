import { formatMoney } from '../format.js';

/**
 * LocalProvider — the offline fallback AI (used when no API key is set).
 *
 * It is deliberately honest: it computes answers strictly from the data it
 * is given (FR-15/FR-16) and says so when the data does not contain the
 * answer, instead of inventing numbers.
 */

const fmt = (cents, currency = 'USD') => formatMoney(cents, currency);

function pct(a, b) {
  if (!b) return null;
  return Math.round(((a - b) / b) * 100);
}

function generateInsights(data, currency) {
  const c = currency || 'USD';

  if (!data.counts?.transactions && !data.incomeCents && !data.expenseCents) {
    return [
      `There is no financial data recorded for ${data.monthLabel} yet.`,
      'Add your first income or expense transaction, or send an invoice, and I will produce a full monthly analysis here.',
    ].join(' ');
  }

  const lines = [];
  const { incomeCents, expenseCents, netCents, previousMonth, byClient, byCategory, unpaidTotalCents } =
    data;

  lines.push(
    `In ${data.monthLabel} you recorded ${fmt(incomeCents, c)} in income and ${fmt(expenseCents, c)} in expenses, leaving a net of ${fmt(netCents, c)}.`
  );

  const incomeDelta = pct(incomeCents, previousMonth?.incomeCents);
  if (previousMonth?.incomeCents > 0 && incomeDelta !== null) {
    lines.push(
      incomeDelta >= 0
        ? `Income is up ${incomeDelta}% compared with the previous month — good momentum.`
        : `Income is down ${Math.abs(incomeDelta)}% compared with the previous month — consider reaching out to past clients or refreshing your profile on your platforms.`
    );
  }

  if (expenseCents > 0 && incomeCents > 0) {
    const ratio = Math.round((expenseCents / incomeCents) * 100);
    lines.push(
      `Expenses consume ${ratio}% of your income. ${
        ratio > 60
          ? 'That is high — review your biggest categories below and cut what does not grow your revenue.'
          : 'That is a healthy margin for a freelancer.'
      }`
    );
  }

  if (byClient?.length) {
    const top = byClient[0];
    const share = incomeCents ? Math.round((top.incomeCents / incomeCents) * 100) : 0;
    lines.push(
      `Your top client this month is ${top.name} with ${fmt(top.incomeCents, c)} (${share}% of income).` +
        (share > 60
          ? ' Relying on one client for most of your income is risky — diversify where your next project comes from.'
          : '')
    );
    if (byClient.length > 1) {
      lines.push(
        `Active clients this month: ${byClient.map((cl) => `${cl.name} (${fmt(cl.incomeCents, c)})`).join(', ')}.`
      );
    }
  }

  if (byCategory?.length) {
    lines.push(
      `Biggest expense categories: ${byCategory
        .slice(0, 3)
        .map((x) => `${x.category} (${fmt(x.expenseCents, c)})`)
        .join(', ')}.`
    );
  }

  if (unpaidTotalCents > 0) {
    lines.push(
      `You have ${fmt(unpaidTotalCents, c)} in unpaid invoices. Send a polite reminder today — outstanding payments are the most common cash-flow problem for freelancers.`
    );
  } else if (data.invoiceStats?.paid > 0) {
    lines.push('All issued invoices are paid — your receivables are clean.');
  }

  if (data.netCents > 0 && data.activeProjects?.length) {
    lines.push(
      `You have ${data.activeProjects.length} active project(s) worth ${fmt(
        data.activeProjects.reduce((s, p) => s + (p.amountCents || 0), 0),
        c
      )} in total — keep an eye on deadlines.`
    );
  }

  return lines.join(' ');
}

function matchClient(question, byClient) {
  if (!byClient?.length) return null;
  const q = question.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const c of byClient) {
    const name = String(c.name || '').toLowerCase();
    if (!name) continue;
    if (q.includes(name)) return c;
    // loose match: every word of the name appears in the question
    const words = name.split(/\s+/).filter((w) => w.length > 2);
    const score = words.filter((w) => q.includes(w)).length;
    if (words.length && score / words.length >= 0.6 && score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

function answerChat(question, data, currency) {
  const c = currency || 'USD';
  const q = String(question || '').toLowerCase().trim();
  if (!q) return 'Please type a question about your finances.';

  if (!data || (!data.counts?.transactions && !data.incomeCents)) {
    return "I don't have any financial data for this month yet, so I can't answer that. Record a transaction or send an invoice first.";
  }

  // When the API sent a focused slice for a named client, prefer it.
  const focus = data.focusClient || null;
  const client =
    focus ||
    (matchClient(question, data.byClient)
      ? { ...matchClient(question, data.byClient), focused: false }
      : null);
  const clientIncome = focus ? focus.totalIncomeCents : client?.incomeCents;
  const clientName = focus ? focus.name : client?.name;

  // "How much did I earn from <client>?"
  if (client && /(earn|income|received|made|got|owe|paid|pending|invoice|work|project|client)/.test(q)) {
    if (focus) {
      const unpaid = focus.unpaidTotalCents || 0;
      const parts = [
        `${clientName} is linked to ${fmt(focus.totalIncomeCents, c)} of recorded income across ${focus.projectCount} project(s).`,
      ];
      if (unpaid > 0) {
        parts.push(
          `${fmt(unpaid, c)} is still unpaid on ${focus.invoices.filter((i) => i.paymentStatus === 'Unpaid').length} invoice(s).`
        );
      } else {
        parts.push('All invoices for this client are paid.');
      }
      return parts.join(' ');
    }
    return `You earned ${fmt(clientIncome, c)} from ${clientName} in ${data.monthLabel}.`;
  }

  // pending / unpaid
  if (/(owe|owed|pending|unpaid|outstanding|due|reminder)/.test(q)) {
    if (focus) {
      if (!focus.unpaidTotalCents) {
        return `${focus.name} has no unpaid invoices — nothing is outstanding from this client.`;
      }
      return `${focus.name} owes you ${fmt(focus.unpaidTotalCents, c)} across ${focus.invoices.filter(
        (i) => i.paymentStatus === 'Unpaid'
      ).length} unpaid invoice(s).`;
    }
    if (!data.unpaidInvoices?.length) {
      return `You have no unpaid invoices — nothing is outstanding right now.`;
    }
    return `You have ${fmt(data.unpaidTotalCents, c)} outstanding across ${data.unpaidInvoices.length} unpaid invoice(s): ${data.unpaidInvoices
      .map((i) => `${i.invoiceNumber} (${fmt(i.amountCents, c)})`)
      .join(', ')}.`;
  }

  // expenses
  if (/(expense|spent|cost|spend)/.test(q)) {
    if (!data.expenseCents) return `You recorded no expenses in ${data.monthLabel}.`;
    const cats = data.byCategory
      ?.slice(0, 3)
      .map((x) => `${x.category}: ${fmt(x.expenseCents, c)}`)
      .join(', ');
    return `Your expenses in ${data.monthLabel} total ${fmt(data.expenseCents, c)}.${
      cats ? ` Breakdown — ${cats}.` : ''
    }`;
  }

  // profit / net
  if (/(profit|net|left|keep|saved)/.test(q)) {
    return `After expenses, your net for ${data.monthLabel} is ${fmt(data.netCents, c)} (income ${fmt(
      data.incomeCents,
      c
    )} − expenses ${fmt(data.expenseCents, c)}).`;
  }

  // best client / platform
  if (/(best|top|most|which client|who)/.test(q)) {
    if (!data.byClient?.length) return "I don't have any client income data for this month.";
    const top = data.byClient[0];
    return `Your top client in ${data.monthLabel} is ${top.name} with ${fmt(top.incomeCents, c)} — ${Math.round(
      (top.incomeCents / (data.incomeCents || 1)) * 100
    )}% of your income.`;
  }

  // counts
  if (/(how many|count)/.test(q)) {
    return `In ${data.monthLabel} you have ${data.counts.clients} client(s), ${data.counts.transactions} recorded transaction(s) and ${data.counts.unpaidInvoices} unpaid invoice(s).`;
  }

  // income overview
  if (/(income|earned|earnings|revenue|total)/.test(q)) {
    return `Your income in ${data.monthLabel} is ${fmt(data.incomeCents, c)} with ${fmt(
      data.expenseCents,
      c
    )} in expenses — a net of ${fmt(data.netCents, c)}.`;
  }

  return `I could not find that in your ${data.monthLabel} data. I can answer questions about income, expenses, unpaid invoices, net profit and per-client earnings — for example: "How much did I earn from Ahmed?" or "What do I still have pending?"`;
}

export const LocalProvider = {
  name: 'local',
  label: 'Built-in analyzer (offline)',

  async generate({ task, data, question, currency }) {
    if (task === 'chat') return answerChat(question, data, currency);
    return generateInsights(data, currency);
  },
};

export default LocalProvider;
