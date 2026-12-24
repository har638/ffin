import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Button, Field, Input, Select, Textarea, Icons } from '../ui.jsx';
import { toCents } from '../format.js';

/**
 * Public client request form (FR-4) — reached via the freelancer's personal
 * link: /request/:slug. No login, maximum 5 input fields (NFR-U2).
 */
export default function RequestForm() {
  const { slug } = useParams();
  const [form, setForm] = useState({
    clientName: '',
    clientEmail: '',
    projectDetails: '',
    budget: '',
    platform: 'Fiverr',
  });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api.post(`/requests/${slug}`, {
        ...form,
        budget: toCents(form.budget || 0),
      });
      setDone(true);
    } catch (err) {
      setError(errMsg(err, 'Could not send the request. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-lg">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            FF
          </span>
          <span className="text-lg font-bold text-slate-900">FreelanceFin</span>
        </Link>

        {done ? (
          <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Icons.check />
            </span>
            <h1 className="mt-4 text-lg font-bold text-slate-900">Request sent!</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your project request has been delivered. The freelancer will review it and get back to
              you at <strong>{form.clientEmail}</strong>.
            </p>
            <Button
              variant="secondary"
              className="mt-6"
              onClick={() => {
                setDone(false);
                setForm({
                  clientName: '',
                  clientEmail: '',
                  projectDetails: '',
                  budget: '',
                  platform: 'Fiverr',
                });
              }}
            >
              Send another request
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-bold text-slate-900">Start a project request</h1>
            <p className="mt-1 text-sm text-slate-500">
              Tell the freelancer what you need — no account or sign-up required. You&apos;ll receive
              the invoice and updates by email.
            </p>

            {error && (
              <div
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={submit} className="mt-5 space-y-4">
              <Field label="Your name">
                <Input
                  required
                  maxLength={100}
                  placeholder="e.g. Sara Khan"
                  value={form.clientName}
                  onChange={set('clientName')}
                />
              </Field>
              <Field label="Your email">
                <Input
                  type="email"
                  required
                  maxLength={254}
                  placeholder="you@company.com"
                  value={form.clientEmail}
                  onChange={set('clientEmail')}
                />
              </Field>
              <Field label="Project details" hint="What should be done, deadlines, references…">
                <Textarea
                  required
                  rows={4}
                  maxLength={1000}
                  placeholder="I need a logo design for my bakery…"
                  value={form.projectDetails}
                  onChange={set('projectDetails')}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Budget (USD)">
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="250"
                    value={form.budget}
                    onChange={set('budget')}
                  />
                </Field>
                <Field label="Where did you find me?">
                  <Select value={form.platform} onChange={set('platform')}>
                    <option>Fiverr</option>
                    <option>Upwork</option>
                    <option>Direct</option>
                    <option>Other</option>
                  </Select>
                </Field>
              </div>
              <Button type="submit" loading={sending} className="w-full py-2.5">
                Send request
              </Button>
            </form>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-400">
          Powered by FreelanceFin · Your details are only shared with this freelancer
        </p>
      </div>
    </div>
  );
}
