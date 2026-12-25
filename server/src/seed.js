import bcrypt from 'bcryptjs';
import { User, Client, Project, Transaction, Invoice, ClientRequest } from './models/index.js';

/**
 * Demo seed data (used when the database is empty in dev).
 * Demo login: demo@freelancefin.app / demo12345
 * Public request link: /request/ayesha-khan-x7f2a9
 */

export const DEMO_EMAIL = 'demo@freelancefin.app';
export const DEMO_PASSWORD = 'demo12345';
export const DEMO_SLUG = 'ayesha-khan-x7f2a9';

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const monthsAgo = (m, day = 10) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, day));
};

export async function seedIfEmpty() {
  const count = await User.countDocuments({});
  if (count > 0) return null;
  return seedDemoData();
}

export async function seedDemoData() {
  // Fresh slate
  await Promise.all([
    User.deleteMany({}),
    ClientRequest.deleteMany({}),
    Client.deleteMany({}),
    Project.deleteMany({}),
    Transaction.deleteMany({}),
    Invoice.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const user = await User.create({
    name: 'Ayesha Khan',
    email: DEMO_EMAIL,
    passwordHash,
    requestSlug: DEMO_SLUG,
    currency: 'USD',
    paymentDetails: {
      bankName: 'Meezan Bank',
      accountTitle: 'Ayesha Khan',
      accountNumber: 'PK36MEZN0001234567890123',
      notes: 'JazzCash 0300-1234567 also works',
    },
    loginAttempts: 0,
    lockUntil: null,
  });
  const userId = String(user._id);

  // --- Client requests ---
  const acceptedReq = await ClientRequest.create({
    userId,
    clientName: 'Sara Malik',
    clientEmail: 'sara.malik@example.com',
    projectDetails: 'Need a social media kit (10 post templates + story highlights) for my bakery brand.',
    budget: 25000,
    platform: 'Direct',
    status: 'Accepted',
    processedAt: daysAgo(40),
    createdAt: daysAgo(42),
  });
  // createdAt is set by the model on create; backdate for a natural timeline
  await ClientRequest.updateOne(
    { _id: acceptedReq._id },
    { $set: { createdAt: daysAgo(42), processedAt: daysAgo(40) } }
  );

  const rejectedReq = await ClientRequest.create({
    userId,
    clientName: 'Omar Farooq',
    clientEmail: 'omar.f@example.com',
    projectDetails: 'Full e-commerce website with 500 products and admin panel — budget is tiny though.',
    budget: 5000,
    platform: 'Upwork',
    status: 'Rejected',
  });
  await ClientRequest.updateOne(
    { _id: rejectedReq._id },
    { $set: { createdAt: daysAgo(20), processedAt: daysAgo(19) } }
  );

  const pending1 = await ClientRequest.create({
    userId,
    clientName: 'Hamza Iqbal',
    clientEmail: 'hamza.iqbal@example.com',
    projectDetails: 'Design a modern logo for my food delivery startup. Need source files and 3 concepts.',
    budget: 12000,
    platform: 'Fiverr',
    status: 'Pending',
  });
  await ClientRequest.updateOne({ _id: pending1._id }, { $set: { createdAt: daysAgo(2) } });

  const pending2 = await ClientRequest.create({
    userId,
    clientName: 'Zara Khan',
    clientEmail: 'zara.k@example.com',
    projectDetails: 'Redesign my LinkedIn banner set and company profile graphics (5 assets).',
    budget: 8000,
    platform: 'Direct',
    status: 'Pending',
  });
  await ClientRequest.updateOne({ _id: pending2._id }, { $set: { createdAt: daysAgo(1) } });

  // --- Clients ---
  const ahsan = await Client.create({
    userId, requestId: null, name: 'Ahsan Ali', email: 'ahsan.fiverr@example.com', platform: 'Fiverr',
  });
  const technova = await Client.create({
    userId, requestId: null, name: 'TechNova Ltd', email: 'projects@technova.example.com', platform: 'Upwork',
  });
  const sara = await Client.create({
    userId, requestId: String(acceptedReq._id), name: 'Sara Malik', email: 'sara.malik@example.com', platform: 'Direct',
  });
  const bilal = await Client.create({
    userId, requestId: null, name: 'Bilal Studios', email: 'hello@bilalstudios.example.com', platform: 'Fiverr',
  });

  // --- Projects ---
  // Accepts either a client document or a raw id
  const idOf = (v) => (v && typeof v === 'object' ? String(v._id) : v ? String(v) : null);

  const mkProject = async (clientId, title, amount, platform, status, deadlineDays, extra = {}) => {
    const p = await Project.create({
      userId, clientId: idOf(clientId), title, amount, platform, status,
      deadline: deadlineDays ? daysAgo(deadlineDays) : null,
      completedAt: status === 'Completed' ? daysAgo(extra.completedDays ?? 30) : null,
    });
    return p;
  };

  const p1 = await mkProject(ahsan, 'Logo Design — Ahsan Ali', 15000, 'Fiverr', 'Completed', null, { completedDays: 75 });
  const p2 = await mkProject(technova, 'WordPress Landing Page', 45000, 'Upwork', 'Completed', null, { completedDays: 45 });
  const p3 = await mkProject(sara, 'Social Media Kit (10 templates)', 25000, 'Direct', 'In Progress', 6);
  const p4 = await mkProject(technova, 'Shopify Store Setup', 60000, 'Upwork', 'In Progress', 20);
  const p5 = await mkProject(bilal, 'Blog Illustrations (6 pieces)', 12000, 'Fiverr', 'Pending', 14);
  const p6 = await mkProject(ahsan, 'Business Card Design', 8000, 'Fiverr', 'Completed', null, { completedDays: 30 });
  await Project.updateOne({ _id: p1._id }, { $set: { createdAt: daysAgo(80) } });
  await Project.updateOne({ _id: p2._id }, { $set: { createdAt: daysAgo(55) } });
  await Project.updateOne({ _id: p6._id }, { $set: { createdAt: daysAgo(35) } });

  // --- Invoices ---
  const inv1 = await Invoice.create({
    userId, invoiceNumber: 'INV-0001', clientId: String(ahsan._id), projectId: String(p1._id),
    amount: 15000, issueDate: daysAgo(74), paymentStatus: 'Paid', emailStatus: 'Sent',
    paidAt: daysAgo(70), emailSentDate: daysAgo(74),
  });
  const inv2 = await Invoice.create({
    userId, invoiceNumber: 'INV-0002', clientId: String(technova._id), projectId: String(p2._id),
    amount: 45000, issueDate: daysAgo(44), paymentStatus: 'Unpaid', emailStatus: 'Sent',
    paidAt: null, emailSentDate: daysAgo(44),
  });
  const inv3 = await Invoice.create({
    userId, invoiceNumber: 'INV-0003', clientId: String(ahsan._id), projectId: String(p6._id),
    amount: 8000, issueDate: daysAgo(29), paymentStatus: 'Paid', emailStatus: 'Sent',
    paidAt: daysAgo(25), emailSentDate: daysAgo(29),
  });
  void inv1; void inv2; void inv3;

  // --- Transactions (5-month history for charts) ---
  const txn = (type, amount, date, clientId, projectId, category, description) =>
    Transaction.create({
      userId, type, amount, date, clientId: clientId ? idOf(clientId) : null,
      projectId: projectId ? idOf(projectId) : null, category, description,
    });

  // Income
  await txn('Income', 15000, daysAgo(70), ahsan, p1, 'Income', 'Payment for INV-0001');
  await txn('Income', 8000, daysAgo(25), ahsan, p6, 'Income', 'Payment for INV-0003');
  await txn('Income', 32000, monthsAgo(4, 18), technova, p2, 'Income', 'Milestone 1 — landing page');
  await txn('Income', 13000, monthsAgo(3, 9), sara, p3, 'Income', 'Advance for social kit');
  await txn('Income', 27500, monthsAgo(2, 21), technova, p2, 'Income', 'Milestone 2 — landing page');
  await txn('Income', 9500, monthsAgo(1, 14), bilal, p5, 'Income', 'Illustration deposit');
  await txn('Income', 18500, monthsAgo(0, 5), sara, p3, 'Income', 'Social kit phase 1 delivery');

  // Expenses
  await txn('Expense', 5499, monthsAgo(4, 2), null, null, 'Software', 'Adobe Creative Cloud (monthly)');
  await txn('Expense', 2999, monthsAgo(4, 3), null, null, 'Internet', 'Fiber internet (monthly)');
  await txn('Expense', 12000, monthsAgo(3, 12), null, null, 'Learning', 'UI/UX course');
  await txn('Expense', 5499, monthsAgo(3, 2), null, null, 'Software', 'Adobe Creative Cloud (monthly)');
  await txn('Expense', 2999, monthsAgo(3, 3), null, null, 'Internet', 'Fiber internet (monthly)');
  await txn('Expense', 8500, monthsAgo(2, 8), null, null, 'Equipment', 'Graphics tablet pen tips + mouse');
  await txn('Expense', 5499, monthsAgo(2, 2), null, null, 'Software', 'Adobe Creative Cloud (monthly)');
  await txn('Expense', 2999, monthsAgo(2, 3), null, null, 'Internet', 'Fiber internet (monthly)');
  await txn('Expense', 4500, monthsAgo(1, 6), null, null, 'Marketing', 'Fiverr promoted gigs');
  await txn('Expense', 5499, monthsAgo(1, 2), null, null, 'Software', 'Adobe Creative Cloud (monthly)');
  await txn('Expense', 2999, monthsAgo(1, 3), null, null, 'Internet', 'Fiber internet (monthly)');
  await txn('Expense', 5499, monthsAgo(0, 2), null, null, 'Software', 'Adobe Creative Cloud (monthly)');
  await txn('Expense', 2999, monthsAgo(0, 3), null, null, 'Internet', 'Fiber internet (monthly)');
  await txn('Expense', 7999, monthsAgo(0, 9), null, null, 'Equipment', 'External SSD 1TB');

  return {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    slug: DEMO_SLUG,
    counts: { clients: 4, projects: 6, invoices: 3 },
  };
}
