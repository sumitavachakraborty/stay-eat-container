import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import Logo from '../components/Logo.jsx';
import Banner from '../components/Banner.jsx';
import ReviewSection from '../components/ReviewSection.jsx';
import Gallery from '../components/Gallery.jsx';
import DateRangeField from '../components/DateRangeField.jsx';
import { getProperty, getPropertyAvailability, createBooking, sendMessage, ApiError } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { useRegion } from '../lib/RegionContext.jsx';
import { useConfigValue } from '../lib/ConfigContext.jsx';

const PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="700"><rect width="900" height="700" fill="%23eeece7"/></svg>');

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Local parts, never toISOString(): that converts to UTC first, so a morning
// selection east of Greenwich lands on the previous day.
const today = () => keyOf(new Date());
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return keyOf(d);
};
const nightsBetween = (a, b) => {
  if (!a || !b) return 0;
  const n = Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
  return n > 0 ? n : 0;
};
const prettyDate = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';


export default function PropertyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isSignedIn, user } = useAuth();
  const { format } = useRegion();
  const amenityIcons = useConfigValue('amenity_icon_map', {});

  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);

  const [checkIn, setCheckIn] = useState(searchParams.get('check_in') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('check_out') || '');
  const [guests, setGuests] = useState(Number(searchParams.get('guests')) || 1);
  const [note, setNote] = useState('');

  const [availability, setAvailability] = useState(null);
  const [banner, setBanner] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  const [messageOpen, setMessageOpen] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [messageSent, setMessageSent] = useState(false);

  useEffect(() => {
    setLoading(true);
    getProperty(id)
      .then(setP)
      .finally(() => setLoading(false));
  }, [id]);

  // Re-check availability whenever the range changes.
  const refreshAvailability = useCallback(() => {
    if (!id) return;
    getPropertyAvailability(id, { check_in: checkIn, check_out: checkOut })
      .then(setAvailability)
      .catch(() => setAvailability(null));
  }, [id, checkIn, checkOut]);

  useEffect(() => {
    refreshAvailability();
  }, [refreshAvailability]);

  const nights = nightsBetween(checkIn, checkOut);
  const nightly = Number(p?.price) || 0;
  const cleaning = Number(p?.cleaning_fee) || 0;
  const subtotal = nightly * nights;
  const total = subtotal + (nights > 0 ? cleaning : 0);

  const capacity = p?.max_guests || p?.guests || null;
  const unavailable = availability?.available === false;

  const photos = useMemo(() => {
    const list = Array.isArray(p?.photos) ? p.photos.filter(Boolean) : [];
    return list.length > 0 ? list : [PLACEHOLDER];
  }, [p]);

  function validate() {
    const errors = {};
    if (!checkIn) errors.check_in = 'Pick a check-in date';
    if (!checkOut) errors.check_out = 'Pick a check-out date';
    if (checkIn && checkOut && checkOut <= checkIn) errors.check_out = 'Check-out must be after check-in';
    if (checkIn && checkIn < today()) errors.check_in = "That date has already passed";
    if (!guests || guests < 1) errors.guests = 'At least one guest';
    if (capacity && guests > capacity) errors.guests = `This stay sleeps ${capacity}`;
    return errors;
  }

  async function handleReserve(e) {
    e.preventDefault();
    setBanner(null);

    if (!isSignedIn) {
      navigate('/login', {
        state: { from: `/property/${id}`, notice: 'Sign in to reserve this stay.' },
      });
      return;
    }

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBanner({ tone: 'warning', title: 'Check your dates', text: 'Fix the highlighted fields to continue.' });
      return;
    }

    if (unavailable) {
      setBanner({ tone: 'error', title: 'Those dates are taken', text: 'Pick a different range — the booked dates are listed below the calendar.' });
      return;
    }

    setSubmitting(true);
    try {
      const booking = await createBooking({
        property_id: p.id,
        check_in: checkIn,
        check_out: checkOut,
        guests,
        guest_message: note.trim() || undefined,
      });
      setConfirmed(booking);
      refreshAvailability();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields || {});
        setBanner({ tone: 'error', title: "We couldn't reserve that", text: err.message });
      } else {
        setBanner({ tone: 'error', title: 'Something went wrong', text: 'Please try again in a moment.' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (!isSignedIn) {
      navigate('/login', { state: { from: `/property/${id}`, notice: 'Sign in to message this host.' } });
      return;
    }
    if (!messageBody.trim()) return;
    try {
      await sendMessage({ property_id: p.id, subject: `Question about ${p.name}`, body: messageBody.trim() });
      setMessageSent(true);
      setMessageBody('');
    } catch (err) {
      setBanner({ tone: 'error', title: "Message didn't send", text: err.message });
    }
  }

  if (loading) {
    return (
      <div className="app" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div className="mono">Loading…</div>
      </div>
    );
  }

  if (!p) {
    return (
      <div className="app" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div className="empty-state">
          <h2>We couldn’t find that stay</h2>
          <Link to="/" className="btn-primary">Back to search</Link>
        </div>
      </div>
    );
  }

  const rating = Number(p.rating) || 0;
  // Shown in the title line only until the stay has reviews of its own.
  const external = rating > 0 ? null : p.external_rating;
  const paragraphs = String(p.description || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);

  return (
    <div className="app detail-page" style={{ minHeight: '100vh' }}>
      {/* Mini nav */}
      <div className="detail-nav">
        <button onClick={() => navigate('/')} className="topnav-logo-btn" aria-label="Back to search">
          <Logo />
        </button>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="pill-outline" onClick={() => navigate(-1)}>
            <Icon.ArrowLeft size={13} /> Back
          </button>
          {isSignedIn ? (
            <Link to="/trips" className="pill-outline">My trips</Link>
          ) : (
            <Link to="/login" className="pill-outline">Log in</Link>
          )}
        </div>
      </div>

      <div className="detail-body">
        {/* Title */}
        <h1 className="display detail-title">{p.name}</h1>
        <div className="detail-subline">
          {rating > 0 && (
            <span><Icon.Star size={13} /> {rating.toFixed(2)} · {p.reviews || 0} reviews</span>
          )}
          {external?.rating > 0 && (
            <a href="#reviews" className="detail-subline-link">
              <Icon.Star size={13} /> {Number(external.rating).toFixed(1)} · {external.count} reviews on {external.label}
            </a>
          )}
          <span className="dot-sep">·</span>
          <span>{p.place}</span>
          {p.property_type && (<><span className="dot-sep">·</span><span style={{ textTransform: 'capitalize' }}>{p.property_type}</span></>)}
          {p.badge && <span className="status live" style={{ marginLeft: 8 }}><Icon.Shield size={10} /> {p.badge}</span>}
        </div>

        <Gallery photos={photos} name={p.name} placeholder={PLACEHOLDER} />

        <div className="detail-columns">
          {/* ── Left column ──────────────────────────────────────────── */}
          <div>
            <div className="detail-hostline">
              <div className="detail-host-avatar">{p.host?.initial || p.host_initial || (p.host_name || '?').charAt(0)}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  Hosted by {p.host?.name || p.host_name || 'your host'}
                  {p.host?.superhost && <span className="status live"><Icon.Shield size={10} /> Superhost</span>}
                </div>
                <div style={{ color: 'var(--c-slate)', fontSize: 14 }}>
                  {[p.guests && `${p.guests} guests`, p.bedrooms && `${p.bedrooms} bedrooms`, p.beds && `${p.beds} beds`, p.baths && `${p.baths} baths`]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
            </div>

            {p.host && (
              <div className="host-card">
                <div className="host-card-stats">
                  {p.host.rating != null && (
                    <div>
                      <strong><Icon.Star size={13} /> {p.host.rating.toFixed(2)}</strong>
                      <span>host rating</span>
                    </div>
                  )}
                  <div>
                    <strong>{p.host.review_count}</strong>
                    <span>review{p.host.review_count === 1 ? '' : 's'}</span>
                  </div>
                  <div>
                    <strong>{p.host.listings}</strong>
                    <span>listing{p.host.listings === 1 ? '' : 's'}</span>
                  </div>
                  {p.host.hosting_since && (
                    <div>
                      <strong>{new Date(p.host.hosting_since).getFullYear()}</strong>
                      <span>hosting since</span>
                    </div>
                  )}
                </div>
                {p.host.bio && <p className="host-card-bio">{p.host.bio}</p>}
                {p.host.location && (
                  <div className="host-card-place"><Icon.Map size={13} /> {p.host.location}</div>
                )}
              </div>
            )}

            {paragraphs.map((text, i) => (
              <p key={i} className="detail-description">{text}</p>
            ))}

            {p.video_url && (
              <section className="detail-section">
                <h2>Take a look around</h2>
                {/* #t=0.1 makes the browser paint the first frame as the poster.
                    preload="metadata" keeps the clip itself off the wire until
                    someone presses play. */}
                <video
                  className="detail-video"
                  src={`${p.video_url}#t=0.1`}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={`Video tour of ${p.name}`}
                />
              </section>
            )}

            {/* Amenities from the jsonb column */}
            {p.amenities?.length > 0 && (
              <section className="detail-section">
                <h2>What this place offers</h2>
                <div className="amenity-grid">
                  {p.amenities.map((a, i) => {
                    const I = Icon[amenityIcons[a.icon] || a.icon] || Icon.Sparkle;
                    return (
                      <div key={i} className="amenity-item">
                        <I size={18} /> <span>{a.label}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Catalog amenities from the join table */}
            {p.catalog_amenities?.length > 0 && (
              <section className="detail-section">
                <h2>Verified amenities</h2>
                <div className="amenity-grid">
                  {p.catalog_amenities.map((a) => (
                    <div key={a.id} className="amenity-item">
                      <Icon.Check size={16} /> <span>{a.name}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quality Check rooms */}
            {p.quality_rooms?.length > 0 && (
              <section className="detail-section">
                <h2>Quality Check covers</h2>
                <div className="chip-row">
                  {p.quality_rooms.map((room) => (
                    <span key={room} className="filter-chip static"><Icon.Camera size={13} /> {room}</span>
                  ))}
                </div>
                <p style={{ color: 'var(--c-slate)', fontSize: 14, marginTop: 12 }}>
                  Your host photographs each of these rooms four hours before check-in.{' '}
                  <Link to="/quality-checks" className="auth-link">How it works</Link>
                </p>
              </section>
            )}

            {/* Reviews */}
            <ReviewSection
              property={p}
              initialSummary={p.review_summary}
              initialReviews={p.guest_reviews}
              external={p.external_rating}
              hostName={p.host?.name || p.host_name}
            />

            {/* Message the host */}
            <section className="detail-section">
              <h2>Questions before you book?</h2>
              {messageSent ? (
                <Banner tone="success" title="Message sent">
                  {p.host_name || 'Your host'} usually replies within a couple of hours. You&apos;ll get the reply by email.
                </Banner>
              ) : messageOpen ? (
                <form onSubmit={handleSendMessage}>
                  <textarea
                    className="detail-textarea"
                    rows={4}
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    placeholder={`Hi ${p.host_name?.split(' ')[0] || 'there'} — is late check-in possible?`}
                  />
                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button type="submit" className="btn-primary" disabled={!messageBody.trim()}>Send message</button>
                    <button type="button" className="btn-secondary" onClick={() => setMessageOpen(false)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <button className="pill-outline" onClick={() => setMessageOpen(true)}>Message the host</button>
              )}
            </section>
          </div>

          {/* ── Booking panel ────────────────────────────────────────── */}
          <aside>
            <div className="booking-card">
              {confirmed ? (
                <>
                  <Banner tone="success" title="Request sent">
                    Your booking is with {p.host_name?.split(' ')[0] || 'the host'} for confirmation.
                  </Banner>
                  <dl className="booking-summary">
                    <div><dt>Dates</dt><dd>{prettyDate(confirmed.check_in)} → {prettyDate(confirmed.check_out)}</dd></div>
                    <div><dt>Guests</dt><dd>{confirmed.guests}</dd></div>
                    <div><dt>Status</dt><dd style={{ textTransform: 'capitalize' }}>{confirmed.status}</dd></div>
                    <div className="booking-total"><dt>Total</dt><dd>{format(confirmed.total_amount, confirmed.currency)}</dd></div>
                  </dl>
                  <Link to="/trips" className="btn-primary booking-submit">View in My trips</Link>
                  <button className="btn-secondary" style={{ marginTop: 12 }} onClick={() => setConfirmed(null)}>
                    Book another range
                  </button>
                </>
              ) : (
                <form onSubmit={handleReserve}>
                  <div className="booking-price">
                    <span className="booking-price-amount">{format(nightly, p.currency)}</span>
                    <span className="booking-price-unit">night</span>
                  </div>

                  {banner && <Banner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>{banner.text}</Banner>}

                  {unavailable && !banner && (
                    <Banner tone="warning" title="Not available">
                      Someone else has these dates. Try shifting by a few days.
                    </Banner>
                  )}

                  <DateRangeField
                    checkIn={checkIn}
                    checkOut={checkOut}
                    invalid={Boolean(fieldErrors.check_in || fieldErrors.check_out)}
                    onChange={({ check_in, check_out }) => {
                      setCheckIn(check_in);
                      setCheckOut(check_out);
                      setFieldErrors((f) => ({ ...f, check_in: undefined, check_out: undefined }));
                    }}
                  />
                  {(fieldErrors.check_in || fieldErrors.check_out) && (
                    <div className="filter-error" role="alert">{fieldErrors.check_in || fieldErrors.check_out}</div>
                  )}

                  <label className="booking-guests">
                    <span>Guests</span>
                    <div className="counter">
                      <button type="button" className="counter-btn" onClick={() => setGuests((g) => Math.max(1, g - 1))} aria-label="Fewer guests">−</button>
                      <span className="counter-val">{guests}</span>
                      <button
                        type="button"
                        className="counter-btn"
                        onClick={() => setGuests((g) => (capacity ? Math.min(capacity, g + 1) : g + 1))}
                        aria-label="More guests"
                      >
                        +
                      </button>
                    </div>
                  </label>
                  {capacity && <div className="booking-hint">This stay sleeps up to {capacity}.</div>}
                  {fieldErrors.guests && <div className="filter-error" role="alert">{fieldErrors.guests}</div>}

                  <label className="booking-note">
                    <span>Note to the host (optional)</span>
                    <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Arriving late, travelling with a dog…" />
                  </label>

                  {nights > 0 && (
                    <dl className="booking-summary">
                      <div>
                        <dt>{format(nightly, p.currency)} × {nights} night{nights === 1 ? '' : 's'}</dt>
                        <dd>{format(subtotal, p.currency)}</dd>
                      </div>
                      {cleaning > 0 && (
                        <div><dt>Cleaning fee</dt><dd>{format(cleaning, p.currency)}</dd></div>
                      )}
                      <div className="booking-total"><dt>Total</dt><dd>{format(total, p.currency)}</dd></div>
                    </dl>
                  )}

                  <button type="submit" className="btn-primary coral booking-submit" disabled={submitting || unavailable}>
                    {submitting ? 'Reserving…' : isSignedIn ? 'Reserve' : 'Sign in to reserve'}
                  </button>

                  <p className="booking-fineprint">
                    You won&apos;t be charged yet — the host confirms first.
                    {p.cancellation_policy && ` ${p.cancellation_policy.charAt(0).toUpperCase() + p.cancellation_policy.slice(1)} cancellation.`}
                  </p>

                  {availability?.booked_ranges?.length > 0 && (
                    <div className="booking-blocked">
                      <div className="mono" style={{ marginBottom: 6 }}>Already booked</div>
                      {availability.booked_ranges.slice(0, 4).map((r, i) => (
                        <div key={i}>{prettyDate(r.check_in)} → {prettyDate(r.check_out)}</div>
                      ))}
                    </div>
                  )}
                </form>
              )}
            </div>

            {isSignedIn && user?.role === 'host' && (
              <p className="booking-hint" style={{ marginTop: 12, textAlign: 'center' }}>
                Signed in as a host — you can&apos;t book your own listings.
              </p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
