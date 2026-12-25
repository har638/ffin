#!/usr/bin/env node
/** Exercise the browser-only prototype adapter without a server. */
import assert from 'node:assert/strict';
import axios from 'axios';

const values = new Map();
globalThis.localStorage = {
  getItem: (key) => (values.has(key) ? values.get(key) : null),
  setItem: (key, value) => values.set(key, String(value)),
  removeItem: (key) => values.delete(key),
};

const { prototypeAdapter, resetPrototype } = await import('../src/prototypeApi.js');
resetPrototype();
const api = axios.create({ baseURL: '/api', adapter: prototypeAdapter });
const publicApi = axios.create({ baseURL: '/api', adapter: prototypeAdapter });

const login = await api.post('/auth/login', {
  email: 'demo@freelancefin.app', password: 'demo12345',
});
assert.ok(login.data.token);
api.defaults.headers.common.Authorization = `Bearer ${login.data.token}`;

const profile = await api.get('/profile');
assert.equal(profile.data.user.email, 'demo@freelancefin.app');
const clients = await api.get('/clients');
assert.equal(clients.data.clients.length, 4);
const detail = await api.get(`/clients/${clients.data.clients[0]._id}`);
assert.ok(detail.data.projects.length > 0);

const dashboard = await api.get('/analytics/dashboard');
assert.ok(dashboard.data.totals.income > 0);
assert.ok(dashboard.data.pendingPayments > 0);

const pending = await api.get('/requests', { params: { status: 'Pending' } });
assert.equal(pending.data.requests.length, 2);
const accepted = await api.put(`/requests/${pending.data.requests[0]._id}/accept`);
assert.ok(accepted.data.client && accepted.data.project);

// Complete a project that does not have an invoice, then test the full paid flow.
const project = (await api.get('/clients')).data.clients
  .flatMap((client) => client.projects)
  .find((item) => item._id === 'p-blog');
await api.put(`/projects/${project._id}/status`, { status: 'Completed' });
const invoice = await api.post('/invoices', { projectId: project._id });
assert.equal(invoice.data.emailSent, true);
const paid = await api.put(`/invoices/${invoice.data.invoice._id}/paid`);
assert.equal(paid.data.transaction.type, 'Income');
const pdf = await api.get(`/invoices/${invoice.data.invoice._id}/pdf`, { responseType: 'blob' });
assert.ok(pdf.data instanceof Blob);
assert.ok((await pdf.data.text()).startsWith('%PDF'));

const transactions = await api.get('/transactions', { params: { type: 'Income' } });
assert.ok(transactions.data.transactions.every((item) => item.type === 'Income'));
const insights = await api.get('/ai/insights');
assert.ok(insights.data.summary.length > 0);
const chat = await api.post('/ai/chat', { question: 'How much do I have pending?' });
assert.match(chat.data.answer, /pending/i);

const submitted = await publicApi.post('/requests/ayesha-khan-x7f2a9', {
  clientName: 'Test Client', clientEmail: 'test@example.com',
  projectDetails: 'A prototype request', budget: 10000, platform: 'Direct',
});
assert.equal(submitted.status, 201);

const registered = await publicApi.post('/auth/register', {
  name: 'Prototype User', email: 'prototype@example.com', password: 'prototype123',
});
assert.equal(registered.status, 201);
const newLogin = await publicApi.post('/auth/login', {
  email: 'prototype@example.com', password: 'prototype123',
});
assert.ok(newLogin.data.token);

console.log('PROTOTYPE API SMOKE: ALL CHECKS PASSED');
