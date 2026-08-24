import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Landing from './pages/Landing.jsx';
import PropertyDetail from './pages/PropertyDetail.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Experiences from './pages/Experiences.jsx';
import QualityChecks from './pages/QualityChecks.jsx';
import Trips from './pages/Trips.jsx';
import Wishlist from './pages/Wishlist.jsx';
import Account from './pages/Account.jsx';
import BottomTabBar from './components/BottomTabBar.jsx';

// Sign-in and sign-up are focused, single-purpose screens; a nav bar there
// invites you to abandon the form you just started.
const NO_TAB_BAR = ['/login', '/signup'];

export default function App() {
  const { pathname } = useLocation();
  const showTabBar = !NO_TAB_BAR.some((p) => pathname.startsWith(p));

  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/property/:id" element={<PropertyDetail />} />
        <Route path="/experiences" element={<Experiences />} />
        <Route path="/quality-checks" element={<QualityChecks />} />
        <Route path="/trips" element={<Trips />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/account" element={<Account />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Rendered once here rather than inside each page. It was imported by
          four pages individually and simply absent from the rest, so the
          property detail page had no bottom navigation at all on a phone. */}
      {showTabBar && <BottomTabBar />}
    </>
  );
}
