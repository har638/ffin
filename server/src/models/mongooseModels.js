import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * Mongoose models — SDS Section 3.2 (six collections + optional aiInsights).
 * Money amounts are integers in cents (design decision D9).
 * Every collection except users carries the owner's userId (FR-17).
 */

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    requestSlug: { type: String, required: true, unique: true },
    currency: { type: String, default: 'USD', enum: ['USD', 'PKR', 'EUR', 'GBP', 'AED'] },
    paymentDetails: {
      type: {
        bankName: String,
        accountTitle: String,
        accountNumber: String,
        notes: String,
      },
      default: () => ({}),
    },
    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
  },
  { timestamps: true }
);

const clientRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientName: { type: String, required: true, trim: true, maxlength: 100 },
    clientEmail: { type: String, required: true, trim: true, maxlength: 254 },
    projectDetails: { type: String, required: true, trim: true, maxlength: 1000 },
    budget: { type: Number, default: 0, min: 0 },
    platform: { type: String, default: 'Direct', maxlength: 50 },
    status: { type: String, enum: ['Pending', 'Accepted', 'Rejected'], default: 'Pending' },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
clientRequestSchema.index({ userId: 1, status: 1, createdAt: -1 });

const clientSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'ClientRequest', default: null },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, maxlength: 254, default: '' },
    platform: { type: String, default: 'Direct', maxlength: 50 },
  },
  { timestamps: true }
);
clientSchema.index({ userId: 1, name: 1 });

const projectSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    amount: { type: Number, required: true, min: 0 },
    platform: { type: String, default: 'Direct', maxlength: 50 },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
    },
    deadline: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
projectSchema.index({ userId: 1, status: 1 });

const transactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['Income', 'Expense'], required: true },
    amount: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', default: null },
    category: { type: String, default: 'Other', maxlength: 50 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { timestamps: true }
);
transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });

const invoiceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    invoiceNumber: { type: String, required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    issueDate: { type: Date, required: true },
    paymentStatus: { type: String, enum: ['Unpaid', 'Paid'], default: 'Unpaid' },
    emailStatus: { type: String, enum: ['Pending', 'Sent', 'Failed'], default: 'Pending' },
    paidAt: { type: Date, default: null },
    emailSentDate: { type: Date, default: null },
  },
  { timestamps: true }
);
invoiceSchema.index({ userId: 1, paymentStatus: 1 });
invoiceSchema.index({ userId: 1, invoiceNumber: 1 }, { unique: true });

const aiInsightSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    month: { type: String, required: true },
    summary: { type: String, required: true },
    provider: { type: String, default: 'local' },
  },
  { timestamps: true }
);
aiInsightSchema.index({ userId: 1, month: 1 }, { unique: true });

export function buildMongooseModels(m = mongoose) {
  return {
    backend: 'mongoose',
    User: m.models.User || m.model('User', userSchema),
    ClientRequest: m.models.ClientRequest || m.model('ClientRequest', clientRequestSchema),
    Client: m.models.Client || m.model('Client', clientSchema),
    Project: m.models.Project || m.model('Project', projectSchema),
    Transaction: m.models.Transaction || m.model('Transaction', transactionSchema),
    Invoice: m.models.Invoice || m.model('Invoice', invoiceSchema),
    AiInsight: m.models.AiInsight || m.model('AiInsight', aiInsightSchema),
  };
}
