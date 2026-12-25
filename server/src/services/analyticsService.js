import { Transaction, Invoice, ClientRequest, Client, Project, castId } from '../models/index.js';
import { monthBounds, currentMonthStr, monthLabel } from '../helpers/format.js';

const trendMonths = (monthStr, count = 6) => {
  const [y, m] = monthStr.split('-').map(Number);
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return out;
};

/**
 * FR-14: dashboard analytics for a selected month.
 * Aggregation runs in MongoDB (design decision D10); totals, client-wise and
 * platform-wise figures come from database pipelines, trend and labels are
 * assembled from a single batched read so both backends behave identically.
 */
export async function getDashboard(userId, monthParam) {
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonthStr();
  const { start, end } = monthBounds(month);
  const uid = castId(userId);

  // --- totals by type (aggregation) ---
  const totalsRows = await Transaction.aggregate([
    { $match: { userId: uid, date: { $gte: start, $lt: end } } },
    { $group: { _id: '$type', total: { $sum: '$amount' } } },
  ]);
  const totals = { income: 0, expense: 0 };
  for (const row of totalsRows) {
    if (row._id === 'Income') totals.income = row.total || 0;
    if (row._id === 'Expense') totals.expense = row.total || 0;
  }

  // --- client-wise income (aggregation) ---
  const clientRows = await Transaction.aggregate([
    { $match: { userId: uid, type: 'Income', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$clientId', total: { $sum: '$amount' } } },
    { $sort: { total: -1 } },
  ]);

  // --- project-wise income, resolved to platforms (aggregation) ---
  const projectRows = await Transaction.aggregate([
    { $match: { userId: uid, type: 'Income', date: { $gte: start, $lt: end } } },
    { $group: { _id: '$projectId', total: { $sum: '$amount' } } },
    { $sort: { total: -1 } },
  ]);

  // --- pending payments: sum of unpaid invoices (aggregation) ---
  const pendingRows = await Invoice.aggregate([
    { $match: { userId: uid, paymentStatus: 'Unpaid' } },
    { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
  ]);
  const pendingPayments = pendingRows[0]?.total || 0;

  // --- batched label resolution ---
  const clientIds = clientRows.map((r) => r._id).filter(Boolean).map(String);
  const projectIds = projectRows.map((r) => r._id).filter(Boolean).map(String);

  const [clients, projects, pendingRequests, allTxnCount] = await Promise.all([
    clientIds.length
      ? Client.find({ _id: { $in: clientIds }, userId })
      : Promise.resolve([]),
    projectIds.length
      ? Project.find({ _id: { $in: projectIds }, userId })
      : Promise.resolve([]),
    ClientRequest.countDocuments({ userId, status: 'Pending' }),
    Transaction.countDocuments({ userId }),
  ]);

  const clientName = new Map(clients.map((c) => [String(c._id), c.name]));
  const projectById = new Map(projects.map((p) => [String(p._id), p]));

  const clientWise = clientRows.slice(0, 8).map((r) => ({
    clientId: r._id ? String(r._id) : null,
    name: r._id ? clientName.get(String(r._id)) || 'Unknown client' : 'Other',
    total: r.total || 0,
  }));

  const platformMap = new Map();
  for (const row of projectRows) {
    const project = row._id ? projectById.get(String(row._id)) : null;
    const platform = project?.platform || 'Other';
    platformMap.set(platform, (platformMap.get(platform) || 0) + (row.total || 0));
  }
  const platformWise = [...platformMap.entries()]
    .map(([platform, total]) => ({ platform, total }))
    .sort((a, b) => b.total - a.total);

  // --- 6-month trend (single batched read, grouped in JS for portability) ---
  const firstMonth = trendMonths(month, 6)[0];
  const trendStart = monthBounds(firstMonth).start;
  const recentTxns = await Transaction.find({
    userId,
    date: { $gte: trendStart, $lt: end },
  });
  const trendMap = new Map(trendMonths(month, 6).map((m) => [m, { month: m, income: 0, expense: 0 }]));
  for (const t of recentTxns) {
    const key = currentMonthStr(t.date);
    const slot = trendMap.get(key);
    if (!slot) continue;
    if (t.type === 'Income') slot.income += t.amount || 0;
    else slot.expense += t.amount || 0;
  }
  const trend = [...trendMap.values()];

  // --- unpaid invoices (top 5) + recent transactions (top 5) ---
  const [unpaid, recent] = await Promise.all([
    Invoice.find({ userId, paymentStatus: 'Unpaid' }).sort({ issueDate: -1 }).limit(5),
    Transaction.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(5),
  ]);

  const unpaidClientIds = [...new Set(unpaid.map((i) => String(i.clientId)))];
  const recentClientIds = [...new Set(recent.map((t) => t.clientId).filter(Boolean).map(String))];
  const recentProjectIds = [...new Set(recent.map((t) => t.projectId).filter(Boolean).map(String))];
  const [unpaidClients, recentClients, recentProjects] = await Promise.all([
    unpaidClientIds.length
      ? Client.find({ _id: { $in: unpaidClientIds }, userId })
      : Promise.resolve([]),
    recentClientIds.length
      ? Client.find({ _id: { $in: recentClientIds }, userId })
      : Promise.resolve([]),
    recentProjectIds.length
      ? Project.find({ _id: { $in: recentProjectIds }, userId })
      : Promise.resolve([]),
  ]);
  const nameOf = (map) => (id) => (id ? map.get(String(id)) || null : null);
  const uNames = nameOf(new Map(unpaidClients.map((c) => [String(c._id), c.name])));
  const rNames = nameOf(new Map(recentClients.map((c) => [String(c._id), c.name])));
  const rTitles = nameOf(new Map(recentProjects.map((p) => [String(p._id), p.title])));

  const clientCount = await Client.countDocuments({ userId });
  const activeProjects = await Project.countDocuments({
    userId,
    status: { $in: ['Pending', 'In Progress'] },
  });

  return {
    month,
    monthLabel: monthLabel(month),
    hasData: allTxnCount > 0,
    totals: {
      income: totals.income,
      expense: totals.expense,
      net: totals.income - totals.expense,
    },
    pendingPayments,
    pendingRequests,
    clientWise,
    platformWise,
    trend,
    unpaidInvoices: unpaid.map((i) => ({
      _id: String(i._id),
      invoiceNumber: i.invoiceNumber,
      amount: i.amount,
      issueDate: i.issueDate,
      clientName: uNames(String(i.clientId)) || '—',
    })),
    recentTransactions: recent.map((t) => ({
      _id: String(t._id),
      type: t.type,
      amount: t.amount,
      date: t.date,
      category: t.category,
      description: t.description,
      clientName: t.clientId ? rNames(String(t.clientId)) : null,
      projectTitle: t.projectId ? rTitles(String(t.projectId)) : null,
    })),
    counts: { clients: clientCount, activeProjects },
  };
}

/** Compact monthly summary used as AI context (NFR-S7: only aggregates). */
export async function getMonthlySummary(userId, monthParam) {
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonthStr();
  const { start, end } = monthBounds(month);
  const prevDate = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1));
  const prevEnd = start;
  const uid = castId(userId);

  const [totalsRows, prevRows, byClientRows, byCategoryRows, invoices, counts, projects] =
    await Promise.all([
      Transaction.aggregate([
        { $match: { userId: uid, date: { $gte: start, $lt: end } } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { userId: uid, date: { $gte: prevDate, $lt: prevEnd } } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        { $match: { userId: uid, type: 'Income', date: { $gte: start, $lt: end } } },
        { $group: { _id: '$clientId', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
      ]),
      Transaction.aggregate([
        { $match: { userId: uid, type: 'Expense', date: { $gte: start, $lt: end } } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
      ]),
      Invoice.find({ userId }).sort({ issueDate: -1 }).limit(20),
      Promise.all([
        Transaction.countDocuments({ userId }),
        Client.countDocuments({ userId }),
        Project.countDocuments({ userId, status: 'Completed' }),
        Invoice.countDocuments({ userId, paymentStatus: 'Unpaid' }),
      ]),
      Project.find({ userId, status: { $in: ['Pending', 'In Progress'] } }).limit(10),
    ]);

  const sumRows = (rows, type) =>
    rows.filter((r) => !type || r._id === type).reduce((s, r) => s + (r.total || 0), 0);

  const income = sumRows(totalsRows, 'Income');
  const expense = sumRows(totalsRows, 'Expense');

  const clientIds = byClientRows.map((r) => r._id).filter(Boolean).map(String);
  const clients = clientIds.length
    ? Client.find({ _id: { $in: clientIds }, userId })
    : Promise.resolve([]);
  const clientDocs = await clients;
  const nameMap = new Map(clientDocs.map((c) => [String(c._id), c.name]));

  const unpaid = invoices.filter((i) => i.paymentStatus === 'Unpaid');
  const paid = invoices.filter((i) => i.paymentStatus === 'Paid');

  return {
    month,
    monthLabel: monthLabel(month),
    incomeCents: income,
    expenseCents: expense,
    netCents: income - expense,
    previousMonth: {
      incomeCents: sumRows(prevRows, 'Income'),
      expenseCents: sumRows(prevRows, 'Expense'),
    },
    byClient: byClientRows.slice(0, 8).map((r) => ({
      name: r._id ? nameMap.get(String(r._id)) || 'Unknown client' : 'Other',
      incomeCents: r.total || 0,
    })),
    byCategory: byCategoryRows.slice(0, 8).map((r) => ({
      category: r._id || 'Other',
      expenseCents: r.total || 0,
    })),
    unpaidInvoices: unpaid.slice(0, 5).map((i) => ({
      invoiceNumber: i.invoiceNumber,
      amountCents: i.amount,
      issueDate: i.issueDate,
    })),
    unpaidTotalCents: unpaid.reduce((s, i) => s + (i.amount || 0), 0),
    invoiceStats: { unpaid: unpaid.length, paid: paid.length },
    counts: {
      transactions: counts[0],
      clients: counts[1],
      completedProjects: counts[2],
      unpaidInvoices: counts[3],
    },
    activeProjects: projects.map((p) => ({
      title: p.title,
      amountCents: p.amount,
      status: p.status,
      platform: p.platform,
    })),
  };
}
