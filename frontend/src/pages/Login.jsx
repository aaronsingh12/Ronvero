import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Button from '../components/ui/Button.jsx';
import EmailOtpForm from '../components/auth/EmailOtpForm.jsx';
import { useAuthStore } from '../store/useAuthStore.js';

const schema = z.object({
  identifier: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);
  const [serverError, setServerError] = useState('');
  const [usePassword, setUsePassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (data) => {
    setServerError('');
    try {
      const user = await login(data.identifier, data.password);
      navigate(user.role === 'admin' ? '/' : location.state?.from || '/account');
    } catch (error) {
      setServerError(error?.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-char">Welcome back</h1>
      <p className="mt-2 font-body text-char/60">Sign in securely with a one-time code sent to your email.</p>

      {!usePassword ? (
        <>
          <EmailOtpForm
            mode="login"
            onAuthenticated={() => navigate(location.state?.from || '/account')}
          />
          <button
            type="button"
            onClick={() => setUsePassword(true)}
            className="mt-4 w-full font-mono text-xs text-char/50 underline"
          >
            Use password instead
          </button>
        </>
      ) : (
        <>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block font-mono text-xs uppercase tracking-wideish text-char/50">Email</label>
              <input
                {...register('identifier')}
                type="email"
                autoComplete="email"
                className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
              />
              {errors.identifier && <p className="mt-1 font-mono text-xs text-ember">{errors.identifier.message}</p>}
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="font-mono text-xs uppercase tracking-wideish text-char/50">Password</label>
                <Link to="/forgot-password" className="font-mono text-xs text-char/50 underline">
                  Forgot?
                </Link>
              </div>
              <input
                {...register('password')}
                type="password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-graphite/15 bg-transparent px-3.5 py-2.5 font-body text-sm outline-none focus:border-char"
              />
              {errors.password && <p className="mt-1 font-mono text-xs text-ember">{errors.password.message}</p>}
            </div>
            {serverError && <p role="alert" className="font-mono text-xs text-ember">{serverError}</p>}
            <Button type="submit" variant="primary" magnetic={false} disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Logging in…' : 'Log in with password'}
            </Button>
          </form>
          <button
            type="button"
            onClick={() => setUsePassword(false)}
            className="mt-4 w-full font-mono text-xs text-char/50 underline"
          >
            Use an email code instead
          </button>
        </>
      )}

      <p className="mt-6 text-center font-body text-sm text-char/60">
        New here?{' '}
        <Link to="/register" state={location.state} className="text-char underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
