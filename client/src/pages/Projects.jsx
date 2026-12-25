import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtDate, fmtMoney, toCents } from '../format.js';
import {
  Button, ConfirmDialog, EmptyState, Field, Icons, Input, LoadingBlock, Modal,
  Select, StatusTag,
} from '../ui.jsx';

const PLATFORMS = ['Fiverr', 'Upwork', 'Direct', 'Other'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];
const EMPTY = { clientId: '', title: '', amount: '', platform: 'Direct', status: 'Pending', deadline: '' };

export default function Projects() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const toast = useToast();
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // project being edited
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, iRes] = await Promise.all([api.get('/clients'), api.get('/invoices')]);
      const clientList = cRes.data.clients || [];
      setClients(clientList);
      setInvoices(iRes.data.invoices || []);

      const all = clientList.flatMap((c) =>
        (c.projects || []).map((p) => ({
          ...p,
          clientName: c.name,
          clientIdResolved: String(c._id),
        }))
      );
      all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setProjects(all);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const invoicedSet = new Set(invoices.map((i) => String(i.projectId)));

  const changeStatus = async (projectId, status) => {
    try {
      await api.put(`/projects/${projectId}/status`, { status });
      toast(`Status → ${status}`, 'success');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    }
  };

  const sendInvoice = async (projectId) => {
    setInvoiceBusy(projectId);
    try {
      const res = await api.post('/invoices', { projectId });
      if (res.data.emailSent) {
        toast(`${res.data.invoice.invoiceNumber} created and emailed.`, 'success');
      } else {
        toast(res.data.emailError || 'Invoice saved, but the email failed — resend it from Invoices.', 'error');
      }
      navigate('/invoices');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setInvoiceBusy('');
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ ...EMPTY, clientId: clients[0]?._id || '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      clientId: p.clientIdResolved,
      title: p.title,
      amount: (p.amount / 100).toString(),
      platform: p.platform || 'Direct',
      status: p.status,
      deadline: p.deadline ? String(p.deadline).slice(0, 10) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        amount: toCents(form.amount),
        platform: form.platform,
        status: form.status,
        deadline: form.deadline || null,
      };
      if (editing) {
        await api.put(`/projects/${editing._id}`, payload);
        if (form.status !== editing.status) {
          await api.put(`/projects/${editing._id}/status`, { status: form.status });
        }
        toast('Project updated.', 'success');
      } else {
        await api.post('/projects', { ...payload, clientId: form.clientId });
        toast('Project created.', 'success');
      }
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
      await api.delete(`/projects/${confirmDelete._id}`);
      toast('Project deleted.', 'success');
      setConfirmDelete(null);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
      setConfirmDelete(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const filtered =
    statusFilter === 'All' ? projects : projects.filter((p) => p.status === statusFilter);

  if (loading) return <LoadingBlock label="Loading projects…" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
          {['All', ...STATUSES].map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={statusFilter === s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold ${
                statusFilter === s
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {s}
              <span className="ml-1.5 text-xs opacity-75">
                {s === 'All'
                  ? projects.length
                  : projects.filter((p) => p.status === s).length}
              </span>
            </button>
          ))}
        </div>
        <Button onClick={openAdd} disabled={clients.length === 0}>
          <Icons.plus className="h-4 w-4" /> New project
        </Button>
      </div>

      {clients.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          Add a client first — projects always belong to a client.{' '}
          <button type="button" className="underline" onClick={() => navigate('/clients')}>
            Go to Clients
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Icons.projects className="h-9 w-9" />}
          title={statusFilter === 'All' ? 'No projects yet' : `No ${statusFilter.toLowerCase()} projects`}
          hint="Accept a client request and the project is created automatically — or add one manually."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto ffin-scroll">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Project</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Deadline</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="w-24 px-4 py-3" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{p.title}</p>
                      <p className="text-xs text-slate-400">{p.platform}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.clientName}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {fmtMoney(p.amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {p.deadline ? fmtDate(p.deadline) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Status for ${p.title}`}
                        value={p.status}
                        onChange={(e) => changeStatus(p._id, e.target.value)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
                      >
                        {STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {p.status !== 'Completed' ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : invoicedSet.has(String(p._id)) ? (
                        <StatusTag value="Sent" />
                      ) : (
                        <Button
                          variant="secondary"
                          className="whitespace-nowrap px-3 py-1.5 text-xs"
                          loading={invoiceBusy === p._id}
                          onClick={() => sendInvoice(p._id)}
                        >
                          Notify Client &amp; Send Invoice
                        </Button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${p.title}`}
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                        >
                          <Icons.edit className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${p.title}`}
                          onClick={() => setConfirmDelete(p)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Icons.trash className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit project' : 'New project'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={save} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {formError}
            </div>
          )}
          {!editing && (
            <Field label="Client">
              <Select
                required
                value={form.clientId}
                onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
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
          )}
          <Field label="Project title">
            <Input
              required
              maxLength={150}
              placeholder="e.g. Logo design package"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (USD)">
              <Input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="150"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </Field>
            <Field label="Platform">
              <Select
                value={form.platform}
                onChange={(e) => setForm((f) => ({ ...f, platform: e.target.value }))}
              >
                {PLATFORMS.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </Select>
            </Field>
            <Field label="Status">
              <Select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </Field>
            <Field label="Deadline">
              <Input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm((f) => ({ ...f, deadline: e.target.value }))}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save changes' : 'Create project'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete this project?"
        message={`“${confirmDelete?.title}” will be removed. Projects with invoices or transactions cannot be deleted.`}
        confirmLabel="Delete project"
        danger
        loading={deleteBusy}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
