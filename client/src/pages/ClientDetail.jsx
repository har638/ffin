import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtDate, fmtMoney } from '../format.js';
import {
  Button, Card, ConfirmDialog, EmptyState, Field, Icons, Input, LoadingBlock,
  Modal, Select, StatCard, StatusTag,
} from '../ui.jsx';

const PLATFORMS = ['Fiverr', 'Upwork', 'Direct', 'Other'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

export default function ClientDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const toast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', email: '', platform: 'Direct' });
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [invoiceBusy, setInvoiceBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/clients/${id}`);
      setData(res.data);
      setEditForm({
        name: res.data.client.name,
        email: res.data.client.email || '',
        platform: res.data.client.platform || 'Direct',
      });
    } catch (err) {
      toast(errMsg(err, 'Client not found.'), 'error');
      navigate('/clients');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (projectId, status) => {
    try {
      await api.put(`/projects/${projectId}/status`, { status });
      toast(`Project status → ${status}`, 'success');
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
        toast(`${res.data.invoice.invoiceNumber} emailed to the client.`, 'success');
      } else {
        toast(res.data.emailError || 'Invoice saved, but the email failed.', 'error');
      }
      navigate('/invoices');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setInvoiceBusy('');
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/clients/${id}`, editForm);
      toast('Client updated.', 'success');
      setEditOpen(false);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleteBusy(true);
    try {
      await api.delete(`/clients/${id}`);
      toast('Client deleted.', 'success');
      navigate('/clients');
    } catch (err) {
      toast(errMsg(err), 'error');
      setConfirmDelete(false);
    } finally {
      setDeleteBusy(false);
    }
  };

  if (loading || !data) return <LoadingBlock label="Loading client…" />;

  const { client, projects, totalEarnedCents, pendingCents, transactions } = data;
  const invoicedProjects = new Set((data.invoices || []).map((i) => String(i.projectId)));

  return (
    <div className="space-y-5">
      <Link
        to="/clients"
        className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-slate-700"
      >
        <Icons.arrowLeft className="h-4 w-4" /> All clients
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-lg font-bold text-indigo-700">
            {client.name?.charAt(0)?.toUpperCase()}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{client.name}</h2>
              <StatusTag value={client.platform} />
            </div>
            <p className="text-sm text-slate-500">{client.email || 'No email on file'}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Icons.edit className="h-4 w-4" /> Edit
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
            <Icons.trash className="h-4 w-4" /> Delete
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Total earned"
          value={fmtMoney(totalEarnedCents, currency)}
          tone="emerald"
          icon={<Icons.transactions className="h-4 w-4" />}
          sub="all recorded income"
        />
        <StatCard
          label="Pending payments"
          value={fmtMoney(pendingCents, currency)}
          tone="amber"
          icon={<Icons.clock className="h-4 w-4" />}
          sub="unpaid invoices"
        />
        <StatCard
          label="Projects"
          value={String(projects.length)}
          tone="indigo"
          icon={<Icons.projects className="h-4 w-4" />}
          sub={`${projects.filter((p) => p.status === 'Completed').length} completed`}
        />
      </div>

      {/* Projects */}
      <Card
        title="Projects"
        action={
          <Link to="/projects" className="text-xs font-semibold text-indigo-600 hover:underline">
            Manage all →
          </Link>
        }
      >
        {projects.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No projects yet. Accept a request or add one from the Projects page.
          </p>
        ) : (
          <div className="overflow-x-auto ffin-scroll">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="pb-2 font-semibold">Project</th>
                  <th className="pb-2 font-semibold">Amount</th>
                  <th className="pb-2 font-semibold">Status</th>
                  <th className="pb-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-800">{p.title}</p>
                      <p className="text-xs text-slate-400">
                        {p.platform} · created {fmtDate(p.createdAt)}
                      </p>
                    </td>
                    <td className="py-3 pr-3 font-semibold text-slate-700">
                      {fmtMoney(p.amount, currency)}
                    </td>
                    <td className="py-3 pr-3">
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
                    <td className="py-3">
                      {p.status === 'Completed' &&
                        (invoicedProjects.has(String(p._id)) ? (
                          <span className="text-xs font-semibold text-emerald-600">
                            Invoiced ✓
                          </span>
                        ) : (
                          <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            loading={invoiceBusy === p._id}
                            onClick={() => sendInvoice(p._id)}
                          >
                            Notify Client &amp; Send Invoice
                          </Button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Transactions */}
      <Card title="Transactions with this client">
        {transactions.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No transactions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {transactions.slice(0, 10).map((t) => (
              <li key={t._id} className="flex items-center gap-3 py-2.5">
                <StatusTag value={t.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">
                    {t.description || t.category}
                  </p>
                  <p className="text-xs text-slate-400">{fmtDate(t.date)}</p>
                </div>
                <span
                  className={`text-sm font-bold ${t.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'}`}
                >
                  {t.type === 'Income' ? '+' : '−'}
                  {fmtMoney(t.amount, currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Edit modal */}
      <Modal open={editOpen} title="Edit client" onClose={() => setEditOpen(false)}>
        <form onSubmit={saveEdit} className="space-y-4">
          <Field label="Client name">
            <Input
              required
              maxLength={100}
              value={editForm.name}
              onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              maxLength={254}
              value={editForm.email}
              onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
            />
          </Field>
          <Field label="Platform">
            <Select
              value={editForm.platform}
              onChange={(e) => setEditForm((f) => ({ ...f, platform: e.target.value }))}
            >
              {PLATFORMS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this client?"
        message={`“${client.name}” will be removed. Clients with projects or transactions cannot be deleted — remove those records first.`}
        confirmLabel="Delete client"
        danger
        loading={deleteBusy}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
