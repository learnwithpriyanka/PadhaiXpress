import React, { useState, useEffect } from 'react';
import { useCart } from './CartContext';
import { Link, useNavigate } from 'react-router-dom';
import { checkOrderStatus } from '../utils/orderControl';
import { supabase } from '../supabaseClient';
import { useLabPricing, labBookPrice, labBookOriginalPrice, labDiscountPercent, labDeliveryCharge } from '../services/labPricing';
import { 
  ShoppingBag, 
  ShoppingCart as CartIcon, 
  Plus, 
  Minus, 
  Trash2, 
  ArrowLeft, 
  Lock, 
  ShieldCheck, 
  Truck, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  FileText, 
  Sparkles,
  RefreshCw,
  HelpCircle
} from 'lucide-react';
import Klimage from '../assets/klimage.png';
import './Shoppingcart.css';

const ShoppingCart = () => {
  const { cart, cartLoading, updateCartItem, removeFromCart } = useCart();
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const labSettings = useLabPricing();
  const [orderStatus, setOrderStatus] = useState({ enabled: true, settings: null, nextOpenTime: null });
  const [timeLeft, setTimeLeft] = useState('');
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // Check authentication on component mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        // Guests may view the cart page; login is required only at checkout.
        setUser(currentUser || null);
      } catch (error) {
        console.error('Auth check error:', error);
        setUser(null);
      } finally {
        setIsCheckingAuth(false);
      }
    };
    
    checkAuth();
  }, []);

  useEffect(() => {
    const fetchStatus = async () => {
      const status = await checkOrderStatus();
      setOrderStatus(status);
    };
    fetchStatus();
  }, []);

  // Countdown timer logic
  useEffect(() => {
    if (orderStatus.enabled || !orderStatus.nextOpenTime) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = orderStatus.nextOpenTime.getTime() - now;

      if (distance < 0) {
        clearInterval(timer);
        setTimeLeft('Orders are opening now!');
        setOrderStatus(prev => ({ ...prev, enabled: true }));
        return;
      }

      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
    }, 1000);

    return () => clearInterval(timer);
  }, [orderStatus.enabled, orderStatus.nextOpenTime]);

  const handlePageTypeChange = (itemId, pageType) => {
    updateCartItem(itemId, { page_type: pageType });
  };

  const handleQuantityChange = (itemId, quantity) => {
    if (quantity < 1) return; // Prevent negative quantities
    updateCartItem(itemId, { quantity });
  };

  const handleRemove = (itemId) => {
    removeFromCart(itemId);
  };

  const calculateItemBasePrice = (item) => labBookPrice(item.product, item.page_type, labSettings);

  const total = cart.reduce((acc, item) =>
    acc + (calculateItemBasePrice(item) * item.quantity), 0
  );

  const deliveryCharge = labDeliveryCharge(total, labSettings);
  // Same processing + tax checkout adds (OrderdetailPage: flat processing
  // charge, tax % on the items subtotal) so the cart total matches the
  // checkout total before any coupon. Display only — formulas unchanged.
  const processingCharge = Number(labSettings.processing_charge);
  const tax = total * (Number(labSettings.tax_rate_percent) / 100);
  const grandTotal = total + deliveryCharge + processingCharge + tax;
  const progressPercent = Math.min((total / Number(labSettings.free_delivery_threshold)) * 100, 100);

  const handleBuyNow = () => {
    if (!cart.length) {
      setMessage('Your cart is empty!');
      return;
    }

    if (!user) {
      navigate('/signin', { state: { from: '/orderdetails' } });
      return;
    }

    if (!orderStatus.enabled) {
      const waitMsg = orderStatus.nextOpenTime 
        ? `Orders will resume at ${orderStatus.nextOpenTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : orderStatus.settings?.pause_message || 'Orders are currently disabled.';
      setMessage(waitMsg);
      return;
    }

    navigate('/orderdetails');
  };

  // Show loading state while checking authentication
  if (isCheckingAuth || (cartLoading && cart.length === 0)) {
    return (
      <div className="cart">
        <div className="cart-container">
          <div className="cart-header glass-panel">
            <div className="cart-header-left">
              <div className="cart-icon-wrapper">
                <CartIcon size={22} className="cart-icon" />
              </div>
              <div>
                <h2>Shopping Cart</h2>
                <p className="cart-header-subtitle" role="status">Loading your cart…</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart">
      <div className="cart-container">
        {/* Header */}
        <div className="cart-header glass-panel">
          <div className="cart-header-left">
            <div className="cart-icon-wrapper">
              <CartIcon size={22} className="cart-icon" />
            </div>
            <div>
              <h2>Shopping Cart</h2>
              <p className="cart-header-subtitle">Review your selected workbooks before checkout.</p>
            </div>
          </div>
          <div className="cart-count-badge">
            <span>{cart.length} {cart.length === 1 ? 'Item' : 'Items'}</span>
          </div>
        </div>

        {cart.length === 0 ? (
          /* Empty Cart State */
          <div className="empty-cart glass-panel">
            <div className="empty-cart-icon">
              <ShoppingBag size={40} />
            </div>
            <h3>Your cart is empty</h3>
            <p>{user
              ? 'Explore our wide collection of workbooks and notes to add items to your cart.'
              : 'You are browsing as a guest. Sign in to see your saved cart, or browse workbooks first — you can sign in when you are ready to check out.'}</p>
            {!user && (
              <Link to="/signin" state={{ from: '/cart' }} className="btn-continue-shopping-gradient">
                <Lock size={16} />
                <span>Sign In</span>
              </Link>
            )}
            <Link to="/workbook" className="btn-continue-shopping-gradient">
              <ArrowLeft size={16} />
              <span>Browse Workbooks</span>
            </Link>
          </div>
        ) : (
          /* 2-Column Checkout Layout */
          <div className="cart-layout-grid">
            {/* Left Column: Cart Items List */}
            <div className="cart-items-column">
              {!orderStatus.enabled && (
                <div className="order-timer-banner glass-panel">
                  <div className="timer-content">
                    <Clock size={22} className="timer-clock-icon" />
                    <div className="timer-text">
                      <h4>Ordering Opens In</h4>
                      <div className="countdown-clock">{timeLeft}</div>
                    </div>
                  </div>
                  <p className="pause-reason">{orderStatus.settings?.pause_message}</p>
                </div>
              )}

              <div className="cart-items-list">
                {cart.map((item) => (
                  <div key={item.id} className="cart-item glass-panel">
                    <div className="cart-item-content">
                      <div className="cart-item-img-box">
                        <img src={item.product?.images || item.product?.image || Klimage} alt={item.product?.name || 'Workbook'} loading="lazy"
                          onError={(e) => { if (!e.currentTarget.dataset.fbk) { e.currentTarget.dataset.fbk = '1'; e.currentTarget.src = Klimage; } }} />
                      </div>
                      
                      <div className="cart-item-details">
                        <h4 className="cart-item-name">{item.product?.name}</h4>
                        
                        <div className="cart-item-meta-chips">
                          <span className="meta-chip code-chip">Code: {item.product?.code}</span>
                          <span className="meta-chip pages-chip">Pages: {item.product?.pages}</span>
                        </div>

                        <div className="page-type-section">
                          <span className="page-type-label" id={`print-type-${item.id}`}>Print Type:</span>
                          <div className="page-type-chips" role="radiogroup" aria-labelledby={`print-type-${item.id}`}>
                            {[
                              { value: 'double', label: 'Double Side' },
                              { value: 'single', label: 'Single Side' },
                            ].map((opt) => (
                              <label
                                key={opt.value}
                                className={`page-type-chip${item.page_type === opt.value ? ' is-selected' : ''}`}
                              >
                                <input
                                  type="radio"
                                  name={`print-type-${item.id}`}
                                  value={opt.value}
                                  checked={item.page_type === opt.value}
                                  onChange={() => handlePageTypeChange(item.id, opt.value)}
                                />
                                <span>{opt.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="cart-item-bottom">
                          <div className="item-price">
                            <div className="item-price-amount">₹{calculateItemBasePrice(item).toFixed(2)}{labDiscountPercent(item.product, labSettings) > 0 && <> <s style={{ color: '#94a3b8', fontSize: '0.85em' }}>₹{labBookOriginalPrice(item.product, item.page_type, labSettings).toFixed(2)}</s> <span style={{ color: '#16a34a', fontSize: '0.8em', fontWeight: 800 }}>{labDiscountPercent(item.product, labSettings)}% OFF</span></>}</div>
                            <div className="item-price-label">Per workbook</div>
                            {item.quantity > 1 && (
                              <div className="item-line-total">₹{(calculateItemBasePrice(item) * item.quantity).toFixed(2)} for {item.quantity}</div>
                            )}
                          </div>

                          <div className="cart-controls">
                            <div className="quantity-controls">
                              <button
                                className="quantity-btn"
                                onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                                aria-label={`Decrease quantity of ${item.product?.name || 'workbook'}`}
                                title="Decrease quantity"
                              >
                                <Minus size={14} />
                              </button>
                              <span className="quantity-display">{item.quantity}</span>
                              <button
                                className="quantity-btn"
                                onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                                aria-label={`Increase quantity of ${item.product?.name || 'workbook'}`}
                                title="Increase quantity"
                              >
                                <Plus size={14} />
                              </button>
                            </div>

                            <button
                              className="delete-circle-btn"
                              onClick={() => handleRemove(item.id)}
                              aria-label={`Remove ${item.product?.name || 'workbook'} from cart`}
                              title="Remove Item"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Price Details Tooltip */}
                    <div className="price-details-tooltip">
                      <div className="original-price">
                        <span>Unit Price:</span>
                        <span className="price-amount">₹{calculateItemBasePrice(item)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <div className="cart-summary-column">
              <div className="order-summary-card glass-panel">
                <h3 className="summary-title">Order Summary</h3>

                {/* Free Delivery Progress Card */}
                <div className={`delivery-progress-card ${deliveryCharge === 0 ? 'unlocked' : ''}`}>
                  {deliveryCharge === 0 ? (
                    <div className="progress-status-unlocked">
                      <CheckCircle2 size={18} className="success-check-icon" />
                      <span>🎉 Congratulations! You unlocked Free Delivery.</span>
                    </div>
                  ) : (
                    <>
                      <div className="progress-status-text">
                        <span>🎉 <strong>₹{(Number(labSettings.free_delivery_threshold) - total).toFixed(2)}</strong> away from FREE Delivery</span>
                      </div>
                      <div className="progress-bar-track">
                        <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
                      </div>
                    </>
                  )}
                </div>

                <div className="summary-details">
                  <div className="summary-row">
                    <span>Subtotal ({cart.length} {cart.length === 1 ? 'item' : 'items'})</span>
                    <span className="row-val summary-price-stack">
                      <span className="summary-original-price">₹{total.toFixed(2)}</span>
                    </span>
                  </div>

                  <div className="summary-row">
                    <span>Doorstep Delivery</span>
                    <span className={`row-val ${deliveryCharge === 0 ? 'free-delivery-text' : ''}`}>
                      {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
                    </span>
                  </div>

                  <div className="summary-row">
                    <span>Processing Fee</span>
                    <span className="row-val">₹{processingCharge.toFixed(2)}</span>
                  </div>

                  <div className="summary-row">
                    <span>Taxes ({Number(labSettings.tax_rate_percent)}% GST)</span>
                    <span className="row-val">₹{tax.toFixed(2)}</span>
                  </div>

                  <div className="summary-divider"></div>

                  <div className="summary-row total-row">
                    <span>Total Amount</span>
                    <span className="total-amount-val">₹{grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                {!user && (
                  <div className="auth-message-banner" role="status">
                    <Lock size={16} />
                    <span>You are browsing as a guest. Please sign in to complete checkout — we will take you straight to checkout after sign-in.</span>
                  </div>
                )}

                {message && (
                  <div className="auth-message-banner">
                    <AlertCircle size={16} />
                    <span>{message}</span>
                  </div>
                )}

                {/* Checkout & Continue Buttons */}
                <div className="summary-buttons-stack">
                  <button 
                    className={`btn-checkout-primary ${!orderStatus.enabled ? 'disabled' : ''}`} 
                    onClick={handleBuyNow}
                    disabled={!orderStatus.enabled && !cart.length}
                  >
                    <Lock size={16} />
                    <span>{!user ? 'Sign In to Checkout' : orderStatus.enabled ? 'Proceed to Checkout' : 'Orders Paused'}</span>
                  </button>

                  <Link to="/workbook" className="btn-continue-outline">
                    <ArrowLeft size={16} />
                    <span>Continue Shopping</span>
                  </Link>
                </div>

                {/* Trust Badges Section */}
                <div className="trust-badges-grid">
                  <div className="trust-badge-item">
                    <ShieldCheck size={14} className="trust-icon" />
                    <span>Secure Checkout</span>
                  </div>
                  <div className="trust-badge-item">
                    <Lock size={14} className="trust-icon" />
                    <span>Safe Payments</span>
                  </div>
                  <div className="trust-badge-item">
                    <Truck size={14} className="trust-icon" />
                    <span>Fast Delivery</span>
                  </div>
                  <div className="trust-badge-item">
                    <RefreshCw size={14} className="trust-icon" />
                    <span>Easy Printing</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile sticky checkout bar (summary card is far below on phones) */}
      {cart.length > 0 && (
        <div className="cart-sticky-bar">
          <div className="cart-sticky-total">
            <small>Total</small>
            <b>₹{grandTotal.toFixed(2)}</b>
          </div>
          <button
            className="cart-sticky-btn"
            onClick={handleBuyNow}
            disabled={!orderStatus.enabled && !cart.length}
          >
            <Lock size={16} />
            <span>{!user ? 'Sign In' : orderStatus.enabled ? 'Checkout' : 'Orders Paused'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default ShoppingCart;