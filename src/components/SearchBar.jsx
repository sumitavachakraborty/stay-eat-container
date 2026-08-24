import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Icon from './Icon.jsx';
import Calendar, { toKey, fromKey, shortLabel, nightsBetween } from './Calendar.jsx';
import { suggestDestinations, reverseGeocode, getCurrentPosition } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';

/** Local-time date helpers. Never toISOString(): it converts to UTC first,
 *  which shifts the day for anyone east of Greenwich. */
const today = () => toKey(new Date());
const addDays = (key, n) => {
  const d = fromKey(key) || new Date();
  d.setDate(d.getDate() + n);
  return toKey(d);
};

/**
 * Search: a four-segment pill on desktop, a single tappable bar that opens a
 * full-screen sheet on phones.
 *
 * The mobile sheet shows destination, the whole calendar and guests at once
 * rather than paging between them — dates were previously two native
 * `<input type="date">` fields, which hand off to the OS picker and gave no
 * sense of a range at all.
 *
 * `compact` is driven by scroll position in Landing. When it is set the bar
 * shrinks to one line so it can stay pinned without eating the viewport.
 */
export default function SearchBar({ value, onSearch, compact = false }) {
  const guestKinds = useConfigValue('guest_types', []);
  const radiusConfig = useConfigValue('search_radii', {});
  const datePresets = useConfigValue('date_presets', []);
  const radii = radiusConfig.options || [];
  const defaultRadius = radiusConfig.default_km || 75;
  const reduce = useReducedMotion();

  const [open, setOpen] = useState(null);   // desktop popover: 'where' | 'dates' | 'who'
  const [sheet, setSheet] = useState(false); // mobile full-screen sheet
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
  }, [value?.where, value?.check_in, value?.check_out, value?.guests, value?.near_lat, value?.near_lng, value?.radius_km]);

  // Dismiss the desktop popover on outside click / Escape.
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

  // Lock the page behind the mobile sheet, and close it on Escape.
  useEffect(() => {
    if (!sheet) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') setSheet(false);
    }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sheet]);

  // Debounced lookup — our catalogue and the worldwide gazetteer together.
  const lookupOpen = open === 'where' || sheet;
  useEffect(() => {
    if (!lookupOpen) return undefined;
    if (draft.where.trim().length < 2) {
      setStays([]);
      setPlaces([]);
      setSearching(false);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    const handle = setTimeout(() => {
      suggestDestinations(draft.where).then(({ stays: s, places: p }) => {
        if (cancelled) return;
        setStays(s);
        setPlaces(p);
        setSearching(false);
      }).catch(() => { if (!cancelled) setSearching(false); });
    }, 220);
    return () => { cancelled = true; clearTimeout(handle); };
  }, [draft.where, lookupOpen]);

  const totalGuests = draft.adults + draft.children;
  const isGeo = Boolean(draft.near_lat && draft.near_lng);
  const nights = nightsBetween(draft.check_in, draft.check_out);

  function set(patch) {
    setDraft((d) => ({ ...d, ...patch }));
    setError('');
  }

  function pickStay(s) {
    set({ where: s.value, near_lat: '', near_lng: '', radius_km: '' });
    if (!sheet) setOpen('dates');
  }

  function pickPlace(p) {
    set({
      where: p.label,
      near_lat: p.latitude,
      near_lng: p.longitude,
      radius_km: draft.radius_km || defaultRadius,
    });
    if (!sheet) setOpen('dates');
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
      if (!sheet) setOpen('dates');
    } catch (err) {
      setGeoError(err.message);
    } finally {
      setLocating(false);
    }
  }

  function submit() {
    if (draft.check_out && !draft.check_in) {
      setError('Pick a check-in date too.');
      if (!sheet) setOpen('dates');
      return;
    }
    if (draft.check_in && draft.check_out && draft.check_out <= draft.check_in) {
      setError('Check-out has to be after check-in.');
      if (!sheet) setOpen('dates');
      return;
    }
    setOpen(null);
    setSheet(false);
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

  const dateSummary = draft.check_in && draft.check_out
    ? `${shortLabel(draft.check_in)} – ${shortLabel(draft.check_out)}`
    : draft.check_in
      ? `${shortLabel(draft.check_in)} – ?`
      : 'Any dates';

  const summary = {
    where: draft.where || 'Search destinations',
    in: shortLabel(draft.check_in) || 'Add dates',
    out: shortLabel(draft.check_out) || 'Add dates',
    who: totalGuests > 0
      ? `${totalGuests} guest${totalGuests > 1 ? 's' : ''}${draft.infants ? `, ${draft.infants} infant${draft.infants > 1 ? 's' : ''}` : ''}`
      : 'Add guests',
  };

  const segment = (id, label, display, muted, flex = 1) => (
    <button
      type="button"
      onClick={() => setOpen(open === id ? null : id)}
      className={`search-seg${open === id ? ' open' : ''}`}
      style={{ flex }}
      aria-expanded={open === id}
    >
      <span className="search-seg-label">{label}</span>
      <span className={`search-seg-value${muted ? ' muted' : ''}`}>{display}</span>
    </button>
  );

  /* ── Shared building blocks ─────────────────────────────────────────── */

  const destinationField = (autoFocus) => (
    <>
      <label className="search-input-label" htmlFor="search-where">Where to?</label>
      <input
        id="search-where"
        className="search-input"
        value={draft.where}
        onChange={(e) => set({ where: e.target.value, near_lat: '', near_lng: '' })}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder="Any city, region or country"
        autoComplete="off"
        autoFocus={autoFocus}
      />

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

      {isGeo && radii.length > 0 && (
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
        {!searching && stays.length === 0 && places.length === 0 && draft.where.trim().length >= 2 && (
          <div className="search-empty">Nothing matches “{draft.where}”. Try a city or country name.</div>
        )}
      </div>
    </>
  );

  const datePresetRow = (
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
    </div>
  );

  const guestRows = guestKinds.map((kind) => (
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
  ));

  const popTransition = { duration: 0.18, ease: [0.23, 1, 0.32, 1] };
  const popIn = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, transform: 'scale(0.98) translateY(-6px)' },
        animate: { opacity: 1, transform: 'scale(1) translateY(0px)' },
        exit: { opacity: 0, transform: 'scale(0.99) translateY(-4px)' },
      };

  return (
    <div ref={rootRef} className={`search-root${compact ? ' compact' : ''}`}>
      {/* ── Desktop pill ─────────────────────────────────────────────── */}
      <div className={`search-desktop${open ? ' focused' : ''}`}>
        {segment('where', 'Where', summary.where, !draft.where, 1.5)}
        <div className="search-divider" />
        {segment('dates', 'Check in', summary.in, !draft.check_in)}
        <div className="search-divider" />
        {segment('dates', 'Check out', summary.out, !draft.check_out)}
        <div className="search-divider" />
        {segment('who', 'Who', summary.who, totalGuests === 0)}

        <motion.button
          type="button"
          className="btn-primary coral search-submit"
          onClick={submit}
          aria-label="Search"
          whileTap={{ transform: 'scale(0.94)' }}
          transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
        >
          <Icon.Search size={16} />
          {open && <span className="search-submit-label">Search</span>}
        </motion.button>
      </div>

      {/* ── Mobile trigger ───────────────────────────────────────────── */}
      <motion.button
        type="button"
        className="search-mobile"
        onClick={() => setSheet(true)}
        aria-label="Search stays"
        whileTap={{ transform: 'scale(0.985)' }}
        transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
      >
        <Icon.Search size={16} />
        <span className="search-mobile-text">
          <span className="search-mobile-where">{draft.where || 'where are you going?'}</span>
          {/* Dates and guests stay visible in the collapsed bar, so the
              pinned version still says what is being searched. */}
          {(draft.where || draft.check_in || totalGuests > 1) && (
            <span className="search-mobile-meta">
              {dateSummary}
              {totalGuests > 1 ? ` · ${totalGuests} guests` : ''}
            </span>
          )}
        </span>
      </motion.button>

      {/* ── Desktop popovers ─────────────────────────────────────────── */}
      <AnimatePresence>
        {open === 'where' && (
          <motion.div className="search-panel search-panel-where" {...popIn} transition={popTransition}>
            {destinationField(true)}
          </motion.div>
        )}

        {open === 'dates' && (
          <motion.div className="search-panel search-panel-dates" {...popIn} transition={popTransition}>
            <Calendar
              checkIn={draft.check_in}
              checkOut={draft.check_out}
              months={2}
              onChange={({ check_in, check_out }) => set({ check_in, check_out })}
            />
            {error && <div className="search-error" role="alert">{error}</div>}
            {datePresetRow}
          </motion.div>
        )}

        {open === 'who' && (
          <motion.div className="search-panel search-panel-who" {...popIn} transition={popTransition}>
            {guestRows}
            <button type="button" className="btn-primary search-panel-apply" onClick={submit}>
              Search {totalGuests} guest{totalGuests === 1 ? '' : 's'}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mobile sheet: everything at once ─────────────────────────── */}
      <AnimatePresence>
        {sheet && (
          <motion.div
            className="search-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <motion.div
              className="search-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Search stays"
              initial={reduce ? { opacity: 0 } : { transform: 'translateY(100%)' }}
              animate={{ transform: 'translateY(0%)', opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { transform: 'translateY(100%)' }}
              transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
            >
              <header className="search-sheet-head">
                <button
                  type="button"
                  className="sheet-close"
                  onClick={() => setSheet(false)}
                  aria-label="Close search"
                >
                  <Icon.X size={16} />
                </button>
                <h2 className="sheet-title">Search stays</h2>
                <span style={{ width: 40 }} />
              </header>

              <div className="search-sheet-body">
                <section className="search-sheet-section">
                  {destinationField(false)}
                </section>

                <section className="search-sheet-section">
                  <div className="search-sheet-legend">
                    <span className="mono">When</span>
                    <span className="search-sheet-legend-value">
                      {nights > 0 ? `${nights} night${nights === 1 ? '' : 's'}` : dateSummary}
                    </span>
                  </div>
                  <Calendar
                    checkIn={draft.check_in}
                    checkOut={draft.check_out}
                    months={1}
                    onChange={({ check_in, check_out }) => set({ check_in, check_out })}
                  />
                  {datePresetRow}
                </section>

                <section className="search-sheet-section">
                  <div className="search-sheet-legend">
                    <span className="mono">Who</span>
                    <span className="search-sheet-legend-value">{summary.who}</span>
                  </div>
                  {guestRows}
                </section>

                {error && <div className="search-error" role="alert">{error}</div>}
              </div>

              <footer className="search-sheet-foot">
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => set({ where: '', near_lat: '', near_lng: '', radius_km: '', check_in: '', check_out: '' })}
                >
                  Clear all
                </button>
                <motion.button
                  type="button"
                  className="btn-primary coral search-sheet-submit"
                  onClick={submit}
                  whileTap={{ transform: 'scale(0.97)' }}
                  transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
                >
                  <Icon.Search size={15} />
                  Search
                </motion.button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
