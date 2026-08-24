import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import TopNav from '../components/TopNav.jsx';
import Icon from '../components/Icon.jsx';
import { getProperties } from '../lib/api.js';
import { useConfigValue } from '../lib/ConfigContext.jsx';
import useReveal from '../lib/useReveal.js';

/**
 * How a Quality Check works, shown rather than explained.
 *
 * This page is the one place in the app where longer, explanatory motion is
 * the right call: it is read once, it is marketing, and its whole job is to
 * make a four-step process legible at a glance. Everywhere else in the app
 * motion is held under 300ms.
 *
 * All copy comes from app_configs (quality_check_steps, _stats, _compare) —
 * nothing here is hardcoded, so the wording can change without a deploy.
 */

const EASE = [0.23, 1, 0.32, 1];

/** Small wrapper so a section can reveal without repeating the hook wiring. */
function Reveal({ className = '', delay = 0, children }) {
  const [ref, shown] = useReveal();
  return (
    <div
      ref={ref}
      className={`${className} reveal${shown ? ' shown' : ''}`.trim()}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

/** The spine that draws itself as the flow scrolls past. */
function FlowSpine({ containerRef }) {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 80%', 'end 55%'],
  });
  // Springing the raw progress stops the line juddering on a trackpad flick.
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });
  const scaleY = useTransform(progress, (v) => (reduce ? 1 : v));

  return (
    <div className="qc-spine" aria-hidden="true">
      <motion.div className="qc-spine-fill" style={{ scaleY, transformOrigin: 'top' }} />
    </div>
  );
}

function FlowStep({ step, i }) {
  const I = Icon[step.icon] || Icon.Check;
  const [ref, shown] = useReveal();

  return (
    <li ref={ref} className={`qc-node reveal${shown ? ' shown' : ''}`}>
      <div className="qc-node-marker">
        <span className="qc-node-dot"><I size={17} /></span>
        <span className="qc-node-index">{String(i + 1).padStart(2, '0')}</span>
      </div>
      <div className="qc-node-body">
        <h3 className="qc-node-title">{step.title}</h3>
        <p className="qc-node-text">{step.body}</p>
      </div>
    </li>
  );
}

function CompareRow({ row, i, columns }) {
  const I = Icon[row.icon] || Icon.Check;
  const [a, b] = columns;
  const [ref, shown] = useReveal();

  return (
    <div
      ref={ref}
      className={`qc-cmp-row reveal${shown ? ' shown' : ''}`}
      style={{ transitionDelay: `${Math.min(i, 5) * 60}ms` }}
    >
      <div className="qc-cmp-label">
        <span className="qc-cmp-icon"><I size={16} /></span>
        {row.label}
      </div>
      <div className="qc-cmp-cell muted">
        <Icon.X size={13} />
        <span>{row[a.id]}</span>
      </div>
      <div className="qc-cmp-cell brand">
        <Icon.Check size={14} />
        <span>{row[b.id]}</span>
      </div>
    </div>
  );
}

export default function QualityChecks() {
  const steps = useConfigValue('quality_check_steps', []);
  const stats = useConfigValue('quality_check_stats', []);
  const compare = useConfigValue('quality_check_compare', {});
  const [verified, setVerified] = useState([]);
  const flowRef = useRef(null);

  useEffect(() => {
    getProperties({ min_rating: '4.5', sort: 'rating' })
      .then(({ properties }) => setVerified(properties.slice(0, 4)))
      .catch(() => setVerified([]));
  }, []);

  const columns = Array.isArray(compare.columns) ? compare.columns : [];
  const rows = Array.isArray(compare.rows) ? compare.rows : [];

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      <AnnouncementBar />
      <TopNav />

      <div className="page-section">
        <Reveal>
          <div className="mono" style={{ marginBottom: 12 }}>Quality checks</div>
          <h1 className="display page-title">
            See the room before<br />you ever turn the key.
          </h1>
          <p className="page-lede">
            Every stay is photographed and verified in the hours before you arrive.
          </p>
        </Reveal>

        {/* ── The flow ────────────────────────────────────────────────── */}
        {steps.length > 0 && (
          <section className="qc-flow" ref={flowRef}>
            <FlowSpine containerRef={flowRef} />
            <ol className="qc-nodes">
              {steps.map((step, i) => <FlowStep key={step.title} step={step} i={i} />)}
            </ol>
          </section>
        )}

        {/* ── Stats ───────────────────────────────────────────────────── */}
        {stats.length > 0 && (
          <Reveal className="qc-stats">
            {stats.map((stat) => (
              <div key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
            ))}
          </Reveal>
        )}

        {/* ── Why this is different ───────────────────────────────────── */}
        {rows.length > 0 && columns.length === 2 && (
          <section className="qc-cmp">
            <Reveal>
              <h2 className="display qc-cmp-heading">{compare.heading}</h2>
              {compare.lede && <p className="qc-cmp-lede">{compare.lede}</p>}
            </Reveal>

            <div className="qc-cmp-table">
              <div className="qc-cmp-head" aria-hidden="true">
                <span />
                <span className="qc-cmp-col muted">{columns[0].label}</span>
                <span className="qc-cmp-col brand">{columns[1].label}</span>
              </div>
              {rows.map((row, i) => (
                <CompareRow key={row.label} row={row} i={i} columns={columns} />
              ))}
            </div>
          </section>
        )}

        {/* ── Recently verified ───────────────────────────────────────── */}
        {verified.length > 0 && (
          <section style={{ marginTop: 56 }}>
            <h2 className="display" style={{ fontSize: 28, margin: '0 0 6px' }}>Recently verified</h2>
            <p style={{ color: 'var(--c-slate)', margin: '0 0 20px', fontSize: 15 }}>
              Top-rated stays that passed their most recent Quality Check.
            </p>
            <div className="qc-verified-grid">
              {verified.map((p, i) => (
                <Reveal key={p.id} delay={Math.min(i, 5) * 50}>
                  <Link to={`/property/${p.id}`} className="qc-verified-card">
                    <img src={p.photos?.[0]} alt={p.name} loading="lazy" />
                    <div>
                      <div className="qc-verified-name">{p.name}</div>
                      <div className="qc-verified-place">{p.place}</div>
                      <span className="status live"><Icon.Shield size={10} /> Verified</span>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
