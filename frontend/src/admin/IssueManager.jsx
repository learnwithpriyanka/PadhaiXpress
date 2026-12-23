import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { useToast } from '../components/ToastContext';
import { Loader2, ExternalLink, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import AdminSidebar from './AdminSidebar';
import './IssueManager.css';

const IssueManager = () => {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    fetchIssues();
  }, []);

  const fetchIssues = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('order_issues')
        .select('*, order:order_id(*), item:order_item_id(*)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setIssues(data || []);
    } catch (err) {
      console.error('Error fetching issues:', err);
      showToast('Failed to fetch issues', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (issueId, newStatus) => {
    try {
      const { error } = await supabase.rpc('resolve_order_issue', {
        p_issue_id: issueId,
        p_new_status: newStatus,
        p_item_status: newStatus === 'resolved' ? 'replaced' : 'replacement_pending'
      });

      if (error) throw error;
      
      showToast(`Issue marked as ${newStatus.replace('_', ' ')}`);
      fetchIssues();
    } catch (err) {
      console.error('Error updating issue:', err);
      showToast('Failed to update issue', 'error');
    }
  };

  return (
    <div className="issue-manager-wrapper">
      <AdminSidebar />
      
      <div className="issue-manager-container">
        <div className="issue-manager-content">
          
          {/* Header */}
          <div className="issue-header">
            <div className="header-text">
              <h1 className="header-title">Order Issues Management</h1>
              <p className="header-subtitle">View and resolve customer reported problems</p>
            </div>
            <button 
              onClick={fetchIssues} 
              className="refresh-button"
            >
              <Loader2 size={18} className={loading ? "refresh-icon-spin" : "refresh-icon"} />
              <span className="refresh-text">Refresh Data</span>
            </button>
          </div>

          {/* Loading State */}
          {loading && issues.length === 0 ? (
            <div className="loading-container">
              <Loader2 className="loading-spinner" size={40} />
            </div>
          ) : (
            <div className="issues-grid">
              {/* Empty State */}
              {issues.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🎉</div>
                  <h3 className="empty-title">No issues reported!</h3>
                  <p className="empty-subtitle">All customers seem happy with their orders.</p>
                </div>
              ) : (
                issues.map(issue => (
                  <div key={issue.id} className="issue-card">
                    <div className="issue-card-layout">
                      
                      {/* Left Side: Issue Details */}
                      <div className="issue-details">
                        <div className="issue-badges">
                          <span className={`status-badge status-${issue.status.replace('_', '-')}`}>
                            {issue.status.replace('_', ' ')}
                          </span>
                          <span className="order-id">
                            Order #{issue.order_id.slice(0, 8)}...
                          </span>
                        </div>
                        
                        <h3 className="issue-book-name">
                          {issue.item?.book_name || 'Book Details Missing'} (Qty: {issue.quantity || 1})
                        </h3>
                        
                        <p className="issue-type">
                          <AlertTriangle size={18} />
                          {issue.issue_type.toUpperCase().replace('_', ' ')}
                        </p>
                        
                        <div className="issue-description-box">
                          <span className="description-label">Customer Description</span>
                          <p className="description-text">
                            {issue.description || 'No description provided by the customer.'}
                          </p>
                        </div>

                        <div className="issue-metadata">
                          <div className="metadata-item">
                            <span className="metadata-label">Customer User ID</span>
                            <p className="metadata-value">{issue.order?.user_id}</p>
                          </div>
                          <div className="metadata-item">
                            <span className="metadata-label">Reported At</span>
                            <p className="metadata-value">
                              {new Date(issue.created_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Right Side: Actions & Proof */}
                      <div className="issue-actions">
                        <span className="actions-label">Verification & Actions</span>
                        
                        {issue.image_url ? (
                          <a 
                            href={issue.image_url} 
                            target="_blank" 
                            rel="noreferrer"
                            className="image-preview"
                          >
                            <img 
                              src={issue.image_url} 
                              alt="Proof" 
                              className="preview-image" loading="lazy" decoding="async"
                              onError={(e) => {
                                console.error('Image failed to load:', issue.image_url);
                                e.target.style.display = 'none';
                                e.target.parentElement.classList.add('image-load-error');
                              }}
                            />
                            <div className="image-overlay">
                              <ExternalLink size={16} /> View Full Image
                            </div>
                          </a>
                        ) : (
                          <div className="image-placeholder">
                            <AlertTriangle size={24} />
                            <span className="placeholder-text">No image provided</span>
                          </div>
                        )}
                        
                        <div className="action-buttons">
                          {issue.status === 'open' && (
                            <button 
                              onClick={() => handleUpdateStatus(issue.id, 'in_progress')}
                              className="action-button action-button-progress"
                            >
                              <Clock size={18} /> Mark In Progress
                            </button>
                          )}
                          {issue.status !== 'resolved' && (
                            <button 
                              onClick={() => handleUpdateStatus(issue.id, 'resolved')}
                              className="action-button action-button-resolve"
                            >
                              <CheckCircle size={18} /> Resolve Issue
                            </button>
                          )}
                          {issue.status === 'resolved' && (
                            <div className="action-button action-button-resolved">
                              <CheckCircle size={18} /> Issue Resolved
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default IssueManager;