import { useEffect, useState } from 'react';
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

/** Modal filter sheet. Edits a local draft; only Apply commits it upward. */
export default function FiltersPanel({ open, value, onApply, onClose, resultCount }) {
  const propertyTypes = useConfigValue('property_types', []);
  const sorts = useConfigValue('sort_options', []);
  const ratings = useConfigValue('rating_filters', []);
  const bedroomFilters = useConfigValue('bedroom_filters', []);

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

  if (!open) return null;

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
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Filters">
        <header className="sheet-head">
          <button className="sheet-close" onClick={onClose} aria-label="Close filters">
            <Icon.X size={16} />
          </button>
          <h2 className="sheet-title">Filters</h2>
          <span style={{ width: 32 }} />
        </header>

        <div className="sheet-body">
          {/* Sort */}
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

          {/* Price */}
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

          {/* Property type */}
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

          {/* Bedrooms */}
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

          {/* Rating */}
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

          {/* Amenities */}
          {Object.keys(grouped).length > 0 && (
            <section className="filter-section">
              <h3 className="filter-heading">Amenities</h3>
              {Object.entries(grouped).map(([category, items]) => (
                <div key={category} style={{ marginBottom: 14 }}>
                  <div className="mono" style={{ marginBottom: 8 }}>{category}</div>
                  <div className="chip-row">
                    {items.map((a) => (
                      <button
                        key={a.id}
                        className={`filter-chip${draft.amenity_ids.includes(a.id) ? ' active' : ''}`}
                        onClick={() => toggleAmenity(a.id)}
                      >
                        {draft.amenity_ids.includes(a.id) && <Icon.Check size={12} />} {a.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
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
      </div>
    </div>
  );
}

export { EMPTY as EMPTY_FILTERS };
