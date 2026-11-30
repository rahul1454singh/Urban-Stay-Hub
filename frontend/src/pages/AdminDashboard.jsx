import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  getAdminStats,
  getAdminOwners,
  fetchOwnerDocumentBlob,
  updateOwnerVerification,
  getReportedProperties,
  handleReportedProperty
} from '../services/api';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [owners, setOwners] = useState([]);
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [reportedProperties, setReportedProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [noteByOwner, setNoteByOwner] = useState({});

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, ownersRes, reportsRes] = await Promise.all([
        getAdminStats(),
        getAdminOwners(ownerFilter !== 'all' ? { verificationStatus: ownerFilter } : {}),
        getReportedProperties()
      ]);

      if (statsRes.data.success) setStats(statsRes.data.stats);
      if (ownersRes.data.success) setOwners(ownersRes.data.owners || []);
      if (reportsRes.data.success) setReportedProperties(reportsRes.data.properties || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  }, [ownerFilter]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handlePreviewDocument = async (ownerId) => {
    try {
      const res = await fetchOwnerDocumentBlob(ownerId);
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to open document');
    }
  };

  const handleVerificationDecision = async (ownerId, status) => {
    try {
      const res = await updateOwnerVerification(ownerId, {
        status,
        note: noteByOwner[ownerId] || ''
      });
      if (res.data.success) {
        toast.success(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update verification');
    }
  };

  const handleReportAction = async (propertyId, action) => {
    try {
      const res = await handleReportedProperty(propertyId, action);
      if (res.data.success) {
        toast.success(res.data.message);
        loadAdminData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resolve report');
    }
  };

  return (
    <div className="dashboard-container dashboard-wide">
      <div className="dashboard-header">
        <div>
          <h2>Admin Control Panel</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Review owner verification documents, moderate reported listings, and monitor platform activity
          </p>
        </div>
      </div>

      <div className="dashboard-tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Platform Overview
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'owners' ? 'active' : ''}`}
          onClick={() => setActiveTab('owners')}
        >
          Owner Verifications ({stats?.pendingVerifications ?? 0} pending)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          Reported Properties ({reportedProperties.length})
        </button>
      </div>

      {loading ? (
        <div className="page-loading">Loading admin dashboard...</div>
      ) : (
        <>
          {activeTab === 'overview' && stats && (
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">Registered Owners</span>
                <strong className="stat-value">{stats.totalOwners}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Pending Verifications</span>
                <strong className="stat-value">{stats.pendingVerifications}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Approved Owners</span>
                <strong className="stat-value">{stats.approvedOwners}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total Properties</span>
                <strong className="stat-value">{stats.totalProperties}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Available Listings</span>
                <strong className="stat-value">{stats.availableProperties}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Flagged Listings</span>
                <strong className="stat-value">{stats.flaggedProperties}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Total Enquiries</span>
                <strong className="stat-value">{stats.totalEnquiries}</strong>
              </div>
            </div>
          )}

          {activeTab === 'owners' && (
            <div className="owner-properties-section">
              <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h3>Registered Property Owners</h3>
                  <p>Inspect uploaded IDs and approve or reject verification.</p>
                </div>
                <select
                  className="form-input status-select"
                  value={ownerFilter}
                  onChange={(e) => setOwnerFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              {owners.length === 0 ? (
                <div className="empty-state-box">No owners found for the selected filter.</div>
              ) : (
                <div className="admin-list">
                  {owners.map((item) => (
                    <div key={item.id} className="admin-card-row">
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
                            {item.verificationStatus.toUpperCase()}
                          </span>
                          <span className="badge badge-type">{item.propertyCount} Properties</span>
                        </div>
                        <h4>{item.fullName}</h4>
                        <p className="owner-property-meta">
                          ✉ {item.email} • 📞 {item.phone} • Joined {new Date(item.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="admin-card-controls">
                        {item.hasDocument ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handlePreviewDocument(item.id)}
                          >
                            View ID Document
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No ID uploaded</span>
                        )}

                        <input
                          type="text"
                          className="form-input admin-note-input"
                          placeholder="Optional review note..."
                          value={noteByOwner[item.id] ?? item.verificationNote ?? ''}
                          onChange={(e) =>
                            setNoteByOwner((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                        />

                        <div className="admin-btn-group">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleVerificationDecision(item.id, 'approved')}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleVerificationDecision(item.id, 'rejected')}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="owner-properties-section">
              <div className="section-header">
                <h3>Reported Property Listings</h3>
                <p>Review community reports and take moderation action.</p>
              </div>

              {reportedProperties.length === 0 ? (
                <div className="empty-state-box">No reported properties at this time.</div>
              ) : (
                <div className="admin-list">
                  {reportedProperties.map((prop) => (
                    <div key={prop._id} className="admin-card-row">
                      <div className="admin-card-main">
                        <div className="owner-property-badges">
                          <span className={`badge ${prop.isFlagged ? 'badge-unverified' : 'badge-verified'}`}>
                            {prop.isFlagged ? 'Flagged' : 'Resolved'}
                          </span>
                          <span className="badge badge-type">{prop.reports?.length || 0} Reports</span>
                        </div>
                        <h4>
                          <Link to={`/properties/${prop._id}`}>{prop.title}</Link>
                        </h4>
                        <p className="owner-property-meta">
                          Owner: {prop.owner?.fullName} ({prop.owner?.email}) • {prop.address}, {prop.city}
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
                          Dismiss
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleReportAction(prop._id, 'unpublish')}
                        >
                          Unpublish
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleReportAction(prop._id, 'delete')}
                        >
                          Delete Property
                        </button>
                      </div>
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
