import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import AuthField from '../components/AuthField.jsx';
import Banner from '../components/Banner.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { ApiError } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Mirrors the API's rules so the guidance is identical on both sides.
function scorePassword(pw, MIN_PASSWORD) {
  if (!pw) return { score: 0, label: '', tone: 'var(--c-hairline)' };
  let score = 0;
  if (pw.length >= MIN_PASSWORD) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak', tone: '#d94b3a' };
  if (score <= 3) return { score: 2, label: 'Fair', tone: '#d68a1d' };
  if (score === 4) return { score: 3, label: 'Good', tone: '#3d8f4e' };
  return { score: 4, label: 'Strong', tone: '#1c6b2e' };
}

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signup } = useAuth();
  const policy = useConfigValue('password_policy', {});
  const roleOptions = useConfigValue('signup_roles', []);
  const MIN_PASSWORD = policy.min_length || 8;

  const [name, setName] = useState('');
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState('traveller');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);

  const strength = scorePassword(password, MIN_PASSWORD);

  function validate() {
    const errors = {};

    if (!name.trim()) errors.name = 'Tell us your name';
    else if (name.trim().length < 2) errors.name = 'That name looks too short';

    if (!email.trim()) errors.email = 'Enter your email address';
    else if (!EMAIL_RE.test(email.trim())) errors.email = "That doesn't look like a valid email address";

    if (!password) errors.password = 'Choose a password';
    else if (password.length < MIN_PASSWORD) errors.password = `Use at least ${MIN_PASSWORD} characters`;
    else if (/^\d+$/.test(password)) errors.password = 'Mix in some letters, not just numbers';

    if (!confirm) errors.confirm = 'Re-enter your password';
    else if (confirm !== password) errors.confirm = "Those passwords don't match";

    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBanner(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBanner({
        tone: 'warning',
        title: `${Object.keys(errors).length} field${Object.keys(errors).length > 1 ? 's need' : ' needs'} attention`,
        text: 'Fix the highlighted fields and try again.',
      });
      return;
    }

    setLoading(true);
    try {
      const user = await signup({ name: name.trim(), email: email.trim(), password, role });
      if (user.role === 'host') {
        window.location.href = import.meta.env.VITE_HOST_APP_URL || 'http://localhost:3002';
        return;
      }
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields || {});
        const takenEmail = err.fields?.email?.toLowerCase().includes('already');
        setBanner({
          tone: 'error',
          title: takenEmail ? 'That email is already registered' : "We couldn't create your account",
          text: err.message,
          action: takenEmail ? { label: 'Sign in instead →', to: '/login' } : null,
        });
      } else {
        setBanner({ tone: 'error', title: 'Sign-up failed', text: 'Something unexpected went wrong. Please try again.' });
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

        <h1 className="auth-title">Create your account</h1>
        <p className="auth-subtitle">Book quality-checked stays, or list your own place</p>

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
          {/* Role picker */}
          <div style={{ marginBottom: 18 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-near-black)', display: 'block', marginBottom: 8 }}>
              I want to
            </span>
            <div className="role-picker" role="radiogroup" aria-label="Account type">
              {roleOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={role === opt.id}
                  onClick={() => setRole(opt.id)}
                  className={`role-option${role === opt.id ? ' active' : ''}`}
                >
                  <span className="role-option-title">{opt.title}</span>
                  <span className="role-option-sub">{opt.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <AuthField
            label="Full name"
            autoComplete="name"
            autoFocus
            placeholder="Mara Linden"
            value={name}
            onChange={(v) => { setName(v); if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined })); }}
            error={fieldErrors.name}
          />

          <AuthField
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(v) => { setEmail(v); if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined })); }}
            error={fieldErrors.email}
          />

          <AuthField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(v) => { setPassword(v); if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined })); }}
            error={fieldErrors.password}
            hint={!password ? `Use at least ${MIN_PASSWORD} characters` : undefined}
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

          {password && !fieldErrors.password && (
            <div style={{ marginTop: -8, marginBottom: 18 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: 3,
                      borderRadius: 2,
                      background: i <= strength.score ? strength.tone : 'var(--c-border-light)',
                      transition: 'background .2s',
                    }}
                  />
                ))}
              </div>
              <div style={{ fontSize: 12, color: strength.tone, marginTop: 5 }}>
                Password strength: {strength.label}
              </div>
            </div>
          )}

          <AuthField
            label="Confirm password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirm}
            onChange={(v) => { setConfirm(v); if (fieldErrors.confirm) setFieldErrors((f) => ({ ...f, confirm: undefined })); }}
            error={fieldErrors.confirm}
          />

          <button type="submit" className="btn-primary auth-submit" disabled={loading}>
            {loading ? 'Creating your account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-fineprint">
          By continuing you agree to the stay and eat Quality Check standards.
        </p>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <p className="auth-alt">
          Already have an account?{' '}
          <Link to="/login" state={{ email }} className="auth-link">
            Sign in
          </Link>
        </p>
      </div>

      <button onClick={() => navigate('/')} className="auth-back">
        ← Back to stay and eat
      </button>
    </div>
  );
}
