#!/usr/bin/env node
/**
 * End-to-end smoke test for the FreelanceFin API (FR-1..FR-17).
 *
 * Starts its own server instance on a scratch port with a temporary data
 * file, runs the full workflow (register → request → accept → project →
 * invoice → pay → dashboard → AI chat), verifies data isolation between
 * two users (FR-17), then shuts down.
 *
 *   npm run smoke
 */
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 4099;
const BASE = `http://127.0.0.1:${PORT}/api`;
const TMP = path.join(os.tmpdir(), `ffin-smoke-${Date.now()}.json`);

let failures = 0;
const check = (name, cond, extra = '') => {
  if (cond) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL  ${name} ${extra}`);
  }
};

const req = async (method, urlPath, { token, body } = {}) => {
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* pdf or empty */
  }
  return { status: res.status, json, headers: res.headers };
};

async function main() {
  const server = spawn(process.execPath, [path.join(__dirname, '../src/index.js')], {
    env: {
      ...process.env,
      PORT: String(PORT),
      DATA_FILE: TMP,
      SEED_IF_EMPTY: '0',
      JWT_SECRET: 'smoke-secret',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });

  // wait for health
  let up = false;
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) { up = true; break; }
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!up) {
    console.log('SERVER FAILED TO START:\n' + serverLog);
    server.kill();
    process.exit(1);
  }

  const stamp = Date.now();
  try {
    console.log('\n[1] Authentication (FR-1, FR-2)');
    const regA = await req('POST', '/auth/register', {
      body: { name: 'User A', email: `a${stamp}@test.dev`, password: 'password123' },
    });
    check('register A -> 201', regA.status === 201, `got ${regA.status}`);

    const dup = await req('POST', '/auth/register', {
      body: { name: 'Dup', email: `a${stamp}@test.dev`, password: 'password123' },
    });
    check('duplicate email -> 400', dup.status === 400, `got ${dup.status}`);

    const badLogin = await req('POST', '/auth/login', {
      body: { email: `a${stamp}@test.dev`, password: 'wrongpass1' },
    });
    check(
      'wrong password -> 401 generic message',
      badLogin.status === 401 && /Invalid email or password/.test(badLogin.json?.message || ''),
      `got ${badLogin.status} ${JSON.stringify(badLogin.json)}`
    );

    const loginA = await req('POST', '/auth/login', {
      body: { email: `a${stamp}@test.dev`, password: 'password123' },
    });
    check('login A -> token', loginA.status === 200 && Boolean(loginA.json?.token));
    const tokenA = loginA.json.token;
    const slugA = loginA.json.user.requestSlug;
    check('slug generated', Boolean(slugA));

    const regB = await req('POST', '/auth/register', {
      body: { name: 'User B', email: `b${stamp}@test.dev`, password: 'password123' },
    });
    const loginB = await req('POST', '/auth/login', {
      body: { email: `b${stamp}@test.dev`, password: 'password123' },
    });
    const tokenB = loginB.json.token;
    check('register+login B', regB.status === 201 && Boolean(tokenB));

    const noAuth = await req('GET', '/profile');
    check('no token -> 401', noAuth.status === 401, `got ${noAuth.status}`);

    console.log('\n[2] Public request flow (FR-4..FR-7)');
    const submit = await req('POST', `/requests/${slugA}`, {
      body: {
        clientName: 'Test Client',
        clientEmail: 'client@example.com',
        projectDetails: 'Design a landing page for a bakery.',
        budget: 20000,
        platform: 'Fiverr',
      },
    });
    check('public submit -> 201', submit.status === 201, `got ${submit.status} ${JSON.stringify(submit.json)}`);

    const badSlug = await req('POST', '/requests/does-not-exist', {
      body: { clientName: 'X', clientEmail: 'x@y.co', projectDetails: 'stuff', budget: 100, platform: 'Direct' },
    });
    check('unknown slug -> 404', badSlug.status === 404, `got ${badSlug.status}`);

    const pending = await req('GET', '/requests?status=Pending', { token: tokenA });
    check('pending list has 1', pending.json?.requests?.length === 1, JSON.stringify(pending.json));
    const reqId = pending.json.requests[0]._id;

    const rejectWrongUser = await req('PUT', `/requests/${reqId}/reject`, { token: tokenB, body: {} });
    check('B cannot touch A\'s request -> 404', rejectWrongUser.status === 404, `got ${rejectWrongUser.status}`);

    const accept = await req('PUT', `/requests/${reqId}/accept`, { token: tokenA, body: {} });
    check('accept -> client+project created', accept.status === 200 && Boolean(accept.json?.client) && Boolean(accept.json?.project),
      JSON.stringify(accept.json));
    const clientId = accept.json.client._id;
    const projectId = accept.json.project._id;
    check('project amount = budget', accept.json.project.amount === 20000);

    const pendingAfter = await req('GET', '/requests?status=Pending', { token: tokenA });
    check('pending list now empty', pendingAfter.json?.requests?.length === 0);

    console.log('\n[3] Clients, projects, status (FR-8, FR-9)');
    const clients = await req('GET', '/clients', { token: tokenA });
    check('clients list includes accepted client',
      clients.json?.clients?.some((c) => c.name === 'Test Client'), JSON.stringify(clients.json));

    const st1 = await req('PUT', `/projects/${projectId}/status`, { token: tokenA, body: { status: 'In Progress' } });
    check('status -> In Progress', st1.json?.project?.status === 'In Progress');
    const stBad = await req('PUT', `/projects/${projectId}/status`, { token: tokenA, body: { status: 'Bogus' } });
    check('invalid status -> 400', stBad.status === 400, `got ${stBad.status}`);
    const st2 = await req('PUT', `/projects/${projectId}/status`, { token: tokenA, body: { status: 'Completed' } });
    check('status -> Completed', st2.json?.project?.status === 'Completed');

    console.log('\n[4] Invoices (FR-10, FR-11)');
    const early = await req('POST', '/invoices', { token: tokenA, body: { projectId } });
    // project is completed now, so this should succeed
    check('create invoice -> 201', early.status === 201, `got ${early.status} ${JSON.stringify(early.json)}`);
    const invoiceId = early.json?.invoice?._id;
    check('invoice email sent (dev mode)', early.json?.emailSent === true, JSON.stringify(early.json));
    check('invoice number format', /^INV-\d{4}$/.test(early.json?.invoice?.invoiceNumber || ''));

    const dupInv = await req('POST', '/invoices', { token: tokenA, body: { projectId } });
    check('duplicate invoice -> 400', dupInv.status === 400, `got ${dupInv.status}`);

    const pdfRes = await fetch(`${BASE}/invoices/${invoiceId}/pdf`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    check('invoice PDF downloads', pdfRes.status === 200 && pdfBuf.length > 500 && pdfBuf.subarray(0, 4).toString() === '%PDF',
      `status=${pdfRes.status} len=${pdfBuf.length}`);

    const paid = await req('PUT', `/invoices/${invoiceId}/paid`, { token: tokenA, body: {} });
    check('mark paid -> 200', paid.status === 200 && paid.json?.invoice?.paymentStatus === 'Paid',
      JSON.stringify(paid.json));
    const paidAgain = await req('PUT', `/invoices/${invoiceId}/paid`, { token: tokenA, body: {} });
    check('mark paid twice -> 400', paidAgain.status === 400, `got ${paidAgain.status}`);

    const txns = await req('GET', '/transactions?type=Income', { token: tokenA });
    const paidTxn = txns.json?.transactions?.find((t) => t.description?.includes('INV-'));
    check('marking paid recorded income transaction', Boolean(paidTxn), JSON.stringify(txns.json?.transactions?.slice(0, 3)));

    console.log('\n[5] Transactions (FR-12, FR-13)');
    const badTxn = await req('POST', '/transactions', {
      token: tokenA, body: { type: 'Income', amount: -5, date: new Date().toISOString() },
    });
    check('negative amount -> 400', badTxn.status === 400, `got ${badTxn.status}`);

    const incomeNoLink = await req('POST', '/transactions', {
      token: tokenA, body: { type: 'Income', amount: 1000, date: new Date().toISOString() },
    });
    check('income without client/project -> 400', incomeNoLink.status === 400, `got ${incomeNoLink.status}`);

    const expense = await req('POST', '/transactions', {
      token: tokenA,
      body: { type: 'Expense', amount: 2500, date: new Date().toISOString(), category: 'Software', description: 'Figma seat' },
    });
    check('expense added', expense.status === 201, `got ${expense.status}`);

    const month = new Date().toISOString().slice(0, 7);
    const filtered = await req('GET', `/transactions?month=${month}&type=Expense`, { token: tokenA });
    check('filter month+type works', filtered.json?.transactions?.every((t) => t.type === 'Expense'));

    console.log('\n[6] Dashboard (FR-14)');
    const dash = await req('GET', `/analytics/dashboard?month=${month}`, { token: tokenA });
    check('dashboard 200', dash.status === 200, `got ${dash.status}`);
    check('income total > 0', (dash.json?.totals?.income || 0) > 0, JSON.stringify(dash.json?.totals));
    check('pending payments = unpaid invoice amount', dash.json?.pendingPayments === 0,
      `expected 0 got ${dash.json?.pendingPayments}`);
    check('hasData true', dash.json?.hasData === true);

    const dashB = await req('GET', `/analytics/dashboard?month=${month}`, { token: tokenB });
    check('B dashboard is empty (isolation)', dashB.json?.totals?.income === 0 && dashB.json?.hasData === false,
      JSON.stringify(dashB.json?.totals));

    console.log('\n[7] AI insights + chatbot (FR-15, FR-16)');
    const insights = await req('GET', `/ai/insights?month=${month}`, { token: tokenA });
    check('insights 200 with text', insights.status === 200 && (insights.json?.summary || '').length > 40,
      JSON.stringify(insights.json));
    check('insights provider reported', Boolean(insights.json?.provider));

    const chat = await req('POST', '/ai/chat', { token: tokenA, body: { question: 'How much do I have pending?' } });
    check('chat answers from data', chat.status === 200 && /pending|outstanding|unpaid|no unpaid/i.test(chat.json?.answer || ''),
      JSON.stringify(chat.json));

    const chatB = await req('POST', '/ai/chat', { token: tokenB, body: { question: 'How much did I earn?' } });
    check('B chat has no A data', chatB.status === 200 && !/Test Client|INV-0001/.test(chatB.json?.answer || ''),
      JSON.stringify(chatB.json));

    console.log('\n[8] Data isolation (FR-17)');
    const invAList = await req('GET', '/invoices', { token: tokenA });
    const aInvoiceId = invAList.json.invoices[0]._id;
    const stolen = await req('GET', `/invoices/${aInvoiceId}/pdf`, { token: tokenB });
    check('B cannot read A\'s invoice PDF -> 404', stolen.status === 404, `got ${stolen.status}`);
    const stolenClient = await req('GET', `/clients/${clientId}`, { token: tokenB });
    check('B cannot read A\'s client -> 404', stolenClient.status === 404, `got ${stolenClient.status}`);
    const stolenTxn = await req('DELETE', `/transactions/${paidTxn?._id || 'x'}`, { token: tokenB });
    check('B cannot delete A\'s transaction -> 404', stolenTxn.status === 404, `got ${stolenTxn.status}`);

    console.log('\n[9] Profile & payment details (FR-3)');
    const profile = await req('GET', '/profile', { token: tokenA });
    check('profile has request link', profile.status === 200 && /\/request\//.test(profile.json?.requestLink || ''),
      JSON.stringify(profile.json));
    const pay = await req('PUT', '/profile/payment', {
      token: tokenA,
      body: { bankName: 'HBL', accountTitle: 'User A', accountNumber: 'PK00HBL000000000000' },
    });
    check('payment details saved', pay.status === 200, `got ${pay.status}`);
    const payBad = await req('PUT', '/profile/payment', { token: tokenA, body: { accountTitle: 'x' } });
    check('invalid payment details -> 400', payBad.status === 400, `got ${payBad.status}`);
  } catch (err) {
    failures += 1;
    console.log('UNEXPECTED ERROR:', err);
  } finally {
    server.kill('SIGTERM');
    try { fs.unlinkSync(TMP); } catch { /* already gone */ }
  }

  console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : `${failures} TEST(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
