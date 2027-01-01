import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useLabPricing, labBookPrice, labDeliveryCharge } from '../services/labPricing';
import { 
  Package, 
  Calendar, 
  MapPin, 
  CreditCard, 
  ShieldCheck, 
  Truck, 
  Copy, 
  Check, 
  Headphones, 
  Mail, 
  Phone, 
  ShoppingBag, 
  CheckCircle2, 
  Printer, 
  Clock, 
  ArrowLeft, 
  AlertCircle, 
  FileText, 
  ExternalLink,
  DollarSign
} from 'lucide-react';
import OrderStatusProgressBar from '../component/OrderStatusProgressBar';
import Klimage from '../assets/klimage.png';
import './ViewOrderDetailsPage.css';

const STATUS_COLORS = {
  placed: '#ea580c',
  printed: '#8b5cf6',
  'out for delivery': '#2563eb',
  delivered: '#16a34a',
  cancelled: '#dc2626'
};

const ViewOrderDetailsPage = () => {
  const { orderid } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const labSettings = useLabPricing();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    const fetchOrder = async () => {
      setLoading(true);
      setError('');
      const { data, error } = await supabase
        .from('orders')
        .select('*, order_items(*, product:product_id(*))')
        .eq('id', orderid)
        .single();
      if (error || !data) {
        setError('Order not found');
        setOrder(null);
      } else {
        setOrder(data);
      }
      setLoading(false);
    };
    fetchOrder();
  }, [orderid]);

  const handleCopyId = (id) => {
    navigator.clipboard.writeText(String(id));
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const deliveryCharge = labDeliveryCharge(order?.total || 0, labSettings);

  const calculateItemBasePrice = (item) => labBookPrice(item.product, item.page_type, labSettings);

  const calculateItemPrice = (item) => {
    if (item.price != null) {
      return Number(item.price);
    }
    return calculateItemBasePrice(item);
  };

  if (loading) {
    return (
      <div className="view-order-root">
        <div className="order-details-skeleton-wrapper">
          <div className="skeleton-card header-skel"></div>
          <div className="skeleton-card content-skel"></div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="view-order-root">
        <div className="order-not-found-card glass-panel">
          <div className="error-icon-box">
            <AlertCircle size={36} />
          </div>
          <h2>Order Not Found</h2>
          <p>We couldn't retrieve order details for ID: <code>#{orderid}</code></p>
          <div className="error-actions">
            <button className="btn-primary-gradient" onClick={() => navigate('/orders')}>
              <ArrowLeft size={16} />
              <span>Back to My Orders</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const statusKey = (order.status || 'placed').toLowerCase();
  const statusColor = STATUS_COLORS[statusKey] || '#ea580c';
  const formattedDate = new Date(order.created_at).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  const formattedTime = new Date(order.created_at).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const shortId = String(order.id).length > 12 ? `${String(order.id).substring(0, 8)}...` : String(order.id);
  const isPaid = ['online','razorpay'].includes(order.payment_method) || order.status === 'confirmed' || order.status === 'delivered';

  return (
    <div className="view-order-root">
      <div className="view-order-container">
        {/* Navigation Back Header */}
        <div className="top-navigation-bar">
          <button className="back-link-button" onClick={() => navigate('/orders')}>
            <ArrowLeft size={16} />
            <span>Back to All Orders</span>
          </button>
        </div>

        {/* Hero Header Card */}
        <div className="view-order-hero-card glass-panel">
          <div className="hero-left-info">
            <div className="hero-badge">
              <Package size={14} />
              <span>📦 Order Details</span>
            </div>

            <div className="order-id-heading-row">
              <h1>Order #{shortId}</h1>
              <button className="copy-order-btn" onClick={() => handleCopyId(order.id)} title="Copy full Order ID" aria-label="Copy full order ID">
                {copiedId ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
              </button>
            </div>

            <p className="hero-placed-date">
              <Calendar size={14} />
              <span>Placed on <strong>{formattedDate}</strong> at {formattedTime}</span>
            </p>
          </div>

          <div className="hero-right-badges">
            <div className="order-status-pill" style={{ background: statusColor }}>
              <span className="status-dot"></span>
              <span className="status-text">{order.status}</span>
            </div>

            <div className="hero-total-amount">
              <span className="amount-lbl">Total Amount</span>
              <span className="amount-val">₹{order.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* 2-Column Dashboard Grid */}
        <div className="view-order-dashboard-grid">
          {/* Left Column (70% Width): Tracking Timeline, Products, Address */}
          <div className="view-order-left-column">
            {/* Tracking Stepper Card */}
            <div className="section-card glass-panel">
              <div className="section-card-header">
                <Truck size={20} className="section-header-icon" />
                <div>
                  <h3>Order Tracking & Status</h3>
                  <p>Estimated Delivery: {order.delivery_time ? new Date(order.delivery_time).toLocaleString() : '36–48 Hours Doorstep Delivery'}</p>
                </div>
              </div>

              <div className="timeline-stepper-box">
                <OrderStatusProgressBar status={order.status} />
              </div>
            </div>

            {/* Product Items List Section */}
            <div className="section-card glass-panel">
              <div className="section-card-header">
                <ShoppingBag size={20} className="section-header-icon" />
                <div>
                  <h3>Purchased Items ({order.order_items?.length || 0})</h3>
                  <p>Detailed breakdown of your printed lab workbooks</p>
                </div>
              </div>

              <div className="order-products-stack">
                {order.order_items.map((item) => {
                  const unitPrice = calculateItemPrice(item);
                  const itemTotal = (unitPrice * item.quantity).toFixed(2);

                  return (
                    <div key={item.id} className="view-product-card glass-panel">
                      {/* Constrained Product Image Thumbnail */}
                      <div className="order-product-thumb-frame">
                        <img
                          src={item.product?.images || item.product?.image || Klimage}
                          alt={item.product?.name || 'Workbook'}
                          className="order-product-thumb"
                          loading="lazy" decoding="async"
                          onError={(e) => { if (!e.currentTarget.dataset.fbk) { e.currentTarget.dataset.fbk = '1'; e.currentTarget.src = Klimage; } }}
                        />
                      </div>

                      <div className="product-details-content">
                        <h4 className="product-name">{item.product?.name}</h4>
                        
                        <div className="product-chips-row">
                          <span className="product-chip code">Code: {item.product?.code}</span>
                          <span className="product-chip pages">Pages: {item.product?.pages}</span>
                          <span className="product-chip print">{item.page_type === 'single' ? 'Single Side' : 'Double Side'}</span>
                        </div>

                        <div className="product-price-breakup-row">
                          <div className="qty-price-text">
                            <span>Qty: <strong>{item.quantity}</strong></span>
                            <span className="bullet-dot">•</span>
                            <span className="unit-price-stack">
                              <span className="unit-price">₹{unitPrice.toFixed(2)}</span>
                            </span>
                          </div>
                          <div className="item-subtotal-box">
                            <span className="subtotal-lbl">Subtotal:</span>
                            <span className="subtotal-val">₹{itemTotal}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Delivery Address Card */}
            <div className="section-card glass-panel">
              <div className="section-card-header">
                <MapPin size={20} className="section-header-icon" />
                <div>
                  <h3>Delivery Address</h3>
                  <p>Workbook shipping location specified during checkout</p>
                </div>
              </div>

              <div className="address-display-box">
                <pre>{order.address}</pre>
              </div>
            </div>
          </div>

          {/* Right Column (30% Width): Summary, Payment, Quick Actions, Support */}
          <div className="view-order-right-column">
            {/* Sticky Order Summary Card */}
            <div className="side-summary-card glass-panel">
              <h3 className="side-card-title">💰 Price Summary</h3>
              
              <div className="price-breakup-list">
                {(() => {
                  // Display arithmetic only: items base is the sum of the
                  // line prices shown above; GST & processing is the
                  // remainder of the stored grand total after items +
                  // delivery (a coupon can make it negative — then we
                  // just say Included rather than invent a number).
                  const itemsBase = (order.order_items || []).reduce(
                    (sum, item) => sum + calculateItemPrice(item) * (item.quantity || 1), 0);
                  const gstProcessing = order.total - itemsBase - deliveryCharge;
                  return (
                    <>
                      <div className="price-breakup-row">
                        <span>Items Base Total</span>
                        <span className="b-val">₹{itemsBase.toFixed(2)}</span>
                      </div>
                      <div className="price-breakup-row">
                        <span>Delivery Charges</span>
                        <span className="b-val free">{deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}</span>
                      </div>
                      <div className="price-breakup-row">
                        <span>GST & Processing</span>
                        <span className="b-val">{gstProcessing >= 0.005 ? `₹${gstProcessing.toFixed(2)}` : 'Included'}</span>
                      </div>
                    </>
                  );
                })()}

                <div className="summary-divider"></div>

                <div className="price-breakup-row total-row">
                  <span>Grand Total</span>
                  <span className="grand-total-val">₹{order.total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Payment Information Card */}
            <div className="side-card glass-panel">
              <h3 className="side-card-title">💳 Payment Information</h3>
              
              <div className="payment-info-stack">
                <div className="payment-info-row">
                  <span className="p-lbl">Method</span>
                  <span className="p-val">
                    {['online','razorpay'].includes(order.payment_method) ? 'Online Payment (UPI)' : 'Cash on Delivery (COD)'}
                  </span>
                </div>

                <div className="payment-info-row">
                  <span className="p-lbl">Status</span>
                  <span className={`payment-status-tag ${isPaid ? 'paid' : 'pending'}`}>
                    {isPaid ? 'Paid' : 'Pending Payment'}
                  </span>
                </div>

                <div className="payment-info-row">
                  <span className="p-lbl">Amount</span>
                  <span className="p-val font-bold">₹{order.total.toFixed(2)}</span>
                </div>

                {order.razorpay_payment_id && (
                  <div className="payment-info-row">
                    <span className="p-lbl">Txn ID</span>
                    <span className="p-val txn-code" title={order.razorpay_payment_id}>
                      {order.razorpay_payment_id}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Actions Card */}
            <div className="side-card glass-panel">
              <h3 className="side-card-title">⚡ Quick Actions</h3>
              
              <div className="quick-actions-stack">
                <button className="btn-action-primary" onClick={() => navigate('/orders')}>
                  <Package size={16} />
                  <span>View All Orders</span>
                </button>

                <button className="btn-action-outline" onClick={() => navigate('/workbook')}>
                  <ShoppingBag size={16} />
                  <span>Browse Workbooks</span>
                </button>
              </div>
            </div>

            {/* Support Card */}
            <div className="side-card support-side-card glass-panel">
              <div className="support-card-header">
                <Headphones size={20} className="support-icon" />
                <div>
                  <h4>Need Order Support?</h4>
                  <p>Contact our student helpdesk for fast resolution.</p>
                </div>
              </div>

              <div className="support-contact-list">
                <a href="tel:+918863035205" className="support-contact-item">
                  <Phone size={14} />
                  <span>+91 8863035205</span>
                </a>
                <a href="mailto:support@padhaixpress.in" className="support-contact-item">
                  <Mail size={14} />
                  <span>support@padhaixpress.in</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ViewOrderDetailsPage;