import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import SearchBar from '../components/SearchBar.jsx';
import FiltersPanel, { EMPTY_FILTERS } from '../components/FiltersPanel.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import Banner from '../components/Banner.jsx';
import Icon from '../components/Icon.jsx';
import { getProperties } from '../lib/api.js';
import { useConfig } from '../lib/ConfigContext.jsx';

// The URL is the source of truth for the whole query, so a search is
// shareable, survives a refresh, and works with the back button.
const QUERY_KEYS = [
  'where', 'near_lat', 'near_lng', 'radius_km',
  'check_in', 'check_out', 'guests',
  'property_type', 'min_price', 'max_price',
  'bedrooms', 'min_rating', 'amenity_ids', 'sort',
];

function paramsToQuery(sp) {
  const q = {};
  QUERY_KEYS.forEach((k) => {
    const v = sp.get(k);
    if (v) q[k] = k === 'amenity_ids' ? v.split(',').filter(Boolean) : v;
  });
  if (!q.amenity_ids) q.amenity_ids = [];
  if (!q.sort) q.sort = 'recommended';
  return q;
}

function niceRange(check_in, check_out) {
  if (!check_in || !check_out) return null;
  const fmt = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${fmt(check_in)} – ${fmt(check_out)}`;
}

export default function Landing() {
  const { error: configError } = useConfig();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = useMemo(() => paramsToQuery(searchParams), [searchParams]);

  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const sentinelRef = useRef(null);

  // Writes the query back into the URL, dropping empties so links stay clean.
  const commit = useCallback(
    (patch) => {
      const next = { ...query, ...patch };
      const sp = new URLSearchParams();
      QUERY_KEYS.forEach((k) => {
        const v = next[k];
        if (Array.isArray(v)) {
          if (v.length) sp.set(k, v.join(','));
        } else if (v !== undefined && v !== null && v !== '' && !(k === 'sort' && v === 'recommended')) {
          sp.set(k, v);
        }
      });
      setSearchParams(sp, { replace: false });
    },
    [query, setSearchParams],
  );

  // The search dock shrinks once it reaches the top of the viewport.
  //
  // A plain scroll listener rather than IntersectionObserver: IO reports
  // against the top-level viewport, which makes it unreliable for an element
  // inside a nested browsing context, and it silently never fired in testing.
  // The listener is passive and only calls setState when the boolean actually
  // flips, so this is one render per transition, not one per frame.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return undefined;

    let threshold = el.offsetTop;
    const measure = () => { threshold = el.offsetTop; };

    const onScroll = () => {
      const next = window.scrollY > threshold;
      setPinned((prev) => (prev === next ? prev : next));
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    getProperties(query)
      .then(({ properties: list }) => {
        if (cancelled) return;
        setProperties(list);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // Everything except the search pill's own fields counts as a "filter".
  const filterValue = {
    property_type: query.property_type || '',
    min_price: query.min_price || '',
    max_price: query.max_price || '',
    bedrooms: query.bedrooms || '',
    min_rating: query.min_rating || '',
    amenity_ids: query.amenity_ids || [],
    sort: query.sort || 'recommended',
  };

  const activeFilterCount =
    (filterValue.property_type ? 1 : 0) +
    (filterValue.min_price || filterValue.max_price ? 1 : 0) +
    (filterValue.bedrooms ? 1 : 0) +
    (filterValue.min_rating ? 1 : 0) +
    filterValue.amenity_ids.length +
    (filterValue.sort !== 'recommended' ? 1 : 0);

  const isGeo = Boolean(query.near_lat && query.near_lng);

  // "A search" means the search bar has been used — a destination, dates or a
  // guest count. Active filters count too, so a filtered view never hides the
  // control needed to clear it.
  const searchActive =
    Boolean(query.where || query.check_in || query.check_out || query.guests || query.near_lat) ||
    activeFilterCount > 0;

  const searchChips = [
    query.where && {
      key: 'where',
      label: query.where,
      clear: { where: '', near_lat: '', near_lng: '', radius_km: '' },
    },
    isGeo && {
      key: 'radius',
      label: `within ${Math.round(Number(query.radius_km) || 75)} km`,
      clear: { near_lat: '', near_lng: '', radius_km: '' },
    },
    niceRange(query.check_in, query.check_out) && {
      key: 'dates',
      label: niceRange(query.check_in, query.check_out),
      clear: { check_in: '', check_out: '' },
    },
    query.guests && { key: 'guests', label: `${query.guests} guests`, clear: { guests: '' } },
  ].filter(Boolean);

  const hasAnyQuery = searchChips.length > 0 || activeFilterCount > 0;

  function clearEverything() {
    setSearchParams(new URLSearchParams());
  }

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />

      <div ref={sentinelRef} aria-hidden="true" className="search-dock-sentinel" />

      {/* Nav, search and filters travel together and pin to the top of the
          viewport. Sticky rather than fixed, so the page reserves the space
          and nothing jumps when it engages.

          The search bar is handed to TopNav's centre slot rather than sitting
          in a row of its own, so on desktop the logo, the search and the
          account menu share one line. CSS wraps the search onto its own row
          on phones. */}
      <div className={`search-dock${pinned ? ' pinned' : ''}`}>
        <TopNav
          center={(
            <SearchBar
              value={query}
              onSearch={(next) => commit(next)}
              compact={pinned}
            />
          )}
        />

        {/* Filters only exist once there is a search to narrow. On a bare
            landing page there is nothing to filter yet, and the row was
            taking a band of vertical space to say so. */}
        {searchActive && (
          <div className="filters-row">
            <button
              className={`filters-btn${activeFilterCount > 0 ? ' active' : ''}`}
              onClick={() => setFiltersOpen(true)}
              aria-label={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 6h6M14 6h6M4 12h2M10 12h10M4 18h12M20 18h0" />
                <circle cx="12" cy="6" r="2" />
                <circle cx="8" cy="12" r="2" />
                <circle cx="18" cy="18" r="2" />
              </svg>
              Filters
              {activeFilterCount > 0 && <span className="filters-badge">{activeFilterCount}</span>}
            </button>
          </div>
        )}
      </div>

      <div className="property-grid-section">
        {(loadError || configError) && (
          <Banner tone="error" title="We can't reach stay and eat right now">
            {(loadError || configError).message} Nothing below is cached, so the page will fill in
            as soon as the connection is back.
          </Banner>
        )}

        {/* Active query summary */}
        <div className="results-head">
          <div>
            <div className="mono">
              {loading
                ? 'Searching…'
                : `${properties.length} stay${properties.length === 1 ? '' : 's'}${
                    query.where ? `${isGeo ? ' near ' : ' in '}${query.where}` : ' · near you'
                  }`}
            </div>
            {searchChips.length > 0 && (
              <div className="results-chips">
                {searchChips.map((chip) => (
                  <button key={chip.key} className="results-chip" onClick={() => commit(chip.clear)}>
                    {chip.label}
                    <Icon.X size={11} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {hasAnyQuery && (
            <button className="btn-secondary" onClick={clearEverything}>
              Clear all
            </button>
          )}
        </div>

        {loading ? (
          <div className="property-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card-skeleton" />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Icon.Search size={26} /></div>
            <h2>No stays match this search</h2>
            <p>
              Try widening the dates, raising the price ceiling, or clearing a filter or two.
            </p>
            <button className="btn-primary" onClick={clearEverything}>Reset search</button>
          </div>
        ) : (
          <div className="property-grid">
            {properties.map((p, i) => (
              <PropertyCard
                key={p.id}
                p={p}
                idx={i}
                searchQuery={{ check_in: query.check_in, check_out: query.check_out, guests: query.guests }}
              />
            ))}
          </div>
        )}
      </div>

      <FiltersPanel
        open={filtersOpen}
        value={filterValue}
        resultCount={loading ? undefined : properties.length}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFiltersOpen(false);
          commit(next);
        }}
      />

    </div>
  );
}
