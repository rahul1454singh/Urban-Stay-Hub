import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  getPropertyById,
  createEnquiry,
  reportProperty,
  resolveImageUrl
} from '../services/api';
import PropertyMap from '../components/PropertyMap';

const PropertyDetails = () => {
  const { id } = useParams();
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
        toast.error(err.response?.data?.message || 'Unable to load property details');
      } finally {
        setLoading(false);
      }
    };

    loadProperty();
  }, [id]);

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
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send enquiry');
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
      toast.error(err.response?.data?.message || 'Failed to submit report');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading property details...</div>;
  }

  if (!property) {
    return (
      <div className="empty-state-box" style={{ maxWidth: '640px', margin: '3rem auto' }}>
        <h2>Property Not Found</h2>
        <p style={{ marginTop: '0.5rem' }}>This listing may have been removed by the owner.</p>
        <Link to="/properties" className="btn btn-primary" style={{ width: 'auto', marginTop: '1rem' }}>
          Back to Listings
        </Link>
      </div>
    );
  }

  const images = property.images && property.images.length > 0
    ? property.images
    : [{ url: '/images/hostel1.jpeg' }];

  const currentImage = resolveImageUrl(images[activeImageIdx]?.url);
  const formattedRent = Number(property.monthlyRent || 0).toLocaleString('en-NP');

  return (
    <div className="property-details-page">
      <div className="details-breadcrumb">
        <Link to="/properties">← Back to Available Accommodations</Link>
        <button
          type="button"
          className="btn-report-link"
          onClick={() => setShowReportModal(true)}
        >
          ⚑ Report Listing
        </button>
      </div>

      {/* Image Gallery */}
      <div className="details-gallery-card">
        <div className="gallery-main-frame">
          <img
            src={currentImage}
            alt={`${property.title} view ${activeImageIdx + 1}`}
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
                aria-label="Previous image"
              >
                ‹
              </button>
              <button
                type="button"
                className="gallery-nav-btn next"
                onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                aria-label="Next image"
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
              >
                <img
                  src={resolveImageUrl(img.url)}
                  alt={`Thumbnail ${idx + 1}`}
                  onError={(e) => {
                    e.currentTarget.src = '/images/hostel1.jpeg';
                  }}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="details-grid">
        {/* Left Main Info */}
        <div className="details-main">
          <div className="details-card">
            <div className="details-badges">
              <span className="badge badge-type">{property.propertyType}</span>
              <span className={`badge ${property.isAvailable ? 'badge-verified' : 'badge-unverified'}`}>
                {property.isAvailable ? '✓ Available Now' : 'Currently Unavailable'}
              </span>
              {property.owner?.verificationStatus === 'approved' && (
                <span className="badge badge-verified">🛡 ID Verified Owner</span>
              )}
            </div>

            <h1 className="details-title">{property.title}</h1>
            <p className="details-address">
              📍 {property.address}, {property.city}
            </p>

            <div className="details-rent-banner">
              <div>
                <span className="rent-label">Monthly Rent</span>
                <div className="rent-amount">Rs. {formattedRent} <span>/ month</span></div>
              </div>
              <div className="details-quick-specs">
                <div>
                  <strong>{property.rooms}</strong>
                  <span>{property.rooms === 1 ? 'Room' : 'Rooms'}</span>
                </div>
                <div>
                  <strong>{property.bathrooms ?? 1}</strong>
                  <span>{(property.bathrooms ?? 1) === 1 ? 'Bath' : 'Baths'}</span>
                </div>
                {property.areaSqFt && (
                  <div>
                    <strong>{property.areaSqFt}</strong>
                    <span>Sq. Ft.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="details-attributes-grid">
              <div className="attr-item">
                <span className="info-label">Furnishing</span>
                <span className="info-value">{property.furnishing || 'Unfurnished'}</span>
              </div>
              <div className="attr-item">
                <span className="info-label">Preferred Tenant</span>
                <span className="info-value">{property.preferredTenant || 'Any'}</span>
              </div>
              <div className="attr-item">
                <span className="info-label">City</span>
                <span className="info-value">{property.city}</span>
              </div>
              <div className="attr-item">
                <span className="info-label">Listed On</span>
                <span className="info-value">
                  {new Date(property.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="details-section">
              <h3>About this Property</h3>
              <p className="details-description">{property.description}</p>
            </div>

            {property.facilities && property.facilities.length > 0 && (
              <div className="details-section">
                <h3>Facilities & Amenities</h3>
                <div className="details-facilities-list">
                  {property.facilities.map((facility) => (
                    <span key={facility} className="facility-pill-lg">✓ {facility}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Map Card */}
          <div className="details-card">
            <h3>Location on Map</h3>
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

        {/* Right Sidebar: Owner Info & Enquiry Form */}
        <aside className="details-sidebar">
          <div className="details-card owner-contact-card">
            <h3>Property Owner</h3>
            <div className="owner-profile-summary">
              <div className="owner-avatar">
                {(property.owner?.fullName || 'O').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="owner-name">{property.owner?.fullName || 'Property Owner'}</div>
                <div className="owner-status-line">
                  {property.owner?.verificationStatus === 'approved'
                    ? '✓ Identity Verified'
                    : property.owner?.isVerified
                    ? '✓ Email Verified'
                    : 'Registered Owner'}
                </div>
              </div>
            </div>

            <div className="owner-direct-info">
              {property.owner?.phone && (
                <div>
                  <span className="info-label">Phone</span>
                  <a href={`tel:${property.owner.phone}`} className="info-value">
                    {property.owner.phone}
                  </a>
                </div>
              )}
              {property.owner?.email && (
                <div>
                  <span className="info-label">Email</span>
                  <a href={`mailto:${property.owner.email}`} className="info-value">
                    {property.owner.email}
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="details-card enquiry-card">
            <h3>Send an Enquiry</h3>
            <p className="enquiry-subtitle">
              Interested in this stay? Message the owner directly to schedule a visit.
            </p>

            <form onSubmit={handleEnquirySubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="visitorName">Your Name *</label>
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
                <label htmlFor="visitorEmail">Email Address *</label>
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
                <label htmlFor="visitorPhone">Phone Number *</label>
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
                <label htmlFor="visitorMessage">Message *</label>
                <textarea
                  id="visitorMessage"
                  rows="4"
                  className="form-input"
                  placeholder="Hi, I'm interested in viewing this property..."
                  value={enquiry.message}
                  onChange={(e) => setEnquiry({ ...enquiry, message: e.target.value })}
                  required
                  minLength="5"
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={sendingEnquiry}>
                {sendingEnquiry ? 'Sending Enquiry...' : 'Send Enquiry'}
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="modal-backdrop" onClick={() => setShowReportModal(false)}>
          <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Report This Listing</h3>
                <p>Help us keep Urban Stay Hub safe from scams or misleading listings.</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setShowReportModal(false)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="modal-body auth-form">
              <div className="form-group">
                <label htmlFor="reporterName">Your Name *</label>
                <input
                  id="reporterName"
                  className="form-input"
                  value={reportData.reporterName}
                  onChange={(e) => setReportData({ ...reportData, reporterName: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="reporterEmail">Your Email *</label>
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
                <label htmlFor="reportReason">Reason *</label>
                <textarea
                  id="reportReason"
                  rows="3"
                  className="form-input"
                  placeholder="Describe what seems suspicious or inaccurate..."
                  value={reportData.reason}
                  onChange={(e) => setReportData({ ...reportData, reason: e.target.value })}
                  required
                  minLength="5"
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setShowReportModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger" disabled={submittingReport}>
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PropertyDetails;
