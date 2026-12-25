import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import api from '../api.js';
import { isPrototype } from '../prototypeConfig.js';
import { Icons } from '../ui.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Icons.dashboard },
  { to: '/requests', label: 'Requests', icon: Icons.requests, badgeKey: 'pending' },
  { to: '/clients', label: 'Clients', icon: Icons.clients },
  { to: '/projects', label: 'Projects', icon: Icons.projects },
  { to: '/invoices', label: 'Invoices', icon: Icons.invoices },
  { to: '/transactions', label: 'Transactions', icon: Icons.transactions },
  { to: '/insights', label: 'AI Insights', icon: Icons.insights },
  { to: '/settings', label: 'Settings', icon: Icons.settings },
];

const TITLES = Object.fromEntries(NAV.map((n) => [n.to, n.label]));
TITLES['/insights'] = 'AI Insights & Assistant';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // pending request badge (FR-5)
  useEffect(() => {
    let alive = true;
    api
      .get('/requests?status=Pending')
      .then((res) => alive && setPending(res.data.pendingCount || res.data.requests?.length || 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const title = TITLES[location.pathname] || 'FreelanceFin';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-slate-900 lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold text-white">
            FF
          </span>
          <span className="text-base font-bold tracking-tight text-white">FreelanceFin</span>
        </div>
        <nav className="mt-2 flex-1 space-y-1 px-3 ffin-scroll overflow-y-auto" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, badgeKey }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon />
              <span className="flex-1">{label}</span>
              {badgeKey === 'pending' && pending > 0 && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-800 px-4 py-4">
          <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
          <p className="truncate text-xs text-slate-400">{user?.email}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <Icons.logout />
            Log out
          </button>
        </div>
      </aside>

      {/* Sidebar (mobile drawer) */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-slate-900 shadow-xl">
            <div className="flex items-center justify-between px-5 py-5">
              <span className="flex items-center gap-2 font-bold text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm">
                  FF
                </span>
                FreelanceFin
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <Icons.close />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3">
              {NAV.map(({ to, label, icon: Icon, badgeKey }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`
                  }
                >
                  <Icon />
                  <span className="flex-1">{label}</span>
                  {badgeKey === 'pending' && pending > 0 && (
                    <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-slate-900">
                      {pending}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-slate-800 px-4 py-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
              >
                <Icons.logout />
                Log out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Icons.menu />
          </button>
          <h1 className="flex-1 truncate text-base font-semibold text-slate-900">{title}</h1>
          <span className="hidden text-xs font-medium text-slate-400 sm:block">
            {new Date().toLocaleDateString('en-GB', {
              weekday: 'short',
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
          {isPrototype && (
            <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
              Frontend prototype · demo changes are stored only in this browser; no backend is required.
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
