#!/usr/bin/env node
/**
 * UI smoke test — renders every page in jsdom against the LIVE API and
 * fails on React errors, crashes or missing content.
 *
 * Uses Vite's module loader (ssrLoadModule) to transform the JSX pages.
 *
 * Prerequisites: API running on :4010 (seeded), then:
 *   node scripts/ui-smoke.mjs
 */
import { JSDOM } from 'jsdom';

const API = 'http://127.0.0.1:4010/api';
const PROTOTYPE = process.env.VITE_PROTOTYPE_MODE === 'true';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------ jsdom globals ----------------------------- */
const dom = new JSDOM(
  '<!doctype html><html><body><div id="root"></div></body></html>',
  { url: 'http://localhost:5200/', pretendToBeVisual: true }
);

const define = (key, value) =>
  Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });

define('window', dom.window);
define('document', dom.window.document);
define('localStorage', dom.window.localStorage);
define('HTMLElement', dom.window.HTMLElement);
define('Element', dom.window.Element);
define('Node', dom.window.Node);
define('MouseEvent', dom.window.MouseEvent);
define('KeyboardEvent', dom.window.KeyboardEvent);
define('getComputedStyle', dom.window.getComputedStyle.bind(dom.window));
try {
  define('navigator', dom.window.navigator);
} catch {
  /* Node's navigator may be non-configurable — pages don't need it */
}
class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
define('ResizeObserver', ResizeObserver);
dom.window.ResizeObserver = ResizeObserver;
// jsdom does not implement scrolling — browsers do
dom.window.Element.prototype.scrollIntoView = function () {};
dom.window.scrollTo = () => {};
define('IS_REACT_ACT_ENVIRONMENT', false);

/* ---------------------------- console capture ----------------------------- */
const errors = [];
const origError = console.error;
console.error = (...args) => {
  const msg = args.map(String).join(' ');
  if (!/not wrapped in act|ReactDOM\.render is no longer|Download the React DevTools/.test(msg)) {
    errors.push(msg);
  }
  origError(...args);
};

/* ------------------------------- login first ------------------------------ */
const axios = (await import('axios')).default;

// Start the API ourselves if it is not already running (self-contained test)
let apiChild = null;
async function ensureApi() {
  try {
    await axios.get(`${API}/health`, { timeout: 1500 });
    return;
  } catch {
    /* not running — start it */
  }
  const { spawn } = await import('child_process');
  const serverDir = new URL('../../server/', import.meta.url).pathname;
  apiChild = spawn(process.execPath, ['src/index.js'], {
    cwd: serverDir,
    env: { ...process.env, PORT: '4010', SEED_IF_EMPTY: '1' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i += 1) {
    try {
      await axios.get(`${API}/health`, { timeout: 800 });
      return;
    } catch {
      await sleep(250);
    }
  }
  console.log('FATAL: could not start the API on :4010');
  process.exit(1);
}
if (!PROTOTYPE) await ensureApi();

let login;
if (!PROTOTYPE) {
  try {
    login = await axios.post(`${API}/auth/login`, {
      email: 'demo@freelancefin.app',
      password: 'demo12345',
    });
  } catch (err) {
    console.log('FATAL: could not log in to the API. Is it running on :4010 with seed data?');
    console.log(String(err));
    process.exit(1);
  }
  dom.window.localStorage.setItem('ffin_token', login.data.token);
  dom.window.localStorage.setItem('ffin_user', JSON.stringify(login.data.user));
}

/* --------------------------- vite module loader --------------------------- */
const { createServer } = await import('vite');
const react = (await import('@vitejs/plugin-react')).default;
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  root: new URL('..', import.meta.url).pathname,
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});

// Point the app's axios instance at the live API
const apiMod = await vite.ssrLoadModule('/src/api.js');
apiMod.default.defaults.baseURL = PROTOTYPE ? 'http://prototype.invalid/api' : API;

if (PROTOTYPE) {
  try {
    login = await apiMod.default.post('/auth/login', {
      email: 'demo@freelancefin.app',
      password: 'demo12345',
    });
  } catch (err) {
    console.log('FATAL: prototype login failed. Was the build made with VITE_PROTOTYPE_MODE=true?');
    console.log(String(err));
    process.exit(1);
  }
  dom.window.localStorage.setItem('ffin_token', login.data.token);
  dom.window.localStorage.setItem('ffin_user', JSON.stringify(login.data.user));
}

const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { MemoryRouter, Route, Routes } = await import('react-router-dom');

const authMod = await vite.ssrLoadModule('/src/auth.jsx');
const toastMod = await vite.ssrLoadModule('/src/toast.jsx');
const { AuthProvider } = authMod;
const { ToastProvider } = toastMod;
const h = React.createElement;

const Providers = ({ children }) =>
  h(AuthProvider, null, h(ToastProvider, null, children));

async function renderPage(path, element, routePath = '*') {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const before = errors.length;
  root.render(
    h(
      Providers,
      null,
      h(
        MemoryRouter,
        { initialEntries: [path] },
        h(Routes, null, h(Route, { path: routePath, element }))
      )
    )
  );
  await sleep(450); // let effects + API calls settle
  const text = container.textContent || '';
  const newErrors = errors.slice(before);
  root.unmount();
  container.remove();
  return { text, errors: newErrors };
}

/* --------------------------------- pages ---------------------------------- */
const pages = [
  { path: '/', file: '/src/pages/Landing.jsx', expect: 'FreelanceFin' },
  { path: '/login', file: '/src/pages/Login.jsx', expect: 'Welcome back' },
  { path: '/signup', file: '/src/pages/Signup.jsx', expect: 'Create your account' },
  { path: '/request/ayesha-khan-x7f2a9', file: '/src/pages/RequestForm.jsx', expect: 'project request' },
  { path: '/dashboard', file: '/src/pages/Dashboard.jsx', expect: 'Pending payments' },
  { path: '/requests', file: '/src/pages/Requests.jsx', expect: 'request link' },
  { path: '/clients', file: '/src/pages/Clients.jsx', expect: 'Add client' },
  { path: '/projects', file: '/src/pages/Projects.jsx', expect: 'New project' },
  { path: '/transactions', file: '/src/pages/Transactions.jsx', expect: 'Add transaction' },
  { path: '/invoices', file: '/src/pages/Invoices.jsx', expect: 'INV-' },
  { path: '/insights', file: '/src/pages/Insights.jsx', expect: 'Ask about your data' },
  { path: '/settings', file: '/src/pages/Settings.jsx', expect: 'Payment details' },
];

let failures = 0;
const check = (name, ok, extra = '') => {
  if (ok) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.log(`  FAIL  ${name} ${extra}`);
  }
};

console.log(`\nRendering pages against the ${PROTOTYPE ? 'browser prototype' : 'live API'}…`);
for (const p of pages) {
  try {
    const mod = await vite.ssrLoadModule(p.file);
    const { text, errors: pageErrors } = await renderPage(p.path, h(mod.default, null));
    const ok = text.includes(p.expect);
    check(
      p.path,
      ok && pageErrors.length === 0,
      ok ? `render errors: ${pageErrors.slice(0, 2).join(' | ')}` : `missing "${p.expect}"`
    );
  } catch (err) {
    failures += 1;
    console.log(`  FAIL  ${p.path} crashed: ${err.message}`);
  }
}

// Client detail needs a real id
try {
  const res = await apiMod.default.get('/clients');
  const id = res.data.clients?.[0]?._id;
  if (id) {
    const mod = await vite.ssrLoadModule('/src/pages/ClientDetail.jsx');
    const { text, errors: pageErrors } = await renderPage(
      `/clients/${id}`,
      h(mod.default, null),
      '/clients/:id'
    );
    check(
      '/clients/:id',
      text.includes('Total earned') && pageErrors.length === 0,
      `errors: ${pageErrors.slice(0, 2).join(' | ')}`
    );
  } else {
    failures += 1;
    console.log('  FAIL  /clients/:id — no clients in API');
  }
} catch (err) {
  failures += 1;
  console.log(`  FAIL  /clients/:id crashed: ${err.message}`);
}

if (PROTOTYPE) {
  try {
    const { HashRouter } = await import('react-router-dom');
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
    dom.window.location.hash = '#/dashboard';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const before = errors.length;
    root.render(
      h(AuthProvider, null, h(ToastProvider, null, h(HashRouter, null, h(App))))
    );
    await sleep(700);
    const text = container.textContent || '';
    check(
      'HashRouter /dashboard',
      text.includes('Overview') && text.includes('Frontend prototype') && errors.length === before,
      `errors: ${errors.slice(before, before + 2).join(' | ')}`
    );
    root.unmount();
    container.remove();
  } catch (err) {
    failures += 1;
    console.log(`  FAIL  HashRouter /dashboard crashed: ${err.message}`);
  }
}

console.log(`\nConsole errors captured: ${errors.length}`);
errors.slice(0, 5).forEach((e) => console.log('  ERR>', e.slice(0, 300)));

await vite.close();
if (apiChild) apiChild.kill('SIGTERM');
console.log(failures === 0 ? 'UI SMOKE: ALL PAGES RENDERED' : `UI SMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
