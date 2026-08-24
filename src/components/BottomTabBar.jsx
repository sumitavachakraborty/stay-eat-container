import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import Icon from './Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useWishlist } from '../lib/useWishlist.js';

/**
 * Mobile bottom navigation.
 *
 * Rendered once by App, not per page — it used to be imported into four
 * pages individually and was simply missing from the rest, so the property
 * detail page had no way back out on a phone.
 *
 * The centre slot used to be a decorative logo button that went to Home,
 * duplicating the Home tab. It is Wishlist now: five real destinations.
 *
 * Motion: tab presses get scale feedback only. The active underline uses a
 * shared layoutId so it slides between tabs instead of cutting — the tabs
 * are pressed often, so this is the one place motion earns its keep, and it
 * stays at 200ms.
 */
export default function BottomTabBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isSignedIn } = useAuth();
  const { count } = useWishlist();

  const at = (path) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path));

  const tabs = [
    { to: '/', label: 'Home', icon: Icon.Home },
    { to: '/experiences', label: 'Experiences', icon: Icon.Sparkle },
    { to: '/wishlist', label: 'Wishlist', icon: Icon.Heart, badge: count },
    { to: '/trips', label: 'Trips', icon: Icon.Calendar },
    {
      to: isSignedIn ? '/account' : '/login',
      label: isSignedIn ? 'Account' : 'Log in',
      icon: Icon.User,
      // /account is not a route; the account menu lives in the top nav, so
      // signed-in users go to their trips instead of a dead end.
      resolve: () => (isSignedIn ? '/trips' : '/login'),
    },
  ];

  return (
    <nav className="bottom-tab-bar" aria-label="Main">
      {tabs.map((t) => {
        const target = t.resolve ? t.resolve() : t.to;
        const active = at(target);
        const I = t.icon;
        return (
          <motion.button
            key={t.label}
            type="button"
            className={`tab-btn${active ? ' active' : ''}`}
            onClick={() => navigate(target)}
            aria-current={active ? 'page' : undefined}
            aria-label={t.label}
            whileTap={{ transform: 'scale(0.92)' }}
            transition={{ duration: 0.13, ease: [0.23, 1, 0.32, 1] }}
          >
            <span className="tab-btn-icon">
              <I size={21} />
              {t.badge > 0 && <span className="tab-btn-badge">{t.badge > 9 ? '9+' : t.badge}</span>}
            </span>
            <span className="tab-btn-label">{t.label}</span>
            {active && (
              <motion.span
                layoutId="tab-underline"
                className="tab-btn-underline"
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              />
            )}
          </motion.button>
        );
      })}
    </nav>
  );
}
