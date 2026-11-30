import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useNavigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ImageCarousel from './ImageCarousel';
import { AuthProvider, useAuth } from './context/AuthContext';
import { getProperties } from './services/api';
import Register from './pages/Register';
import VerifyOTP from './pages/VerifyOTP';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import OwnerDashboard from './pages/OwnerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Properties from './pages/Properties';
import PropertyDetails from './pages/PropertyDetails';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/AdminRoute';
import PropertyCard from './components/PropertyCard';
import Footer from './components/Footer';
import './App.css';
import './styles/features.css';

const Navigation = () => {
  const { owner, logout } = useAuth();
  const navigate = useNavigate();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setShowLogoutModal(false);
    setIsMobileMenuOpen(false);
    navigate('/');
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);
  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);

  return (
    <>
      <header className="navbar">
        <div className="nav-container">
          <button className="mobile-menu-btn" onClick={toggleMobileMenu} aria-label="Open menu">
            <svg width="28" height="28" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Link to="/" className="nav-logo">
            <div className="nav-logo-icon">
              <img src="/logo.png" alt="Logo" className="nav-logo-img" />
            </div>
            <span>Urban Stay Hub</span>
          </Link>

          <div className={`mobile-overlay ${isMobileMenuOpen ? 'open' : ''}`} onClick={closeMobileMenu}></div>

          <nav className={`nav-menu ${isMobileMenuOpen ? 'open' : ''}`}>
            <div className="mobile-menu-header">
              <span className="mobile-menu-title">Menu</span>
              <button className="close-menu-btn" onClick={closeMobileMenu} aria-label="Close menu">
                <svg width="28" height="28" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <ul className="nav-links">
              <li>
                <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu} end>
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink to="/properties" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                  Properties
                </NavLink>
              </li>
              {owner ? (
                <>
                  <li>
                    <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                      Dashboard
                    </NavLink>
                  </li>
                  {owner.role === 'admin' && (
                    <li>
                      <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                        Admin
                      </NavLink>
                    </li>
                  )}
                  <li>
                    <button
                      onClick={() => setShowLogoutModal(true)}
                      className="nav-link logout-btn"
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 'inherit' }}
                    >
                      Logout
                    </button>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <NavLink to="/register" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                      Register
                    </NavLink>
                  </li>
                  <li>
                    <NavLink to="/login" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                      Login
                    </NavLink>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </header>

      {showLogoutModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999
          }}
        >
          <div
            style={{
              backgroundColor: '#fff',
              padding: '30px',
              borderRadius: '12px',
              boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
              textAlign: 'center',
              maxWidth: '400px',
              width: '90%'
            }}
          >
            <h3 style={{ marginTop: 0, marginBottom: '15px' }}>Confirm Logout</h3>
            <p style={{ marginBottom: '25px', color: '#555' }}>Are you sure you want to log out of your account?</p>
            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <button
                onClick={() => setShowLogoutModal(false)}
                style={{ padding: '10px 20px', border: '1px solid #ccc', borderRadius: '6px', background: '#fff', cursor: 'pointer', flex: 1 }}
              >
                Cancel
              </button>
              <button
                onClick={handleLogout}
                style={{ padding: '10px 20px', border: 'none', borderRadius: '6px', background: '#dc3545', color: '#fff', cursor: 'pointer', flex: 1 }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

const HomePage = () => {
  const [cityQuery, setCityQuery] = useState('');
  const [featuredProperties, setFeaturedProperties] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const loadFeatured = async () => {
      try {
        const res = await getProperties({ limit: 6, available: 'true' });
        if (active && res.data.success) {
          setFeaturedProperties(res.data.properties || []);
        }
      } catch {
        // Silently keep empty state if API is temporarily unreachable
      } finally {
        if (active) setLoadingListings(false);
      }
    };
    loadFeatured();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const trimmed = cityQuery.trim();
    navigate(trimmed ? `/properties?search=${encodeURIComponent(trimmed)}` : '/properties');
  };

  return (
    <div className="public-home" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '50px', padding: '40px 20px' }}>
      <div className="hero-section-wrapper">
        <div className="hero-card">
          <h1 className="hero-title" style={{ color: '#0f172a', marginBottom: '15px', fontWeight: '800', letterSpacing: '-0.5px' }}>
            Find Your Perfect Stay
          </h1>
          <p className="hero-subtitle" style={{ color: '#64748b', marginBottom: '40px' }}>
            Search verified rooms, flats, and hostels in your preferred location.
          </p>

          <form className="hero-search-bar" onSubmit={handleHeroSearch}>
            <div className="search-icon-wrapper">
              <svg width="22" height="22" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
              </svg>
            </div>
            <input
              type="text"
              placeholder="Enter city or area (e.g., Kathmandu, Pokhara)..."
              className="hero-search-input"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
            />
            <button type="submit" className="hero-search-btn">
              Search
            </button>
          </form>
        </div>

        <div className="hero-carousel-container">
          <ImageCarousel />
        </div>
      </div>

      {/* Public Available Properties Section */}
      <div className="public-listings-section" style={{ maxWidth: '1400px', width: '100%' }}>
        <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '30px' }}>
          <div>
            <h3 style={{ fontSize: '1.8rem', color: '#1e293b' }} className="accommodations-title">
              <span className="available-text">Available </span>
              <span className="accommodations-text">Accommodations</span>
            </h3>
            <p style={{ color: '#64748b', fontSize: '1.05rem' }}>
              Browse the latest rooms, flats, and hostels listed by property owners.
            </p>
          </div>
          <Link to="/properties" className="btn btn-secondary" style={{ width: 'auto' }}>
            Browse All Properties →
          </Link>
        </div>

        {loadingListings ? (
          <div className="properties-grid">
            {[1, 2, 3].map((n) => (
              <div key={n} className="property-skeleton" />
            ))}
          </div>
        ) : featuredProperties.length === 0 ? (
          <div
            className="empty-state-box"
            style={{
              background: '#fff',
              padding: '50px',
              borderRadius: '16px',
              textAlign: 'center',
              color: '#64748b',
              border: '1px dashed #cbd5e1'
            }}
          >
            <svg style={{ margin: '0 auto 15px', color: '#cbd5e1' }} width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
            </svg>
            <p style={{ fontSize: '1.1rem' }}>
              No properties listed yet. Available properties will appear here once owners upload them.
            </p>
          </div>
        ) : (
          <div className="properties-grid">
            {featuredProperties.map((property) => (
              <PropertyCard key={property._id} property={property} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-center" />
      <Router>
        <div className="app-container">
          <Navigation />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/properties" element={<Properties />} />
              <Route path="/properties/:id" element={<PropertyDetails />} />
              <Route path="/register" element={<Register />} />
              <Route path="/verify-otp" element={<VerifyOTP />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<OwnerDashboard />} />
              </Route>

              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminDashboard />} />
              </Route>
            </Routes>
          </main>
          <Footer />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
