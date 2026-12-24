import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import api from '../api.js';
import { useAuth } from '../auth.jsx';
import { fmtMoney, monthStr, monthLabel } from '../format.js';
import {
  Card, EmptyState, Icons, LoadingBlock, StatusTag, StatCard,
} from '../ui.jsx';

const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#64748b'];

function monthInputValue(m) {
  return m;
}

export default function Dashboard() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const [month, setMonth] = useState(monthStr());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    api
      .get('/analytics/dashboard', { params: { month } })
      .then((res) => alive && setData(res.data))
      .catch((err) => alive && setError(err?.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [month]);

  if (loading && !data) return <LoadingBlock label="Loading your dashboard…" />;
  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
        {error}
      </div>
    );
  }

  const d = data || {};
  const fmt = (c) => fmtMoney(c, currency);

  const clientPie = (d.clientWise || []).map((c) => ({ name: c.name, value: c.total }));
  const platformPie = (d.platformWise || []).map((p) => ({ name: p.platform, value: p.total }));
  const trendData = (d.trend || []).map((t) => ({
    ...t,
    label: monthLabel(t.month).replace(' ', " '").replace('20', ''),
    income: t.income / 100,
    expense: t.expense / 100,
  }));

  return (
    <div className="space-y-5">
      {/* Month selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Overview</h2>
          <p className="text-sm text-slate-500">
            {d.monthLabel || monthLabel(month)} · every figure below is calculated from your own
            records
          </p>
        </div>
        <input
          type="month"
          aria-label="Select month"
          value={monthInputValue(month)}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      {!d.hasData ? (
        <EmptyState
          icon={<Icons.wallet className="h-9 w-9" />}
          title="No financial data yet"
          hint="Accept a client request, add a transaction or send your first invoice — your income, expenses and charts will appear here automatically."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                to="/requests"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                View requests
              </Link>
              <Link
                to="/transactions"
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Add a transaction
              </Link>
            </div>
          }
        />
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Income"
              value={fmt(d.totals?.income)}
              tone="emerald"
              icon={<Icons.transactions className="h-4 w-4" />}
              sub={`for ${d.monthLabel || monthLabel(month)}`}
            />
            <StatCard
              label="Expense"
              value={fmt(d.totals?.expense)}
              tone="rose"
              icon={<Icons.wallet className="h-4 w-4" />}
              sub={`for ${d.monthLabel || monthLabel(month)}`}
            />
            <StatCard
              label="Net profit"
              value={fmt(d.totals?.net)}
              tone="indigo"
              icon={<Icons.dashboard className="h-4 w-4" />}
              sub="income − expenses"
            />
            <StatCard
              label="Pending payments"
              value={fmt(d.pendingPayments)}
              tone="amber"
              icon={<Icons.clock className="h-4 w-4" />}
              sub={`${(d.unpaidInvoices || []).length || '—'} unpaid invoice(s) in list`}
            />
          </div>

          {/* Charts row */}
          <div className="grid gap-4 xl:grid-cols-3">
            <Card title="Income vs expense (last 6 months)" className="xl:col-span-2">
              <div className="h-64" role="img" aria-label="Bar chart comparing monthly income and expense">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trendData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}`} />
                    <Tooltip
                      formatter={(value, name) => [
                        `$${Number(value).toLocaleString()}`,
                        name === 'income' ? 'Income' : 'Expense',
                      ]}
                    />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Green = money received, red = money spent (USD, from your transactions).
              </p>
            </Card>

            <Card title="Earnings by client">
              {clientPie.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  No client income this month.
                </p>
              ) : (
                <>
                  <div className="h-52" role="img" aria-label="Pie chart of income by client">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={clientPie}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={75}
                          paddingAngle={3}
                        >
                          {clientPie.map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(v)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs">
                    {clientPie.slice(0, 5).map((c, i) => (
                      <li key={c.name} className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                        />
                        <span className="flex-1 truncate text-slate-600">{c.name}</span>
                        <span className="font-semibold text-slate-800">{fmt(c.value)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <Card title="Earnings by platform">
              {platformPie.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">No data this month.</p>
              ) : (
                <div className="h-52" role="img" aria-label="Pie chart of income by platform">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={platformPie}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={80}
                        label={({ name, percent }) =>
                          `${name} ${(percent * 100).toFixed(0)}%`
                        }
                      >
                        {platformPie.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => fmt(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card
              title="Pending requests"
              action={
                <Link to="/requests" className="text-xs font-semibold text-indigo-600 hover:underline">
                  Open list →
                </Link>
              }
            >
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-2xl font-bold text-amber-700">
                  {d.pendingRequests ?? 0}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {d.pendingRequests > 0
                      ? 'New project request(s) waiting for you'
                      : 'No pending requests'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Share your public link to receive more.
                  </p>
                </div>
              </div>
            </Card>

            <Card
              title="Recent activity"
              action={
                <Link
                  to="/transactions"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  All transactions →
                </Link>
              }
            >
              <ul className="divide-y divide-slate-100">
                {(d.recentTransactions || []).slice(0, 5).map((t) => (
                  <li key={t._id} className="flex items-center gap-3 py-2.5">
                    <StatusTag value={t.type} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {t.description || t.category || (t.type === 'Income' ? 'Income' : 'Expense')}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {t.clientName || '—'} · {new Date(t.date).toLocaleDateString('en-GB')}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-bold ${t.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'}`}
                    >
                      {t.type === 'Income' ? '+' : '−'}
                      {fmt(t.amount)}
                    </span>
                  </li>
                ))}
                {!d.recentTransactions?.length && (
                  <li className="py-6 text-center text-sm text-slate-400">Nothing yet.</li>
                )}
              </ul>
            </Card>
          </div>

          {/* Unpaid invoices */}
          {(d.unpaidInvoices || []).length > 0 && (
            <Card
              title="Unpaid invoices"
              action={
                <Link to="/invoices" className="text-xs font-semibold text-indigo-600 hover:underline">
                  Manage invoices →
                </Link>
              }
            >
              <ul className="divide-y divide-slate-100">
                {d.unpaidInvoices.map((inv) => (
                  <li key={inv._id} className="flex items-center gap-3 py-2.5">
                    <span className="text-sm font-semibold text-slate-700">{inv.invoiceNumber}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-500">
                      {inv.clientName}
                    </span>
                    <span className="text-sm font-bold text-amber-600">{fmt(inv.amount)}</span>
                    <StatusTag value="Unpaid" />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
