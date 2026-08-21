import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import BottomTabBar from '../components/BottomTabBar.jsx';
import Banner from '../components/Banner.jsx';
import Icon from '../components/Icon.jsx';
import { getBookings, cancelBooking } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { useRegion } from '../lib/RegionContext.jsx';
import { useConfigValue } from '../lib/ConfigContext.jsx';


function formatDate(iso) {
  if (!iso) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function Trips() {
  const { isSignedIn, checking } = useAuth();
  const { format } = useRegion();
  const navigate = useNavigate();
  const statusTones = useConfigValue('status_tones', {});

  const [data, setData] = useState({ upcoming: [], past: [] });
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    getBookings()
      .then((res) => setData({ upcoming: res.upcoming || [], past: res.past || [] }))
      .catch((err) => setBanner({ tone: 'error', title: "Couldn't load your trips", text: err.message }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (checking) return;
    if (!isSignedIn) {
      navigate('/login', { replace: true, state: { from: '/trips', notice: 'Sign in to see your trips.' } });
      return;
    }
    load();
  }, [checking, isSignedIn, load, navigate]);

  async function handleCancel(booking) {
    setBusyId(booking.id);
    setBanner(null);
    try {
      await cancelBooking(booking.id);
      setBanner({ tone: 'success', title: 'Booking cancelled', text: `Your stay at ${booking.property.name} has been cancelled.` });
      load();
    } catch (err) {
      setBanner({ tone: 'error', title: "Couldn't cancel", text: err.message });
    } finally {
      setBusyId(null);
    }
  }

  function renderCard(b, { cancellable }) {
    return (
      <article key={b.id} className="trip-card">
        <Link to={`/property/${b.property_id}`} className="trip-photo">
          <img src={b.property.photo} alt={b.property.name} loading="lazy" />
        </Link>

        <div className="trip-body">
          <div className="trip-head">
            <div>
              <h3>{b.property.name}</h3>
              <div className="trip-place">{b.property.place}</div>
            </div>
            <span className={`status ${statusTones.booking?.[b.status] || 'draft'}`}>
              <span className="dot" /> {b.status}
            </span>
          </div>

          <dl className="trip-facts">
            <div><dt>Dates</dt><dd>{formatDate(b.check_in)} → {formatDate(b.check_out)}</dd></div>
            <div><dt>Nights</dt><dd>{b.nights}</dd></div>
            <div><dt>Guests</dt><dd>{b.guests || 1}</dd></div>
            <div><dt>Total</dt><dd>{format(b.total_amount, b.currency)}</dd></div>
          </dl>

          {b.guest_message && <p className="trip-note">“{b.guest_message}”</p>}

          <div className="trip-actions">
            <Link to={`/property/${b.property_id}`} className="pill-outline">View stay</Link>
            {cancellable && b.cancellable && (
              <button
                className="btn-secondary trip-cancel"
                onClick={() => handleCancel(b)}
                disabled={busyId === b.id}
              >
                {busyId === b.id ? 'Cancelling…' : 'Cancel booking'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <div className="mono" style={{ marginBottom: 12 }}>My trips</div>
        <h1 className="display page-title" style={{ fontSize: 'clamp(32px, 6vw, 56px)' }}>
          Where you’re headed.
        </h1>

        {banner && <Banner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>{banner.text}</Banner>}

        {loading ? (
          <div className="trip-list">
            {Array.from({ length: 2 }).map((_, i) => <div key={i} className="card-skeleton" style={{ height: 180 }} />)}
          </div>
        ) : data.upcoming.length === 0 && data.past.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Icon.Calendar size={26} /></div>
            <h2>No trips booked yet</h2>
            <p>When you reserve a stay it will show up here, along with its Quality Check photos.</p>
            <Link to="/" className="btn-primary">Start searching</Link>
          </div>
        ) : (
          <>
            {data.upcoming.length > 0 && (
              <section>
                <h2 className="section-title">Upcoming · {data.upcoming.length}</h2>
                <div className="trip-list">{data.upcoming.map((b) => renderCard(b, { cancellable: true }))}</div>
              </section>
            )}

            {data.past.length > 0 && (
              <section style={{ marginTop: 44 }}>
                <h2 className="section-title">Past &amp; cancelled · {data.past.length}</h2>
                <div className="trip-list">{data.past.map((b) => renderCard(b, { cancellable: false }))}</div>
              </section>
            )}
          </>
        )}
      </div>

      <BottomTabBar />
    </div>
  );
}
