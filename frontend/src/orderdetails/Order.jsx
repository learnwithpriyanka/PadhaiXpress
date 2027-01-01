import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { createRetryPaymentOrder, verifyPayment, cancelOrder } from '../services/api';
import { useNavigate } from 'react-router-dom';
import { 
  Package, 
  Search, 
  Filter, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Printer, 
  Truck, 
  Copy, 
  Check, 
  Eye, 
  CreditCard, 
  Trash2, 
  Phone, 
  BookOpen, 
  ShieldCheck, 
  Sparkles, 
  RotateCcw,
  FileText,
  User,
  MapPin,
  Tag,
  ArrowRight,
  HelpCircle
} from 'lucide-react';
import Klimage from '../assets/klimage.png';
import './Order.css';

const STATUS_FLOW = ['Placed', 'Printed', 'Out for Delivery', 'Delivered'];

const STATUS_COLORS = {
  Placed: '#ea580c', // Orange
  Printed: '#d97706', // Amber (brand-warm)
  'Out for Delivery': '#2563eb', // Blue
  Delivered: '#16a34a', // Green
  Cancelled: '#dc2626', // Red
};

// Cancellation rule: only while still in the initial Placed stage.
// Raw pre-print statuses differ per order type (see backend
// authController.cancelOrder, which enforces the same rule).
const CANCELLABLE_RAW = {
  regular: ['placed', 'pending', 'paid', 'confirmed'],
  custom: ['placed', 'accepted_by_printer'],
};
const canCancelOrder = (order) =>
  (CANCELLABLE_RAW[order.orderType] || []).includes(
    String(order.status || '').toLowerCase()
  );

function normalizeStatus(raw) {
  const v = (raw || '').toString().toLowerCase();
  if (v === 'placed') return 'Placed';
  if (v === 'printed' || v === 'in print' || v === 'print' || v === 'printing') return 'Printed';
  if (v === 'out for delivery' || v === 'out_for_delivery' || v === 'outfordelivery' || v === 'shipped') return 'Out for Delivery';
  if (v === 'delivered') return 'Delivered';
  if (v === 'cancelled' || v === 'canceled') return 'Cancelled';
  return 'Placed';
}

const Order = () => {
  const [orderHistory, setOrderHistory] = useState([]);
  const [loading, setLoading] = useState({});
  const [cancelLoading, setCancelLoading] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [copiedId, setCopiedId] = useState(null);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchOrderHistory = async () => {
      setOrdersLoading(true);
      setOrdersError('');
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) { setOrdersLoading(false); return; }

      try {
        // Fetch regular orders with product details
        const { data: regularOrders, error: regularError } = await supabase
          .from('orders')
          .select('*, order_items(*, product:product_id(*))')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        // Fetch custom workbook orders
        const { data: customOrders, error: customError } = await supabase
          .from('custom_workbook_orders')
          .select('*')
          .eq('user_id', user.id)
          .order('placed_at', { ascending: false });

        if (regularError) console.error('Error fetching regular orders:', regularError);
        if (customError) console.error('Error fetching custom orders:', customError);
        if (regularError || customError) {
          setOrdersError('Some orders could not be loaded. Check your connection and retry.');
        }

        // Combine and format orders
        const formattedRegularOrders = (regularOrders || []).map(order => ({
          ...order,
          orderType: 'regular',
          displayDate: order.created_at,
          displayTotal: order.total,
          normalizedStatus: normalizeStatus(order.status)
        }));

        const formattedCustomOrders = (customOrders || []).map(order => ({
          ...order,
          orderType: 'custom',
          displayDate: order.placed_at,
          displayTotal: order.total_amount,
          normalizedStatus: normalizeStatus(order.status)
        }));

        // Combine and sort by date
        const allOrders = [...formattedRegularOrders, ...formattedCustomOrders]
          .sort((a, b) => new Date(b.displayDate) - new Date(a.displayDate));

        setOrderHistory(allOrders);
      } catch (error) {
        console.error('Error fetching order history:', error);
        setOrdersError('Orders could not be loaded. Check your connection and retry.');
      } finally {
        setOrdersLoading(false);
      }
    };

    fetchOrderHistory();
  }, [reloadKey]);

  const handleCopyId = (id) => {
    navigator.clipboard.writeText(String(id));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleViewDetails = (order) => {
    if (order.orderType === 'custom') {
      navigate(`/custom-workbook-details/${order.id}`);
    } else {
      navigate(`/viewdetails/${order.id}`);
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayNow = async (order) => {
    const s = order.normalizedStatus || normalizeStatus(order.status);
    if (s === 'Cancelled' || s === 'Delivered') return;
    setLoading(prev => ({ ...prev, [order.id]: true }));
    try {
      await loadRazorpayScript();
      if (!window.Razorpay) {
        alert('Payment gateway is loading. Please try again in a moment.');
        setLoading(prev => ({ ...prev, [order.id]: false }));
        return;
      }

      // Secure retry (Phase 2): the server creates the Razorpay order
      // for this order's own stored total — the browser never sets the
      // amount. The payment is only recorded as paid after the server
      // verifies the signature and confirms it with Razorpay.
      let serverOrder;
      try {
        serverOrder = await createRetryPaymentOrder(order.id);
      } catch (err) {
        alert('Could not start payment: ' + err.message);
        setLoading(prev => ({ ...prev, [order.id]: false }));
        return;
      }

      await supabase
        .from('orders')
        .update({ payment_method: 'processing', status: 'payment_processing' })
        .eq('id', order.id);

      const options = {
        key: serverOrder.key_id,
        amount: serverOrder.amount, // paise, the order's stored total
        currency: serverOrder.currency || 'INR',
        name: 'PadhaiXpress',
        description: `Payment for Order #${order.id}`,
        order_id: serverOrder.order_id,
        theme: { color: '#ea580c' },
        modal: {
          ondismiss: function () {
            supabase
              .from('orders')
              .update({ payment_method: 'cod', status: 'pending' })
              .eq('id', order.id);
            setLoading(prev => ({ ...prev, [order.id]: false }));
          },
        },
        prefill: { name: 'Customer', email: 'customer@example.com' },
        handler: async function (response) {
          try {
            const verification = await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (!verification.verified) {
              throw new Error('Payment could not be verified.');
            }
          } catch (err) {
            // Put the order back to a retryable state. If money was
            // captured, the server recorded the payment for
            // reconciliation — the customer must not pay again blindly.
            await supabase
              .from('orders')
              .update({ payment_method: 'cod', status: 'pending' })
              .eq('id', order.id);
            alert(
              'Payment verification failed: ' +
                err.message +
                ' If money was deducted, please contact support with payment ID ' +
                response.razorpay_payment_id +
                '.'
            );
            setLoading(prev => ({ ...prev, [order.id]: false }));
            return;
          }

          let retryCount = 0;
          const maxRetries = 3;
          const updateOrder = async () => {
            try {
              const { error: updateError } = await supabase
                .from('orders')
                .update({
                  payment_method: 'online',
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature,
                  status: 'confirmed',
                })
                .eq('id', order.id);
              if (updateError) throw updateError;

              const { data: orders, error } = await supabase
                .from('orders')
                .select('*, order_items(*, product:product_id(*))')
                .eq('user_id', (await supabase.auth.getUser()).data.user.id)
                .order('created_at', { ascending: false });
              if (!error) setOrderHistory(orders);

              alert('Payment successful! Your order has been updated.');
              setLoading(prev => ({ ...prev, [order.id]: false }));
              return true;
            } catch (err) {
              retryCount++;
              if (retryCount < maxRetries) {
                setTimeout(updateOrder, 1000);
                return false;
              } else {
                alert('Payment successful but order update failed. Please contact support.');
                setLoading(prev => ({ ...prev, [order.id]: false }));
                return false;
              }
            }
          };
          updateOrder();
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error) {
      alert('Failed to initiate payment. Please try again.');
      setLoading(prev => ({ ...prev, [order.id]: false }));
    }
  };

  const handleCancelOrder = async (order) => {
    if (!order || !canCancelOrder(order)) return;
    if (!window.confirm('Cancel this order? This action cannot be undone.')) return;
    try {
      setCancelLoading((p) => ({ ...p, [order.id]: true }));
      // Server enforces Placed-only; a 409 means printing already
      // started, so refresh the card to its real status.
      await cancelOrder(order.id, order.orderType);
      setOrderHistory((list) => list.map((o) => (
        o.orderType === order.orderType && o.id === order.id
          ? { ...o, status: 'cancelled', normalizedStatus: 'Cancelled' }
          : o
      )));
      alert('Order cancelled.');
    } catch (err) {
      alert(err?.message || 'Failed to cancel the order. Please try again.');
      setReloadKey((k) => k + 1);
    } finally {
      setCancelLoading((p) => ({ ...p, [order.id]: false }));
    }
  };

  // Filtered & Sorted Order List
  const filteredOrders = useMemo(() => {
    return orderHistory.filter((order) => {
      const status = order.normalizedStatus || normalizeStatus(order.status);
      const matchesStatus = statusFilter === 'All' || status === statusFilter;

      const orderIdStr = String(order.id).toLowerCase();
      const search = searchTerm.toLowerCase().trim();
      let matchesSearch = !search || orderIdStr.includes(search);

      if (!matchesSearch && order.order_items) {
        matchesSearch = order.order_items.some(item => 
          item.product?.name?.toLowerCase().includes(search) ||
          item.product?.code?.toLowerCase().includes(search)
        );
      }

      return matchesStatus && matchesSearch;
    }).sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.displayDate) - new Date(b.displayDate);
      }
      return new Date(b.displayDate) - new Date(a.displayDate);
    });
  }, [orderHistory, statusFilter, searchTerm, sortBy]);

  // Statistics calculation
  const totalCount = orderHistory.length;
  const deliveredCount = orderHistory.filter(o => (o.normalizedStatus || normalizeStatus(o.status)) === 'Delivered').length;
  // In Progress = still moving: exclude Delivered AND Cancelled
  // (total - delivered wrongly counted cancelled orders).
  const pendingCount = orderHistory.filter(o => {
    const s = o.normalizedStatus || normalizeStatus(o.status);
    return s !== 'Delivered' && s !== 'Cancelled';
  }).length;

  // "Paid" only when the payment actually captured; an online order that
  // is still pending/failed must not claim Paid.
  const paymentLabel = (order) => {
    if (order.payment_method === 'cod') return 'COD';
    const ps = String(order.payment_status || '').toLowerCase();
    return ps === 'paid' || ps === 'captured' ? 'Paid' : 'Online';
  };

  return (
    <div className="order-history-dashboard">
      <div className="dashboard-container">
        {/* 1. HERO HEADER & STATISTICS CARDS */}
        <div className="dashboard-hero-header">
          <div className="hero-text-block">
            <div className="hero-badge">
              <Package size={14} />
              <span>📦 Orders Dashboard</span>
            </div>
            <h1 className="hero-title">My Orders</h1>
            <p className="hero-subtitle">Track, manage, and review all your workbook purchases & print orders.</p>
          </div>

          <div className="hero-stats-grid">
            <div className="stat-card glass-panel">
              <div className="stat-icon-box total-bg"><BookOpen size={20} /></div>
              <div>
                <div className="stat-value">{ordersLoading ? '…' : totalCount}</div>
                <div className="stat-label">Total Orders</div>
              </div>
            </div>

            <div className="stat-card glass-panel">
              <div className="stat-icon-box success-bg"><CheckCircle2 size={20} /></div>
              <div>
                <div className="stat-value">{ordersLoading ? '…' : deliveredCount}</div>
                <div className="stat-label">Delivered</div>
              </div>
            </div>

            <div className="stat-card glass-panel">
              <div className="stat-icon-box pending-bg"><Clock size={20} /></div>
              <div>
                <div className="stat-value">{ordersLoading ? '…' : pendingCount}</div>
                <div className="stat-label">In Progress</div>
              </div>
            </div>

            <div className="stat-card glass-panel phone-card">
              <div className="stat-icon-box phone-bg"><Phone size={18} /></div>
              <div>
                <div className="stat-value font-sm">+91 8863035205</div>
                <div className="stat-label">Fast Resolution Line</div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. SEARCH & FILTER BAR */}
        <div className="filter-toolbar glass-panel">
          <div className="search-box">
            <Search size={18} className="search-icon" />
            <input
              type="text"
              aria-label="Search by Order ID or workbook"
              placeholder="Search by Order ID or workbook..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="clear-search-btn" onClick={() => setSearchTerm('')} aria-label="Clear search">
                <RotateCcw size={14} />
              </button>
            )}
          </div>

          <div className="filter-controls-group">
            <div className="filter-dropdown-box">
              <Filter size={15} className="dropdown-icon" />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="Placed">Placed</option>
                <option value="Printed">Printed</option>
                <option value="Out for Delivery">Out for Delivery</option>
                <option value="Delivered">Delivered</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            <div className="filter-dropdown-box">
              <Calendar size={15} className="dropdown-icon" />
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </div>
        </div>

        {/* 3. ORDER CARDS LIST */}
        {ordersLoading && orderHistory.length === 0 ? (
          <div className="empty-orders-card glass-panel" role="status">
            <div className="empty-icon-box"><Package size={40} /></div>
            <h3>Loading your orders…</h3>
            <p>One moment — your orders are loading.</p>
          </div>
        ) : ordersError && orderHistory.length === 0 ? (
          <div className="empty-orders-card glass-panel" role="alert">
            <div className="empty-icon-box"><Package size={40} /></div>
            <h3>Orders could not be loaded</h3>
            <p>{ordersError}</p>
            <div className="empty-actions-row">
              <button className="btn-primary-gradient" onClick={() => setReloadKey(k => k + 1)}>
                <RotateCcw size={16} />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : filteredOrders.length > 0 ? (
          <>
          {ordersError && (
            <div className="orders-error-banner" role="alert">
              <span>{ordersError}</span>
              <button onClick={() => setReloadKey(k => k + 1)}>Retry</button>
            </div>
          )}
          <div className="orders-cards-stack">
            {filteredOrders.map((order) => {
              const status = order.normalizedStatus || normalizeStatus(order.status);
              const statusColor = STATUS_COLORS[status] || '#6b7280';
              const currentStepIdx = STATUS_FLOW.indexOf(status);
              const shortId = String(order.id).length > 12 ? `${String(order.id).substring(0, 8)}...` : String(order.id);

              return (
                <div key={`${order.orderType}-${order.id}`} className="order-dashboard-card glass-panel">
                  {/* Top Ribbon */}
                  <div className="card-accent-bar" style={{ background: statusColor }}></div>

                  {/* Header Row */}
                  <div className="order-card-top-row">
                    <div className="order-title-group">
                      <span className={`order-type-chip ${order.orderType}`}>
                        {order.orderType === 'custom' ? '📚 Custom Workbook' : '📖 Lab Workbook'}
                      </span>
                      <div className="order-id-box">
                        <span className="order-id-text" title={`Order ID: #${order.id}`}>#{shortId}</span>
                        <button className="copy-id-btn" onClick={() => handleCopyId(order.id)} title="Copy Order ID" aria-label={`Copy order ID ${order.id}`}>
                          {copiedId === order.id ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                        </button>
                      </div>
                    </div>

                    <div className="order-badges-group">
                      <span className="order-date-chip">
                        <Calendar size={13} />
                        <span>{new Date(order.displayDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      </span>

                      <span className="order-status-badge-pill" style={{ background: statusColor }}>
                        {status}
                      </span>

                      <span className={`payment-status-badge-pill ${order.payment_method}`}>
                        {paymentLabel(order)}
                      </span>
                    </div>
                  </div>

                  {/* 4-Step Status Progress Stepper */}
                  <div className="stepper-progress-box">
                    <div className="stepper-steps-row">
                      {STATUS_FLOW.map((stepLabel, idx) => {
                        const isCompleted = idx <= currentStepIdx;
                        const isActive = idx === currentStepIdx;
                        return (
                          <div key={stepLabel} className={`stepper-step ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}`}>
                            <div className="stepper-node" style={{ borderColor: isCompleted ? statusColor : '#cbd5e1', background: isCompleted ? statusColor : '#ffffff' }}>
                              {isCompleted && <Check size={12} color="#ffffff" />}
                            </div>
                            <span className="stepper-label">{stepLabel}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Order Content Summary */}
                  <div className="order-card-body">
                    <div className="order-items-preview-column">
                      {order.orderType === 'regular' && order.order_items && order.order_items.length > 0 ? (
                        <div className="items-list-compact">
                          {order.order_items.map((item, i) => (
                            <div key={i} className="item-preview-row">
                              <img src={item.product?.images || item.product?.image || Klimage} alt={item.product?.name || 'Workbook'} className="item-thumb" loading="lazy" decoding="async"
                                onError={(e) => { if (!e.currentTarget.dataset.fbk) { e.currentTarget.dataset.fbk = '1'; e.currentTarget.src = Klimage; } }} />
                              <div className="item-preview-info">
                                <h5>{item.product?.name}</h5>
                                <div className="item-meta-row">
                                  <span>Code: {item.product?.code}</span>
                                  <span>Pages: {item.product?.pages}</span>
                                  <span>{item.page_type === 'single' ? 'Single Side' : 'Double Side'}</span>
                                  <span>Qty: {item.quantity}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="custom-order-details-box">
                          <div className="custom-info-grid">
                            <div><strong>Customer:</strong> {order.delivery_name || 'N/A'}</div>
                            <div><strong>Phone:</strong> {order.phone || 'N/A'}</div>
                            <div><strong>Pages:</strong> {order.pages || 'N/A'}</div>
                            <div><strong>Address:</strong> {order.address || 'N/A'} {order.pincode ? `- ${order.pincode}` : ''}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Price & Actions Panel */}
                    <div className="order-actions-panel">
                      <div className="price-tag-box">
                        <span className="price-lbl">Total Amount</span>
                        <span className="price-val">₹{Number(order.displayTotal).toFixed(2)}</span>
                      </div>

                      <div className="card-buttons-stack">
                        {/* Primary View Details Button */}
                        <button onClick={() => handleViewDetails(order)} className={`btn-view-details ${order.orderType}`}>
                          <Eye size={15} />
                          <span>View Details</span>
                        </button>

                        {/* Pay Now Button for COD Regular Orders */}
                        {order.orderType === 'regular' && order.payment_method === 'cod' && status !== 'Delivered' && status !== 'Cancelled' && (
                          <button className="btn-pay-now" onClick={() => handlePayNow(order)} disabled={loading[order.id]}>
                            <CreditCard size={15} />
                            <span>{loading[order.id] ? 'Processing...' : 'Pay Now'}</span>
                          </button>
                        )}

                        {/* Cancel: enabled only while Placed; disabled once
                            printing has started (Printed or beyond) */}
                        {status !== 'Cancelled' && (
                          <button
                            className="btn-cancel-order"
                            onClick={() => handleCancelOrder(order)}
                            disabled={!canCancelOrder(order) || cancelLoading[order.id]}
                            title={canCancelOrder(order)
                              ? 'Cancel this order'
                              : 'Orders cannot be cancelled after printing has started'}
                          >
                            <Trash2 size={15} />
                            <span>{cancelLoading[order.id] ? 'Cancelling…' : 'Cancel Order'}</span>
                          </button>
                        )}

                        {/* Verify Books: lab workbook orders only — custom/capstone
                            print orders have no workbook verification flow */}
                        {order.orderType === 'regular' && status === 'Delivered' && (
                          <button 
                            className="btn-verify-books" 
                            onClick={() => navigate(`/order-verify/${order.id}`)}
                          >
                            <ShieldCheck size={15} />
                            <span>Verify Books & Issue</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </>
        ) : (
          /* 4. EMPTY STATE */
          <div className="empty-orders-card glass-panel">
            <div className="empty-icon-box">
              <Package size={40} />
            </div>
            <h3>No Orders Found</h3>
            <p>
              {searchTerm || statusFilter !== 'All' 
                ? `No orders matching your filters "${searchTerm || statusFilter}".`
                : "You haven't placed any workbook orders yet."}
            </p>
            <div className="empty-actions-row">
              <button className="btn-primary-gradient" onClick={() => navigate('/workbook')}>
                <BookOpen size={16} />
                <span>Browse Lab Workbooks</span>
              </button>
              <button className="btn-outline-glass" onClick={() => navigate('/project')}>
                <Sparkles size={16} />
                <span>Create Custom Workbook</span>
              </button>
            </div>
          </div>
        )}

        {/* 5. TRUST BADGES SECTION */}
        <div className="dashboard-trust-grid">
          <div className="trust-feature-card glass-panel">
            <ShieldCheck size={20} className="trust-svg-icon" />
            <div>
              <h4>Secure Orders</h4>
              <p>COD & online payment</p>
            </div>
          </div>

          <div className="trust-feature-card glass-panel">
            <Truck size={20} className="trust-svg-icon" />
            <div>
              <h4>Doorstep Delivery</h4>
              <p>Near KL University, Vijayawada</p>
            </div>
          </div>

          <div className="trust-feature-card glass-panel">
            <Printer size={20} className="trust-svg-icon" />
            <div>
              <h4>Print & Binding</h4>
              <p>High Quality Binding</p>
            </div>
          </div>

          <div className="trust-feature-card glass-panel">
            <HelpCircle size={20} className="trust-svg-icon" />
            <div>
              <h4>Student Support</h4>
              <p>Help with your orders</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Order;