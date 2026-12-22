import { Link, useLocation, useNavigate } from 'react-router-dom';
import EmailOtpForm from '../components/auth/EmailOtpForm.jsx';

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-char">Create your account</h1>
      <p className="mt-2 font-body text-char/60">Verify your email with a one-time code to finish signing up.</p>
      <EmailOtpForm mode="signup" onAuthenticated={() => navigate(location.state?.from || '/account')} />

      <p className="mt-6 text-center font-body text-sm text-char/60">
        Already have an account?{' '}
        <Link to="/login" className="text-char underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
