import { useEffect, useState } from 'react';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import BottomTabBar from '../components/BottomTabBar.jsx';
import Banner from '../components/Banner.jsx';
import Icon from '../components/Icon.jsx';
import { getExperiences } from '../lib/api.js';
import { useRegion } from '../lib/RegionContext.jsx';

export default function Experiences() {
  const [experiences, setExperiences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [booked, setBooked] = useState(null);
  const { format } = useRegion();

  useEffect(() => {
    getExperiences()
      .then(setExperiences)
      .catch((err) => setLoadError(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <div className="mono" style={{ marginBottom: 12 }}>Experiences</div>
        <h1 className="display page-title">
          Eat, make and wander<br />with the people who live there.
        </h1>
        <p className="page-lede">
          Every experience is hosted by someone local and capped at a small group. Book one alongside
          your stay, or on its own.
        </p>

        {loadError && (
          <Banner tone="error" title="We can't load experiences right now">
            {loadError.message}
          </Banner>
        )}

        {booked && (
          <Banner tone="success" title="Saved to your plans" onDismiss={() => setBooked(null)}>
            {booked} is held for 24 hours — confirm it from My trips once your stay dates are set.
          </Banner>
        )}

        {loading ? (
          <div className="experience-grid">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="card-skeleton" />)}
          </div>
        ) : (
          <div className="experience-grid">
            {experiences.map((e, i) => (
              <article
                key={e.id}
                className="experience-card"
                style={{ animation: `fade-up .6s cubic-bezier(.2,.7,.3,1) ${i * 0.06}s both` }}
              >
                <div className="experience-media">
                  <img src={e.img} alt={e.name} loading="lazy" />
                  <span className="experience-price">{format(e.price)} / person</span>
                </div>
                <div className="experience-body">
                  <h2>{e.name}</h2>
                  <div className="experience-meta">
                    <span>{e.place}</span>
                    <span className="dot-sep">·</span>
                    <span>Hosted by {e.host}</span>
                  </div>
                  <button className="pill-outline experience-cta" onClick={() => setBooked(e.name)}>
                    Add to my plans <Icon.ArrowRight size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <BottomTabBar />
    </div>
  );
}
