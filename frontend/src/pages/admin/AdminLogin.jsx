import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';

export default function AdminLogin() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const status = useAuthStore((state) => state.status);
  const hydrate = useAuthStore((state) => state.hydrate);
  const adminLogin = useAuthStore((state) => state.adminLogin);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'idle') hydrate();
  }, [hydrate, status]);

  useEffect(() => {
    if (status === 'ready' && user?.role === 'admin') navigate('/admin', { replace: true });
  }, [navigate, status, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await adminLogin(email.trim().toLowerCase(), password);
      navigate('/admin', { replace: true });
    } catch (loginError) {
      setError(loginError?.response?.data?.message || 'Admin sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (status !== 'ready') {
    return <p className="font-body text-sm text-char/60">Checking admin access…</p>;
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-char">Admin access</h1>
      <p className="mt-2 font-body text-char/60">Authorized administrators only.</p>
      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <div>
          <label htmlFor="admin-email" className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">
            Admin email
          </label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
            className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
          />
        </div>
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
          />
        </div>
        {error && <p role="alert" className="font-mono text-xs text-ember">{error}</p>}
        <Button type="submit" variant="primary" magnetic={false} disabled={submitting} className="w-full">
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </div>
  );
}
