import { Routes, Route, Navigate } from 'react-router-dom';
import Landing from './pages/Landing.jsx';
import PropertyDetail from './pages/PropertyDetail.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Experiences from './pages/Experiences.jsx';
import QualityChecks from './pages/QualityChecks.jsx';
import Trips from './pages/Trips.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/property/:id" element={<PropertyDetail />} />
      <Route path="/experiences" element={<Experiences />} />
      <Route path="/quality-checks" element={<QualityChecks />} />
      <Route path="/trips" element={<Trips />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
