/**
 * Browser-only API adapter for the static frontend prototype.
 *
 * It implements the same response shapes as the Express API so the existing
 * pages can be explored without a server. Data is deliberately stored only in
 * this browser's localStorage; this is a demo, not a secure authentication or
 * production persistence layer.
 */

const STORAGE_KEY = 'ffin_prototype_state_v1';
const DEMO_ID = 'demo-user';
const DEMO_EMAIL = 'demo@freelancefin.app';
const DEMO_PASSWORD = 'demo12345';
const DEMO_SLUG = 'ayesha-khan-x7f2a9';

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const monthsAgo = (n, day = 10) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - n, day)).toISOString();
};
const record = (value, createdAt = daysAgo(1)) => ({
  ...value,
  createdAt,
  updatedAt: createdAt,
});
const emptyData = () => ({
  requests: [], clients: [], projects: [], transactions: [], invoices: [], insights: {},
});

function makeDemoData() {
  const clients = [
    record({ _id: 'c-ahsan', userId: DEMO_ID, name: 'Ahsan Ali', email: 'ahsan.fiverr@example.com', platform: 'Fiverr', requestId: null }, daysAgo(80)),
    record({ _id: 'c-technova', userId: DEMO_ID, name: 'TechNova Ltd', email: 'projects@technova.example.com', platform: 'Upwork', requestId: null }, daysAgo(60)),
    record({ _id: 'c-sara', userId: DEMO_ID, name: 'Sara Malik', email: 'sara.malik@example.com', platform: 'Direct', requestId: 'r-accepted' }, daysAgo(42)),
    record({ _id: 'c-bilal', userId: DEMO_ID, name: 'Bilal Studios', email: 'hello@bilalstudios.example.com', platform: 'Fiverr', requestId: null }, daysAgo(35)),
  ];
  const projects = [
    record({ _id: 'p-logo', userId: DEMO_ID, clientId: 'c-ahsan', title: 'Logo Design - Ahsan Ali', amount: 15000, platform: 'Fiverr', status: 'Completed', deadline: null, completedAt: daysAgo(75) }, daysAgo(80)),
    record({ _id: 'p-landing', userId: DEMO_ID, clientId: 'c-technova', title: 'WordPress Landing Page', amount: 45000, platform: 'Upwork', status: 'Completed', deadline: null, completedAt: daysAgo(45) }, daysAgo(55)),
    record({ _id: 'p-social', userId: DEMO_ID, clientId: 'c-sara', title: 'Social Media Kit (10 templates)', amount: 25000, platform: 'Direct', status: 'In Progress', deadline: daysAgo(-6), completedAt: null }, daysAgo(40)),
    record({ _id: 'p-shop', userId: DEMO_ID, clientId: 'c-technova', title: 'Shopify Store Setup', amount: 60000, platform: 'Upwork', status: 'In Progress', deadline: daysAgo(-20), completedAt: null }, daysAgo(30)),
    record({ _id: 'p-blog', userId: DEMO_ID, clientId: 'c-bilal', title: 'Blog Illustrations (6 pieces)', amount: 12000, platform: 'Fiverr', status: 'Pending', deadline: daysAgo(-14), completedAt: null }, daysAgo(20)),
    record({ _id: 'p-cards', userId: DEMO_ID, clientId: 'c-ahsan', title: 'Business Card Design', amount: 8000, platform: 'Fiverr', status: 'Completed', deadline: null, completedAt: daysAgo(30) }, daysAgo(35)),
  ];
  const requests = [
    record({ _id: 'r-accepted', userId: DEMO_ID, clientName: 'Sara Malik', clientEmail: 'sara.malik@example.com', projectDetails: 'Need a social media kit (10 post templates + story highlights) for my bakery brand.', budget: 25000, platform: 'Direct', status: 'Accepted', processedAt: daysAgo(40) }, daysAgo(42)),
    record({ _id: 'r-rejected', userId: DEMO_ID, clientName: 'Omar Farooq', clientEmail: 'omar.f@example.com', projectDetails: 'Full e-commerce website with 500 products and admin panel.', budget: 5000, platform: 'Upwork', status: 'Rejected', processedAt: daysAgo(19) }, daysAgo(20)),
    record({ _id: 'r-hamza', userId: DEMO_ID, clientName: 'Hamza Iqbal', clientEmail: 'hamza.iqbal@example.com', projectDetails: 'Design a modern logo for my food delivery startup. Need source files and 3 concepts.', budget: 12000, platform: 'Fiverr', status: 'Pending' }, daysAgo(2)),
    record({ _id: 'r-zara', userId: DEMO_ID, clientName: 'Zara Khan', clientEmail: 'zara.k@example.com', projectDetails: 'Redesign my LinkedIn banner set and company profile graphics (5 assets).', budget: 8000, platform: 'Direct', status: 'Pending' }, daysAgo(1)),
  ];
  const transactions = [
    record({ _id: 't1', userId: DEMO_ID, type: 'Income', amount: 15000, date: daysAgo(70), clientId: 'c-ahsan', projectId: 'p-logo', category: 'Income', description: 'Payment for INV-0001' }, daysAgo(70)),
    record({ _id: 't2', userId: DEMO_ID, type: 'Income', amount: 8000, date: daysAgo(25), clientId: 'c-ahsan', projectId: 'p-cards', category: 'Income', description: 'Payment for INV-0003' }, daysAgo(25)),
    record({ _id: 't3', userId: DEMO_ID, type: 'Income', amount: 32000, date: monthsAgo(4, 18), clientId: 'c-technova', projectId: 'p-landing', category: 'Income', description: 'Milestone 1 - landing page' }, monthsAgo(4, 18)),
    record({ _id: 't4', userId: DEMO_ID, type: 'Income', amount: 13000, date: monthsAgo(3, 9), clientId: 'c-sara', projectId: 'p-social', category: 'Income', description: 'Advance for social kit' }, monthsAgo(3, 9)),
    record({ _id: 't5', userId: DEMO_ID, type: 'Income', amount: 27500, date: monthsAgo(2, 21), clientId: 'c-technova', projectId: 'p-landing', category: 'Income', description: 'Milestone 2 - landing page' }, monthsAgo(2, 21)),
    record({ _id: 't6', userId: DEMO_ID, type: 'Income', amount: 9500, date: monthsAgo(1, 14), clientId: 'c-bilal', projectId: 'p-blog', category: 'Income', description: 'Illustration deposit' }, monthsAgo(1, 14)),
    record({ _id: 't7', userId: DEMO_ID, type: 'Income', amount: 18500, date: monthsAgo(0, 5), clientId: 'c-sara', projectId: 'p-social', category: 'Income', description: 'Social kit phase 1 delivery' }, monthsAgo(0, 5)),
    record({ _id: 'e1', userId: DEMO_ID, type: 'Expense', amount: 5499, date: monthsAgo(4, 2), clientId: null, projectId: null, category: 'Software', description: 'Adobe Creative Cloud' }, monthsAgo(4, 2)),
    record({ _id: 'e2', userId: DEMO_ID, type: 'Expense', amount: 2999, date: monthsAgo(4, 3), clientId: null, projectId: null, category: 'Internet', description: 'Fiber internet' }, monthsAgo(4, 3)),
    record({ _id: 'e3', userId: DEMO_ID, type: 'Expense', amount: 12000, date: monthsAgo(3, 12), clientId: null, projectId: null, category: 'Learning', description: 'UI/UX course' }, monthsAgo(3, 12)),
    record({ _id: 'e4', userId: DEMO_ID, type: 'Expense', amount: 5499, date: monthsAgo(3, 2), clientId: null, projectId: null, category: 'Software', description: 'Adobe Creative Cloud' }, monthsAgo(3, 2)),
    record({ _id: 'e5', userId: DEMO_ID, type: 'Expense', amount: 2999, date: monthsAgo(3, 3), clientId: null, projectId: null, category: 'Internet', description: 'Fiber internet' }, monthsAgo(3, 3)),
    record({ _id: 'e6', userId: DEMO_ID, type: 'Expense', amount: 8500, date: monthsAgo(2, 8), clientId: null, projectId: null, category: 'Equipment', description: 'Graphics tablet accessories' }, monthsAgo(2, 8)),
    record({ _id: 'e7', userId: DEMO_ID, type: 'Expense', amount: 5499, date: monthsAgo(2, 2), clientId: null, projectId: null, category: 'Software', description: 'Adobe Creative Cloud' }, monthsAgo(2, 2)),
    record({ _id: 'e8', userId: DEMO_ID, type: 'Expense', amount: 2999, date: monthsAgo(2, 3), clientId: null, projectId: null, category: 'Internet', description: 'Fiber internet' }, monthsAgo(2, 3)),
    record({ _id: 'e9', userId: DEMO_ID, type: 'Expense', amount: 4500, date: monthsAgo(1, 6), clientId: null, projectId: null, category: 'Marketing', description: 'Fiverr promoted gigs' }, monthsAgo(1, 6)),
    record({ _id: 'e10', userId: DEMO_ID, type: 'Expense', amount: 5499, date: monthsAgo(1, 2), clientId: null, projectId: null, category: 'Software', description: 'Adobe Creative Cloud' }, monthsAgo(1, 2)),
    record({ _id: 'e11', userId: DEMO_ID, type: 'Expense', amount: 2999, date: monthsAgo(1, 3), clientId: null, projectId: null, category: 'Internet', description: 'Fiber internet' }, monthsAgo(1, 3)),
    record({ _id: 'e12', userId: DEMO_ID, type: 'Expense', amount: 5499, date: monthsAgo(0, 2), clientId: null, projectId: null, category: 'Software', description: 'Adobe Creative Cloud' }, monthsAgo(0, 2)),
    record({ _id: 'e13', userId: DEMO_ID, type: 'Expense', amount: 2999, date: monthsAgo(0, 3), clientId: null, projectId: null, category: 'Internet', description: 'Fiber internet' }, monthsAgo(0, 3)),
    record({ _id: 'e14', userId: DEMO_ID, type: 'Expense', amount: 7999, date: monthsAgo(0, 9), clientId: null, projectId: null, category: 'Equipment', description: 'External SSD 1TB' }, monthsAgo(0, 9)),
  ];
  const invoices = [
    record({ _id: 'i1', userId: DEMO_ID, invoiceNumber: 'INV-0001', clientId: 'c-ahsan', projectId: 'p-logo', amount: 15000, issueDate: daysAgo(74), paymentStatus: 'Paid', emailStatus: 'Sent', paidAt: daysAgo(70), emailSentDate: daysAgo(74) }, daysAgo(74)),
    record({ _id: 'i2', userId: DEMO_ID, invoiceNumber: 'INV-0002', clientId: 'c-technova', projectId: 'p-landing', amount: 45000, issueDate: daysAgo(44), paymentStatus: 'Unpaid', emailStatus: 'Sent', paidAt: null, emailSentDate: daysAgo(44) }, daysAgo(44)),
    record({ _id: 'i3', userId: DEMO_ID, invoiceNumber: 'INV-0003', clientId: 'c-ahsan', projectId: 'p-cards', amount: 8000, issueDate: daysAgo(29), paymentStatus: 'Paid', emailStatus: 'Sent', paidAt: daysAgo(25), emailSentDate: daysAgo(29) }, daysAgo(29)),
  ];
  return { requests, clients, projects, transactions, invoices, insights: {} };
}

function makeDemoState() {
  const user = {
    _id: DEMO_ID,
    name: 'Ayesha Khan',
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    requestSlug: DEMO_SLUG,
    currency: 'USD',
    paymentDetails: {
      bankName: 'Meezan Bank',
      accountTitle: 'Ayesha Khan',
      accountNumber: 'PK36MEZN0001234567890123',
      notes: 'JazzCash 0300-1234567 also works',
    },
    createdAt: daysAgo(365),
  };
  return { version: 1, users: [user], data: { [DEMO_ID]: makeDemoData() } };
}

function loadState() {
  try {
    const raw = typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.users && parsed?.data) return parsed;
    }
  } catch {
    // A malformed demo store should not prevent the prototype from opening.
  }
  return makeDemoState();
}

let state = loadState();
let sequence = 0;

function save() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The in-memory prototype still works if storage is unavailable/quota-limited.
  }
}

export function resetPrototype() {
  state = makeDemoState();
  save();
}

const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  requestSlug: user.requestSlug,
  currency: user.currency || 'USD',
  paymentDetails: user.paymentDetails || {},
  createdAt: user.createdAt || new Date().toISOString(),
});
const dataFor = (user) => {
  if (!state.data[user._id]) state.data[user._id] = emptyData();
  const data = state.data[user._id];
  for (const key of ['requests', 'clients', 'projects', 'transactions', 'invoices']) {
    if (!Array.isArray(data[key])) data[key] = [];
  }
  if (!data.insights) data.insights = {};
  return data;
};
const byId = (items, id) => items.find((item) => String(item._id) === String(id));
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${++sequence}`;
const monthKey = (date) => {
  const value = new Date(date);
  return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 7);
};
const monthLabel = (month) => {
  const [year, mon] = String(month || '').split('-').map(Number);
  if (!year || !mon) return month;
  return new Date(year, mon - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
};
const money = (cents) => `$${(Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const sum = (items, field = 'amount') => items.reduce((total, item) => total + Number(item[field] || 0), 0);

class PrototypeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new PrototypeError(status, message);
};
const ok = (config, data, status = 200) => ({
  data,
  status,
  statusText: status === 201 ? 'Created' : 'OK',
  headers: {},
  config,
});
const authToken = (config) => {
  const headers = config.headers || {};
  const value = typeof headers.get === 'function'
    ? headers.get('Authorization')
    : headers.Authorization || headers.authorization;
  return String(value || '').replace(/^Bearer\s+/i, '');
};
const authenticatedUser = (config) => {
  const token = authToken(config);
  const user = state.users.find((candidate) => token === `prototype-${candidate._id}` || (candidate._id === DEMO_ID && token === 'prototype-token'));
  if (!user) fail(401, 'Authentication required. Please log in again.');
  return user;
};

const clientView = (data, client) => {
  const projects = data.projects.filter((project) => String(project.clientId) === String(client._id));
  const earned = sum(data.transactions.filter((transaction) => transaction.type === 'Income' && String(transaction.clientId) === String(client._id)));
  return { ...client, projects, projectCount: projects.length, totalEarnedCents: earned };
};
const transactionView = (data, transaction) => ({
  ...transaction,
  clientName: transaction.clientId ? byId(data.clients, transaction.clientId)?.name || null : null,
  projectTitle: transaction.projectId ? byId(data.projects, transaction.projectId)?.title || null : null,
});
const invoiceView = (data, invoice) => ({
  ...invoice,
  clientName: byId(data.clients, invoice.clientId)?.name || '-',
  projectTitle: byId(data.projects, invoice.projectId)?.title || '-',
});

function dashboardData(data, requestedMonth) {
  const month = /^\d{4}-\d{2}$/.test(requestedMonth || '') ? requestedMonth : monthKey(new Date());
  const monthTransactions = data.transactions.filter((transaction) => monthKey(transaction.date) === month);
  const income = sum(monthTransactions.filter((transaction) => transaction.type === 'Income'));
  const expense = sum(monthTransactions.filter((transaction) => transaction.type === 'Expense'));
  const incomeTransactions = monthTransactions.filter((transaction) => transaction.type === 'Income');
  const clientMap = new Map();
  const platformMap = new Map();
  for (const transaction of incomeTransactions) {
    const client = byId(data.clients, transaction.clientId);
    const key = transaction.clientId ? String(transaction.clientId) : 'other';
    clientMap.set(key, (clientMap.get(key) || 0) + Number(transaction.amount || 0));
    const project = byId(data.projects, transaction.projectId);
    const platform = project?.platform || 'Other';
    platformMap.set(platform, (platformMap.get(platform) || 0) + Number(transaction.amount || 0));
  }
  const clientWise = [...clientMap.entries()]
    .map(([clientId, total]) => ({
      clientId: clientId === 'other' ? null : clientId,
      name: clientId === 'other' ? 'Other' : byId(data.clients, clientId)?.name || 'Unknown client',
      total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);
  const platformWise = [...platformMap.entries()]
    .map(([platform, total]) => ({ platform, total }))
    .sort((a, b) => b.total - a.total);
  const [year, mon] = month.split('-').map(Number);
  const trend = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, mon - 1 - (5 - index), 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    const rows = data.transactions.filter((transaction) => monthKey(transaction.date) === key);
    return {
      month: key,
      income: sum(rows.filter((transaction) => transaction.type === 'Income')),
      expense: sum(rows.filter((transaction) => transaction.type === 'Expense')),
    };
  });
  const unpaid = data.invoices
    .filter((invoice) => invoice.paymentStatus === 'Unpaid')
    .sort((a, b) => new Date(b.issueDate) - new Date(a.issueDate));
  const recent = [...data.transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5)
    .map((transaction) => transactionView(data, transaction));
  return {
    month,
    monthLabel: monthLabel(month),
    hasData: data.transactions.length > 0,
    totals: { income, expense, net: income - expense },
    pendingPayments: sum(unpaid),
    pendingRequests: data.requests.filter((request) => request.status === 'Pending').length,
    clientWise,
    platformWise,
    trend,
    unpaidInvoices: unpaid.slice(0, 5).map((invoice) => ({
      _id: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      amount: invoice.amount,
      issueDate: invoice.issueDate,
      clientName: byId(data.clients, invoice.clientId)?.name || '-',
    })),
    recentTransactions: recent,
    counts: {
      clients: data.clients.length,
      activeProjects: data.projects.filter((project) => ['Pending', 'In Progress'].includes(project.status)).length,
    },
  };
}

function pdfEscape(value) {
  return String(value || '')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function invoicePdf(user, data, invoice) {
  const client = byId(data.clients, invoice.clientId) || {};
  const project = byId(data.projects, invoice.projectId) || {};
  const details = user.paymentDetails || {};
  const lines = [
    'FreelanceFin - INVOICE',
    invoice.invoiceNumber,
    `From: ${user.name} <${user.email}>`,
    `Bill to: ${client.name || 'Client'} <${client.email || ''}>`,
    `Project: ${project.title || 'Project'}`,
    `Issue date: ${new Date(invoice.issueDate).toLocaleDateString('en-GB')}`,
    `Amount due: ${money(invoice.amount)}`,
    `Payment status: ${invoice.paymentStatus}`,
    '',
    `Payment details: ${details.bankName || 'Bank / wallet'}`,
    `${details.accountTitle || ''} ${details.accountNumber || ''}`,
    details.notes || '',
    '',
    'Thank you for your business.',
  ];
  const operations = lines.map((line, index) =>
    `BT /F1 ${index === 0 ? 18 : 11} Tf 72 ${750 - index * 25} Td (${pdfEscape(line)}) Tj ET`
  ).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${operations.length} >>\nstream\n${operations}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

function parseConfig(config) {
  let url = String(config.url || '');
  url = url.replace(/^https?:\/\/[^/]+/, '');
  if (url.startsWith('/api')) url = url.slice(4);
  if (!url.startsWith('/')) url = `/${url}`;
  const [pathname, search = ''] = url.split('?');
  const params = {
    ...(config.params || {}),
    ...Object.fromEntries(new URLSearchParams(search)),
  };
  let body = config.data || {};
  if (typeof body === 'string') {
    try { body = body ? JSON.parse(body) : {}; } catch { body = {}; }
  }
  return {
    method: String(config.method || 'get').toLowerCase(),
    segments: pathname.split('/').filter(Boolean),
    params,
    body,
  };
}

async function route(config) {
  const { method, segments, params, body } = parseConfig(config);
  const [resource, id, action] = segments;

  if (method === 'get' && resource === 'health') return ok(config, { ok: true, service: 'freelancefin-prototype', backend: 'browser' });

  if (method === 'post' && resource === 'auth' && id === 'login') {
    const user = state.users.find((candidate) => candidate.email.toLowerCase() === String(body.email || '').toLowerCase());
    if (!user || user.password !== body.password) fail(401, 'Invalid email or password.');
    return ok(config, { token: `prototype-${user._id}`, user: publicUser(user) });
  }

  if (method === 'post' && resource === 'auth' && id === 'register') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!body.name || !email || !body.password) fail(400, 'Name, email and password are required.');
    if (state.users.some((candidate) => candidate.email.toLowerCase() === email)) fail(400, 'An account with this email already exists.');
    const user = {
      _id: newId('user'), name: String(body.name).trim(), email, password: body.password,
      requestSlug: `${email.split('@')[0].replace(/[^a-z0-9]/gi, '-')}-${Date.now().toString(36)}`,
      currency: 'USD', paymentDetails: {}, createdAt: new Date().toISOString(),
    };
    state.users.push(user);
    state.data[user._id] = emptyData();
    save();
    return ok(config, { user: publicUser(user) }, 201);
  }

  // Public request submission is intentionally available without a token.
  if (method === 'post' && resource === 'requests' && id) {
    const owner = state.users.find((candidate) => candidate.requestSlug === id);
    if (!owner) fail(404, 'Request link not found.');
    const data = dataFor(owner);
    const request = record({
      _id: newId('request'), userId: owner._id,
      clientName: String(body.clientName || '').trim(), clientEmail: String(body.clientEmail || '').trim(),
      projectDetails: String(body.projectDetails || '').trim(), budget: Number(body.budget || 0),
      platform: body.platform || 'Direct', status: 'Pending', processedAt: null,
    });
    if (!request.clientName || !request.clientEmail || !request.projectDetails) fail(400, 'Please complete all required fields.');
    data.requests.push(request);
    save();
    return ok(config, { request }, 201);
  }

  const user = authenticatedUser(config);
  const data = dataFor(user);

  if (resource === 'profile') {
    if (method === 'get' && segments.length === 1) return ok(config, { user: publicUser(user) });
    if (method === 'put' && segments.length === 1) {
      user.name = String(body.name || user.name).trim();
      user.currency = body.currency || user.currency || 'USD';
      save();
      return ok(config, { user: publicUser(user) });
    }
    if (method === 'put' && id === 'payment') {
      user.paymentDetails = {
        bankName: String(body.bankName || ''), accountTitle: String(body.accountTitle || ''),
        accountNumber: String(body.accountNumber || ''), notes: String(body.notes || ''),
      };
      save();
      return ok(config, { user: publicUser(user) });
    }
  }

  if (resource === 'requests') {
    if (method === 'get' && segments.length === 1) {
      const status = params.status || 'All';
      const requests = data.requests.filter((request) => status === 'All' || request.status === status);
      return ok(config, { requests, pendingCount: data.requests.filter((request) => request.status === 'Pending').length });
    }
    if (method === 'put' && id && ['accept', 'reject'].includes(action)) {
      const request = byId(data.requests, id);
      if (!request) fail(404, 'Request not found.');
      if (request.status !== 'Pending') fail(400, 'This request has already been processed.');
      if (action === 'reject') {
        request.status = 'Rejected';
        request.processedAt = new Date().toISOString();
        save();
        return ok(config, { request, message: 'Request rejected.' });
      }
      request.status = 'Accepted';
      request.processedAt = new Date().toISOString();
      const client = record({ _id: newId('client'), userId: user._id, name: request.clientName, email: request.clientEmail, platform: request.platform, requestId: request._id });
      const project = record({ _id: newId('project'), userId: user._id, clientId: client._id, title: request.projectDetails.slice(0, 80), amount: Number(request.budget || 0), platform: request.platform, status: 'Pending', deadline: null, completedAt: null });
      data.clients.push(client);
      data.projects.push(project);
      save();
      return ok(config, { request, client, project, message: 'Request accepted. Client and project created.' });
    }
  }

  if (resource === 'clients') {
    if (method === 'get' && segments.length === 1) {
      const search = String(params.search || '').toLowerCase();
      const clients = data.clients
        .filter((client) => !search || `${client.name} ${client.email || ''}`.toLowerCase().includes(search))
        .map((client) => clientView(data, client));
      return ok(config, { clients });
    }
    if (method === 'post' && segments.length === 1) {
      if (!String(body.name || '').trim()) fail(400, 'Client name is required.');
      const client = record({ _id: newId('client'), userId: user._id, name: String(body.name).trim(), email: String(body.email || '').trim(), platform: body.platform || 'Direct', requestId: null });
      data.clients.push(client);
      save();
      return ok(config, { client: clientView(data, client) }, 201);
    }
    const client = byId(data.clients, id);
    if (!client) fail(404, 'Client not found.');
    if (method === 'get' && segments.length === 2) {
      const projects = data.projects.filter((project) => String(project.clientId) === String(client._id));
      const invoices = data.invoices.filter((invoice) => String(invoice.clientId) === String(client._id)).map((invoice) => invoiceView(data, invoice));
      return ok(config, {
        client, projects,
        totalEarnedCents: sum(data.transactions.filter((transaction) => transaction.type === 'Income' && String(transaction.clientId) === String(client._id))),
        pendingCents: sum(invoices.filter((invoice) => invoice.paymentStatus === 'Unpaid')),
        transactions: data.transactions.filter((transaction) => String(transaction.clientId) === String(client._id)).map((transaction) => transactionView(data, transaction)),
        invoices,
      });
    }
    if (method === 'put' && segments.length === 2) {
      Object.assign(client, { name: String(body.name || client.name).trim(), email: String(body.email ?? client.email ?? ''), platform: body.platform || client.platform });
      save();
      return ok(config, { client: clientView(data, client) });
    }
    if (method === 'delete' && segments.length === 2) {
      const projectIds = data.projects.filter((project) => String(project.clientId) === String(client._id)).map((project) => String(project._id));
      data.clients = data.clients.filter((item) => String(item._id) !== String(client._id));
      data.projects = data.projects.filter((project) => !projectIds.includes(String(project._id)));
      data.invoices = data.invoices.filter((invoice) => !projectIds.includes(String(invoice.projectId)));
      save();
      return ok(config, { deleted: true, message: 'Client deleted.' });
    }
  }

  if (resource === 'projects') {
    if (method === 'get' && segments.length === 1) return ok(config, { projects: data.projects });
    if (method === 'post' && segments.length === 1) {
      const client = byId(data.clients, body.clientId);
      if (!client) fail(400, 'Selected client not found.');
      if (!String(body.title || '').trim() || !(Number(body.amount) > 0)) fail(400, 'Title and a positive amount are required.');
      const project = record({ _id: newId('project'), userId: user._id, clientId: client._id, title: String(body.title).trim(), amount: Number(body.amount), platform: body.platform || client.platform, status: body.status || 'Pending', deadline: body.deadline || null, completedAt: body.status === 'Completed' ? new Date().toISOString() : null });
      data.projects.push(project);
      save();
      return ok(config, { project }, 201);
    }
    const project = byId(data.projects, id);
    if (!project) fail(404, 'Project not found.');
    if (method === 'put' && action === 'status') {
      if (!['Pending', 'In Progress', 'Completed'].includes(body.status)) fail(400, 'Invalid project status.');
      project.status = body.status;
      project.completedAt = body.status === 'Completed' ? new Date().toISOString() : null;
      save();
      return ok(config, { project, message: `Project status changed to ${project.status}.` });
    }
    if (method === 'put' && segments.length === 2) {
      Object.assign(project, {
        title: String(body.title || project.title).trim(), amount: Number(body.amount || project.amount),
        platform: body.platform || project.platform, status: body.status || project.status,
        deadline: body.deadline || null,
      });
      project.completedAt = project.status === 'Completed' ? project.completedAt || new Date().toISOString() : null;
      save();
      return ok(config, { project });
    }
    if (method === 'delete' && segments.length === 2) {
      data.projects = data.projects.filter((item) => String(item._id) !== String(project._id));
      data.invoices = data.invoices.filter((invoice) => String(invoice.projectId) !== String(project._id));
      save();
      return ok(config, { deleted: true, message: 'Project deleted.' });
    }
  }

  if (resource === 'transactions') {
    if (method === 'get' && segments.length === 1) {
      let transactions = data.transactions;
      if (params.month) transactions = transactions.filter((transaction) => monthKey(transaction.date) === params.month);
      if (params.type && params.type !== 'All') transactions = transactions.filter((transaction) => transaction.type === params.type);
      if (params.clientId) transactions = transactions.filter((transaction) => String(transaction.clientId) === String(params.clientId));
      if (params.projectId) transactions = transactions.filter((transaction) => String(transaction.projectId) === String(params.projectId));
      transactions = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date)).map((transaction) => transactionView(data, transaction));
      return ok(config, { transactions });
    }
    if (method === 'post' && segments.length === 1) {
      const type = body.type;
      const amount = Number(body.amount);
      if (!['Income', 'Expense'].includes(type) || !(amount > 0)) fail(400, 'Type and a positive amount are required.');
      if (type === 'Income') {
        const client = byId(data.clients, body.clientId);
        const project = byId(data.projects, body.projectId);
        if (!client || !project || String(project.clientId) !== String(client._id)) fail(400, 'Income must be linked to a valid client and project.');
      }
      const transaction = record({ _id: newId('transaction'), userId: user._id, type, amount, date: body.date || new Date().toISOString(), clientId: body.clientId || null, projectId: body.projectId || null, category: body.category || (type === 'Income' ? 'Income' : 'Other'), description: String(body.description || '') });
      data.transactions.push(transaction);
      save();
      return ok(config, { transaction: transactionView(data, transaction) }, 201);
    }
    const transaction = byId(data.transactions, id);
    if (method === 'delete' && transaction && segments.length === 2) {
      data.transactions = data.transactions.filter((item) => String(item._id) !== String(transaction._id));
      save();
      return ok(config, { deleted: true, message: 'Transaction deleted.' });
    }
  }

  if (resource === 'invoices') {
    if (method === 'get' && segments.length === 1) {
      let invoices = data.invoices;
      if (['Paid', 'Unpaid'].includes(params.paymentStatus)) invoices = invoices.filter((invoice) => invoice.paymentStatus === params.paymentStatus);
      return ok(config, { invoices: [...invoices].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((invoice) => invoiceView(data, invoice)) });
    }
    if (method === 'post' && segments.length === 1) {
      const project = byId(data.projects, body.projectId);
      if (!project) fail(404, 'Project not found.');
      if (project.status !== 'Completed') fail(400, 'Mark the project as completed before sending an invoice.');
      if (data.invoices.some((invoice) => String(invoice.projectId) === String(project._id))) fail(400, 'An invoice already exists for this project.');
      const highest = data.invoices.reduce((max, invoice) => Math.max(max, Number(String(invoice.invoiceNumber).match(/\d+/)?.[0] || 0)), 0);
      const invoice = record({ _id: newId('invoice'), userId: user._id, invoiceNumber: `INV-${String(highest + 1).padStart(4, '0')}`, clientId: project.clientId, projectId: project._id, amount: project.amount, issueDate: new Date().toISOString(), paymentStatus: 'Unpaid', emailStatus: 'Sent', paidAt: null, emailSentDate: new Date().toISOString() });
      data.invoices.push(invoice);
      save();
      return ok(config, { invoice: invoiceView(data, invoice), emailSent: true }, 201);
    }
    const invoice = byId(data.invoices, id);
    if (!invoice) fail(404, 'Invoice not found.');
    if (method === 'get' && action === 'pdf') return ok(config, invoicePdf(user, data, invoice));
    if (method === 'post' && action === 'resend') {
      invoice.emailStatus = 'Sent';
      invoice.emailSentDate = new Date().toISOString();
      save();
      return ok(config, { invoice: invoiceView(data, invoice), emailSent: true, message: 'Invoice email resent (prototype).' });
    }
    if (method === 'put' && action === 'paid') {
      if (invoice.paymentStatus === 'Paid') fail(400, 'This invoice is already marked as paid.');
      invoice.paymentStatus = 'Paid';
      invoice.paidAt = new Date().toISOString();
      const transaction = record({ _id: newId('transaction'), userId: user._id, type: 'Income', amount: invoice.amount, date: invoice.paidAt, clientId: invoice.clientId, projectId: invoice.projectId, category: 'Income', description: `Payment received for ${invoice.invoiceNumber}` }, invoice.paidAt);
      data.transactions.push(transaction);
      save();
      return ok(config, { invoice: invoiceView(data, invoice), transaction: transactionView(data, transaction), message: 'Invoice marked as paid. Income recorded.' });
    }
  }

  if (resource === 'analytics' && id === 'dashboard' && method === 'get') {
    return ok(config, dashboardData(data, params.month));
  }

  if (resource === 'ai' && id === 'insights' && method === 'get') {
    const month = /^\d{4}-\d{2}$/.test(params.month || '') ? params.month : monthKey(new Date());
    const cached = data.insights[month];
    if (cached && params.refresh !== '1') {
      return ok(config, { month, monthLabel: monthLabel(month), ...cached, cached: true });
    }
    const dashboard = dashboardData(data, month);
    const topClient = dashboard.clientWise[0];
    const summary = `In ${dashboard.monthLabel}, you recorded income of ${money(dashboard.totals.income)} and expenses of ${money(dashboard.totals.expense)}, for a net of ${money(dashboard.totals.net)}. You have ${money(dashboard.pendingPayments)} in unpaid invoices and ${dashboard.pendingRequests} pending client request(s).${topClient ? ` Your largest client this month is ${topClient.name} at ${money(topClient.total)}.` : ' No client income was recorded for this month.'} This is a browser-generated prototype summary based only on the demo records in this browser.`;
    data.insights[month] = { summary, provider: 'local', providerLabel: 'Browser demo analyzer' };
    save();
    return ok(config, { month, monthLabel: monthLabel(month), ...data.insights[month], cached: false });
  }

  if (resource === 'ai' && id === 'chat' && method === 'post') {
    const question = String(body.question || '').trim();
    if (question.length < 2) fail(400, 'Please type a question.');
    const q = question.toLowerCase();
    const dashboard = dashboardData(data, monthKey(new Date()));
    let answer;
    if (q.includes('pending') || q.includes('owe') || q.includes('unpaid')) {
      answer = `You currently have ${money(dashboard.pendingPayments)} pending across ${dashboard.unpaidInvoices.length} unpaid invoice(s) in the prototype records.`;
    } else if (q.includes('expense')) {
      answer = `Your recorded expenses for ${dashboard.monthLabel} are ${money(dashboard.totals.expense)}. Income for the same month is ${money(dashboard.totals.income)}.`;
    } else if (q.includes('net') || q.includes('profit')) {
      answer = `Your net for ${dashboard.monthLabel} is ${money(dashboard.totals.net)} (income ${money(dashboard.totals.income)} minus expenses ${money(dashboard.totals.expense)}).`;
    } else if (q.includes('top') || q.includes('best client')) {
      answer = dashboard.clientWise[0] ? `Your top client this month is ${dashboard.clientWise[0].name}, with ${money(dashboard.clientWise[0].total)} in recorded income.` : 'There is no client income for this month yet.';
    } else {
      const named = data.clients.find((client) => q.includes(String(client.name || '').toLowerCase()) || String(client.name || '').toLowerCase().split(/\s+/).some((word) => word.length > 3 && q.includes(word)));
      if (named) {
        const income = sum(data.transactions.filter((transaction) => transaction.type === 'Income' && String(transaction.clientId) === String(named._id)));
        const pending = sum(data.invoices.filter((invoice) => String(invoice.clientId) === String(named._id) && invoice.paymentStatus === 'Unpaid'));
        answer = `${named.name} has ${money(income)} in total recorded income and ${money(pending)} in unpaid invoices in this browser prototype.`;
      } else {
        answer = `I can answer from the prototype records in this browser. For ${dashboard.monthLabel}, income is ${money(dashboard.totals.income)}, expenses are ${money(dashboard.totals.expense)}, and pending payments are ${money(dashboard.pendingPayments)}. Try asking about pending payments, expenses, net profit, or a client name.`;
      }
    }
    return ok(config, { answer, provider: 'local', providerLabel: 'Browser demo analyzer' });
  }

  fail(404, 'Endpoint not found in the frontend prototype.');
}

export async function prototypeAdapter(config) {
  try {
    // A tiny delay makes loading states behave like a real network request.
    await new Promise((resolve) => setTimeout(resolve, 15));
    return await route(config);
  } catch (error) {
    if (!(error instanceof PrototypeError)) throw error;
    const axiosError = new Error(error.message);
    axiosError.config = config;
    axiosError.isAxiosError = true;
    axiosError.response = {
      data: { message: error.message },
      status: error.status,
      statusText: String(error.status),
      headers: {},
      config,
    };
    throw axiosError;
  }
}
