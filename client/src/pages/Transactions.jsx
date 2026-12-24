import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtDate, fmtMoney, monthStr, toCents } from '../format.js';
import {
  Button, ConfirmDialog, EmptyState, Field, Icons, Input, LoadingBlock, Modal,
  Select, StatusTag, Textarea,
} from '../ui.jsx';

const CATEGORIES = [
  'Income', 'Software', 'Internet', 'Marketing', 'Equipment', 'Learning',
  'Travel', 'Office', 'Other',
];
const EMPTY = {
  type: 'Expense', amount: '', date: new Date().toISOString().slice(0, 10),
  clientId: '', projectId: '', category: 'Other', description: '',
};

export default function Transactions() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const toast = useToast();

  const [month, setMonth] = useState(monthStr());
  const [type, setType] = useState('All');
  const [items, setItems] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { month };
      if (type !== 'All') params.type = type;
      const [tRes, cRes] = await Promise.all([
        api.get('/transactions', { params }),
        clients.length ? Promise.resolve(null) : api.get('/clients'),
      ]);
      setItems(tRes.data.transactions || []);
      if (cRes) setClients(cRes.data.clients || []);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, type, toast, clients.length]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, type]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const openAdd = () => {
    setForm({ ...EMPTY, clientId: '', projectId: '' });
    setFormError('');
    setModalOpen(true);
  };

  const client = clients.find((c) => String(c._id) === form.clientId);
  const projectOptions = client?.projects || [];

  const save = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      await api.post('/transactions', {
        ...form,
        amount: toCents(form.amount),
        clientId: form.type === 'Income' || form.clientId ? form.clientId || null : null,
        projectId: form.type === 'Income' || form.projectId ? form.projectId || null : null,
      });
      toast(form.type === 'Income' ? 'Income recorded.' : 'Expense recorded.', 'success');
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/transactions/${confirmDelete._id}`);
      toast('Transaction deleted.', 'success');
      setConfirmDelete(null);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
      setConfirmDelete(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const incomeTotal = items
    .filter((t) => t.type === 'Income')
    .reduce((s, t) => s + t.amount, 0);
  const expenseTotal = items
    .filter((t) => t.type === 'Expense')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Month
            </span>
            <input
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              aria-label="Filter by month"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Type
            </span>
            <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
              <option>All</option>
              <option>Income</option>
              <option>Expense</option>
            </Select>
          </label>
        </div>
        <Button onClick={openAdd}>
          <Icons.plus className="h-4 w-4" /> Add transaction
        </Button>
      </div>

      {/* Mini totals */}
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Income</p>
          <p className="mt-1 text-lg font-bold text-emerald-700">{fmtMoney(incomeTotal, currency)}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600">Expense</p>
          <p className="mt-1 text-lg font-bold text-rose-700">{fmtMoney(expenseTotal, currency)}</p>
        </div>
      </div>

      {loading ? (
        <LoadingBlock label="Loading transactions…" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Icons.transactions className="h-9 w-9" />}
          title="No transactions in this month"
          hint="Record income and expenses to power your dashboard, charts and AI insights. Income is tied to a client and project automatically when you mark invoices paid."
          action={
            <Button onClick={openAdd}>
              <Icons.plus className="h-4 w-4" /> Add transaction
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto ffin-scroll">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold">Client / Project</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="w-12 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{fmtDate(t.date)}</td>
                    <td className="px-4 py-3">
                      <StatusTag value={t.type} />
                      <span className="ml-1.5 text-xs text-slate-400">{t.category}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.description || '—'}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {t.clientName ? (
                        <>
                          {t.clientName}
                          {t.projectTitle && (
                            <span className="block text-xs text-slate-400">{t.projectTitle}</span>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                        t.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {t.type === 'Income' ? '+' : '−'}
                      {fmtMoney(t.amount, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        aria-label="Delete transaction"
                        onClick={() => setConfirmDelete(t)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icons.trash className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add modal */}
      <Modal open={modalOpen} title="Add transaction" onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {['Income', 'Expense'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    type: t,
                    category: t === 'Income' ? 'Income' : f.category === 'Income' ? 'Other' : f.category,
                  }))
                }
                className={`rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                  form.type === t
                    ? t === 'Income'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-rose-500 bg-rose-50 text-rose-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (USD)">
              <Input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="50.00"
                value={form.amount}
                onChange={set('amount')}
              />
            </Field>
            <Field label="Date">
              <Input type="date" required max={new Date().toISOString().slice(0, 10)} value={form.date} onChange={set('date')} />
            </Field>
          </div>

          {form.type === 'Income' ? (
            <>
              <Field label="Client" hint="Required for income.">
                <Select
                  required
                  value={form.clientId}
                  onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value, projectId: '' }))}
                >
                  <option value="" disabled>
                    Select a client…
                  </option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Project" hint="Required for income.">
                <Select required value={form.projectId} onChange={set('projectId')}>
                  <option value="" disabled>
                    Select a project…
                  </option>
                  {projectOptions.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </Field>
            </>
          ) : (
            <>
              <Field label="Category">
                <Select value={form.category} onChange={set('category')}>
                  {CATEGORIES.filter((c) => c !== 'Income').map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Client (optional)">
                <Select
                  value={form.clientId}
                  onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value, projectId: '' }))}
                >
                  <option value="">— none —</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
              {form.clientId && projectOptions.length > 0 && (
                <Field label="Project (optional)">
                  <Select value={form.projectId} onChange={set('projectId')}>
                    <option value="">— none —</option>
                    {projectOptions.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </>
          )}

          <Field label="Description">
            <Textarea
              rows={2}
              maxLength={300}
              placeholder="e.g. Adobe subscription"
              value={form.description}
              onChange={set('description')}
            />
          </Field>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save transaction
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete this transaction?"
        message="The record will be removed and your dashboard totals will be recalculated. This cannot be undone."
        confirmLabel="Delete"
        danger
        loading={deleteBusy}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
