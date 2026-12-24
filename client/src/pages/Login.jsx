import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Button, Field, Input } from '../ui.jsx';
import { errMsg } from '../api.js';

const DEMO = { email: 'demo@freelancefin.app', password: 'demo12345' };

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const from = location.state?.from || '/dashboard';
  const justRegistered = Boolean(location.state?.registered);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errMsg(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  const useDemo = async () => {
    setError('');
    setLoading(true);
    try {
      await login(DEMO.email, DEMO.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            FF
          </span>
          <span className="text-lg font-bold text-slate-900">FreelanceFin</span>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Log in to your freelancer workspace.</p>

          {justRegistered && !error && (
            <div
              className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-700"
              role="status"
            >
              Account created successfully — log in to get started.
            </div>
          )}

          {error && (
            <div
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="Email address">
              <Input
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" loading={loading} className="w-full py-2.5">
              Log in
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> OR <span className="h-px flex-1 bg-slate-200" />
          </div>

          <Button variant="secondary" onClick={useDemo} disabled={loading} className="w-full py-2.5">
            Explore with the demo account
          </Button>
          <p className="mt-2 text-center text-xs text-slate-400">
            demo@freelancefin.app / demo12345
          </p>
        </div>

        <p className="mt-5 text-center text-sm text-slate-600">
          New here?{' '}
          <Link to="/signup" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
