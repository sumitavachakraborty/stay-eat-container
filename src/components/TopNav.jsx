import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Logo from './Logo.jsx';
import Icon from './Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useRegion } from '../lib/RegionContext.jsx';
import { useConfigValue } from '../lib/ConfigContext.jsx';

// Closes a popover when you click outside it or press Escape.
function useDismissable(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onPointer(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  return ref;
}

export default function TopNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isSignedIn, logout } = useAuth();
  const { currency, setCurrency, language, setLanguage, currencies, languages } = useRegion();
  const navLinks = useConfigValue('traveller_nav', []);

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);

  const userMenuRef = useDismissable(userMenuOpen, () => setUserMenuOpen(false));
  const regionRef = useDismissable(regionOpen, () => setRegionOpen(false));

  const isActive = (to) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to));

  function go(to) {
    setUserMenuOpen(false);
    navigate(to);
  }

  function handleHostToggle() {
    window.location.href = import.meta.env.VITE_HOST_APP_URL || 'http://localhost:3002';
  }

  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <header className="topnav">
      {/* Logo */}
      <button onClick={() => navigate('/')} className="topnav-logo-btn" aria-label="Go to home">
        <Logo />
      </button>

      {/* Center nav links */}
      <nav className="topnav-center-links" aria-label="Primary">
        {navLinks.map((link) => (
          <button
            key={link.to}
            onClick={() => navigate(link.to)}
            className={`topnav-link${isActive(link.to) ? ' active' : ''}`}
            aria-current={isActive(link.to) ? 'page' : undefined}
          >
            {link.label}
          </button>
        ))}
      </nav>

      {/* Right cluster */}
      <div className="topnav-right">
        {/* Traveller / Host segmented toggle */}
        <div className="mode-toggle" role="group" aria-label="Switch between Traveller and Host view">
          <button className="mode-toggle-btn active" aria-pressed="true">Traveller</button>
          <button className="mode-toggle-btn" onClick={handleHostToggle} aria-pressed="false">Host</button>
        </div>

        {/* Region / currency menu */}
        <div ref={regionRef} className="topnav-popover-anchor topnav-desktop-only">
          <button
            className="topnav-icon-btn"
            onClick={() => { setRegionOpen((v) => !v); setUserMenuOpen(false); }}
            aria-label="Language and currency"
            aria-expanded={regionOpen}
            title={language && currency ? `${language.label} · ${currency.code}` : 'Language and currency'}
          >
            <Icon.Globe />
            {currency && <span className="topnav-currency-code">{currency.code}</span>}
          </button>

          {regionOpen && (
            <div className="popover" role="dialog" aria-label="Language and currency">
              <div className="popover-section">
                <div className="mono popover-heading">Currency</div>
                <div className="popover-grid">
                  {currencies.map((c) => (
                    <button
                      key={c.code}
                      onClick={() => setCurrency(c)}
                      className={`popover-choice${c.code === currency?.code ? ' active' : ''}`}
                    >
                      <span style={{ fontWeight: 600 }}>{c.symbol} {c.code}</span>
                      <span className="popover-choice-sub">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-section">
                <div className="mono popover-heading">Language</div>
                <div className="popover-grid">
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      onClick={() => setLanguage(l)}
                      className={`popover-choice${l.code === language?.code ? ' active' : ''}`}
                    >
                      <span style={{ fontWeight: 600 }}>{l.label}</span>
                      <span className="popover-choice-sub">{l.region}</span>
                    </button>
                  ))}
                </div>
              </div>

              <p className="popover-note">
                Prices across the site are shown in {currency?.code}.
              </p>
            </div>
          )}
        </div>

        {/* Single account menu — one avatar, on every breakpoint */}
        <div ref={userMenuRef} className="topnav-popover-anchor">
          <button
            className="topnav-account-btn"
            onClick={() => { setUserMenuOpen((v) => !v); setRegionOpen(false); }}
            aria-expanded={userMenuOpen}
            aria-haspopup="menu"
            aria-label={isSignedIn ? `Account menu for ${user.name}` : 'Sign in or create an account'}
          >
            <Icon.Menu />
            <span className={`topnav-avatar${isSignedIn ? ' signed-in' : ''}`}>
              {isSignedIn ? initial : <Icon.User size={15} />}
            </span>
          </button>

          {userMenuOpen && (
            <div className="popover popover-menu" role="menu">
              {isSignedIn ? (
                <>
                  <div className="popover-identity">
                    <div className="popover-identity-name">{user.name}</div>
                    <div className="popover-identity-email">{user.email}</div>
                    <span className="status live" style={{ marginTop: 8 }}>{user.role}</span>
                  </div>
                  <button role="menuitem" className="popover-item" onClick={() => go('/trips')}>My trips</button>
                  <button role="menuitem" className="popover-item" onClick={() => go('/')}>Browse stays</button>
                  <button role="menuitem" className="popover-item" onClick={() => go('/quality-checks')}>Quality checks</button>
                  <div className="popover-rule" />
                  {user.role === 'host' && (
                    <button role="menuitem" className="popover-item" onClick={handleHostToggle}>
                      Switch to hosting
                    </button>
                  )}
                  <button
                    role="menuitem"
                    className="popover-item danger"
                    onClick={() => { logout(); setUserMenuOpen(false); navigate('/'); }}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <button role="menuitem" className="popover-item strong" onClick={() => go('/signup')}>Sign up</button>
                  <button role="menuitem" className="popover-item" onClick={() => go('/login')}>Log in</button>
                  <div className="popover-rule" />
                  <button role="menuitem" className="popover-item" onClick={() => go('/experiences')}>Experiences</button>
                  <button role="menuitem" className="popover-item" onClick={() => go('/quality-checks')}>Quality checks</button>
                  <button role="menuitem" className="popover-item" onClick={handleHostToggle}>Host your home</button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
