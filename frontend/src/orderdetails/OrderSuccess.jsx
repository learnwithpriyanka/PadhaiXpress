import React, { useMemo, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { 
  CheckCircle2, 
  MapPin, 
  ClipboardList, 
  ShoppingBag, 
  Truck, 
  ShieldCheck, 
  Headphones, 
  BookOpen, 
  Calendar, 
  Clock, 
  ArrowRight, 
  MessageSquare,
  Sparkles,
  Phone,
  Mail,
  Send,
  Package,
  Printer,
  Check
} from 'lucide-react';
import './OrderSuccess.css';

const OrderSuccess = () => {
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const navigate = useNavigate();
  // Get real address and orderId from location.state
  const { address, order, orderKind } = location.state || {};
  const isPrintOrder = orderKind === 'custom_print' || orderKind === 'capstone_diary' || order?.order_kind === 'custom_print' || order?.order_kind === 'capstone_diary';
  const isCapstone = orderKind === 'capstone_diary' || order?.order_kind === 'capstone_diary';
  const rawOrderId = order?.order_code || (order?.id ? String(order.id) : '');
  const orderId = rawOrderId
    ? (rawOrderId.length > 12 ? `${rawOrderId.slice(0, 8).toUpperCase()}…` : rawOrderId.toUpperCase())
    : 'N/A';
  // Only real order data — no invented amount/method/date.
  const orderAmount = order?.total ?? order?.total_amount;
  const paymentMethod = order?.payment_method === 'cod'
    ? 'Cash on Delivery'
    : ['online','razorpay'].includes(order?.payment_method) ? 'Online Payment (UPI)' : null;
  const orderDateRaw = order?.created_at || order?.placed_at;
  const orderDate = orderDateRaw
    ? new Date(orderDateRaw).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null;

  // Confetti particles contained cleanly inside the card area.
  // Memoised + deterministic so re-renders don't re-randomise them.
  const confetti = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const emojis = ['🎉', '✨', '🎊', '🥳', '🌟', '💫', '🎈', '⭐'];
    const colors = ['#f97316', '#16a34a', '#2563eb', '#f59e0b', '#ec4899', '#8b5cf6'];
    return (
      <span 
        key={i} 
        className="confetti-item"
        style={{ 
          fontSize: `${16 + ((i * 3) % 8)}px`, 
          left: `${(i * 7) + 2}%`, 
          color: colors[i % colors.length],
          animationDelay: `${i * 0.04}s`
        }}
      >
        {emojis[i % emojis.length]}
      </span>
    );
  }), []);

  // Fallback screen if no address or order details
  if (!address || !order) {
    return (
      <div className="order-success-root">
        <div className="order-fallback-card glass-panel">
          <div className="fallback-icon-box">
            <ShoppingBag size={36} />
          </div>
          <h2>Order Details Not Found</h2>
          <p>We couldn't retrieve your order confirmation details. Please check your order history or return home.</p>
          <div className="fallback-buttons">
            <button className="btn-primary-gradient" onClick={() => navigate('/orders')}>
              <ClipboardList size={16} />
              <span>View My Orders</span>
            </button>
            <button className="btn-outline-glass" onClick={() => navigate('/')}>
              <span>Return Home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="order-success-root">
      {/* Main Success Container */}
      <div className="order-success-wrapper">
        <div className="order-success-card glass-panel">
          {/* Contained Confetti Layer */}
          <div className="confetti-contained-layer" aria-hidden="true">
            {confetti}
          </div>

          {/* 1. SUCCESS HERO */}
          <div className="success-hero-header">
            <div className="success-icon-wrapper">
              <div className="success-pulse-ring ring-1"></div>
              <div className="success-pulse-ring ring-2"></div>
              <div className="success-check-badge">
                <CheckCircle2 size={44} className="check-svg-icon" />
              </div>
            </div>

            <div className="success-title-box">
              <span className="success-badge-tag">
                <Sparkles size={13} />
                <span>Order Confirmed</span>
              </span>
              <h1 className="success-main-title">Order Placed Successfully!</h1>
              <p className="success-main-subtitle">
                Thank you for choosing <strong className="brand-orange">PadhaiXpress</strong>. {isPrintOrder ? `Your ${isCapstone ? 'Capstone Diary' : 'Custom Workbook'} order is confirmed. We will print, bind and deliver it to you.` : 'Your order is confirmed and will be delivered within 36–48 hours.'}
              </p>
            </div>

            {/* Info Badges Row */}
            <div className="order-info-chips-row">
              <div className="info-chip">
                <ClipboardList size={14} className="chip-icon" />
                <span>Order #: <strong>#{orderId}</strong></span>
              </div>
              {orderDate && (
                <div className="info-chip">
                  <Calendar size={14} className="chip-icon" />
                  <span>Date: <strong>{orderDate}</strong></span>
                </div>
              )}
              {orderAmount != null && (
                <div className="info-chip">
                  <span>Amount: <strong>₹{Number(orderAmount).toFixed(2)}</strong></span>
                </div>
              )}
              {paymentMethod && (
                <div className="info-chip">
                  <span>Payment: <strong>{paymentMethod}</strong></span>
                </div>
              )}
              <div className="info-chip">
                <Clock size={14} className="chip-icon" />
                <span>Delivery: <strong>36–48 Hours</strong></span>
              </div>
              <div className="info-chip status-chip">
                <Check size={14} className="chip-icon" />
                <span>Status: <strong>Placed</strong></span>
              </div>
            </div>
          </div>

          {/* ACTION BUTTONS (high on page) */}
          <div className="success-action-buttons">
            <button 
              className="btn-primary-gradient"
              onClick={() => navigate('/orders')}
            >
              <ClipboardList size={18} />
              <span>View My Orders</span>
              <ArrowRight size={16} />
            </button>

            <button 
              className="btn-outline-glass"
              onClick={() => navigate(isPrintOrder ? (isCapstone ? '/capstone-diary' : '/project') : '/workbook')}
            >
              <ShoppingBag size={18} />
              <span>{isPrintOrder ? 'Print Another' : 'Continue Shopping'}</span>
            </button>
          </div>

          <div className="timeline-section-card glass-panel">
            <h3 className="timeline-section-title">What happens next?</h3>
            <p>1. Your order status is <strong>Placed</strong>. 2. We print and bind your {isPrintOrder ? (isCapstone ? 'capstone diary' : 'custom workbook') : 'workbooks'}. 3. The status changes to Printed, then Out for Delivery, then Delivered. Track it anytime from My Orders.{paymentMethod === 'Cash on Delivery' ? ' Please keep the payment ready on delivery.' : ''}</p>
          </div>

          {/* 2. ORDER PROGRESS TIMELINE */}
          <div className="timeline-section-card glass-panel">
            <h3 className="timeline-section-title">📦 Order Progress & Delivery Status</h3>
            <div className="progress-timeline-wrapper">
              <div className="timeline-step completed active">
                <div className="step-node"><Check size={14} /></div>
                <div className="step-label">
                  <span className="step-name">Placed</span>
                  <span className="step-time">Just Now</span>
                </div>
              </div>
              <div className="timeline-connector active"></div>

              <div className="timeline-step pending">
                <div className="step-node"><Printer size={14} /></div>
                <div className="step-label">
                  <span className="step-name">Printing & Binding</span>
                  <span className="step-time">In Progress</span>
                </div>
              </div>
              <div className="timeline-connector"></div>

              <div className="timeline-step pending">
                <div className="step-node"><Package size={14} /></div>
                <div className="step-label">
                  <span className="step-name">Packed & Verified</span>
                  <span className="step-time">Next Step</span>
                </div>
              </div>
              <div className="timeline-connector"></div>

              <div className="timeline-step pending">
                <div className="step-node"><Truck size={14} /></div>
                <div className="step-label">
                  <span className="step-name">Out for Delivery</span>
                  <span className="step-time">36–48 Hrs</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. DELIVERY ADDRESS CARD */}
          <div className="address-display-card glass-panel">
            <div className="address-card-header">
              <div className="address-icon-box">
                <MapPin size={20} />
              </div>
              <div>
                <h4 className="address-card-title">Delivery Address</h4>
                <p className="address-card-subtitle">Your printed workbooks will be dispatched to this location</p>
              </div>
            </div>
            <div className="address-body-text">
              <pre>{address}</pre>
            </div>
          </div>

          {/* 5. TRUST BADGES GRID */}
          <div className="success-trust-grid">
            <div className="trust-card-item glass-panel">
              <ShieldCheck size={18} className="trust-icon" />
              <div>
                <h5>Secure Payment</h5>
                <p>COD & online payment</p>
              </div>
            </div>

            <div className="trust-card-item glass-panel">
              <Truck size={18} className="trust-icon" />
              <div>
                <h5>Doorstep Delivery</h5>
                <p>Near KL University, Vijayawada</p>
              </div>
            </div>

            <div className="trust-card-item glass-panel">
              <BookOpen size={18} className="trust-icon" />
              <div>
                <h5>Premium Print</h5>
                <p>High Quality Binding</p>
              </div>
            </div>

            <div className="trust-card-item glass-panel">
              <Headphones size={18} className="trust-icon" />
              <div>
                <h5>Student Support</h5>
                <p>Student Helpdesk</p>
              </div>
            </div>
          </div>

          {/* 6. HELP & SUPPORT SECTION */}
          <div className="support-help-card glass-panel">
            <div className="support-card-content">
              <div className="support-header-box">
                <MessageSquare size={20} className="support-chat-icon" />
                <div>
                  <h4>Need Immediate Help with Your Order?</h4>
                  <p>Our dedicated support team is available Mon–Sat (9:00 AM – 7:00 PM IST).</p>
                </div>
              </div>

              <div className="support-channels-row">
                <a href="mailto:support@padhaixpress.in" className="support-channel-link">
                  <Mail size={15} />
                  <span>support@padhaixpress.in</span>
                </a>
                <a href="tel:+918863035205" className="support-channel-link">
                  <Phone size={15} />
                  <span>+91 8863035205</span>
                </a>
                <a href="https://t.me/padhaiexpress" target="_blank" rel="noopener noreferrer" className="support-channel-link">
                  <Send size={15} />
                  <span>Telegram Channel</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;