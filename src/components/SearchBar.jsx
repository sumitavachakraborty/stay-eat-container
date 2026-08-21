import { useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { suggestDestinations, reverseGeocode, getCurrentPosition } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

function formatDate(iso) {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}


/**
 * The four-segment search pill.
 *
 * "Where" accepts three things:
 *   • a destination we have listings in  → text search
 *   • any place on earth (gazetteer)     → radius search around its coordinates
 *   • the browser's current location     → reverse-geocoded, then radius search
 */
export default function SearchBar({ value, onSearch }) {
  const guestKinds = useConfigValue('guest_types', []);
  const radiusConfig = useConfigValue('search_radii', {});
  const datePresets = useConfigValue('date_presets', []);
  const radii = radiusConfig.options || [];
  const defaultRadius = radiusConfig.default_km || 75;

  const [open, setOpen] = useState(null); // 'where' | 'in' | 'out' | 'who' | null
  const [draft, setDraft] = useState(() => ({
    where: value?.where || '',
    near_lat: value?.near_lat || '',
    near_lng: value?.near_lng || '',
    radius_km: value?.radius_km || '',
    check_in: value?.check_in || '',
    check_out: value?.check_out || '',
    adults: value?.guests ? Number(value.guests) : 1,
    children: 0,
    infants: 0,
  }));
  const [stays, setStays] = useState([]);
  const [places, setPlaces] = useState([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [error, setError] = useState('');
  const rootRef = useRef(null);

  // Keep the draft in step when the page resets the search (e.g. "Clear all").
  useEffect(() => {
    setDraft((d) => ({
      ...d,
      where: value?.where || '',
      near_lat: value?.near_lat || '',
      near_lng: value?.near_lng || '',
      radius_km: value?.radius_km || '',
      check_in: value?.check_in || '',
      check_out: value?.check_out || '',
      adults: value?.guests ? Number(value.guests) : d.adults,
    }));
  }, [value?.where, value?.near_lat, value?.near_lng, value?.radius_km, value?.check_in, value?.check_out, value?.guests]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return undefined;
    function onPointer(e) {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(null);
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(null);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Debounced lookup — hits our catalog and the worldwide gazetteer together.
  useEffect(() => {
    if (open !== 'where') return undefined;
    let cancelled = false;
    setSearching(true);
    const handle = setTimeout(() => {
      suggestDestinations(draft.where).then(({ stays: s, places: p }) => {
        if (cancelled) return;
        setStays(s);
        setPlaces(p);
        setSearching(false);
      });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [draft.where, open]);

  const totalGuests = draft.adults + draft.children;
  const isGeo = Boolean(draft.near_lat && draft.near_lng);

  function set(patch) {
    setDraft((d) => ({ ...d, ...patch }));
    setError('');
  }

  /** A destination we have listings in — plain text search. */
  function pickStay(s) {
    set({ where: s.value, near_lat: '', near_lng: '', radius_km: '' });
    setOpen('in');
  }

  /** Anywhere on earth — search a radius around its coordinates. */
  function pickPlace(p) {
    set({
      where: p.label,
      near_lat: p.latitude,
      near_lng: p.longitude,
      radius_km: draft.radius_km || defaultRadius,
    });
    setOpen('in');
  }

  async function useMyLocation() {
    setGeoError('');
    setLocating(true);
    try {
      const { lat, lon } = await getCurrentPosition();
      const data = await reverseGeocode({ lat, lon, radius_km: draft.radius_km || defaultRadius });
      set({
        where: data.place.label,
        near_lat: data.place.latitude,
        near_lng: data.place.longitude,
        radius_km: draft.radius_km || defaultRadius,
      });
      setOpen('in');
    } catch (err) {
      setGeoError(err.message);
    } finally {
      setLocating(false);
    }
  }

  function submit() {
    if (draft.check_in && draft.check_out && draft.check_out <= draft.check_in) {
      setError('Check-out has to be after check-in.');
      setOpen('out');
      return;
    }
    if (draft.check_out && !draft.check_in) {
      setError('Pick a check-in date too.');
      setOpen('in');
      return;
    }
    setOpen(null);
    onSearch({
      where: draft.where.trim(),
      near_lat: draft.near_lat,
      near_lng: draft.near_lng,
      radius_km: isGeo ? draft.radius_km || defaultRadius : '',
      check_in: draft.check_in,
      check_out: draft.check_out,
      guests: totalGuests > 1 ? totalGuests : '',
    });
  }

  const summary = {
    where: draft.where || 'Search destinations',
    in: formatDate(draft.check_in) || 'Add dates',
    out: formatDate(draft.check_out) || 'Add dates',
    who:
      totalGuests > 0
        ? `${totalGuests} guest${totalGuests > 1 ? 's' : ''}${draft.infants ? `, ${draft.infants} infant${draft.infants > 1 ? 's' : ''}` : ''}`
        : 'Add guests',
  };

  const segment = (id, label, display, placeholderish) => (
    <button
      type="button"
      onClick={() => setOpen(open === id ? null : id)}
      className={`search-seg${open === id ? ' open' : ''}`}
      style={{ flex: id === 'where' ? 1.4 : 1 }}
      aria-expanded={open === id}
    >
      <span className="search-seg-label">{label}</span>
      <span className={`search-seg-value${placeholderish ? ' muted' : ''}`}>{display}</span>
    </button>
  );

  return (
    <div ref={rootRef} className="search-root">
      <div className={`search-desktop${open ? ' focused' : ''}`}>
        {segment('where', 'Where', summary.where, !draft.where)}
        <div className="search-divider" />
        {segment('in', 'Check in', summary.in, !draft.check_in)}
        <div className="search-divider" />
        {segment('out', 'Check out', summary.out, !draft.check_out)}
        <div className="search-divider" />
        {segment('who', 'Who', summary.who, totalGuests === 0)}

        <button type="button" className="btn-primary coral search-submit" onClick={submit} aria-label="Search">
          <Icon.Search size={16} />
          {open && <span className="search-submit-label">Search</span>}
        </button>
      </div>

      <button
        type="button"
        className="search-mobile"
        onClick={() => setOpen(open ? null : 'where')}
        aria-label="Search stays"
      >
        <Icon.Search size={16} />
        <span>{draft.where || 'where are you going?'}</span>
      </button>

      {/* ── Where ──────────────────────────────────────────────────────── */}
      {open === 'where' && (
        <div className="search-panel search-panel-where">
          <label className="search-input-label" htmlFor="search-where">Search destinations</label>
          <input
            id="search-where"
            className="search-input"
            value={draft.where}
            onChange={(e) => set({ where: e.target.value, near_lat: '', near_lng: '' })}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Any city, region or country — try “Kyoto” or “Patagonia”"
            autoComplete="off"
            autoFocus
          />

          {/* Current location */}
          <button type="button" className="search-geo-btn" onClick={useMyLocation} disabled={locating}>
            <span className="search-geo-icon"><Icon.Map size={16} /></span>
            <span>
              <span className="search-suggestion-label">
                {locating ? 'Finding your location…' : 'Use my current location'}
              </span>
              <span className="search-suggestion-sub">Search stays around you</span>
            </span>
          </button>
          {geoError && <div className="search-error" role="alert">{geoError}</div>}

          {/* Radius picker, only relevant for a coordinate search */}
          {isGeo && (
            <div className="search-radius">
              <span className="search-input-label" style={{ marginBottom: 0 }}>Within</span>
              {radii.map((km) => (
                <button
                  key={km}
                  type="button"
                  className={`filter-chip${Number(draft.radius_km) === km ? ' active' : ''}`}
                  onClick={() => set({ radius_km: km })}
                >
                  {km} km
                </button>
              ))}
            </div>
          )}

          <div className="search-suggestions">
            {stays.length > 0 && (
              <>
                <div className="mono search-group-heading">Destinations with stays</div>
                {stays.map((s) => (
                  <button key={`stay-${s.value}`} type="button" className="search-suggestion" onClick={() => pickStay(s)}>
                    <span className="search-suggestion-icon"><Icon.Home size={16} /></span>
                    <span>
                      <span className="search-suggestion-label">{s.label}</span>
                      <span className="search-suggestion-sub">{s.stays} stay{s.stays === 1 ? '' : 's'}</span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {places.length > 0 && (
              <>
                <div className="mono search-group-heading">Places worldwide</div>
                {places.map((p) => (
                  <button
                    key={`place-${p.latitude}-${p.longitude}`}
                    type="button"
                    className="search-suggestion"
                    onClick={() => pickPlace(p)}
                  >
                    <span className="search-suggestion-icon"><Icon.Map size={16} /></span>
                    <span>
                      <span className="search-suggestion-label">{p.name}</span>
                      <span className="search-suggestion-sub">
                        {[p.place_type, p.region, p.country].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {searching && stays.length === 0 && places.length === 0 && (
              <div className="search-empty">Searching the map…</div>
            )}
            {!searching && stays.length === 0 && places.length === 0 && draft.where.length >= 2 && (
              <div className="search-empty">Nothing matches “{draft.where}”. Try a city or country name.</div>
            )}
          </div>
        </div>
      )}

      {/* ── Dates ──────────────────────────────────────────────────────── */}
      {(open === 'in' || open === 'out') && (
        <div className="search-panel search-panel-dates">
          <div className="search-date-row">
            <label className="search-date-field">
              <span className="search-input-label">Check in</span>
              <input
                type="date"
                className="search-input"
                min={today()}
                value={draft.check_in}
                autoFocus={open === 'in'}
                onChange={(e) => {
                  const check_in = e.target.value;
                  const check_out = draft.check_out && draft.check_out <= check_in ? addDays(check_in, 1) : draft.check_out;
                  set({ check_in, check_out });
                }}
              />
            </label>
            <label className="search-date-field">
              <span className="search-input-label">Check out</span>
              <input
                type="date"
                className="search-input"
                min={draft.check_in ? addDays(draft.check_in, 1) : addDays(today(), 1)}
                value={draft.check_out}
                autoFocus={open === 'out'}
                onChange={(e) => set({ check_out: e.target.value })}
              />
            </label>
          </div>

          {error && <div className="search-error" role="alert">{error}</div>}

          <div className="search-quick-dates">
            {datePresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="pill-outline search-quick-date"
                onClick={() => {
                  const check_in = addDays(today(), preset.start);
                  set({ check_in, check_out: addDays(check_in, preset.nights) });
                }}
              >
                {preset.label}
              </button>
            ))}
            {(draft.check_in || draft.check_out) && (
              <button type="button" className="search-clear" onClick={() => set({ check_in: '', check_out: '' })}>
                Clear dates
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Guests ─────────────────────────────────────────────────────── */}
      {open === 'who' && (
        <div className="search-panel search-panel-who">
          {guestKinds.map((kind) => (
            <div key={kind.id} className="guest-row">
              <div>
                <div className="guest-row-label">{kind.label}</div>
                <div className="guest-row-sub">{kind.sub}</div>
              </div>
              <div className="counter">
                <button
                  type="button"
                  className="counter-btn"
                  disabled={draft[kind.id] <= kind.min}
                  onClick={() => set({ [kind.id]: Math.max(kind.min, draft[kind.id] - 1) })}
                  aria-label={`Decrease ${kind.label}`}
                >
                  −
                </button>
                <span className="counter-val">{draft[kind.id]}</span>
                <button
                  type="button"
                  className="counter-btn"
                  onClick={() => set({ [kind.id]: draft[kind.id] + 1 })}
                  aria-label={`Increase ${kind.label}`}
                >
                  +
                </button>
              </div>
            </div>
          ))}
          <button type="button" className="btn-primary search-panel-apply" onClick={submit}>
            Search {totalGuests} guest{totalGuests === 1 ? '' : 's'}
          </button>
        </div>
      )}
    </div>
  );
}
