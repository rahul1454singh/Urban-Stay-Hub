import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  getPropertyById,
  createEnquiry,
  reportProperty,
  resolveImageUrl
} from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { useFavorites } from '../context/FavoritesContext';
import { notifyEnquiriesChanged } from '../utils/propertySync';
import PropertyMap from '../components/PropertyMap';

const PropertyDetails = () => {
  const { id } = useParams();
  const { t, translateOption } = useLanguage();
  const { isFavorite, toggleFavorite } = useFavorites();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const [enquiry, setEnquiry] = useState({
    visitorName: '',
    visitorEmail: '',
    visitorPhone: '',
    message: ''
  });
  const [sendingEnquiry, setSendingEnquiry] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportData, setReportData] = useState({
    reporterName: '',
    reporterEmail: '',
    reason: ''
  });
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const loadProperty = async () => {
      setLoading(true);
      try {
        const res = await getPropertyById(id);
        if (res.data.success) {
          setProperty(res.data.property);
          setActiveImageIdx(0);
        }
      } catch (err) {
        toast.error(err.response?.data?.message || t('details.loadError'));
      } finally {
        setLoading(false);
      }
    };

    loadProperty();
  }, [id, t]);

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    setSendingEnquiry(true);
    try {
      const res = await createEnquiry({
        propertyId: property._id,
        ...enquiry
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setEnquiry({ visitorName: '', visitorEmail: '', visitorPhone: '', message: '' });
        notifyEnquiriesChanged({ propertyId: property._id });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('details.enquiryError'));
    } finally {
      setSendingEnquiry(false);
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await reportProperty(property._id, reportData);
      if (res.data.success) {
        toast.success(res.data.message);
        setShowReportModal(false);
        setReportData({ reporterName: '', reporterEmail: '', reason: '' });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('details.reportError'));
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return <div className="page-loading">{t('details.loading')}</div>;
  }

  if (!property) {
    return (
      <div className="empty-state-box" style={{ maxWidth: '640px', margin: '3rem auto' }}>
        <h2>{t('details.notFoundTitle')}</h2>
        <p style={{ marginTop: '0.5rem' }}>{t('details.notFoundDesc')}</p>
        <Link to="/properties" className="btn btn-primary" style={{ width: 'auto', marginTop: '1rem' }}>
          {t('details.backToListingsBtn')}
        </Link>
      </div>
    );
  }

  const images =
    property.images && property.images.length > 0
      ? property.images
      : [{ url: '/images/hostel1.jpeg' }];

  const currentImage = resolveImageUrl(images[activeImageIdx]?.url);
  const formattedRent = Number(property.monthlyRent || 0).toLocaleString('en-NP');
  const saved = isFavorite(property._id);

  const handleFavoriteClick = () => {
    const added = toggleFavorite(property._id);
    toast.success(added ? t('card.savedToast') : t('card.removedToast'));
  };

  return (
    <div className="property-details-page">
      <div className="details-breadcrumb">
        <Link to="/properties">{t('details.backToListings')}</Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleFavoriteClick}
            aria-pressed={saved}
          >
            {saved ? `♥ ${t('home.savedOnly')}` : `♡ ${t('card.addFavorite')}`}
          </button>
          <button
            type="button"
            className="btn-report-link"
            onClick={() => setShowReportModal(true)}
          >
            {t('details.reportListing')}
          </button>
        </div>
      </div>

      <div className="details-grid">
        {/* Left Main Info */}
        <div className="details-main">
          {/* Image Gallery */}
          <div className="details-gallery-card">
            <div className="gallery-main-frame">
              <img
                src={currentImage}
                alt={`${property.title} ${activeImageIdx + 1}`}
                className="gallery-main-img"
                onError={(e) => {
                  e.currentTarget.src = '/images/hostel1.jpeg';
                }}
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-nav-btn prev"
                    onClick={() => setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)}
                    aria-label={t('carousel.prevCard')}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    className="gallery-nav-btn next"
                    onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                    aria-label={t('carousel.nextCard')}
                  >
                    ›
                  </button>
                </>
              )}
              <span className="gallery-counter">
                {activeImageIdx + 1} / {images.length}
              </span>
            </div>

            {images.length > 1 && (
              <div className="gallery-thumbnails">
                {images.map((img, idx) => (
                  <button
                    key={img._id || idx}
                    type="button"
                    className={`gallery-thumb ${idx === activeImageIdx ? 'active' : ''}`}
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`${property.title} ${idx + 1}`}
                  >
                    <img
                      src={resolveImageUrl(img.url)}
                      alt={`${property.title} ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.src = '/images/hostel1.jpeg';
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="details-card details-about-card">
            <div className="details-section" style={{ marginTop: 0 }}>
              <h3>{t('details.aboutProperty')}</h3>
              <p className="details-description">{property.description}</p>
            </div>

            {property.facilities && property.facilities.length > 0 && (
              <div className="details-section">
                <h3>{t('details.facilitiesTitle')}</h3>
                <div className="details-facilities-list">
                  {property.facilities.map((facility) => (
                    <span key={facility} className="facility-pill-lg">
                      ✓ {translateOption('facilities', facility)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Map Card */}
          <div className="details-card details-map-card">
            <h3>{t('details.locationOnMap')}</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1rem' }}>
              {property.address}, {property.city}
            </p>
            <PropertyMap
              lat={property.location?.lat}
              lng={property.location?.lng}
              title={property.title}
              address={property.address}
              city={property.city}
            />
          </div>
        </div>

        {/* Right Sidebar: Key Details, Owner Info & Enquiry Form */}
        <aside className="details-sidebar">
          <div className="details-card details-summary-card">
            <div className="details-badges">
              <span className="badge badge-type">
                {translateOption('propertyTypes', property.propertyType)}
              </span>
              <span className={`badge ${property.isAvailable ? 'badge-verified' : 'badge-unverified'}`}>
                {property.isAvailable ? t('details.availableNow') : t('details.currentlyUnavailable')}
              </span>
              {property.owner?.verificationStatus === 'approved' && (
                <span className="badge badge-verified">{t('details.idVerifiedOwner')}</span>
              )}
            </div>

            <h1 className="details-title">{property.title}</h1>
            <p className="details-address">
              📍 {property.address}, {property.city}
            </p>

            <div className="details-rent-banner">
              <div>
                <span className="rent-label">{t('details.monthlyRent')}</span>
                <div className="rent-amount">
                  Rs. {formattedRent} <span>{t('details.perMonth')}</span>
                </div>
              </div>
              <div className="details-quick-specs">
                <div>
                  <strong>{property.rooms}</strong>
                  <span>{property.rooms === 1 ? t('card.room') : t('card.rooms')}</span>
                </div>
                <div>
                  <strong>{property.bathrooms ?? 1}</strong>
                  <span>{(property.bathrooms ?? 1) === 1 ? t('card.bath') : t('card.baths')}</span>
                </div>
                {property.areaSqFt && (
                  <div>
                    <strong>{property.areaSqFt}</strong>
                    <span>{t('details.sqFt')}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="details-attributes-grid">
              <div className="attr-item">
                <span className="info-label">{t('details.furnishing')}</span>
                <span className="info-value">
                  {translateOption('furnishing', property.furnishing || 'Unfurnished')}
                </span>
              </div>
              <div className="attr-item">
                <span className="info-label">{t('details.preferredTenant')}</span>
                <span className="info-value">
                  {translateOption('tenants', property.preferredTenant || 'Any')}
                </span>
              </div>
              <div className="attr-item">
                <span className="info-label">{t('details.city')}</span>
                <span className="info-value">{property.city}</span>
              </div>
              <div className="attr-item">
                <span className="info-label">{t('details.listedOn')}</span>
                <span className="info-value">
                  {new Date(property.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>

          <div className="details-card owner-contact-card">
            <h3>{t('details.propertyOwner')}</h3>
            <div className="owner-profile-summary">
              <div className="owner-avatar">
                {(property.owner?.fullName || 'O').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="owner-name">{property.owner?.fullName || t('details.propertyOwner')}</div>
                <div className="owner-status-line">
                  {property.owner?.verificationStatus === 'approved'
                    ? t('details.identityVerified')
                    : property.owner?.isVerified
                    ? t('details.emailVerified')
                    : t('details.registeredOwner')}
                </div>
              </div>
            </div>

            <div className="owner-direct-info">
              {property.owner?.phone && (
                <div>
                  <span className="info-label">{t('details.phone')}</span>
                  <a href={`tel:${property.owner.phone}`} className="info-value">
                    {property.owner.phone}
                  </a>
                </div>
              )}
              {property.owner?.email && (
                <div>
                  <span className="info-label">{t('details.email')}</span>
                  <a href={`mailto:${property.owner.email}`} className="info-value">
                    {property.owner.email}
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="details-card enquiry-card">
            <h3>{t('details.sendEnquiry')}</h3>
            <p className="enquiry-subtitle">{t('details.enquirySubtitle')}</p>

            <form onSubmit={handleEnquirySubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="visitorName">{t('details.yourName')}</label>
                <input
                  id="visitorName"
                  type="text"
                  className="form-input"
                  value={enquiry.visitorName}
                  onChange={(e) => setEnquiry({ ...enquiry, visitorName: e.target.value })}
                  required
                  minLength="2"
                />
              </div>

              <div className="form-group">
                <label htmlFor="visitorEmail">{t('details.emailAddress')}</label>
                <input
                  id="visitorEmail"
                  type="email"
                  className="form-input"
                  value={enquiry.visitorEmail}
                  onChange={(e) => setEnquiry({ ...enquiry, visitorEmail: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="visitorPhone">{t('details.phoneNumber')}</label>
                <input
                  id="visitorPhone"
                  type="tel"
                  className="form-input"
                  value={enquiry.visitorPhone}
                  onChange={(e) => setEnquiry({ ...enquiry, visitorPhone: e.target.value })}
                  required
                  minLength="7"
                />
              </div>

              <div className="form-group">
                <label htmlFor="visitorMessage">{t('details.messageLabel')}</label>
                <textarea
                  id="visitorMessage"
                  rows="4"
                  className="form-input"
                  placeholder={t('details.enquiryPlaceholder')}
                  value={enquiry.message}
                  onChange={(e) => setEnquiry({ ...enquiry, message: e.target.value })}
                  required
                  minLength="5"
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={sendingEnquiry}>
                {sendingEnquiry ? t('details.sendingEnquiry') : t('details.sendEnquiryBtn')}
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Report Modal */}
      {showReportModal &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowReportModal(false)}>
            <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h3>{t('details.reportTitle')}</h3>
                  <p>{t('details.reportSubtitle')}</p>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowReportModal(false)}
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <form onSubmit={handleReportSubmit} className="modal-form">
                <div className="modal-body auth-form">
                  <div className="form-group">
                    <label htmlFor="reporterName">{t('details.yourName')}</label>
                    <input
                      id="reporterName"
                      className="form-input"
                      value={reportData.reporterName}
                      onChange={(e) => setReportData({ ...reportData, reporterName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="reporterEmail">{t('details.yourEmail')}</label>
                    <input
                      id="reporterEmail"
                      type="email"
                      className="form-input"
                      value={reportData.reporterEmail}
                      onChange={(e) => setReportData({ ...reportData, reporterEmail: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="reportReason">{t('details.reasonLabel')}</label>
                    <textarea
                      id="reportReason"
                      rows="3"
                      className="form-input"
                      placeholder={t('details.reportPlaceholder')}
                      value={reportData.reason}
                      onChange={(e) => setReportData({ ...reportData, reason: e.target.value })}
                      required
                      minLength="5"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ width: 'auto' }}
                    onClick={() => setShowReportModal(false)}
                  >
                    {t('common.cancel')}
                  </button>
                  <button type="submit" className="btn btn-danger" disabled={submittingReport}>
                    {submittingReport ? t('details.submittingReport') : t('details.submitReport')}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default PropertyDetails;
