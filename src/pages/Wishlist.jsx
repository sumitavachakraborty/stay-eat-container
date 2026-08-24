import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import Banner from '../components/Banner.jsx';
import Icon from '../components/Icon.jsx';
import { getProperty } from '../lib/api.js';
import { useWishlist } from '../lib/useWishlist.js';

/**
 * Saved stays. The wishlist itself is a list of ids in localStorage, so the
 * detail for each one is fetched here rather than snapshotted at save time —
 * a cached copy would show a stale price, which is worse than a short wait.
 */
export default function Wishlist() {
  const navigate = useNavigate();
  const { ids, clear } = useWishlist();
  const [stays, setStays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    if (ids.length === 0) {
      setStays([]);
      setLoading(false);
      return () => { cancelled = true; };
    }

    setLoading(true);
    setError('');
    Promise.all(ids.map((id) => getProperty(id).catch(() => null)))
      .then((results) => {
        if (cancelled) return;
        const found = results.filter(Boolean);
        setStays(found);
        // A saved stay can be delisted; say so rather than silently showing
        // a shorter list than the badge count promised.
        if (found.length < ids.length) {
          setError(`${ids.length - found.length} saved stay${ids.length - found.length === 1 ? ' is' : 's are'} no longer listed.`);
        }
      })
      .catch(() => { if (!cancelled) setError("We can't reach stay and eat right now."); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [ids.join(',')]);

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <div className="results-head" style={{ marginBottom: 22 }}>
          <div>
            <h1 className="display page-title" style={{ fontSize: 'clamp(28px, 5vw, 46px)' }}>Wishlist</h1>
            <div className="mono">
              {ids.length === 0 ? 'Nothing saved yet' : `${ids.length} saved stay${ids.length === 1 ? '' : 's'}`}
            </div>
          </div>
          {ids.length > 0 && (
            <button className="btn-secondary" onClick={clear}>Clear all</button>
          )}
        </div>

        {error && <Banner tone="warning" title="Some saved stays changed">{error}</Banner>}

        {loading && ids.length > 0 ? (
          <div className="property-grid">
            {Array.from({ length: Math.min(ids.length, 4) }).map((_, i) => (
              <div key={i} className="card-skeleton" />
            ))}
          </div>
        ) : ids.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Icon.Heart size={26} /></div>
            <h2 className="display" style={{ fontSize: 22, margin: '0 0 8px' }}>No saved stays yet</h2>
            <p style={{ color: 'var(--c-slate)', maxWidth: 380, margin: '0 auto 20px' }}>
              Tap the heart on any stay to keep it here.
            </p>
            <button className="btn-primary" onClick={() => navigate('/')}>Browse stays</button>
          </div>
        ) : (
          <div className="property-grid">
            {stays.map((p, i) => <PropertyCard key={p.id} p={p} idx={i} />)}
          </div>
        )}

        <p className="mono" style={{ marginTop: 28, color: 'var(--c-muted)' }}>
          Saved on this device
        </p>
      </div>
    </div>
  );
}
