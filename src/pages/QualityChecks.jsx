import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import BottomTabBar from '../components/BottomTabBar.jsx';
import Icon from '../components/Icon.jsx';
import { getProperties } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';


export default function QualityChecks() {
  const steps = useConfigValue('quality_check_steps', []);
  const stats = useConfigValue('quality_check_stats', []);
  const [verified, setVerified] = useState([]);

  useEffect(() => {
    getProperties({ min_rating: '4.5', sort: 'rating' })
      .then(({ properties }) => setVerified(properties.slice(0, 4)))
      .catch(() => setVerified([]));
  }, []);

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <div className="mono" style={{ marginBottom: 12 }}>Quality checks</div>
        <h1 className="display page-title">
          See the room before<br />you ever turn the key.
        </h1>
        <p className="page-lede">
          Every stay on stay and eat is photographed and verified in the hours before you arrive.
          No stock photography, no three-year-old listing shots.
        </p>

        <div className="qc-steps">
          {steps.map((step, i) => {
            const I = Icon[step.icon] || Icon.Check;
            return (
              <div key={step.title} className="qc-step" style={{ animation: `fade-up .6s ease ${i * 0.07}s both` }}>
                <div className="qc-step-index">0{i + 1}</div>
                <div className="qc-step-icon"><I size={20} /></div>
                <h2>{step.title}</h2>
                <p>{step.body}</p>
              </div>
            );
          })}
        </div>

        <div className="qc-stats">
          {stats.map((stat) => (
            <div key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
          ))}
        </div>

        {verified.length > 0 && (
          <section style={{ marginTop: 56 }}>
            <h2 className="display" style={{ fontSize: 28, margin: '0 0 6px' }}>Recently verified</h2>
            <p style={{ color: 'var(--c-slate)', margin: '0 0 20px', fontSize: 15 }}>
              Top-rated stays that passed their most recent Quality Check.
            </p>
            <div className="qc-verified-grid">
              {verified.map((p) => (
                <Link key={p.id} to={`/property/${p.id}`} className="qc-verified-card">
                  <img src={p.photos?.[0]} alt={p.name} loading="lazy" />
                  <div>
                    <div className="qc-verified-name">{p.name}</div>
                    <div className="qc-verified-place">{p.place}</div>
                    <span className="status live"><Icon.Shield size={10} /> Verified</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      <BottomTabBar />
    </div>
  );
}
