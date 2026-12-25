import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtMoney } from '../format.js';
import {
  Button, EmptyState, Field, Icons, Input, LoadingBlock, Modal, Select, StatusTag,
} from '../ui.jsx';

const PLATFORMS = ['Fiverr', 'Upwork', 'Direct', 'Other'];

export default function Clients() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const toast = useToast();
  const navigate = useNavigate();

  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', platform: 'Fiverr' });
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/clients', { params: { search } });
      setClients(res.data.clients || []);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  const createClient = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const res = await api.post('/clients', form);
      toast('Client added.', 'success');
      setModalOpen(false);
      setForm({ name: '', email: '', platform: 'Fiverr' });
      navigate(`/clients/${res.data.client._id}`);
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Icons.search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search clients…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search clients"
            className="pl-9"
          />
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Icons.plus className="h-4 w-4" /> Add client
        </Button>
      </div>

      {loading ? (
        <LoadingBlock label="Loading clients…" />
      ) : clients.length === 0 ? (
        <EmptyState
          icon={<Icons.clients className="h-9 w-9" />}
          title={search ? 'No clients match your search' : 'No clients yet'}
          hint={
            search
              ? 'Try a different name.'
              : 'Clients appear here automatically when you accept a request, or you can add them manually.'
          }
          action={
            !search && (
              <Button onClick={() => setModalOpen(true)}>
                <Icons.plus className="h-4 w-4" /> Add your first client
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Client</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Platform</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Projects</th>
                <th className="px-4 py-3 text-right font-semibold">Total earned</th>
                <th className="w-10 px-4 py-3" aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.map((c) => (
                <tr
                  key={c._id}
                  className="cursor-pointer transition hover:bg-slate-50"
                  onClick={() => navigate(`/clients/${c._id}`)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                        {c.name?.charAt(0)?.toUpperCase() || '?'}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{c.name}</p>
                        <p className="truncate text-xs text-slate-400">{c.email || 'no email'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">
                    <StatusTag value={c.platform} />
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">
                    {c.projectCount} project{c.projectCount === 1 ? '' : 's'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {fmtMoney(c.totalEarnedCents, currency)}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    <Icons.chevron className="h-4 w-4" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title="Add client" onClose={() => setModalOpen(false)}>
        <form onSubmit={createClient} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
              {formError}
            </div>
          )}
          <Field label="Client name">
            <Input
              required
              maxLength={100}
              placeholder="e.g. Ahmed Traders"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </Field>
          <Field label="Email (optional)" hint="Used when you email invoices.">
            <Input
              type="email"
              maxLength={254}
              placeholder="client@example.com"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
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
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setModalOpen(false)} type="button">
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Add client
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
