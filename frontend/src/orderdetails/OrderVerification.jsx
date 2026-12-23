import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useToast } from '../components/ToastContext';
import { Loader2, AlertCircle, Camera, CheckCircle2 } from 'lucide-react';
import './Orderverification.css';

const OrderVerification = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [verificationData, setVerificationData] = useState({});
  const [uploading, setUploading] = useState({});

  useEffect(() => {
    fetchOrderDetails();
  }, [orderId]);

  const fetchOrderDetails = async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*, product:product_id(*))')
        .eq('id', orderId)
        .single();

      if (error) throw error;
      setOrder(data);

      const initialData = {};
      data.order_items.forEach(item => {
        initialData[item.id] = {
          order_item_id: item.id,
          issue_type: 'none',
          description: '',
          image_url: null,
          quantity: 1
        };
      });
      setVerificationData(initialData);
    } catch (err) {
      console.error('Fetch Error:', err);
      showToast('Failed to load order details', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleIssueChange = (itemId, field, value) => {
    setVerificationData(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [field]: value }
    }));
  };

  const handleImageUpload = async (itemId, file) => {
    if (!file) return;
    
    setUploading(prev => ({ ...prev, [itemId]: true }));
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${orderId}/${itemId}_${Math.random()}.${fileExt}`;
      const filePath = `issues/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('order-issues')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('order-issues')
        .getPublicUrl(filePath);

      const publicUrl = publicUrlData.publicUrl;

      handleIssueChange(itemId, 'image_url', publicUrl);
      showToast('Image uploaded successfully');
    } catch (err) {
      console.error('Upload error:', err);
      showToast('Failed to upload image. Ensure "order-issues" bucket exists.', 'error');
    } finally {
      setUploading(prev => ({ ...prev, [itemId]: false }));
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const issues = Object.values(verificationData)
        .filter(data => data.issue_type !== 'none')
        .map(data => ({
          order_item_id: data.order_item_id,
          issue_type: data.issue_type,
          description: data.description,
          image_url: data.image_url,
          quantity: data.quantity
        }));

      const { error } = await supabase.rpc('submit_order_verification', {
        p_order_id: orderId,
        p_issues: issues
      });

      if (error) throw error;

      showToast('Verification submitted successfully!');
      navigate('/orders');
    } catch (err) {
      console.error('Submit error:', err);
      showToast(err.message || 'Failed to submit verification. Check SQL functions.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="verification-loader">
        <Loader2 className="loader-spinner" size={40} />
      </div>
    );
  }

  if (!order) {
    return <div className="verification-not-found">Order not found</div>;
  }

  const deliveredAt = new Date(order.delivered_at || order.created_at);
  const isExpired = (new Date() - deliveredAt) / (1000 * 60 * 60) > 48;

  return (
    <div className="verification-container">
      <div className="verification-header">
        <div className="header-info">
          <h1 className="header-title">Verify Your Books</h1>
          <p className="header-subtitle">Order ID: #{orderId.slice(0, 8)}</p>
        </div>
        <div className="header-status">
          <p className="status-label">Verification Window</p>
          <p className={`status-value ${isExpired ? 'status-expired' : 'status-active'}`}>
            {isExpired ? "Expired" : "48 Hours Active"}
          </p>
        </div>
      </div>
      
      {isExpired && (
        <div className="verification-alert">
          <AlertCircle size={24} />
          <p>The 48-hour verification window has expired. You can no longer raise issues through the portal.</p>
        </div>
      )}

      <div className="verification-items">
        {order.order_items.map(item => (
          <div key={item.id} className="item-card">
            <div className="item-header">
              <div className="item-info">
                <h3 className="item-title">{item.book_name || item.product?.name || 'Loading book details...'}</h3>
                <p className="item-quantity">Quantity Ordered: {item.quantity}</p>
              </div>
              <div className="item-actions">
                {['none', 'missing', 'damaged', 'wrong_print'].map(type => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={verificationData[item.id]?.issue_type === type}
                    disabled={isExpired}
                    onClick={() => handleIssueChange(item.id, 'issue_type', type)}
                    className={`issue-button ${verificationData[item.id]?.issue_type === type ? 'issue-button-active' : 'issue-button-inactive'}`}
                  >
                    {type === 'none' ? '✅ NO ISSUE' : type.replace('_', ' ').toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {verificationData[item.id]?.issue_type !== 'none' && (
              <div className="item-details">
                <div className="detail-group">
                  <label className="detail-label" htmlFor={`qty-${item.id}`}>Quantity Affected</label>
                  <select
                    id={`qty-${item.id}`}
                    value={verificationData[item.id].quantity}
                    onChange={(e) => handleIssueChange(item.id, 'quantity', parseInt(e.target.value))}
                    className="detail-select"
                    style={{ padding: '8px', borderRadius: '12px', border: '1px solid #ddd', marginBottom: '10px', width: '110px', minHeight: '44px', fontSize: '16px' }}
                  >
                    {[...Array(item.quantity)].map((_, i) => (
                      <option key={i+1} value={i+1}>{i+1}</option>
                    ))}
                  </select>
                </div>
                <div className="detail-group">
                  <label className="detail-label" htmlFor={`desc-${item.id}`}>Problem Description</label>
                  <textarea
                    id={`desc-${item.id}`}
                    disabled={isExpired}
                    value={verificationData[item.id].description}
                    onChange={(e) => handleIssueChange(item.id, 'description', e.target.value)}
                    className="detail-textarea"
                    placeholder="Briefly describe the issue..."
                    rows="3"
                  />
                </div>

                {(verificationData[item.id].issue_type === 'damaged' || verificationData[item.id].issue_type === 'wrong_print') && (
                  <div className="detail-group">
                    <label className="detail-label" htmlFor={`upload-${item.id}`}>Upload Photo Evidence</label>
                    <div className="upload-container">
                      <label className={`upload-button ${uploading[item.id] ? 'upload-button-loading' : ''}`}>
                        <Camera size={20} className="upload-icon" />
                        <span className="upload-text">{uploading[item.id] ? 'Uploading...' : 'Take/Select Photo'}</span>
                        <input
                          id={`upload-${item.id}`}
                          type="file"
                          accept="image/*"
                          className="upload-input"
                          disabled={isExpired || uploading[item.id]}
                          onChange={(e) => handleImageUpload(item.id, e.target.files[0])}
                        />
                      </label>
                      {verificationData[item.id].image_url && (
                        <div className="upload-success">
                          <CheckCircle2 size={16} />
                          Image Ready
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="verification-footer">
        <button
          onClick={() => navigate('/orders')}
          className="footer-button footer-button-secondary"
        >
          Back to Orders
        </button>
        <button
          onClick={handleSubmit}
          disabled={isExpired || submitting}
          className="footer-button footer-button-primary"
        >
          {submitting && <Loader2 size={20} className="loader-spinner" />}
          {submitting ? 'Submitting...' : 'Submit All Verifications'}
        </button>
      </div>
    </div>
  );
};

export default OrderVerification;