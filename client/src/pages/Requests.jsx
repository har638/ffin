import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import { requestLink } from '../prototypeConfig.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtDate } from '../format.js';
import {
  Button, Card, EmptyState, Icons, LoadingBlock, Modal, StatusTag,
} from '../ui.jsx';

const TABS = ['Pending', 'Accepted', 'Rejected'];

export default function Requests() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('Pending');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(null); // { type: 'accept'|'reject', request }
  const [busy, setBusy] = useState(false);

  const link = requestLink(user?.requestSlug || '');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/requests', { params: { status: tab } });
      setRequests(res.data.requests || []);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      /* clipboard blocked — fall back to prompt */
      window.prompt('Copy your request link:', link);
    }
    setCopied(true);
    toast('Request link copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const decide = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      const res = await api.put(`/requests/${confirm.request._id}/${confirm.type}`);
      toast(res.data.message || 'Done.', 'success');
      setConfirm(null);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Request link box (FR-3/FR-5) */}
      <Card title="Your public request link">
        <p className="text-sm text-slate-600">
          Share this link in your bio, profile or chat. Anyone can send you a project request —
          they never need an account.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <Icons.link className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              readOnly
              value={link}
              aria-label="Your request link"
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
            />
          </div>
          <Button onClick={copyLink} variant={copied ? 'success' : 'primary'}>
            {copied ? (
              <>
                <Icons.check className="h-4 w-4" /> Copied
              </>
            ) : (
              <>
                <Icons.copy className="h-4 w-4" /> Copy link
              </>
            )}
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-2" role="tablist" aria-label="Request status">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === t
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingBlock label="Loading requests…" />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<Icons.requests className="h-9 w-9" />}
          title={tab === 'Pending' ? 'No pending requests' : `No ${tab.toLowerCase()} requests`}
          hint={
            tab === 'Pending'
              ? 'When a client submits your public link, their request will appear here. Copy your link above and share it to get started.'
              : 'Requests you accept or reject will be listed here for your records.'
          }
        />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div
              key={r._id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{r.clientName}</h3>
                    <StatusTag value={r.platform} />
                    <StatusTag value={r.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {r.clientEmail} · received {fmtDate(r.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">
                    {r.budget ? `$${(r.budget / 100).toLocaleString()}` : 'No budget'}
                  </p>
                  <p className="text-xs text-slate-400">proposed budget</p>
                </div>
              </div>

              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-600">
                {r.projectDetails}
              </p>

              {r.status === 'Pending' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    onClick={() => setConfirm({ type: 'accept', request: r })}
                    className="bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500"
                  >
                    <Icons.check className="h-4 w-4" /> Accept
                  </Button>
                  <Button variant="danger" onClick={() => setConfirm({ type: 'reject', request: r })}>
                    Reject
                  </Button>
                </div>
              )}
              {r.status !== 'Pending' && (
                <p className="mt-3 text-xs text-slate-400">
                  {r.status === 'Accepted'
                    ? 'Client and project were created automatically.'
                    : 'No records were created for this request.'}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(confirm)}
        title={confirm?.type === 'accept' ? 'Accept this request?' : 'Reject this request?'}
        onClose={() => !busy && setConfirm(null)}
        width="max-w-md"
      >
        {confirm?.type === 'accept' ? (
          <p className="text-sm text-slate-600">
            A <strong>client</strong> and a <strong>project</strong> will be created automatically
            from “{confirm?.request?.clientName}”s request — no re-typing needed. You can edit
            details afterwards.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            “{confirm?.request?.clientName}”s request will be marked as rejected. Nothing will be
            added to your clients or projects, and this cannot be undone.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={confirm?.type === 'accept' ? 'success' : 'danger'}
            loading={busy}
            onClick={decide}
          >
            {confirm?.type === 'accept' ? 'Accept & create records' : 'Reject request'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
