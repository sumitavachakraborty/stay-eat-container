import Icon from './Icon.jsx';

/**
 * Category tabs + the Filters / totals controls.
 * `activeCategory` is the committed slug ('' means "all"), so clicking the
 * active tab clears it rather than being a dead end.
 */
export default function CategoryStrip({
  categories = [],
  activeCategory = '',
  onCategoryChange,
  onOpenFilters,
  activeFilterCount = 0,
  showTotal,
  onToggleTotal,
}) {
  return (
    <div className="category-strip">
      <div className="category-strip-tabs">
        <button
          onClick={() => onCategoryChange('')}
          className={`category-tab${activeCategory === '' ? ' active' : ''}`}
          aria-pressed={activeCategory === ''}
        >
          <Icon.Sparkle size={22} />
          <span>All stays</span>
        </button>

        {categories.map((c) => {
          const I = Icon[c.icon] || Icon.Cabin;
          const isActive = activeCategory === c.id;
          return (
            <button
              key={c.id}
              onClick={() => onCategoryChange(isActive ? '' : c.id)}
              className={`category-tab${isActive ? ' active' : ''}`}
              aria-pressed={isActive}
            >
              <I size={22} />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      <div className="category-strip-filters">
        <button
          className={`filters-btn${activeFilterCount > 0 ? ' active' : ''}`}
          onClick={onOpenFilters}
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

        <button
          className="totals-toggle"
          onClick={onToggleTotal}
          role="switch"
          aria-checked={showTotal}
        >
          Display total before taxes
          <span className={`switch${showTotal ? ' on' : ''}`}>
            <span className="switch-knob" />
          </span>
        </button>
      </div>
    </div>
  );
}
