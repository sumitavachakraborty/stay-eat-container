import { useNavigate, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useAuth } from '../lib/AuthContext.jsx';

export default function BottomTabBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isSignedIn } = useAuth();

  const at = (path) => (path === '/' ? location.pathname === '/' : location.pathname.startsWith(path));

  return (
    <nav className="bottom-tab-bar" aria-label="Main navigation">
      <button className={`tab-btn${at('/') ? ' active' : ''}`} onClick={() => navigate('/')} aria-label="Home">
        <Icon.Home size={22} />
        <span>Home</span>
      </button>

      <button
        className={`tab-btn${at('/experiences') ? ' active' : ''}`}
        onClick={() => navigate('/experiences')}
        aria-label="Experiences"
      >
        <Icon.Sparkle size={22} />
        <span>Experiences</span>
      </button>

      {/* Center logo button */}
      <button className="tab-btn-logo" onClick={() => navigate('/')} aria-label="stay and eat home">
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
          <path d="M16 4 4 14v15h9v-9h6v9h9V14z" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </button>

      <button
        className={`tab-btn${at('/trips') ? ' active' : ''}`}
        onClick={() => navigate('/trips')}
        aria-label="Trips"
      >
        <Icon.Calendar size={22} />
        <span>Trips</span>
      </button>

      <button
        className={`tab-btn${at('/login') || at('/signup') ? ' active' : ''}`}
        aria-label={isSignedIn ? 'Account' : 'Log in'}
        onClick={() => navigate(isSignedIn ? '/trips' : '/login')}
      >
        <Icon.User size={22} />
        <span>{isSignedIn ? 'Account' : 'Log in'}</span>
      </button>
    </nav>
  );
}
