import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import { useAuthStore } from '../../store/useAuthStore.js';

export default function EmailOtpForm({ mode, onAuthenticated }) {
  const requestOtp = useAuthStore((state) => state.requestOtp);
  const verifyOtp = useAuthStore((state) => state.verifyOtp);
  const [stage, setStage] = useState('request');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setInterval(() => setResendCooldown((value) => Math.max(value - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const sendCode = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await requestOtp({
        email: email.trim().toLowerCase(),
        mode,
        ...(mode === 'signup' ? { name: name.trim() } : {}),
      });
      setEmail(email.trim().toLowerCase());
      setNotice(result.message);
      setResendCooldown(result.retryAfterSeconds || 60);
      setStage('verify');
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Could not send your sign-in code.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await verifyOtp({ email: email.trim().toLowerCase(), code });
      onAuthenticated();
    } catch (verifyError) {
      setError(verifyError?.response?.data?.message || 'That code could not be verified.');
    } finally {
      setBusy(false);
    }
  };

  if (stage === 'verify') {
    return (
      <form onSubmit={verifyCode} className="mt-8 flex flex-col gap-4">
        <p className="font-body text-sm text-char/60">{notice}</p>
        <p className="font-mono text-xs text-char/60">Code sent to {email}</p>
        <div>
          <label htmlFor="email-otp" className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">
            Six-digit code
          </label>
          <input
            id="email-otp"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-mono text-lg tracking-[0.3em] outline-none focus:border-char"
          />
        </div>
        {error && <p role="alert" className="font-mono text-xs text-ember">{error}</p>}
        <Button type="submit" variant="primary" magnetic={false} disabled={busy || code.length !== 6} className="w-full">
          {busy ? 'Verifying…' : 'Verify and continue'}
        </Button>
        <button
          type="button"
          onClick={sendCode}
          disabled={busy || resendCooldown > 0}
          className="font-mono text-xs text-char/60 underline disabled:no-underline disabled:opacity-40"
        >
          {resendCooldown > 0 ? `Send another code in ${resendCooldown}s` : 'Send another code'}
        </button>
        <button
          type="button"
          onClick={() => {
            setStage('request');
            setCode('');
            setError('');
          }}
          className="font-mono text-xs text-char/60 underline"
        >
          Use a different email
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} className="mt-8 flex flex-col gap-4">
      {mode === 'signup' && (
        <div>
          <label htmlFor="signup-name" className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">
            Full name
          </label>
          <input
            id="signup-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            minLength={2}
            required
            className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
          />
        </div>
      )}
      <div>
        <label htmlFor="auth-email" className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">
          Gmail or email address
        </label>
        <input
          id="auth-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
          className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
        />
      </div>
      {error && <p role="alert" className="font-mono text-xs text-ember">{error}</p>}
      <Button type="submit" variant="primary" magnetic={false} disabled={busy} className="w-full">
        {busy ? 'Sending code…' : 'Email me a sign-in code'}
      </Button>
      <p className="font-mono text-xs text-char/50">The code expires in 10 minutes and can only be used once.</p>
    </form>
  );
}
