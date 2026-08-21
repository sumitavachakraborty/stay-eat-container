import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useRegion } from '../lib/RegionContext.jsx';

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

export default function PropertyCard({ p, idx = 0, showTotal = true, searchQuery = {} }) {
  const photos = Array.isArray(p.photos) && p.photos.length > 0 ? p.photos : [PLACEHOLDER];
  const [imgIdx, setImgIdx] = useState(0);
  const [hover, setHover] = useState(false);
  const [liked, setLiked] = useState(p.favorite ?? false);
  const navigate = useNavigate();
  const { format } = useRegion();

  const rating = Number(p.rating) || 0;
  const nights = nightsBetween(searchQuery.check_in, searchQuery.check_out);
  const nightly = Number(p.price) || 0;

  function openDetail() {
    const sp = new URLSearchParams();
    if (searchQuery.check_in) sp.set('check_in', searchQuery.check_in);
    if (searchQuery.check_out) sp.set('check_out', searchQuery.check_out);
    if (searchQuery.guests) sp.set('guests', searchQuery.guests);
    const qs = sp.toString();
    navigate(`/property/${p.id}${qs ? `?${qs}` : ''}`);
  }

  return (
    <div
      style={{ animation: `fade-up .6s cubic-bezier(.2,.7,.3,1) ${Math.min(idx, 12) * 0.05}s both` }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="media-card" style={{ aspectRatio: '1/1', cursor: 'pointer' }} onClick={openDetail}>
        <img
          src={photos[imgIdx]}
          alt={p.name || p.place}
          onError={(e) => { e.currentTarget.src = PLACEHOLDER; }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transition: 'transform .6s',
            transform: hover ? 'scale(1.04)' : 'none',
            display: 'block',
          }}
          loading="lazy"
        />

        {p.badge && <div className="card-badge">{p.badge}</div>}

        <button
          onClick={(e) => { e.stopPropagation(); setLiked((v) => !v); }}
          className="card-heart"
          aria-label={liked ? 'Remove from favourites' : 'Add to favourites'}
          aria-pressed={liked}
        >
          <Icon.Heart size={22} fill={liked ? '#ff7759' : 'rgba(0,0,0,.35)'} stroke="#fff" strokeW={1.8} />
        </button>

        {photos.length > 1 && (
          <div className="card-dots">
            {photos.map((_, i) => (
              <button
                key={i}
                onClick={(e) => { e.stopPropagation(); setImgIdx(i); }}
                className={`card-dot${i === imgIdx ? ' active' : ''}`}
                aria-label={`Photo ${i + 1}`}
              />
            ))}
          </div>
        )}

        {hover && photos.length > 1 && (
          <>
            {imgIdx > 0 && (
              <button
                onClick={(e) => { e.stopPropagation(); setImgIdx((v) => v - 1); }}
                className="card-arrow left"
                aria-label="Previous photo"
              >
                <Icon.ChevronLeft size={14} />
              </button>
            )}
            {imgIdx < photos.length - 1 && (
              <button
                onClick={(e) => { e.stopPropagation(); setImgIdx((v) => v + 1); }}
                className="card-arrow right"
                aria-label="Next photo"
              >
                <Icon.ChevronRight size={14} />
              </button>
            )}
          </>
        )}
      </div>

      <div onClick={openDetail} style={{ paddingTop: 12, cursor: 'pointer' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--c-near-black)' }}>{p.place}</div>
          {rating > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14, flexShrink: 0 }}>
              <Icon.Star size={12} />
              {rating.toFixed(rating === 5 ? 1 : 2)}
            </div>
          )}
        </div>
        {p.distance_km !== null && p.distance_km !== undefined ? (
          <div style={{ color: 'var(--c-coral)', fontSize: 13.5, marginTop: 3, fontWeight: 500 }}>
            {p.distance_km < 1 ? 'Less than 1 km away' : `${Math.round(p.distance_km)} km away`}
          </div>
        ) : (
          p.sub && <div style={{ color: 'var(--c-slate)', fontSize: 14, marginTop: 2 }}>{p.sub}</div>
        )}
        {p.dates && <div style={{ color: 'var(--c-slate)', fontSize: 14 }}>{p.dates}</div>}
        <div style={{ marginTop: 6, fontSize: 14, color: 'var(--c-ink)' }}>
          {nights && showTotal ? (
            <>
              <span style={{ fontWeight: 600 }}>{format(nightly * nights, p.currency)}</span> total ·{' '}
              <span style={{ color: 'var(--c-slate)' }}>{nights} nights</span>
            </>
          ) : (
            <>
              <span style={{ fontWeight: 600 }}>{format(nightly, p.currency)}</span> night
            </>
          )}
        </div>
      </div>
    </div>
  );
}
