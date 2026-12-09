import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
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
import {
  notifyPropertiesChanged,
  subscribePropertiesChanged,
  subscribeEnquiriesChanged
} from '../utils/propertySync';

const OwnerDashboard = () => {
  const { owner, updateOwner } = useAuth();
  const { t, translateOption } = useLanguage();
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

  const loadDashboardData = useCallback(async (silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const [propRes, enqRes] = await Promise.all([
        getMyProperties(),
        getOwnerEnquiries()
      ]);
      if (propRes.data.success) setProperties(propRes.data.properties || []);
      if (enqRes.data.success) setEnquiries(enqRes.data.enquiries || []);
    } catch (err) {
      if (!silent) {
        toast.error(err.response?.data?.message || t('dashboard.loadError'));
      }
    } finally {
      if (!silent) setLoadingData(false);
    }
  }, [t]);

  useEffect(() => {
    loadDashboardData(false);
    const unsubProps = subscribePropertiesChanged(() => {
      loadDashboardData(true);
    });
    const unsubEnquiries = subscribeEnquiriesChanged(() => {
      loadDashboardData(true);
    });
    const pollId = setInterval(() => {
      loadDashboardData(true);
    }, 5000);

    return () => {
      unsubProps();
      unsubEnquiries();
      clearInterval(pollId);
    };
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
    const isNew = !editingProperty && !properties.some((p) => p._id === savedProperty._id);
    setProperties((prev) => {
      const exists = prev.some((p) => p._id === savedProperty._id);
      if (exists) {
        return prev.map((p) => (p._id === savedProperty._id ? savedProperty : p));
      }
      return [savedProperty, ...prev];
    });
    if (isNew) {
      setActiveTab('properties');
    }
    notifyPropertiesChanged({ action: isNew ? 'created' : 'updated', id: savedProperty._id });
  };

  const handleToggleAvailability = async (property) => {
    try {
      const res = await togglePropertyAvailability(property._id, !property.isAvailable);
      if (res.data.success) {
        toast.success(res.data.message);
        setProperties((prev) =>
          prev.map((p) => (p._id === property._id ? res.data.property : p))
        );
        notifyPropertiesChanged({ action: 'availability', id: property._id });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('dashboard.availabilityError'));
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
        notifyPropertiesChanged({ action: 'deleted', id: deleteTarget._id });
        setDeleteTarget(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('dashboard.deleteError'));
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
        toast.success(t('dashboard.enquiryStatusUpdated'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('dashboard.enquiryStatusError'));
    }
  };

  const handleDeleteEnquiry = async (enquiryId) => {
    try {
      const res = await deleteEnquiry(enquiryId);
      if (res.data.success) {
        setEnquiries((prev) => prev.filter((enq) => enq._id !== enquiryId));
        toast.success(t('dashboard.enquiryDeleted'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('dashboard.enquiryDeleteError'));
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
      toast.error(err.response?.data?.message || t('dashboard.docError'));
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
      toast.error(err.response?.data?.message || t('dashboard.profileError'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmNewPassword) {
      return toast.error(t('dashboard.passwordMismatch'));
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
      toast.error(err.response?.data?.message || t('dashboard.passwordError'));
    } finally {
      setSavingPassword(false);
    }
  };

  const availableCount = properties.filter((p) => p.isAvailable).length;
  const newEnquiriesCount = enquiries.filter((e) => e.status === 'new').length;

  const verificationLabel =
    owner?.verificationStatus === 'approved'
      ? t('dashboard.idApprovedBadge')
      : owner?.verificationStatus === 'rejected'
      ? t('dashboard.idRejectedBadge')
      : null;

  const verificationClass =
    owner?.verificationStatus === 'approved'
      ? 'badge-verified'
      : owner?.verificationStatus === 'rejected'
      ? 'badge-unverified'
      : '';

  const getStatusLabel = (status) => {
    if (status === 'read') return t('dashboard.statusRead');
    if (status === 'replied') return t('dashboard.statusReplied');
    return t('dashboard.statusNew');
  };

  return (
    <div className="dashboard-container dashboard-wide">
      <div className="dashboard-header">
        <div>
          <h2>{t('dashboard.title')}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {t('dashboard.welcome', { name: owner?.fullName || '' })}
          </p>
        </div>
        <div className="dashboard-actions">
          <button onClick={handleOpenAdd} className="btn btn-primary" style={{ width: 'auto' }}>
            {t('dashboard.addProperty')}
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
          {t('dashboard.tabOverview')}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'properties' ? 'active' : ''}`}
          onClick={() => setActiveTab('properties')}
        >
          {t('dashboard.tabProperties', { count: properties.length })}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'enquiries' ? 'active' : ''}`}
          onClick={() => setActiveTab('enquiries')}
        >
          {t('dashboard.tabEnquiries', { count: enquiries.length })}
          {newEnquiriesCount > 0 && (
            <span className="tab-pill">{t('dashboard.newBadge', { count: newEnquiriesCount })}</span>
          )}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          {t('dashboard.tabProfile')}
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="dashboard-section-stack">
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">{t('dashboard.totalProperties')}</span>
              <strong className="stat-value">{properties.length}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('dashboard.availableListings')}</span>
              <strong className="stat-value">{availableCount}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('dashboard.totalEnquiries')}</span>
              <strong className="stat-value">{enquiries.length}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">{t('dashboard.unreadEnquiries')}</span>
              <strong className="stat-value">{newEnquiriesCount}</strong>
            </div>
          </div>

          <div className="profile-card">
            <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3>{t('dashboard.accountSummary')}</h3>
                <p>{t('dashboard.accountSubtitle')}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setActiveTab('profile')}
              >
                {t('dashboard.editProfile')}
              </button>
            </div>

            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">{t('dashboard.fullName')}</span>
                <span className="info-value">{owner?.fullName || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">{t('dashboard.emailAddress')}</span>
                <span className="info-value">{owner?.email || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">{t('dashboard.phoneNumber')}</span>
                <span className="info-value">{owner?.phone || '-'}</span>
              </div>
              <div className="info-item">
                <span className="info-label">
                  {verificationLabel ? t('dashboard.emailAndIdVerification') : t('dashboard.emailVerification')}
                </span>
                <div className="info-value" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className={`badge ${owner?.isVerified ? 'badge-verified' : 'badge-unverified'}`}>
                    {owner?.isVerified ? t('dashboard.emailVerifiedBadge') : t('dashboard.unverifiedBadge')}
                  </span>
                  {verificationLabel && (
                    <span className={`badge ${verificationClass}`}>{verificationLabel}</span>
                  )}
                </div>
              </div>
            </div>

            {owner?.verificationNote && (
              <div className="verification-note-box">
                <strong>{t('dashboard.adminNote')}</strong> {owner.verificationNote}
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
              <h3>{t('dashboard.myListedProperties')}</h3>
              <p>{t('dashboard.myListedSubtitle')}</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenAdd}>
              {t('dashboard.addProperty')}
            </button>
          </div>

          {loadingData ? (
            <div className="page-loading">{t('dashboard.loadingProperties')}</div>
          ) : properties.length === 0 ? (
            <div className="empty-state-box">
              <p>{t('dashboard.noPropertiesTitle')}</p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                {t('dashboard.noPropertiesHint')}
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
                      <span className="badge badge-type">
                        {translateOption('propertyTypes', property.propertyType)}
                      </span>
                      <span className={`badge ${property.isAvailable ? 'badge-verified' : 'badge-unverified'}`}>
                        {property.isAvailable ? t('card.available') : t('card.unavailable')}
                      </span>
                    </div>
                    <h4>{property.title}</h4>
                    <p className="owner-property-meta">
                      📍 {property.address}, {property.city} •{' '}
                      <strong>Rs. {Number(property.monthlyRent).toLocaleString('en-NP')}{t('card.perMonth')}</strong> •{' '}
                      {property.rooms} {property.rooms === 1 ? t('card.room') : t('card.rooms')}
                    </p>
                  </div>

                  <div className="owner-property-actions">
                    <Link to={`/properties/${property._id}`} className="btn btn-secondary btn-sm">
                      {t('common.view')}
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleToggleAvailability(property)}
                    >
                      {property.isAvailable ? t('dashboard.markUnavailable') : t('dashboard.markAvailable')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleOpenEdit(property)}
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget(property)}
                    >
                      {t('common.delete')}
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
            <h3>{t('dashboard.visitorEnquiries')}</h3>
            <p>{t('dashboard.visitorEnquiriesSubtitle')}</p>
          </div>

          {loadingData ? (
            <div className="page-loading">{t('dashboard.loadingEnquiries')}</div>
          ) : enquiries.length === 0 ? (
            <div className="empty-state-box">
              <p>{t('dashboard.noEnquiriesTitle')}</p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                {t('dashboard.noEnquiriesHint')}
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
                          {getStatusLabel(enq.status)}
                        </span>
                      </h4>
                      <p className="enquiry-property-ref">
                        {t('dashboard.propertyRef')}{' '}
                        {enq.property ? (
                          <Link to={`/properties/${enq.property._id}`}>{enq.property.title}</Link>
                        ) : (
                          t('dashboard.deletedProperty')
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
                        <option value="new">{t('dashboard.statusNew')}</option>
                        <option value="read">{t('dashboard.statusRead')}</option>
                        <option value="replied">{t('dashboard.statusReplied')}</option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteEnquiry(enq._id)}
                      >
                        {t('common.delete')}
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
            <h3>{t('dashboard.profileAndDoc')}</h3>
            <form onSubmit={handleProfileSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="profileName">{t('dashboard.fullName')}</label>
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
                <label htmlFor="profileEmail">{t('dashboard.emailAddress')}</label>
                <input
                  id="profileEmail"
                  className="form-input"
                  value={owner?.email || ''}
                  disabled
                />
              </div>

              <div className="form-group">
                <label htmlFor="profilePhone">{t('dashboard.phoneNumber')}</label>
                <input
                  id="profilePhone"
                  className="form-input"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>{t('dashboard.currentDoc')}</label>
                <div className="doc-status-row">
                  {verificationLabel && (
                    <span className={`badge ${verificationClass}`}>{verificationLabel}</span>
                  )}
                  {owner?.hasDocument ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleViewDocument}
                      disabled={loadingDoc}
                    >
                      {loadingDoc ? t('dashboard.openingDoc') : t('dashboard.viewUploadedDoc')}
                    </button>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                      {t('dashboard.noDocUploaded')}
                    </span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="replaceDoc">{t('dashboard.replaceDoc')}</label>
                <input
                  id="replaceDoc"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="form-input"
                  onChange={(e) => setNewDocFile(e.target.files[0] || null)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? t('dashboard.savingChanges') : t('dashboard.saveProfile')}
              </button>
            </form>
          </div>

          <div className="profile-card">
            <h3>{t('dashboard.changePassword')}</h3>
            <form onSubmit={handlePasswordSubmit} className="auth-form">
              <div className="form-group">
                <label htmlFor="currentPassword">{t('dashboard.currentPassword')}</label>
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
                <label htmlFor="newOwnerPassword">{t('dashboard.newPassword')}</label>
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
                <label htmlFor="confirmOwnerPassword">{t('dashboard.confirmNewPassword')}</label>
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
                {savingPassword ? t('dashboard.updating') : t('dashboard.updatePassword')}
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
      {deleteTarget &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
            <div className="modal-dialog modal-sm" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{t('dashboard.deletePropertyTitle')}</h3>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setDeleteTarget(null)}
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <p>{t('dashboard.deleteConfirmBody', { title: deleteTarget.title })}</p>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ width: 'auto' }}
                  onClick={() => setDeleteTarget(null)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleConfirmDeleteProperty}
                  disabled={deleting}
                >
                  {deleting ? t('dashboard.deleting') : t('dashboard.confirmDelete')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default OwnerDashboard;
