import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import {
  getMyProperties,
  togglePropertyAvailability,
  deleteProperty,
  getOwnerEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
  updateProfile,
  changePassword,
  fetchOwnDocumentBlob,
  resolveImageUrl
} from '../services/api';
import PropertyFormModal from '../components/PropertyFormModal';

const OwnerDashboard = () => {
  const { owner, updateOwner } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [properties, setProperties] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Profile state
  const [profileForm, setProfileForm] = useState({
    fullName: owner?.fullName || '',
    phone: owner?.phone || ''
  });
  const [newDocFile, setNewDocFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState(false);

  // Password change state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  });
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (owner) {
      setProfileForm({
        fullName: owner.fullName || '',
        phone: owner.phone || ''
      });
    }
  }, [owner]);

  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [propRes, enqRes] = await Promise.all([
        getMyProperties(),
        getOwnerEnquiries()
      ]);
      if (propRes.data.success) setProperties(propRes.data.properties || []);
      if (enqRes.data.success) setEnquiries(enqRes.data.enquiries || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard data');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleOpenAdd = () => {
    setEditingProperty(null);
    setPropertyModalOpen(true);
  };

  const handleOpenEdit = (property) => {
    setEditingProperty(property);
    setPropertyModalOpen(true);
  };

  const handlePropertySaved = (savedProperty) => {
    setProperties((prev) => {
      const exists = prev.some((p) => p._id === savedProperty._id);
      if (exists) {
        return prev.map((p) => (p._id === savedProperty._id ? savedProperty : p));
      }
      return [savedProperty, ...prev];
    });
  };

  const handleToggleAvailability = async (property) => {
    try {
      const res = await togglePropertyAvailability(property._id, !property.isAvailable);
      if (res.data.success) {
        toast.success(res.data.message);
        setProperties((prev) =>
          prev.map((p) => (p._id === property._id ? res.data.property : p))
        );
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update availability');
    }
  };

  const handleConfirmDeleteProperty = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteProperty(deleteTarget._id);
      if (res.data.success) {
        toast.success(res.data.message);
        setProperties((prev) => prev.filter((p) => p._id !== deleteTarget._id));
        setEnquiries((prev) => prev.filter((e) => e.property?._id !== deleteTarget._id));
        setDeleteTarget(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete property');
    } finally {
      setDeleting(false);
    }
  };

  const handleEnquiryStatusChange = async (enquiryId, status) => {
    try {
      const res = await updateEnquiryStatus(enquiryId, status);
      if (res.data.success) {
        setEnquiries((prev) =>
          prev.map((enq) => (enq._id === enquiryId ? { ...enq, status } : enq))
        );
        toast.success('Enquiry status updated');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update enquiry');
    }
  };

  const handleDeleteEnquiry = async (enquiryId) => {
    try {
      const res = await deleteEnquiry(enquiryId);
      if (res.data.success) {
        setEnquiries((prev) => prev.filter((enq) => enq._id !== enquiryId));
        toast.success('Enquiry removed');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete enquiry');
    }
  };

  const handleViewDocument = async () => {
    setLoadingDoc(true);
    try {
      const res = await fetchOwnDocumentBlob();
      const blobUrl = URL.createObjectURL(res.data);
      const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = 'verification_document';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load verification document');
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload = new FormData();
      payload.append('fullName', profileForm.fullName);
      payload.append('phone', profileForm.phone);
      if (newDocFile) {
        payload.append('verificationDocument', newDocFile);
      }

      const res = await updateProfile(payload);
      if (res.data.success) {
        updateOwner(res.data.owner);
        setNewDocFile(null);
        toast.success(res.data.message);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      return toast.error('New passwords do not match');
    }
    setSavingPassword(true);
    try {
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      if (res.data.success) {
        toast.success(res.data.message);
        setPasswordForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const availableCount = properties.filter((p) => p.isAvailable).length;
  const newEnquiriesCount = enquiries.filter((e) => e.status === 'new').length;

  const verificationLabel =
    owner?.verificationStatus === 'approved'
      ? '✓ ID Approved'
      : owner?.verificationStatus === 'rejected'
      ? '✕ ID Rejected'
      : '⏳ ID Review Pending';

  const verificationClass =
    owner?.verificationStatus === 'approved'
      ? 'badge-verified'
      : owner?.verificationStatus === 'rejected'
      ? 'badge-unverified'
      : 'badge-pending';

  return (
    <div className="dashboard-container dashboard-wide">
      <div className="dashboard-header">
        <div>
          <h2>Owner Dashboard</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Welcome back, <strong>{owner?.fullName}</strong> — manage your properties, enquiries, and profile
          </p>
        </div>
        <div className="dashboard-actions">
          <button onClick={handleOpenAdd} className="btn btn-primary" style={{ width: 'auto' }}>
            + Add Property
          </button>
        </div>
      </div>

      {/* Dashboard Navigation Tabs */}
      <div className="dashboard-tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'properties' ? 'active' : ''}`}
          onClick={() => setActiveTab('properties')}
        >
          My Properties ({properties.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'enquiries' ? 'active' : ''}`}
          onClick={() => setActiveTab('enquiries')}
        >
          Enquiries ({enquiries.length})
          {newEnquiriesCount > 0 && <span className="tab-pill">{newEnquiriesCount} new</span>}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          Profile & Security
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="dashboard-section-stack">
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Properties</span>
              <strong className="stat-value">{properties.length}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Available Listings</span>
              <strong className="stat-value">{availableCount}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total Enquiries</span>
              <strong className="stat-value">{enquiries.length}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Unread Enquiries</span>
              <strong className="stat-value">{newEnquiriesCount}</strong>
            </div>
          </div>

          <div className="profile-card">
            <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3>Account Summary</h3>
                <p>Verification and contact details visible to tenants</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveTab('profile')}
              >
                Edit Profile
              </button>
            </div>

            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Full Name</span>
                <span className="info-value">{owner?.fullName || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Email Address</span>
                <span className="info-value">{owner?.email || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Phone Number</span>
                <span className="info-value">{owner?.phone || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Email & ID Verification</span>
                <div className="info-value" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className={`badge ${owner?.isVerified ? 'badge-verified' : 'badge-unverified'}`}>
                    {owner?.isVerified ? '✓ Email Verified' : '⚠ Unverified'}
                  </span>
                  <span className={`badge ${verificationClass}`}>{verificationLabel}</span>
                </div>
              </div>
            </div>

            {owner?.verificationNote && (
              <div className="verification-note-box">
                <strong>Admin Review Note:</strong> {owner.verificationNote}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Properties Tab */}
      {activeTab === 'properties' && (
        <div className="owner-properties-section">
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <h3>My Listed Properties</h3>
              <p>Manage pricing, availability, photos, and details of your listings.</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenAdd}>
              + Add Property
            </button>
          </div>

          {loadingData ? (
            <div className="page-loading">Loading your properties...</div>
          ) : properties.length === 0 ? (
            <div className="empty-state-box">
              <p>You haven't added any properties yet.</p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                Click <strong>"+ Add Property"</strong> to publish your first room, flat, or hostel.
              </p>
            </div>
          ) : (
            <div className="owner-property-list">
              {properties.map((property) => (
                <div key={property._id} className="owner-property-row">
                  <img
                    src={resolveImageUrl(property.images?.[0]?.url)}
                    alt={property.title}
                    className="owner-property-thumb"
                    onError={(e) => {
                      e.currentTarget.src = '/images/hostel1.jpeg';
                    }}
                  />

                  <div className="owner-property-info">
                    <div className="owner-property-badges">
                      <span className="badge badge-type">{property.propertyType}</span>
                      <span className={`badge ${property.isAvailable ? 'badge-verified' : 'badge-unverified'}`}>
                        {property.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                    <h4>{property.title}</h4>
                    <p className="owner-property-meta">
                      📍 {property.address}, {property.city} • <strong>Rs. {Number(property.monthlyRent).toLocaleString('en-NP')}/mo</strong> • {property.rooms} {property.rooms === 1 ? 'Room' : 'Rooms'}
                    </p>
                  </div>

                  <div className="owner-property-actions">
                    <Link to={`/properties/${property._id}`} className="btn btn-secondary btn-sm">
                      View
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleToggleAvailability(property)}
                    >
                      {property.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenEdit(property)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget(property)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Enquiries Tab */}
      {activeTab === 'enquiries' && (
        <div className="owner-properties-section">
          <div className="section-header">
            <h3>Visitor Enquiries</h3>
            <p>Messages submitted by prospective tenants interested in your properties.</p>
          </div>

          {loadingData ? (
            <div className="page-loading">Loading enquiries...</div>
          ) : enquiries.length === 0 ? (
            <div className="empty-state-box">
              <p>No enquiries received yet.</p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                Visitor messages from your property pages will appear here.
              </p>
            </div>
          ) : (
            <div className="enquiries-list">
              {enquiries.map((enq) => (
                <div key={enq._id} className={`enquiry-item ${enq.status === 'new' ? 'enquiry-new' : ''}`}>
                  <div className="enquiry-item-header">
                    <div>
                      <h4>
                        {enq.visitorName}
                        <span className={`badge enquiry-status-${enq.status}`} style={{ marginLeft: '0.6rem' }}>
                          {enq.status.toUpperCase()}
                        </span>
                      </h4>
                      <p className="enquiry-property-ref">
                        Property:{' '}
                        {enq.property ? (
                          <Link to={`/properties/${enq.property._id}`}>{enq.property.title}</Link>
                        ) : (
                          'Deleted property'
                        )}{' '}
                        • {new Date(enq.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="enquiry-controls">
                      <select
                        className="form-input status-select"
                        value={enq.status}
                        onChange={(e) => handleEnquiryStatusChange(enq._id, e.target.value)}
                      >
                        <option value="new">New</option>
                        <option value="read">Read</option>
                        <option value="replied">Replied</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteEnquiry(enq._id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <p className="enquiry-message">{enq.message}</p>

                  <div className="enquiry-contact-bar">
                    <a href={`mailto:${enq.visitorEmail}`}>✉ {enq.visitorEmail}</a>
                    <a href={`tel:${enq.visitorPhone}`}>📞 {enq.visitorPhone}</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile & Security Tab */}
      {activeTab === 'profile' && (
        <div className="profile-security-grid">
          <div className="profile-card">
            <h3>Profile & Verification Document</h3>
            <form onSubmit={handleProfileSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="profileName">Full Name</label>
                <input
                  id="profileName"
                  className="form-input"
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  required
                  minLength="2"
                />
              </div>

              <div className="form-group">
                <label htmlFor="profileEmail">Email Address</label>
                <input
                  id="profileEmail"
                  className="form-input"
                  value={owner?.email || ''}
                  disabled
                />
              </div>

              <div className="form-group">
                <label htmlFor="profilePhone">Phone Number</label>
                <input
                  id="profilePhone"
                  className="form-input"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Current Verification Document</label>
                <div className="doc-status-row">
                  <span className={`badge ${verificationClass}`}>{verificationLabel}</span>
                  {owner?.hasDocument ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleViewDocument}
                      disabled={loadingDoc}
                    >
                      {loadingDoc ? 'Opening...' : 'View Uploaded Document'}
                    </button>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                      No document uploaded yet
                    </span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="replaceDoc">Upload / Replace Verification Document (PDF/JPG/PNG)</label>
                <input
                  id="replaceDoc"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="form-input"
                  onChange={(e) => setNewDocFile(e.target.files[0] || null)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? 'Saving Changes...' : 'Save Profile'}
              </button>
            </form>
          </div>

          <div className="profile-card">
            <h3>Change Password</h3>
            <form onSubmit={handlePasswordSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="currentPassword">Current Password</label>
                <input
                  id="currentPassword"
                  type="password"
                  className="form-input"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="newOwnerPassword">New Password</label>
                <input
                  id="newOwnerPassword"
                  type="password"
                  className="form-input"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  minLength="6"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirmOwnerPassword">Confirm New Password</label>
                <input
                  id="confirmOwnerPassword"
                  type="password"
                  className="form-input"
                  value={passwordForm.confirmNewPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmNewPassword: e.target.value })}
                  minLength="6"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingPassword}>
                {savingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Property Modal */}
      {propertyModalOpen && (
        <PropertyFormModal
          key={editingProperty?._id || 'new-property'}
          isOpen={propertyModalOpen}
          onClose={() => setPropertyModalOpen(false)}
          onSaved={handlePropertySaved}
          editingProperty={editingProperty}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete Property</h3>
              <button type="button" className="modal-close-btn" onClick={() => setDeleteTarget(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p>
                Are you sure you want to permanently delete <strong>{deleteTarget.title}</strong>?
                All images and enquiries associated with this listing will also be deleted.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" style={{ width: 'auto' }} onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDeleteProperty}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerDashboard;
