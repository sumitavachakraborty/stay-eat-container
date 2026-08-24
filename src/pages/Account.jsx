import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import Banner from '../components/Banner.jsx';
import Icon from '../components/Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useRegion } from '../lib/RegionContext.jsx';
import { uploadImage, getBookings, ApiError } from '../lib/api.js';

/**
 * Account: photo, contact details, address, and payment history.
 *
 * No card form. Card numbers and CVVs are not collected or stored anywhere in
 * this product — doing so would put the database in PCI scope for no reason
 * when a payment provider holds them properly. What this page can honestly
 * show is what was actually charged, which comes from the bookings.
 */

const FIELDS = [
  { id: 'name',          label: 'Full name',     type: 'text',  autoComplete: 'name', required: true },
  { id: 'phone',         label: 'Phone',         type: 'tel',   autoComplete: 'tel' },
  { id: 'address_line1', label: 'Address',       type: 'text',  autoComplete: 'address-line1' },
  { id: 'address_line2', label: 'Apartment, suite (optional)', type: 'text', autoComplete: 'address-line2' },
  { id: 'city',          label: 'City',          type: 'text',  autoComplete: 'address-level2' },
  { id: 'region',        label: 'State / region', type: 'text', autoComplete: 'address-level1' },
  { id: 'postcode',      label: 'Postcode',      type: 'text',  autoComplete: 'postal-code' },
  { id: 'country',       label: 'Country',       type: 'text',  autoComplete: 'country-name' },
];

const blankFrom = (user) =>
  FIELDS.reduce((acc, f) => ({ ...acc, [f.id]: user?.[f.id] || '' }), {});

export default function Account() {
  const navigate = useNavigate();
  const { user, isSignedIn, checking, updateProfile, logout } = useAuth();
  const { format } = useRegion();
  const fileRef = useRef(null);

  const [form, setForm] = useState(() => blankFrom(user));
  const [avatar, setAvatar] = useState(user?.avatar_url || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);

  useEffect(() => {
    if (checking) return;
    if (!isSignedIn) {
      navigate('/login', { replace: true, state: { from: '/account', notice: 'Sign in to see your account.' } });
    }
  }, [checking, isSignedIn, navigate]);

  useEffect(() => {
    if (!user) return;
    setForm(blankFrom(user));
    setAvatar(user.avatar_url || '');
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isSignedIn) return;
    getBookings()
      .then((d) => setBookings(d.bookings || []))
      .catch(() => setBookings([]));
  }, [isSignedIn]);

  if (checking || !isSignedIn) {
    return (
      <div className="app" style={{ minHeight: '100vh' }}>
        <AnnouncementBar />
        <TopNav />
        <div className="page-section"><div className="mono">Loading your account…</div></div>
      </div>
    );
  }

  const set = (id, value) => {
    setForm((f) => ({ ...f, [id]: value }));
    setNotice(null);
    setError('');
  };

  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // let the same file be re-picked after an error
    if (!file) return;

    setUploading(true);
    setError('');
    setNotice(null);
    try {
      const url = await uploadImage(file, 'avatar');
      const updated = await updateProfile({ avatar_url: url });
      setAvatar(updated.avatar_url || url);
      setNotice({ tone: 'success', title: 'Photo updated' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'That photo could not be uploaded.');
    } finally {
      setUploading(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Your name cannot be empty.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice(null);
    try {
      await updateProfile(form);
      setNotice({ tone: 'success', title: 'Account saved' });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Those changes could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();
  const paid = bookings.filter((b) => b.status !== 'cancelled');

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <div className="mono" style={{ marginBottom: 12 }}>Account</div>
        <h1 className="display page-title" style={{ fontSize: 'clamp(28px, 5vw, 46px)' }}>
          {user.name}
        </h1>

        {notice && <Banner tone={notice.tone} title={notice.title} onDismiss={() => setNotice(null)} />}
        {error && <Banner tone="error" title="That didn't work">{error}</Banner>}

        {/* ── Photo ───────────────────────────────────────────────────── */}
        <section className="acct-card">
          <h2 className="acct-heading">Photo</h2>
          <div className="acct-photo-row">
            <span className="acct-avatar">
              {avatar
                ? <img src={avatar} alt="" onError={() => setAvatar('')} />
                : <span className="acct-avatar-initial">{initial}</span>}
            </span>

            <div className="acct-photo-actions">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={pickPhoto}
                hidden
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                <Icon.Upload size={15} />
                {uploading ? 'Uploading…' : avatar ? 'Change photo' : 'Upload photo'}
              </button>
              {avatar && !uploading && (
                <button
                  type="button"
                  className="acct-link-btn"
                  onClick={async () => {
                    setAvatar('');
                    await updateProfile({ avatar_url: '' });
                  }}
                >
                  Remove
                </button>
              )}
              <p className="acct-hint">JPEG, PNG, WebP or AVIF, up to 10 MB.</p>
            </div>
          </div>
        </section>

        {/* ── Details ─────────────────────────────────────────────────── */}
        <form className="acct-card" onSubmit={save}>
          <h2 className="acct-heading">Details</h2>

          <label className="acct-field">
            <span className="acct-label">Email</span>
            <input type="email" value={user.email} readOnly disabled />
            <span className="acct-hint">Sign-in address — contact support to change it.</span>
          </label>

          <div className="acct-grid">
            {FIELDS.map((f) => (
              <label key={f.id} className={`acct-field${f.id === 'address_line1' || f.id === 'address_line2' ? ' wide' : ''}`}>
                <span className="acct-label">{f.label}</span>
                <input
                  type={f.type}
                  value={form[f.id]}
                  autoComplete={f.autoComplete}
                  onChange={(e) => set(f.id, e.target.value)}
                  aria-invalid={f.required && !form[f.id].trim() ? 'true' : undefined}
                />
              </label>
            ))}
          </div>

          <div className="acct-actions">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setForm(blankFrom(user))} disabled={saving}>
              Reset
            </button>
          </div>
        </form>

        {/* ── Payments ────────────────────────────────────────────────── */}
        <section className="acct-card">
          <h2 className="acct-heading">Payments</h2>

          {paid.length === 0 ? (
            <p className="acct-empty">Nothing charged yet. Your stays will show up here.</p>
          ) : (
            <ul className="acct-pay-list">
              {paid.map((b) => (
                <li key={b.id} className="acct-pay-row">
                  <div>
                    <div className="acct-pay-name">{b.property?.name || 'Stay'}</div>
                    <div className="acct-pay-sub">
                      {b.check_in} → {b.check_out} · {b.nights} night{b.nights === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="acct-pay-right">
                    <span className="acct-pay-amount">
                      {b.total_amount == null ? '—' : format(b.total_amount, b.currency)}
                    </span>
                    <span className={`status ${b.status === 'confirmed' ? 'live' : 'pending'}`}>{b.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="acct-note">
            <Icon.Shield size={13} />
            Card numbers are never stored by stay and eat. Saved cards live with the
            payment provider; this page only shows what was charged.
          </p>
        </section>

        <div className="acct-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className="acct-link-btn danger"
            onClick={() => { logout(); navigate('/'); }}
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}
