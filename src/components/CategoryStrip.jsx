import { motion } from 'motion/react';
import Icon from './Icon.jsx';

/**
 * Category tabs + the Filters button.
 *
 * The "Display total before taxes" switch is gone. Totals now show whenever
 * the search has dates, which is the only time a total means anything — so
 * the control had one useful state and took up the width of two buttons on a
 * phone to offer it.
 *
 * `activeCategory` is the committed slug ('' means "all"), so clicking the
 * active tab clears it rather than being a dead end.
 */
export default function CategoryStrip({
  categories = [],
  activeCategory = '',
  onCategoryChange,
  onOpenFilters,
  activeFilterCount = 0,
}) {
  const tabs = [{ id: '', label: 'All stays', icon: 'Sparkle' }, ...categories];

  return (
    <div className="category-strip">
      {/* Filters sits before the tabs: it applies to the whole result set,
          while the tabs are one more filter within it. */}
      <div className="category-strip-filters">
        <motion.button
          className={`filters-btn${activeFilterCount > 0 ? ' active' : ''}`}
          onClick={onOpenFilters}
          aria-label={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          whileTap={{ transform: 'scale(0.96)' }}
          transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 6h6M14 6h6M4 12h2M10 12h10M4 18h12M20 18h0" />
            <circle cx="12" cy="6" r="2" />
            <circle cx="8" cy="12" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
          Filters
          {activeFilterCount > 0 && <span className="filters-badge">{activeFilterCount}</span>}
        </motion.button>
      </div>

      <div className="category-strip-tabs" role="tablist" aria-label="Stay categories">
        {tabs.map((c) => {
          const I = Icon[c.icon] || Icon.Cabin;
          const active = activeCategory === c.id;
          return (
            <button
              key={c.id || 'all'}
              role="tab"
              onClick={() => onCategoryChange(active && c.id ? '' : c.id)}
              className={`category-tab${active ? ' active' : ''}`}
              aria-selected={active}
            >
              <I size={22} />
              <span>{c.label}</span>
              {active && (
                // Slides between tabs rather than cutting. Same element via
                // layoutId, so the underline travels the distance it should.
                <motion.span
                  layoutId="category-underline"
                  className="category-tab-underline"
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
