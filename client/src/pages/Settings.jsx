import { useState } from 'react';
import api, { errMsg } from '../api.js';
import { isPrototype, requestLink } from '../prototypeConfig.js';
import { resetPrototype } from '../prototypeApi.js';
import { useAuth } from '../auth.jsx';
import { useToast } from '../toast.jsx';
import { Button, Card, Field, Icons, Input, Select, Textarea } from '../ui.jsx';

const CURRENCIES = ['USD', 'PKR', 'EUR', 'GBP', 'AED'];

export default function Settings() {
  const { user, persistUser } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({ name: user?.name || '', currency: user?.currency || 'USD' });
  const [profileBusy, setProfileBusy] = useState(false);

  const [pay, setPay] = useState({
    bankName: user?.paymentDetails?.bankName || '',
    accountTitle: user?.paymentDetails?.accountTitle || '',
    accountNumber: user?.paymentDetails?.accountNumber || '',
    notes: user?.paymentDetails?.notes || '',
  });
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState('');

  const [copied, setCopied] = useState(false);

  const link = requestLink(user?.requestSlug || '');

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileBusy(true);
    try {
      const res = await api.put('/profile', profile);
      persistUser(res.data.user);
      toast('Profile updated.', 'success');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setProfileBusy(false);
    }
  };

  const savePayment = async (e) => {
    e.preventDefault();
    setPayError('');
    setPayBusy(true);
    try {
      const res = await api.put('/profile/payment', pay);
      persistUser(res.data.user);
      toast('Payment details saved — they will appear on your invoice emails.', 'success');
    } catch (err) {
      setPayError(errMsg(err));
    } finally {
      setPayBusy(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('Copy your request link:', link);
    }
    setCopied(true);
    toast('Request link copied.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Profile */}
      <Card title="Profile">
        <form onSubmit={saveProfile} className="space-y-4">
          <Field label="Name">
            <Input
              required
              maxLength={100}
              value={profile.name}
              onChange={(e) => setProfile((f) => ({ ...f, name: e.target.value }))}
            />
          </Field>
          <Field label="Email" hint="Your login email.">
            <Input value={user?.email || ''} disabled />
          </Field>
          <Field
            label="Display currency"
            hint="Formatting only — amounts are stored the same way regardless of currency."
          >
            <Select
              value={profile.currency}
              onChange={(e) => setProfile((f) => ({ ...f, currency: e.target.value }))}
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={profileBusy}>
              Save profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Public request link */}
      <Card title="Public request link">
        <p className="text-sm text-slate-600">
          Share this link anywhere — clients send requests through it without creating an account.
        </p>
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <Icons.link className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            readOnly
            value={link}
            aria-label="Request link"
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
          />
        </div>
        <div className="mt-3 flex gap-2">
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
          <Button
            variant="secondary"
            onClick={() => window.open(link, '_blank', 'noopener')}
          >
            Preview form
          </Button>
        </div>
        <div className="mt-4 rounded-lg bg-indigo-50 p-3 text-xs leading-relaxed text-indigo-700">
          <strong>Tip:</strong> paste this into your Fiverr/Upwork profile bio, Facebook posts or
          WhatsApp status. Every accepted request automatically becomes a client + project — no
          copy-pasting details.
        </div>
      </Card>

      {/* Payment details */}
      <Card
        title="Payment details"
        className="lg:col-span-2"
        action={<span className="text-xs text-slate-400">shown on every invoice email</span>}
      >
        {payError && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
            {payError}
          </div>
        )}
        <form onSubmit={savePayment} className="grid gap-4 sm:grid-cols-2">
          <Field label="Bank / wallet name">
            <Input
              maxLength={120}
              placeholder="e.g. Meezan Bank, JazzCash"
              value={pay.bankName}
              onChange={(e) => setPay((f) => ({ ...f, bankName: e.target.value }))}
            />
          </Field>
          <Field label="Account title">
            <Input
              required
              maxLength={120}
              placeholder="e.g. Ahmed Raza"
              value={pay.accountTitle}
              onChange={(e) => setPay((f) => ({ ...f, accountTitle: e.target.value }))}
            />
          </Field>
          <Field label="Account number / IBAN / wallet number">
            <Input
              required
              maxLength={60}
              placeholder="e.g. PK36MEZN000… or 0300-1234567"
              value={pay.accountNumber}
              onChange={(e) => setPay((f) => ({ ...f, accountNumber: e.target.value }))}
            />
          </Field>
          <Field label="Extra note (optional)">
            <Input
              maxLength={300}
              placeholder="e.g. Include your order number as reference"
              value={pay.notes}
              onChange={(e) => setPay((f) => ({ ...f, notes: e.target.value }))}
            />
          </Field>
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" loading={payBusy}>
              Save payment details
            </Button>
          </div>
        </form>
      </Card>

      {/* Danger-ish info: account & data */}
      <Card title="Account & data" className="lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <p>
            Your data is private to your account — every record is tied to your user ID and only
            you can read it.
          </p>
          <p className="text-xs text-slate-400">Member since {new Date(user?.createdAt || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        </div>
        {isPrototype && (
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => {
              resetPrototype();
              window.location.reload();
            }}
          >
            Reset demo data
          </Button>
        )}
      </Card>
    </div>
  );
}
