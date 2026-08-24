import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Icon from './Icon.jsx';
import { getAmenities } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';

const EMPTY = {
  property_type: '',
  min_price: '',
  max_price: '',
  bedrooms: '',
  min_rating: '',
  amenity_ids: [],
  sort: 'recommended',
};

/**
 * One collapsible amenity category.
 *
 * Height is the animated property here. That is normally forbidden — it
 * triggers layout, paint and composite — but an accordion has no transform
 * equivalent, so it is the sanctioned exception. Kept at 220ms and paired
 * with opacity so the content does not appear to stretch.
 */
function AmenityGroup({ category, items, selected, onToggle }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const chosen = items.filter((a) => selected.includes(a.id)).length;

  return (
    <div className={`acc${open ? ' open' : ''}`}>
      <button
        type="button"
        className="acc-head"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="acc-title">{category}</span>
        {chosen > 0 && <span className="acc-count">{chosen}</span>}
        <motion.span
          className="acc-chevron"
          animate={{ transform: `rotate(${open ? 90 : 0}deg)` }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          <Icon.ChevronRight size={16} />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="acc-panel"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <div className="chip-row acc-chips">
              {items.map((a) => {
                const on = selected.includes(a.id);
                return (
                  <button
                    key={a.id}
                    type="button"
                    className={`filter-chip${on ? ' active' : ''}`}
                    onClick={() => onToggle(a.id)}
                    aria-pressed={on}
                  >
                    {on && <Icon.Check size={12} />} {a.name}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Modal filter sheet. Edits a local draft; only Apply commits it upward. */
export default function FiltersPanel({ open, value, onApply, onClose, resultCount }) {
  const propertyTypes = useConfigValue('property_types', []);
  const sorts = useConfigValue('sort_options', []);
  const ratings = useConfigValue('rating_filters', []);
  const bedroomFilters = useConfigValue('bedroom_filters', []);
  const reduce = useReducedMotion();

  const [draft, setDraft] = useState({ ...EMPTY, ...value });
  const [amenities, setAmenities] = useState([]);

  useEffect(() => {
    if (open) setDraft({ ...EMPTY, ...value });
  }, [open, value]);

  useEffect(() => {
    if (open && amenities.length === 0) getAmenities().then(setAmenities);
  }, [open, amenities.length]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const toggleAmenity = (id) =>
    setDraft((d) => ({
      ...d,
      amenity_ids: d.amenity_ids.includes(id)
        ? d.amenity_ids.filter((a) => a !== id)
        : [...d.amenity_ids, id],
    }));

  const grouped = amenities.reduce((acc, a) => {
    (acc[a.category] ||= []).push(a);
    return acc;
  }, {});

  const priceInvalid =
    draft.min_price !== '' && draft.max_price !== '' && Number(draft.max_price) < Number(draft.min_price);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
            // Exits the way it came in. On a phone the sheet is bottom-anchored,
            // so it travels by its own height rather than a pixel guess.
            initial={reduce ? { opacity: 0 } : { transform: 'translateY(100%)' }}
            animate={{ transform: 'translateY(0%)', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { transform: 'translateY(100%)' }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          >
            <header className="sheet-head">
              <button className="sheet-close" onClick={onClose} aria-label="Close filters">
                <Icon.X size={16} />
              </button>
              <h2 className="sheet-title">Filters</h2>
              <span style={{ width: 32 }} />
            </header>

            <div className="sheet-body">
              <section className="filter-section">
                <h3 className="filter-heading">Sort by</h3>
                <div className="chip-row">
                  {sorts.map((s) => (
                    <button
                      key={s.id}
                      className={`filter-chip${draft.sort === s.id ? ' active' : ''}`}
                      onClick={() => set({ sort: s.id })}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="filter-section">
                <h3 className="filter-heading">Price per night</h3>
                <div className="price-row">
                  <label className="price-field">
                    <span>Min</span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Any"
                      value={draft.min_price}
                      onChange={(e) => set({ min_price: e.target.value })}
                    />
                  </label>
                  <span className="price-dash">—</span>
                  <label className="price-field">
                    <span>Max</span>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Any"
                      value={draft.max_price}
                      onChange={(e) => set({ max_price: e.target.value })}
                    />
                  </label>
                </div>
                {priceInvalid && (
                  <div className="filter-error" role="alert">Max price needs to be higher than min.</div>
                )}
              </section>

              <section className="filter-section">
                <h3 className="filter-heading">Type of place</h3>
                <div className="chip-row">
                  {propertyTypes.map((t) => (
                    <button
                      key={t.id}
                      className={`filter-chip${draft.property_type === t.id ? ' active' : ''}`}
                      onClick={() => set({ property_type: draft.property_type === t.id ? '' : t.id })}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="filter-section">
                <h3 className="filter-heading">Bedrooms</h3>
                <div className="chip-row">
                  {bedroomFilters.map((b) => (
                    <button
                      key={b.id || 'any'}
                      className={`filter-chip${String(draft.bedrooms) === b.id ? ' active' : ''}`}
                      onClick={() => set({ bedrooms: b.id })}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="filter-section">
                <h3 className="filter-heading">Guest rating</h3>
                <div className="chip-row">
                  {ratings.map((r) => (
                    <button
                      key={r.id || 'any'}
                      className={`filter-chip${String(draft.min_rating) === r.id ? ' active' : ''}`}
                      onClick={() => set({ min_rating: r.id })}
                    >
                      {r.id && <Icon.Star size={11} />} {r.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Amenities: collapsed by default. Expanded, these ran to well
                  over a screen of chips and buried Apply below the fold. */}
              {Object.keys(grouped).length > 0 && (
                <section className="filter-section">
                  <h3 className="filter-heading">Amenities</h3>
                  <div className="acc-list">
                    {Object.entries(grouped).map(([category, items]) => (
                      <AmenityGroup
                        key={category}
                        category={category}
                        items={items}
                        selected={draft.amenity_ids}
                        onToggle={toggleAmenity}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>

            <footer className="sheet-foot">
              <button className="btn-secondary" onClick={() => setDraft({ ...EMPTY })}>
                Clear all
              </button>
              <button
                className="btn-primary"
                disabled={priceInvalid}
                onClick={() => onApply(draft)}
              >
                {resultCount === undefined ? 'Show stays' : `Show ${resultCount} stay${resultCount === 1 ? '' : 's'}`}
              </button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export { EMPTY as EMPTY_FILTERS };
