import { useEffect, useRef, useState } from 'react';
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

  // Fetched stays are cached by id, so un-saving one is a local filter.
  // Previously any change to `ids` -- a removal included -- set loading and
  // refetched everything, which replaced the whole grid with skeletons. Tapping
  // a heart therefore looked like the page emptying itself.
  const cacheRef = useRef(new Map());

  useEffect(() => {
    let cancelled = false;
    const cache = cacheRef.current;

    const known = ids.filter((id) => cache.has(id)).map((id) => cache.get(id));
    setStays(known);

    const missing = ids.filter((id) => !cache.has(id));
    if (missing.length === 0) {
      setLoading(false);
      setError('');
      return () => { cancelled = true; };
    }

    // Skeletons only when there is genuinely nothing to show yet.
    setLoading(known.length === 0);
    setError('');

    Promise.all(
      missing.map((id) => getProperty(id).then((prop) => [id, prop]).catch(() => [id, null])),
    )
      .then((pairs) => {
        if (cancelled) return;
        let failed = 0;
        pairs.forEach(([id, prop]) => {
          if (prop) cache.set(id, prop);
          else failed += 1;
        });
        setStays(ids.filter((id) => cache.has(id)).map((id) => cache.get(id)));
        // A saved stay can be delisted; say so rather than silently showing a
        // shorter list than the badge count promised.
        if (failed > 0) {
          setError(`${failed} saved stay${failed === 1 ? ' is' : 's are'} no longer listed.`);
        }
      })
      .catch(() => { if (!cancelled) setError("We can't reach stay and eat right now."); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [ids.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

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
