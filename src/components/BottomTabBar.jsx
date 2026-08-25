import { useNavigate, useLocation } from 'react-router-dom';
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
 * Deliberately contains no JS-driven motion. It previously used
 * `motion.button` with `whileTap` and a shared `layoutId` underline, which
 * put three compositing hazards in the one element that is always on screen:
 *
 *   - each tap wrote an inline `transform` onto a button, making every tab
 *     its own composited layer, and left it applied if the pointerup was
 *     lost to the navigation that the tap triggered
 *   - `layoutId` makes Motion measure and re-position the underline across a
 *     route change, exactly while the tree is remounting
 *   - the bar itself had `backdrop-filter` while `position: fixed`
 *
 * Together those are a known way for children of a fixed, backdrop-filtered
 * element to stop painting on mobile GPUs — reported here as the icons
 * disappearing after a tab is tapped. Press feedback is a CSS `:active`
 * transform now and the active marker is a CSS pseudo-element, so nothing
 * about whether this bar is visible depends on an animation frame.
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
    },
  ];

  return (
    <nav className="bottom-tab-bar" aria-label="Main">
      {tabs.map((t) => {
        const active = at(t.to);
        const I = t.icon;
        return (
          <button
            key={t.label}
            type="button"
            className={`tab-btn${active ? ' active' : ''}`}
            onClick={() => navigate(t.to)}
            aria-current={active ? 'page' : undefined}
            aria-label={t.label}
          >
            <span className="tab-btn-icon">
              <I size={21} />
              {t.badge > 0 && <span className="tab-btn-badge">{t.badge > 9 ? '9+' : t.badge}</span>}
            </span>
            <span className="tab-btn-label">{t.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
