import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import Icon from './Icon.jsx';
import { useRegion } from '../lib/RegionContext.jsx';
import { useWishlist } from '../lib/useWishlist.js';

const PLACEHOLDER =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="%23eeece7"/></svg>',
  );

function nightsBetween(a, b) {
  if (!a || !b) return null;
  const ms = new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`);
  const n = Math.round(ms / 86400000);
  return n > 0 ? n : null;
}

/**
 * A stay in the results grid.
 *
 * Photos are a scroll-snap track rather than a swapped `src`. Swapping the
 * src gave a hard cut and nothing to swipe on a phone; native snap scrolling
 * carries the finger with momentum for free and stays smooth while the page
 * is still loading images, which a JS-driven transform does not.
 *
 * Reveal-on-scroll fires once per card with a short stagger. It replaces a
 * blanket CSS `fade-up` that ran on mount for every card in the grid,
 * including the ones far below the fold.
 */
export default function PropertyCard({ p, idx = 0, searchQuery = {} }) {
  const photos = Array.isArray(p.photos) && p.photos.length > 0 ? p.photos : [PLACEHOLDER];
  const trackRef = useRef(null);
  const [imgIdx, setImgIdx] = useState(0);
  const [hover, setHover] = useState(false);
  const navigate = useNavigate();
  const { format } = useRegion();
  const { has, toggle } = useWishlist();
  const reduce = useReducedMotion();

  const liked = has(p.id);
  const rating = Number(p.rating) || 0;
  const nights = nightsBetween(searchQuery.check_in, searchQuery.check_out);
  const nightly = Number(p.price) || 0;

  // Derive the active dot from real scroll position, so a finger swipe and an
  // arrow press stay in agreement.
  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setImgIdx(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  function scrollTo(i) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({
      left: i * el.clientWidth,
      behavior: reduce ? 'auto' : 'smooth',
    });
  }

  function openDetail() {
    const sp = new URLSearchParams();
    if (searchQuery.check_in) sp.set('check_in', searchQuery.check_in);
    if (searchQuery.check_out) sp.set('check_out', searchQuery.check_out);
    if (searchQuery.guests) sp.set('guests', searchQuery.guests);
    const qs = sp.toString();
    navigate(`/property/${p.id}${qs ? `?${qs}` : ''}`);
  }

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, transform: 'translateY(16px)' }}
      whileInView={{ opacity: 1, transform: 'translateY(0px)' }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{
        duration: 0.38,
        ease: [0.23, 1, 0.32, 1],
        // Stagger only the first row or so. Beyond that the cards enter the
        // viewport one at a time anyway, and an index-based delay just makes
        // the content you scrolled to arrive late.
        delay: idx < 4 ? idx * 0.05 : 0,
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="card-media">
        <div className="card-track" ref={trackRef}>
          {photos.map((src, i) => (
            <div className="card-slide" key={i} onClick={openDetail}>
              <img
                src={src}
                alt={i === 0 ? (p.name || p.place) : ''}
                onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
                loading={i === 0 ? 'eager' : 'lazy'}
                draggable="false"
              />
            </div>
          ))}
        </div>

        {p.badge && <div className="card-badge">{p.badge}</div>}

        <motion.button
          onClick={(e) => { e.stopPropagation(); toggle(p.id); }}
          className="card-heart"
          aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={liked}
          whileTap={{ transform: 'scale(0.85)' }}
          transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
        >
          <motion.span
            // A saved stay is a rare, deliberate action, so it gets the
            // delight budget: one small overshoot on the way in only.
            key={liked ? 'on' : 'off'}
            initial={reduce ? false : { transform: 'scale(0.6)' }}
            animate={{ transform: 'scale(1)' }}
            transition={{ type: 'spring', duration: 0.4, bounce: 0.3 }}
            style={{ display: 'flex' }}
          >
            <Icon.Heart size={22} fill={liked ? '#ff7759' : 'rgba(0,0,0,.35)'} stroke="#fff" strokeW={1.8} />
          </motion.span>
        </motion.button>

        {photos.length > 1 && (
          <div className="card-dots">
            {photos.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); scrollTo(i); }}
                className={`card-dot${i === imgIdx ? ' active' : ''}`}
                aria-label={`Photo ${i + 1} of ${photos.length}`}
              />
            ))}
          </div>
        )}

        {hover && photos.length > 1 && (
          <>
            {imgIdx > 0 && (
              <button
                onClick={(e) => { e.stopPropagation(); scrollTo(imgIdx - 1); }}
                className="card-arrow left"
                aria-label="Previous photo"
              >
                <Icon.ChevronLeft size={14} />
              </button>
            )}
            {imgIdx < photos.length - 1 && (
              <button
                onClick={(e) => { e.stopPropagation(); scrollTo(imgIdx + 1); }}
                className="card-arrow right"
                aria-label="Next photo"
              >
                <Icon.ChevronRight size={14} />
              </button>
            )}
          </>
        )}
      </div>

      <div onClick={openDetail} className="card-body">
        <div className="card-title-row">
          <div className="card-place">{p.place}</div>
          {rating > 0 && (
            <div className="card-rating">
              <Icon.Star size={12} />
              {rating.toFixed(rating === 5 ? 1 : 2)}
            </div>
          )}
        </div>

        {p.distance_km !== null && p.distance_km !== undefined ? (
          <div className="card-distance">
            {p.distance_km < 1 ? 'Less than 1 km away' : `${Math.round(p.distance_km)} km away`}
          </div>
        ) : (
          p.sub && <div className="card-sub">{p.sub}</div>
        )}
        {p.dates && <div className="card-sub">{p.dates}</div>}

        <div className="card-price">
          {nights ? (
            <>
              <strong>{format(nightly * nights, p.currency)}</strong> total
              <span className="card-price-sub"> · {nights} nights</span>
            </>
          ) : (
            <>
              <strong>{format(nightly, p.currency)}</strong> night
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
