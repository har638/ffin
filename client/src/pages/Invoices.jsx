import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { fmtDate, fmtMoney } from '../format.js';
import {
  Button, ConfirmDialog, EmptyState, Icons, LoadingBlock, StatusTag,
} from '../ui.jsx';

const TABS = ['All', 'Unpaid', 'Paid'];

export default function Invoices() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';
  const toast = useToast();

  const [tab, setTab] = useState('Unpaid');
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmPaid, setConfirmPaid] = useState(null);
  const [payBusy, setPayBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState('');
  const [pdfBusy, setPdfBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = tab === 'All' ? {} : { paymentStatus: tab };
      const res = await api.get('/invoices', { params });
      setInvoices(res.data.invoices || []);
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const markPaid = async () => {
    if (!confirmPaid) return;
    setPayBusy(true);
    try {
      const res = await api.put(`/invoices/${confirmPaid._id}/paid`);
      toast(res.data.message || 'Invoice marked as paid.', 'success');
      setConfirmPaid(null);
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
      setConfirmPaid(null);
    } finally {
      setPayBusy(false);
    }
  };

  const resend = async (inv) => {
    setResendBusy(inv._id);
    try {
      await api.post(`/invoices/${inv._id}/resend`);
      toast(`Invoice email sent to ${inv.clientName}.`, 'success');
      load();
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setResendBusy('');
    }
  };

  // PDF needs the auth header, so download via fetch + blob
  const downloadPdf = async (inv) => {
    setPdfBusy(inv._id);
    try {
      const token = localStorage.getItem('ffin_token');
      const res = await fetch(`/api/invoices/${inv._id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoiceNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast(errMsg(err, 'Could not download the PDF.'), 'error');
    } finally {
      setPdfBusy('');
    }
  };

  const unpaidTotal = invoices
    .filter((i) => i.paymentStatus === 'Unpaid')
    .reduce((s, i) => s + i.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist" aria-label="Invoice filter">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                tab === t
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 'Unpaid' && unpaidTotal > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-700">
            Outstanding: {fmtMoney(unpaidTotal, currency)}
          </p>
        )}
      </div>

      {loading ? (
        <LoadingBlock label="Loading invoices…" />
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<Icons.invoices className="h-9 w-9" />}
          title={tab === 'All' ? 'No invoices yet' : `No ${tab.toLowerCase()} invoices`}
          hint="Invoices are created from completed projects: open Projects, set a project to Completed, then click “Notify Client & Send Invoice”. The PDF is emailed automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto ffin-scroll">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Invoice</th>
                  <th className="px-4 py-3 font-semibold">Client</th>
                  <th className="px-4 py-3 font-semibold">Project</th>
                  <th className="px-4 py-3 font-semibold">Issued</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3 text-slate-700">{inv.clientName}</td>
                    <td className="max-w-[180px] truncate px-4 py-3 text-slate-500">
                      {inv.projectTitle}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {fmtDate(inv.issueDate)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-bold text-slate-800">
                      {fmtMoney(inv.amount, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusTag value={inv.paymentStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusTag value={inv.emailStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadPdf(inv)}
                          disabled={pdfBusy === inv._id}
                          aria-label={`Download ${inv.invoiceNumber} PDF`}
                          title="Download PDF"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                        >
                          <Icons.download className="h-4 w-4" />
                        </button>
                        {inv.emailStatus === 'Failed' && (
                          <Button
                            variant="secondary"
                            className="px-2.5 py-1.5 text-xs"
                            loading={resendBusy === inv._id}
                            onClick={() => resend(inv)}
                          >
                            Resend
                          </Button>
                        )}
                        {inv.paymentStatus === 'Unpaid' && (
                          <Button
                            variant="success"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => setConfirmPaid(inv)}
                          >
                            Mark as Paid
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-400">
        FreelanceFin never moves money — pay and get paid however you already do (bank, JazzCash,
        EasyPaisa or the platform itself), then mark the invoice paid here so your records stay
        accurate.
      </p>

      <ConfirmDialog
        open={Boolean(confirmPaid)}
        title="Mark invoice as paid?"
        message={`Confirm that you have actually received ${fmtMoney(
          confirmPaid?.amount || 0,
          currency
        )} for ${confirmPaid?.invoiceNumber}. An income transaction will be recorded automatically.`}
        confirmLabel="Yes, I received the payment"
        loading={payBusy}
        onConfirm={markPaid}
        onCancel={() => setConfirmPaid(null)}
      />
    </div>
  );
}
