import { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import Banner from './Banner.jsx';
import { getReviews, createReview, ApiError } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { useConfigValue } from '../lib/ConfigContext.jsx';



const monthYear = (iso) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : '';

function Stars({ value, size = 12 }) {
  return (
    <span className="review-stars" aria-label={`${value} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} style={{ opacity: i < value ? 1 : 0.22 }}>
          <Icon.Star size={size} />
        </span>
      ))}
    </span>
  );
}

/** Row of 1–5 star buttons for the write-a-review form. */
function StarPicker({ label, value, onChange }) {
  return (
    <div className="star-picker">
      <span>{label}</span>
      <span className="star-picker-buttons">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${label}: ${n} of 5`}
            aria-pressed={value === n}
            className={`star-btn${value >= n ? ' on' : ''}`}
          >
            <Icon.Star size={16} />
          </button>
        ))}
      </span>
    </div>
  );
}

/**
 * A rating the stay holds on another platform, shown as exactly that: the
 * figure, where it is from, what guests there keep saying, and a link out to
 * read the reviews in full. It never mixes into the Stay&Eat numbers below.
 */
function ExternalRating({ data }) {
  const asOf = data.as_of
    ? new Date(`${data.as_of}T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : '';

  return (
    <div className="external-rating">
      <div className="external-rating-head">
        <div className="external-rating-score">
          <Icon.Star size={20} /> {Number(data.rating).toFixed(1)}
        </div>
        <div className="external-rating-meta">
          <strong>{data.count} reviews on {data.label}</strong>
          {asOf && <span>as of {asOf}</span>}
        </div>
        {data.url && (
          <a className="pill-outline" href={data.url} target="_blank" rel="noopener noreferrer">
            Read them on {data.label} <Icon.ArrowRight size={13} />
          </a>
        )}
      </div>

      {data.highlights?.length > 0 && (
        <>
          <div className="mono external-rating-label">What guests say there</div>
          <ul className="external-rating-points">
            {data.highlights.map((point) => (
              <li key={point}><Icon.Check size={15} /> <span>{point}</span></li>
            ))}
          </ul>
        </>
      )}

      {data.quote?.text && (
        <blockquote className="external-rating-quote">
          “{data.quote.text}”
          {data.quote.attribution && <cite>{data.quote.attribution}</cite>}
        </blockquote>
      )}
    </div>
  );
}

export default function ReviewSection({ property, initialSummary, initialReviews, hostName, external }) {
  const { isSignedIn } = useAuth();

  // [{ key, field, label }] for the six sub-scores, defined in app_configs.
  const reviewCategories = useConfigValue('review_categories', []);
  const labelFor = (key) => reviewCategories.find((c) => c.key === key)?.label || key;

  const [summary, setSummary] = useState(initialSummary || {});
  const [reviews, setReviews] = useState(initialReviews || []);
  const [expanded, setExpanded] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);

  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState({ rating: 0, body: '' });
  const [banner, setBanner] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSummary(initialSummary || {});
    setReviews(initialReviews || []);
  }, [initialSummary, initialReviews]);

  const count = summary.count ?? reviews.length;
  const average = summary.average;
  const breakdown = summary.breakdown || {};
  const distribution = summary.distribution || {};
  const maxBar = Math.max(1, ...Object.values(distribution));

  async function loadAll() {
    setLoadingAll(true);
    try {
      const data = await getReviews(property.id, { items: 50 });
      setReviews(data.reviews);
      setSummary(data.summary);
      setExpanded(true);
    } catch {
      setBanner({ tone: 'error', title: "Couldn't load the rest of the reviews" });
    } finally {
      setLoadingAll(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBanner(null);

    if (!draft.rating) {
      setBanner({ tone: 'warning', title: 'Give the stay an overall rating first' });
      return;
    }
    if (draft.body.trim().length < 10) {
      setBanner({ tone: 'warning', title: 'Write a little more', text: 'At least a sentence, so it helps the next guest.' });
      return;
    }

    setSubmitting(true);
    try {
      const data = await createReview(property.id, {
        rating: draft.rating,
        body: draft.body.trim(),
        ...Object.fromEntries(reviewCategories.map((c) => [c.field, draft[c.field]]).filter(([, v]) => v)),
      });
      setReviews((list) => [data.review, ...list]);
      setSummary(data.summary);
      setDraft({ rating: 0, body: '' });
      setWriting(false);
      setBanner({ tone: 'success', title: 'Thanks — your review is live' });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'no_completed_stay') {
        setBanner({
          tone: 'info',
          title: 'Only past guests can review',
          text: 'You can leave a review once you have finished a stay here.',
        });
        setWriting(false);
      } else {
        setBanner({ tone: 'error', title: "Couldn't post that", text: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="detail-section" id="reviews">
      <div className="review-head">
        <h2>
          {count > 0 ? (
            <>
              <Icon.Star size={17} /> {average?.toFixed(2)} · {count} review{count === 1 ? '' : 's'}
            </>
          ) : external?.rating > 0 ? (
            'Guest reviews'
          ) : (
            'No reviews yet'
          )}
        </h2>
        {isSignedIn && !writing && (
          <button className="pill-outline" onClick={() => setWriting(true)}>Write a review</button>
        )}
      </div>

      {banner && (
        <Banner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </Banner>
      )}

      {external?.rating > 0 && <ExternalRating data={external} />}
      {external?.rating > 0 && count === 0 && (
        <p className="external-rating-note">
          No reviews on Stay&amp;Eat yet. They appear here once the first guests have stayed.
        </p>
      )}

      {/* Write form */}
      {writing && (
        <form className="review-form" onSubmit={submit}>
          <StarPicker
            label="Overall"
            value={draft.rating}
            onChange={(n) => setDraft((d) => ({ ...d, rating: n }))}
          />
          <div className="review-form-grid">
            {reviewCategories.map((c) => (
              <StarPicker
                key={c.field}
                label={c.label}
                value={draft[c.field] || 0}
                onChange={(n) => setDraft((d) => ({ ...d, [c.field]: n }))}
              />
            ))}
          </div>
          <textarea
            className="detail-textarea"
            rows={4}
            value={draft.body}
            onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
            placeholder="What should the next guest know?"
          />
          <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Posting…' : 'Post review'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => { setWriting(false); setBanner(null); }}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {count > 0 && (
        <>
          {/* Category averages + star distribution */}
          <div className="review-summary">
            <div className="review-breakdown">
              {Object.entries(breakdown).map(([key, value]) => (
                <div key={key} className="breakdown-row">
                  <span className="breakdown-label">{labelFor(key)}</span>
                  <span className="breakdown-track">
                    <span className="breakdown-fill" style={{ width: `${(value / 5) * 100}%` }} />
                  </span>
                  <span className="breakdown-value">{value.toFixed(1)}</span>
                </div>
              ))}
            </div>

            <div className="review-distribution">
              {[5, 4, 3, 2, 1].map((star) => (
                <div key={star} className="distribution-row">
                  <span className="distribution-star">{star}<Icon.Star size={10} /></span>
                  <span className="breakdown-track">
                    <span
                      className="breakdown-fill alt"
                      style={{ width: `${((distribution[star] || 0) / maxBar) * 100}%` }}
                    />
                  </span>
                  <span className="breakdown-value">{distribution[star] || 0}</span>
                </div>
              ))}
            </div>
          </div>

          {/* The reviews themselves */}
          <div className="review-list">
            {reviews.map((r) => (
              <article key={r.id} className="review-card">
                <header className="review-card-head">
                  <span className="review-avatar">{r.author_initial || r.author?.charAt(0)}</span>
                  <span>
                    <span className="review-author-name">{r.author}</span>
                    <span className="review-date">
                      {monthYear(r.stayed_on || r.created_at)}
                    </span>
                  </span>
                  <Stars value={r.rating} />
                </header>

                <p>{r.body}</p>

                {r.categories && Object.keys(r.categories).length > 0 && (
                  <div className="review-chips">
                    {Object.entries(r.categories).map(([key, value]) => (
                      <span key={key} className="review-chip">
                        {labelFor(key)} {value}
                      </span>
                    ))}
                  </div>
                )}

                {r.host_reply && (
                  <div className="review-reply">
                    <div className="review-reply-head">
                      Response from {hostName || 'the host'}
                      {r.host_replied_at && <span> · {monthYear(r.host_replied_at)}</span>}
                    </div>
                    <p>{r.host_reply}</p>
                  </div>
                )}
              </article>
            ))}
          </div>

          {!expanded && count > reviews.length && (
            <button className="pill-outline" onClick={loadAll} disabled={loadingAll} style={{ marginTop: 18 }}>
              {loadingAll ? 'Loading…' : `Show all ${count} reviews`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
