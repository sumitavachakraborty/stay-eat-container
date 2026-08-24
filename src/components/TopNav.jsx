import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Logo from './Logo.jsx';
import Icon from './Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useConfigValue } from '../lib/ConfigContext.jsx';
import { useWishlist } from '../lib/useWishlist.js';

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

/**
 * The globe / currency / language control is gone on purpose.
 *
 * RegionProvider stays: it still resolves the display currency (the first
 * one configured in app_configs) and owns the `format` helper every price
 * on the site goes through. Only the picker UI was removed, so nothing
 * about price rendering changed.
 */
export default function TopNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isSignedIn, logout } = useAuth();
  const navLinks = useConfigValue('traveller_nav', []);
  const { count } = useWishlist();
  const reduce = useReducedMotion();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useDismissable(menuOpen, () => setMenuOpen(false));

  const isActive = (to) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to));

  function go(to) {
    setMenuOpen(false);
    navigate(to);
  }

  function handleHostToggle() {
    window.location.href = import.meta.env.VITE_HOST_APP_URL || 'http://localhost:3002';
  }

  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <header className="topnav">
      <button onClick={() => navigate('/')} className="topnav-logo-btn" aria-label="Go to home">
        <Logo />
      </button>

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

      <div className="topnav-right">
        <div className="mode-toggle" role="group" aria-label="Switch between Traveller and Host view">
          <button className="mode-toggle-btn active" aria-pressed="true">Traveller</button>
          <button className="mode-toggle-btn" onClick={handleHostToggle} aria-pressed="false">Host</button>
        </div>

        <div ref={menuRef} className="topnav-popover-anchor">
          <motion.button
            className="topnav-account-btn"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label={isSignedIn ? `Account menu for ${user.name}` : 'Account, wishlist and sign in'}
            whileTap={{ transform: 'scale(0.95)' }}
            transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
          >
            <Icon.Menu />
            <span className={`topnav-avatar${isSignedIn ? ' signed-in' : ''}`}>
              {isSignedIn ? initial : <Icon.User size={15} />}
            </span>
            {count > 0 && <span className="topnav-avatar-badge" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
          </motion.button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                className="popover popover-menu"
                role="menu"
                // Scales out of the button that opened it rather than its own
                // centre, so the menu reads as coming from the trigger.
                style={{ transformOrigin: 'top right' }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.96) translateY(-4px)' }}
                animate={{ opacity: 1, transform: 'scale(1) translateY(0px)' }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, transform: 'scale(0.97) translateY(-2px)' }}
                transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              >
                {isSignedIn ? (
                  <>
                    <div className="popover-identity">
                      <div className="popover-identity-name">{user.name}</div>
                      <div className="popover-identity-email">{user.email}</div>
                      <span className="status live" style={{ marginTop: 8 }}>{user.role}</span>
                    </div>
                    <button role="menuitem" className="popover-item" onClick={() => go('/account')}>Account</button>
                    <button role="menuitem" className="popover-item" onClick={() => go('/wishlist')}>
                      Wishlist
                      {count > 0 && <span className="popover-item-count">{count}</span>}
                    </button>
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
                      onClick={() => { logout(); setMenuOpen(false); navigate('/'); }}
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    {/* Wishlist works signed out — it lives on the device, so
                        gating it behind sign-in would lose a real list. */}
                    <button role="menuitem" className="popover-item" onClick={() => go('/wishlist')}>
                      Wishlist
                      {count > 0 && <span className="popover-item-count">{count}</span>}
                    </button>
                    <div className="popover-rule" />
                    <button role="menuitem" className="popover-item strong" onClick={() => go('/signup')}>Sign up</button>
                    <button role="menuitem" className="popover-item" onClick={() => go('/login')}>Log in</button>
                    <div className="popover-rule" />
                    <button role="menuitem" className="popover-item" onClick={() => go('/experiences')}>Experiences</button>
                    <button role="menuitem" className="popover-item" onClick={() => go('/quality-checks')}>Quality checks</button>
                    <button role="menuitem" className="popover-item" onClick={handleHostToggle}>Host your home</button>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
