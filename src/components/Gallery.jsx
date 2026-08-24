import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Icon from './Icon.jsx';

/**
 * Stay photos.
 *
 * One DOM for both layouts: a five-cell mosaic on desktop, a full-width
 * snap carousel on phones (see .detail-gallery in responsive.css). Cells
 * past the fifth are hidden by CSS on desktop rather than sliced out in JS,
 * so the carousel still gets every photo on a phone — it previously showed
 * only the first five, and only ever the first one at that.
 *
 * Snapping is native scroll, not a transform. That is what makes it carry
 * the finger with momentum and stay smooth while the remaining images are
 * still decoding; a JS-driven track drops frames exactly then.
 */
export default function Gallery({ photos = [], name = '', placeholder }) {
  const trackRef = useRef(null);
  const [idx, setIdx] = useState(0);
  const reduce = useReducedMotion();
  const count = photos.length;

  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    setIdx(Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))));
  }, [count]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  function go(next) {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.min(count - 1, Math.max(0, next));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  }

  return (
    <div className="detail-gallery-wrap">
      <div
        className="detail-gallery"
        ref={trackRef}
        // Arrow keys work once the strip has focus, which is the only way to
        // page it without a pointer or a touchscreen.
        tabIndex={count > 1 ? 0 : -1}
        role={count > 1 ? 'group' : undefined}
        aria-label={count > 1 ? `${name} photos` : undefined}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
        }}
      >
        {photos.map((src, i) => (
          <div key={i} className={`detail-gallery-cell cell-${i}`}>
            <img
              src={src}
              alt={i === 0 ? name : ''}
              onError={(e) => { if (placeholder) e.currentTarget.src = placeholder; }}
              loading={i === 0 ? 'eager' : 'lazy'}
              draggable="false"
            />
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          {/* Mobile-only: shown by CSS at the carousel breakpoint. A counter
              beats dots past a handful of photos — eight dots is noise. */}
          <div className="gallery-counter" aria-live="polite">
            {idx + 1} / {count}
          </div>

          <button
            type="button"
            className="gallery-arrow left"
            onClick={() => go(idx - 1)}
            disabled={idx === 0}
            aria-label="Previous photo"
          >
            <Icon.ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="gallery-arrow right"
            onClick={() => go(idx + 1)}
            disabled={idx === count - 1}
            aria-label="Next photo"
          >
            <Icon.ChevronRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}
