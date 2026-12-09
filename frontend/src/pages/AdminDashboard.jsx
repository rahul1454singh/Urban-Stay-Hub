import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  getAdminStats,
  getAdminOwners,
  fetchOwnerDocumentBlob,
  updateOwnerVerification,
  getReportedProperties,
  handleReportedProperty,
  getAdminMessages,
  updateAdminMessage,
  deleteAdminMessage,
  resolveImageUrl
} from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import {
  notifyPropertiesChanged,
  subscribePropertiesChanged,
  subscribeAdminMessagesChanged
} from '../utils/propertySync';

const AdminDashboard = () => {
  const { t, translateOption } = useLanguage();
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [owners, setOwners] = useState([]);
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [expandedOwnerId, setExpandedOwnerId] = useState(null);
  const [reportedProperties, setReportedProperties] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noteByOwner, setNoteByOwner] = useState({});
  const [replyByMessage, setReplyByMessage] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);

  const loadAdminData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [statsRes, ownersRes, reportsRes, messagesRes] = await Promise.all([
        getAdminStats(),
        getAdminOwners(ownerFilter !== 'all' ? { verificationStatus: ownerFilter } : {}),
        getReportedProperties(),
        getAdminMessages()
      ]);

      if (statsRes.data.success) setStats(statsRes.data.stats);
      if (ownersRes.data.success) setOwners(ownersRes.data.owners || []);
      if (reportsRes.data.success) setReportedProperties(reportsRes.data.properties || []);
      if (messagesRes.data.success) setMessages(messagesRes.data.messages || []);
    } catch (err) {
      if (!silent) {
        toast.error(err.response?.data?.message || t('admin.loadError'));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [ownerFilter, t]);

  useEffect(() => {
    loadAdminData(false);
    const unsubProps = subscribePropertiesChanged(() => {
      loadAdminData(true);
    });
    const unsubMsgs = subscribeAdminMessagesChanged(() => {
      loadAdminData(true);
    });
    const pollId = setInterval(() => {
      loadAdminData(true);
    }, 5000);

    return () => {
      unsubProps();
      unsubMsgs();
      clearInterval(pollId);
    };
  }, [loadAdminData]);

  const handlePreviewDocument = async (ownerId) => {
    try {
      const res = await fetchOwnerDocumentBlob(ownerId);
      const url = URL.createObjectURL(res.data);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'verification_document';
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.docError'));
    }
  };

  const handleVerificationDecision = async (ownerId, status, fallbackNote = '') => {
    try {
      const res = await updateOwnerVerification(ownerId, {
        status,
        note: noteByOwner[ownerId] ?? fallbackNote ?? ''
      });
      if (res.data.success) {
        toast.success(res.data.message);
        loadAdminData(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.verificationError'));
    }
  };

  const handleReportAction = async (propertyId, action) => {
    try {
      const res = await handleReportedProperty(propertyId, action);
      if (res.data.success) {
        toast.success(res.data.message);
        if (action === 'unpublish' || action === 'delete') {
          notifyPropertiesChanged({ action, id: propertyId });
        }
        loadAdminData(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.reportResolveError'));
    }
  };

  const handleMessageStatusChange = async (msgId, status) => {
    try {
      const res = await updateAdminMessage(msgId, { status });
      if (res.data.success) {
        setMessages((prev) =>
          prev.map((m) => (m._id === msgId ? res.data.adminMessage : m))
        );
        loadAdminData(true);
        toast.success(t('admin.messageUpdated'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.messageUpdateError'));
    }
  };

  const handleSendAdminReply = async (e, msgId) => {
    e.preventDefault();
    const replyText = (replyByMessage[msgId] || '').trim();
    if (!replyText) return;

    setSendingReplyId(msgId);
    try {
      const res = await updateAdminMessage(msgId, {
        adminReply: replyText,
        status: 'resolved'
      });
      if (res.data.success) {
        setMessages((prev) =>
          prev.map((m) => (m._id === msgId ? res.data.adminMessage : m))
        );
        setReplyByMessage((prev) => ({ ...prev, [msgId]: '' }));
        loadAdminData(true);
        toast.success(res.data.message || t('admin.messageUpdated'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.messageUpdateError'));
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleDeleteMessage = async (msgId) => {
    try {
      const res = await deleteAdminMessage(msgId);
      if (res.data.success) {
        setMessages((prev) => prev.filter((m) => m._id !== msgId));
        loadAdminData(true);
        toast.success(t('admin.messageDeleted'));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.messageDeleteError'));
    }
  };

  const getStatusLabel = (status) => {
    if (status === 'approved') return t('admin.approved');
    if (status === 'rejected') return t('admin.rejected');
    return t('admin.pending');
  };

  const getMessageStatusLabel = (status) => {
    if (status === 'read') return t('admin.msgRead');
    if (status === 'resolved') return t('admin.msgResolved');
    return t('admin.msgNew');
  };

  const unreadMessagesCount = messages.filter((m) => m.status === 'new').length;

  return (
    <div className="dashboard-container dashboard-wide">
      <div className="dashboard-header">
        <div>
          <h2>{t('admin.title')}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {t('admin.subtitle')}
          </p>
        </div>
      </div>

      <div className="dashboard-tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          {t('admin.tabOverview')}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'owners' ? 'active' : ''}`}
          onClick={() => setActiveTab('owners')}
        >
          {t('admin.tabOwners', { count: stats?.pendingVerifications ?? 0 })}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          {t('admin.tabReports', { count: reportedProperties.length })}
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'messages' ? 'active' : ''}`}
          onClick={() => setActiveTab('messages')}
        >
          {t('admin.tabMessages', { count: unreadMessagesCount })}
          {unreadMessagesCount > 0 && (
            <span className="tab-pill">{unreadMessagesCount}</span>
          )}
        </button>
      </div>

      {loading ? (
        <div className="page-loading">{t('admin.loading')}</div>
      ) : (
        <>
          {activeTab === 'overview' && stats && (
            <div className="stats-grid">
              <button
                type="button"
                className="stat-card stat-card-btn"
                onClick={() => setActiveTab('owners')}
              >
                <span className="stat-label">{t('admin.registeredOwners')}</span>
                <strong className="stat-value">{stats.totalOwners}</strong>
              </button>
              <button
                type="button"
                className="stat-card stat-card-btn"
                onClick={() => setActiveTab('owners')}
              >
                <span className="stat-label">{t('admin.pendingVerifications')}</span>
                <strong className="stat-value">{stats.pendingVerifications}</strong>
              </button>
              <div className="stat-card">
                <span className="stat-label">{t('admin.approvedOwners')}</span>
                <strong className="stat-value">{stats.approvedOwners}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('admin.totalProperties')}</span>
                <strong className="stat-value">{stats.totalProperties}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">{t('admin.availableListings')}</span>
                <strong className="stat-value">{stats.availableProperties}</strong>
              </div>
              <button
                type="button"
                className="stat-card stat-card-btn"
                onClick={() => setActiveTab('reports')}
              >
                <span className="stat-label">{t('admin.flaggedListings')}</span>
                <strong className="stat-value">{stats.flaggedProperties}</strong>
              </button>
              <div className="stat-card">
                <span className="stat-label">{t('admin.totalEnquiries')}</span>
                <strong className="stat-value">{stats.totalEnquiries}</strong>
              </div>
              <button
                type="button"
                className="stat-card stat-card-btn"
                onClick={() => setActiveTab('messages')}
              >
                <span className="stat-label">{t('admin.unreadMessages')}</span>
                <strong className="stat-value">{unreadMessagesCount}</strong>
              </button>
            </div>
          )}

          {activeTab === 'owners' && (
            <div className="owner-properties-section">
              <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3>{t('admin.registeredTitle')}</h3>
                  <p>{t('admin.registeredSubtitle')}</p>
                </div>
                <select
                  className="form-input status-select"
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                >
                  <option value="all">{t('admin.allStatuses')}</option>
                  <option value="pending">{t('admin.pending')}</option>
                  <option value="approved">{t('admin.approved')}</option>
                  <option value="rejected">{t('admin.rejected')}</option>
                </select>
              </div>

              {owners.length === 0 ? (
                <div className="empty-state-box">{t('admin.noOwners')}</div>
              ) : (
                <div className="admin-list">
                  {owners.map((item) => {
                    const isExpanded = expandedOwnerId === item.id;
                    return (
                      <div key={item.id} className={`admin-owner-card ${isExpanded ? 'is-expanded' : ''}`}>
                        <div
                          className="admin-card-row admin-card-row-clickable"
                          role="button"
                          tabIndex={0}
                          aria-expanded={isExpanded}
                          onClick={() => setExpandedOwnerId(isExpanded ? null : item.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setExpandedOwnerId(isExpanded ? null : item.id);
                            }
                          }}
                        >
                          <div className="admin-card-main">
                            <div className="owner-property-badges">
                              <span
                                className={`badge ${
                                  item.verificationStatus === 'approved'
                                    ? 'badge-verified'
                                    : item.verificationStatus === 'rejected'
                                    ? 'badge-unverified'
                                    : 'badge-pending'
                                }`}
                              >
                                {getStatusLabel(item.verificationStatus)}
                              </span>
                              <span className="badge badge-type">
                                {t('admin.propertiesCount', { count: item.propertyCount })}
                              </span>
                              <span className="admin-expand-pill">
                                {isExpanded ? `▲ ${t('admin.collapseDetails')}` : `▼ ${t('admin.expandDetails')}`}
                              </span>
                            </div>
                            <h4>{item.fullName}</h4>
                            <p className="owner-property-meta">
                              ✉ {item.email} • 📞 {item.phone} •{' '}
                              {t('admin.joined', { date: new Date(item.createdAt).toLocaleDateString() })}
                            </p>
                          </div>

                          <div
                            className="admin-card-controls"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            {item.hasDocument ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handlePreviewDocument(item.id)}
                              >
                                {t('admin.viewIdDoc')}
                              </button>
                            ) : (
                              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                                {t('admin.noIdUploaded')}
                              </span>
                            )}

                            <input
                              type="text"
                              className="form-input admin-note-input"
                              placeholder={t('admin.reviewNotePlaceholder')}
                              value={noteByOwner[item.id] ?? item.verificationNote ?? ''}
                              onChange={(e) =>
                                setNoteByOwner((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                            />

                            <div className="admin-btn-group">
                              {item.verificationStatus !== 'approved' && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  onClick={() => handleVerificationDecision(item.id, 'approved', item.verificationNote)}
                                >
                                  {t('admin.approve')}
                                </button>
                              )}
                              {item.verificationStatus !== 'rejected' && (
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleVerificationDecision(item.id, 'rejected', item.verificationNote)}
                                >
                                  {t('admin.reject')}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="admin-owner-expanded">
                            <div className="admin-owner-section">
                              <h5>{t('admin.ownerDetailsTitle')}</h5>
                              <div className="info-grid">
                                <div className="info-item">
                                  <span className="info-label">{t('dashboard.fullName')}</span>
                                  <span className="info-value">{item.fullName}</span>
                                </div>
                                <div className="info-item">
                                  <span className="info-label">{t('dashboard.emailAddress')}</span>
                                  <span className="info-value">{item.email}</span>
                                </div>
                                <div className="info-item">
                                  <span className="info-label">{t('dashboard.phoneNumber')}</span>
                                  <span className="info-value">{item.phone}</span>
                                </div>
                                <div className="info-item">
                                  <span className="info-label">{t('dashboard.emailVerification')}</span>
                                  <span className="info-value">
                                    <span className={`badge ${item.isVerified ? 'badge-verified' : 'badge-unverified'}`}>
                                      {item.isVerified ? t('dashboard.emailVerifiedBadge') : t('dashboard.unverifiedBadge')}
                                    </span>
                                  </span>
                                </div>
                              </div>
                              {item.verificationNote && (
                                <div className="verification-note-box" style={{ marginTop: '0.75rem' }}>
                                  <strong>{t('dashboard.adminNote')}</strong> {item.verificationNote}
                                </div>
                              )}
                            </div>

                            <div className="admin-owner-section">
                              <h5>{t('admin.ownerPropertiesTitle', { count: item.properties?.length || 0 })}</h5>
                              {!item.properties || item.properties.length === 0 ? (
                                <p className="admin-empty-subtext">{t('admin.ownerNoProperties')}</p>
                              ) : (
                                <div className="admin-owner-properties-grid">
                                  {item.properties.map((prop) => (
                                    <div key={prop.id} className="admin-owner-prop-card">
                                      <div className="admin-owner-prop-head">
                                        <img
                                          src={resolveImageUrl(prop.images?.[0]?.url)}
                                          alt={prop.title}
                                          className="owner-property-thumb"
                                          onError={(e) => {
                                            e.currentTarget.src = '/images/hostel1.jpeg';
                                          }}
                                        />
                                        <div className="admin-owner-prop-summary">
                                          <div className="owner-property-badges">
                                            <span className="badge badge-type">
                                              {translateOption('propertyTypes', prop.propertyType)}
                                            </span>
                                            <span className={`badge ${prop.isAvailable ? 'badge-verified' : 'badge-unverified'}`}>
                                              {prop.isAvailable ? t('card.available') : t('card.unavailable')}
                                            </span>
                                          </div>
                                          <h6>
                                            <Link to={`/properties/${prop.id}`}>{prop.title}</Link>
                                          </h6>
                                          <p className="admin-prop-price">
                                            Rs. {Number(prop.monthlyRent || 0).toLocaleString('en-NP')}
                                            {t('card.perMonth')}
                                          </p>
                                        </div>
                                        <Link to={`/properties/${prop.id}`} className="btn btn-secondary btn-sm">
                                          {t('admin.viewProperty')}
                                        </Link>
                                      </div>

                                      <div className="admin-owner-prop-meta-grid">
                                        <div>
                                          <span className="info-label">{t('admin.locationLabel')}</span>
                                          <span className="info-value">📍 {prop.address}, {prop.city}</span>
                                        </div>
                                        {prop.location?.lat !== null && prop.location?.lat !== undefined && (
                                          <div>
                                            <span className="info-label">{t('admin.coordsLabel')}</span>
                                            <span className="info-value">
                                              {prop.location.lat}, {prop.location.lng}
                                            </span>
                                          </div>
                                        )}
                                        <div>
                                          <span className="info-label">{t('details.furnishing')}</span>
                                          <span className="info-value">
                                            {translateOption('furnishing', prop.furnishing || 'Unfurnished')}
                                          </span>
                                        </div>
                                        <div>
                                          <span className="info-label">{t('details.preferredTenant')}</span>
                                          <span className="info-value">
                                            {translateOption('tenants', prop.preferredTenant || 'Any')}
                                          </span>
                                        </div>
                                        <div>
                                          <span className="info-label">{t('propertyForm.roomsLabel').replace(' *', '')}</span>
                                          <span className="info-value">
                                            {t('admin.specsSummary', {
                                              rooms: prop.rooms ?? 1,
                                              baths: prop.bathrooms ?? 1
                                            })}
                                            {prop.areaSqFt ? ` • ${prop.areaSqFt} ${t('details.sqFt')}` : ''}
                                          </span>
                                        </div>
                                      </div>

                                      {prop.description && (
                                        <p className="admin-owner-prop-desc">{prop.description}</p>
                                      )}

                                      <div className="admin-owner-prop-facilities">
                                        <span className="info-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
                                          {t('admin.facilitiesLabel')}
                                        </span>
                                        {prop.facilities && prop.facilities.length > 0 ? (
                                          <div className="details-facilities-list">
                                            {prop.facilities.map((facility) => (
                                              <span key={facility} className="facility-pill">
                                                ✓ {translateOption('facilities', facility)}
                                              </span>
                                            ))}
                                          </div>
                                        ) : (
                                          <span className="admin-empty-subtext">{t('admin.noFacilities')}</span>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="owner-properties-section">
              <div className="section-header">
                <h3>{t('admin.reportedTitle')}</h3>
                <p>{t('admin.reportedSubtitle')}</p>
              </div>

              {reportedProperties.length === 0 ? (
                <div className="empty-state-box">{t('admin.noReports')}</div>
              ) : (
                <div className="admin-list">
                  {reportedProperties.map((prop) => (
                    <div key={prop._id} className="admin-card-row">
                      <div className="admin-card-main">
                        <div className="owner-property-badges">
                          <span className={`badge ${prop.isFlagged ? 'badge-unverified' : 'badge-verified'}`}>
                            {prop.isFlagged ? t('admin.flagged') : t('admin.resolved')}
                          </span>
                          <span className="badge badge-type">
                            {t('admin.reportsCount', { count: prop.reports?.length || 0 })}
                          </span>
                        </div>
                        <h4>
                          <Link to={`/properties/${prop._id}`}>{prop.title}</Link>
                        </h4>
                        <p className="owner-property-meta">
                          {t('admin.ownerLabel')} {prop.owner?.fullName} ({prop.owner?.email}) •{' '}
                          {prop.address}, {prop.city}
                        </p>

                        <div className="report-reasons-list">
                          {(prop.reports || []).map((rep, idx) => (
                            <div key={rep._id || idx} className="report-reason-item">
                              <strong>{rep.reporterName}</strong> ({rep.reporterEmail}): "{rep.reason}"
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="admin-btn-group">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleReportAction(prop._id, 'dismiss')}
                        >
                          {t('admin.dismiss')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleReportAction(prop._id, 'unpublish')}
                        >
                          {t('admin.unpublish')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleReportAction(prop._id, 'delete')}
                        >
                          {t('admin.deleteProperty')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="owner-properties-section">
              <div className="section-header">
                <h3>{t('admin.messagesTitle')}</h3>
                <p>{t('admin.messagesSubtitle')}</p>
              </div>

              {messages.length === 0 ? (
                <div className="empty-state-box">{t('admin.noMessages')}</div>
              ) : (
                <div className="enquiries-list">
                  {messages.map((msg) => (
                    <div key={msg._id} className={`enquiry-item ${msg.status === 'new' ? 'enquiry-new' : ''}`}>
                      <div className="enquiry-item-header">
                        <div>
                          <h4>
                            {msg.senderName}
                            <span
                              className={`badge admin-msg-status-${msg.status}`}
                              style={{ marginLeft: '0.6rem' }}
                            >
                              {getMessageStatusLabel(msg.status)}
                            </span>
                          </h4>
                          <p className="enquiry-property-ref">
                            <strong>{msg.subject}</strong> • {new Date(msg.createdAt).toLocaleString()}
                          </p>
                        </div>

                        <div className="enquiry-controls">
                          <select
                            className="form-input status-select"
                            value={msg.status}
                            onChange={(e) => handleMessageStatusChange(msg._id, e.target.value)}
                          >
                            <option value="new">{t('admin.msgNew')}</option>
                            <option value="read">{t('admin.msgRead')}</option>
                            <option value="resolved">{t('admin.msgResolved')}</option>
                          </select>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteMessage(msg._id)}
                          >
                            {t('common.delete')}
                          </button>
                        </div>
                      </div>

                      <p className="enquiry-message">{msg.message}</p>

                      {msg.adminReply && (
                        <div className="admin-reply-bubble">
                          <strong>{t('admin.adminReplyLabel')}:</strong> {msg.adminReply}
                        </div>
                      )}

                      <div className="enquiry-contact-bar" style={{ marginBottom: '0.85rem' }}>
                        <a href={`mailto:${msg.senderEmail}`}>✉ {msg.senderEmail}</a>
                        {msg.senderPhone && (
                          <a href={`tel:${msg.senderPhone}`}>📞 {msg.senderPhone}</a>
                        )}
                      </div>

                      <form onSubmit={(e) => handleSendAdminReply(e, msg._id)} className="admin-chat-reply-box">
                        <input
                          type="text"
                          className="form-input"
                          placeholder={t('admin.replyPlaceholder')}
                          value={replyByMessage[msg._id] ?? ''}
                          onChange={(e) =>
                            setReplyByMessage((prev) => ({ ...prev, [msg._id]: e.target.value }))
                          }
                        />
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={sendingReplyId === msg._id || !(replyByMessage[msg._id] || '').trim()}
                        >
                          {sendingReplyId === msg._id ? t('admin.sendingReply') : t('admin.sendReply')}
                        </button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
