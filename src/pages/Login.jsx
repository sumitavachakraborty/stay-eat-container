import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import AuthField from '../components/AuthField.jsx';
import Banner from '../components/Banner.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { ApiError } from '../lib/api.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  // Where to land after signing in — set by whatever sent us here.
  const returnTo = location.state?.from || '/';
  const notice = location.state?.notice || null;

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);

  function validate() {
    const errors = {};
    if (!email.trim()) errors.email = 'Enter your email address';
    else if (!EMAIL_RE.test(email.trim())) errors.email = "That doesn't look like a valid email address";
    if (!password) errors.password = 'Enter your password';
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBanner(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBanner({ tone: 'warning', title: 'Check the highlighted fields', text: 'We need both an email and a password to sign you in.' });
      return;
    }

    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      navigate(user.role === 'host' ? '/' : returnTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields || {});
        if (err.code === 'user_not_found') {
          setBanner({
            tone: 'error',
            title: 'No account found',
            text: 'We have no account for that email address.',
            action: { label: 'Create one instead →', to: '/signup' },
          });
        } else if (err.code === 'network') {
          setBanner({ tone: 'error', title: 'Connection problem', text: err.message });
        } else {
          setBanner({ tone: 'error', title: 'Sign-in failed', text: err.message });
        }
      } else {
        setBanner({ tone: 'error', title: 'Sign-in failed', text: 'Something unexpected went wrong. Please try again.' });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app auth-page">
      <div className="login-card auth-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
          <Logo size={30} />
        </div>

        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-subtitle">Sign in to book your next stay</p>

        {notice && <Banner tone="info">{notice}</Banner>}

        {banner && (
          <Banner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
            {banner.text}
            {banner.action && (
              <>
                {' '}
                <Link to={banner.action.to} state={{ email }} style={{ color: 'inherit', fontWeight: 600 }}>
                  {banner.action.label}
                </Link>
              </>
            )}
          </Banner>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <AuthField
            label="Email address"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            value={email}
            onChange={(v) => {
              setEmail(v);
              if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
            }}
            error={fieldErrors.email}
          />

          <AuthField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(v) => {
              setPassword(v);
              if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
            }}
            error={fieldErrors.password}
          >
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="auth-reveal"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </AuthField>

          <button type="submit" className="btn-primary auth-submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Continue'}
          </button>
        </form>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <p className="auth-alt">
          New to stay and eat?{' '}
          <Link to="/signup" state={{ email }} className="auth-link">
            Create an account
          </Link>
        </p>

        <div className="auth-demo">
          <div className="mono" style={{ marginBottom: 8 }}>Demo accounts</div>
          <button
            type="button"
            className="auth-demo-btn"
            onClick={() => { setEmail('sneha@stayandeat.test'); setPassword('password'); setFieldErrors({}); }}
          >
            Traveller · sneha@stayandeat.test
          </button>
          <button
            type="button"
            className="auth-demo-btn"
            onClick={() => { setEmail('aarti@stayandeat.test'); setPassword('password'); setFieldErrors({}); }}
          >
            Host · aarti@stayandeat.test
          </button>
        </div>
      </div>

      <button onClick={() => navigate('/')} className="auth-back">
        ← Back to stay and eat
      </button>
    </div>
  );
}
