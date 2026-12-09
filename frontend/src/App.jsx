import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BrowserRouter as Router, Routes, Route, Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ImageCarousel from './ImageCarousel';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { FavoritesProvider, useFavorites } from './context/FavoritesContext';
import { getProperties } from './services/api';
import { subscribePropertiesChanged } from './utils/propertySync';
import { PROPERTY_TYPES } from './constants/propertyOptions';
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
import PropertyGridCarousel from './components/PropertyGridCarousel';
import OnboardingTour from './components/OnboardingTour';
import Footer from './components/Footer';
import './App.css';
import './styles/features.css';

const LOGIN_NOTICE_STORAGE_KEY = 'ownerLoginNoticeSeen';

const Navigation = () => {
  const { owner, logout, isLoggingOut, clearLogoutState } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showLoginNoticeModal, setShowLoginNoticeModal] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isLoggingOut && !owner && location.pathname === '/') {
      clearLogoutState();
    }
  }, [isLoggingOut, owner, location.pathname, clearLogoutState]);

  const handleLogout = () => {
    setShowLogoutModal(false);
    setIsMobileMenuOpen(false);
    logout();
    navigate('/', { replace: true });
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);
  const toggleMobileMenu = () => setIsMobileMenuOpen((prev) => !prev);

  const handleLoginNavClick = (e) => {
    closeMobileMenu();
    if (localStorage.getItem(LOGIN_NOTICE_STORAGE_KEY) !== 'true') {
      e.preventDefault();
      setShowLoginNoticeModal(true);
    }
  };

  const handleConfirmLoginNotice = () => {
    localStorage.setItem(LOGIN_NOTICE_STORAGE_KEY, 'true');
    setShowLoginNoticeModal(false);
    navigate('/login');
  };

  return (
    <>
      <header className="navbar">
        <div className="nav-container">
          <button className="mobile-menu-btn" onClick={toggleMobileMenu} aria-label={t('nav.openMenu')}>
            <svg width="26" height="26" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Link to="/" className="nav-logo">
            <div className="nav-logo-icon">
              <img src="/logo.png" alt={t('common.appName')} className="nav-logo-img" />
            </div>
            <span>{t('common.appName')}</span>
          </Link>

          <div className="nav-right-group">
            <div className={`mobile-overlay ${isMobileMenuOpen ? 'open' : ''}`} onClick={closeMobileMenu}></div>

            <nav className={`nav-menu ${isMobileMenuOpen ? 'open' : ''}`}>
              <div className="mobile-menu-header">
                <span className="mobile-menu-title">{t('nav.menu')}</span>
                <button className="close-menu-btn" onClick={closeMobileMenu} aria-label={t('nav.closeMenu')}>
                  <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <ul className="nav-links">
                <li>
                  <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu} end>
                    {t('nav.home')}
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/properties" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                    {t('nav.properties')}
                  </NavLink>
                </li>
                {owner ? (
                  <>
                    <li>
                      <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                        {t('nav.dashboard')}
                      </NavLink>
                    </li>
                    {owner.role === 'admin' && (
                      <li>
                        <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMobileMenu}>
                          {t('nav.admin')}
                        </NavLink>
                      </li>
                    )}
                    <li>
                      <button
                        type="button"
                        onClick={() => setShowLogoutModal(true)}
                        className="nav-link logout-btn"
                      >
                        {t('nav.logout')}
                      </button>
                    </li>
                  </>
                ) : (
                  <li>
                    <NavLink
                      to="/login"
                      className={({ isActive }) => `nav-link nav-login-pill ${isActive ? 'active' : ''}`}
                      onClick={handleLoginNavClick}
                      data-tour="login-btn"
                    >
                      {t('nav.login')}
                    </NavLink>
                  </li>
                )}
              </ul>
            </nav>

            <div className="lang-toggle" role="group" aria-label={t('nav.languageAria')} data-tour="lang-toggle">
              <button
                type="button"
                className={`lang-toggle-option ${language === 'en' ? 'active' : ''}`}
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
              >
                {t('nav.enLabel')}
              </button>
              <button
                type="button"
                className={`lang-toggle-option ${language === 'ne' ? 'active' : ''}`}
                onClick={() => setLanguage('ne')}
                aria-pressed={language === 'ne'}
              >
                {t('nav.neLabel')}
              </button>
            </div>
          </div>
        </div>
      </header>

      {showLoginNoticeModal &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowLoginNoticeModal(false)}>
            <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h3>{t('modals.loginNoticeTitle')}</h3>
                  <p>{t('modals.loginNoticeSubtitle')}</p>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowLoginNoticeModal(false)}
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {t('modals.loginNoticeBody')}
                </p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ width: 'auto' }}
                  onClick={handleConfirmLoginNotice}
                >
                  {t('modals.okContinue')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {showLogoutModal &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowLogoutModal(false)}>
            <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{t('modals.logoutTitle')}</h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowLogoutModal(false)}
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <p style={{ color: 'var(--text-secondary)' }}>{t('modals.logoutMessage')}</p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: 'auto' }}
                  onClick={() => setShowLogoutModal(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-danger"
                >
                  {t('nav.logout')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

const HomePage = () => {
  const { t, translateOption } = useLanguage();
  const { isFavorite, favoritesCount } = useFavorites();
  const [cityQuery, setCityQuery] = useState('');
  const [featuredProperties, setFeaturedProperties] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('All');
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
    const unsubscribe = subscribePropertiesChanged(() => {
      loadFeatured();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const filteredFeatured = useMemo(() => {
    if (selectedCategory === 'All') return featuredProperties;
    if (selectedCategory === 'Saved') {
      return featuredProperties.filter((prop) => isFavorite(prop._id));
    }
    return featuredProperties.filter((prop) => prop.propertyType === selectedCategory);
  }, [featuredProperties, selectedCategory, isFavorite]);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const trimmed = cityQuery.trim();
    navigate(trimmed ? `/properties?search=${encodeURIComponent(trimmed)}` : '/properties');
  };

  return (
    <div className="public-home">
      <OnboardingTour ready={!loadingListings} />

      <section className="hero-showcase">
        <div className="hero-section-wrapper">
          <div className="hero-card">
            <span className="hero-eyebrow">{t('home.heroEyebrow')}</span>
            <h1 className="hero-title">{t('home.heroTitle')}</h1>
            <p className="hero-subtitle">{t('home.heroSubtitle')}</p>

            <form className="hero-search-bar" onSubmit={handleHeroSearch} data-tour="search-bar">
              <div className="search-icon-wrapper" aria-hidden="true">
                <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                </svg>
              </div>
              <input
                type="text"
                placeholder={t('home.searchPlaceholder')}
                className="hero-search-input"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                aria-label={t('home.searchPlaceholder')}
              />
              <button type="submit" className="hero-search-btn">
                {t('home.searchBtn')}
              </button>
            </form>
          </div>

          <div className="hero-carousel-container">
            <ImageCarousel />
          </div>
        </div>
      </section>

      {/* Public Available Properties Section */}
      <section className="public-listings-section">
        <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="accommodations-title">
              <span className="available-text">{t('home.availablePrefix')} </span>
              <span className="accommodations-text">{t('home.availableAccent')}</span>
            </h2>
            <p>{t('home.availableSubtitle')}</p>
          </div>
          <Link to="/properties" className="btn btn-secondary btn-sm">
            {t('home.browseAll')}
          </Link>
        </div>

        <div className="home-filter-bar" role="group" aria-label={t('properties.propertyType')} data-tour="filter-panel">
          <button
            type="button"
            className={`home-filter-chip ${selectedCategory === 'All' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('All')}
          >
            {t('home.allTypes')}
          </button>
          {PROPERTY_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              className={`home-filter-chip ${selectedCategory === type ? 'active' : ''}`}
              onClick={() => setSelectedCategory(type)}
            >
              {translateOption('propertyTypes', type)}
            </button>
          ))}
          <button
            type="button"
            className={`home-filter-chip ${selectedCategory === 'Saved' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('Saved')}
          >
            ♥ {t('home.savedOnly')} {favoritesCount > 0 ? `(${favoritesCount})` : ''}
          </button>
        </div>

        {loadingListings ? (
          <div className="properties-grid">
            {[1, 2, 3].map((n) => (
              <div key={n} className="property-skeleton" />
            ))}
          </div>
        ) : filteredFeatured.length === 0 ? (
          <div className="empty-state-box">
            <p style={{ fontSize: '1.05rem' }}>
              {featuredProperties.length === 0 ? t('home.emptyTitle') : t('home.emptyFiltered')}
            </p>
          </div>
        ) : (
          <PropertyGridCarousel properties={filteredFeatured} />
        )}
      </section>

      {/* About Editorial Section */}
      <section id="about" className="about-section" aria-labelledby="about-heading">
        <div className="about-header">
          <span className="about-eyebrow">{t('home.aboutEyebrow')}</span>
          <h2 id="about-heading">{t('home.aboutTitle')}</h2>
          <p>{t('home.aboutSubtitle')}</p>
        </div>
        <div className="about-pillars-grid">
          <article className="about-pillar-card">
            <span className="about-pillar-num">01</span>
            <h3>{t('home.pillar1Title')}</h3>
            <p>{t('home.pillar1Body')}</p>
          </article>
          <article className="about-pillar-card">
            <span className="about-pillar-num">02</span>
            <h3>{t('home.pillar2Title')}</h3>
            <p>{t('home.pillar2Body')}</p>
          </article>
          <article className="about-pillar-card">
            <span className="about-pillar-num">03</span>
            <h3>{t('home.pillar3Title')}</h3>
            <p>{t('home.pillar3Body')}</p>
          </article>
        </div>
      </section>
    </div>
  );
};

function App() {
  return (
    <LanguageProvider>
      <FavoritesProvider>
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
      </FavoritesProvider>
    </LanguageProvider>
  );
}

export default App;
