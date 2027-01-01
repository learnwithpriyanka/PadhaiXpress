import React, { useState, useEffect, useRef } from 'react';
import { useCart } from '../cartcomponent/CartContext';
import { useNavigate, Link } from 'react-router-dom';
import Klimage from '../assets/klimage.png';
import './OrderdetailPage.css';
import { supabase } from '../supabaseClient';
import { createPaymentOrder, verifyPayment, createCodOrder } from '../services/api';
import { useLabPricing, labBookPrice, labBookOriginalPrice, labDiscountPercent, labDeliveryCharge } from '../services/labPricing';
import { useToast } from '../components/ToastContext';
import { 
  Lock, 
  ShieldCheck, 
  Truck, 
  CheckCircle2, 
  Building, 
  Home, 
  MapPin, 
  User, 
  Phone, 
  FileText, 
  Tag, 
  CreditCard, 
  DollarSign, 
  ArrowLeft, 
  Sparkles, 
  AlertCircle, 
  Ticket, 
  RefreshCw, 
  Headphones,
  ShoppingBag,
  Plus
} from 'lucide-react';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

// Online orders are created/confirmed by the SERVER in
// POST /api/payment/verify (idempotent) — the browser never writes
// the order row, so a captured payment cannot lose its order.

// Checkout draft: if the user remembers another book after filling the
// address, they can go add it and come back without re-typing. Stored in
// sessionStorage only (clears when the tab closes). No payment data is
// stored — Razorpay is handled externally. The coupon *code* is kept so
// it can be re-applied, but the discount itself is never restored: it
// must be re-validated against the (possibly changed) cart total.
const CHECKOUT_DRAFT_KEY = 'px-checkout-draft';
const EMPTY_FORM = {
  fullName: '',
  phoneNumber: '',
  streetAddress: '',
  city: '',
  state: '',
  pinCode: '',
  landmark: ''
};

function readCheckoutDraft() {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || typeof draft !== 'object') return null;
    const formData = { ...EMPTY_FORM };
    Object.keys(EMPTY_FORM).forEach((field) => {
      if (typeof draft.formData?.[field] === 'string') {
        formData[field] = draft.formData[field];
      }
    });
    return {
      userId: typeof draft.userId === 'string' ? draft.userId : null,
      addressType: ['klu', 'other'].includes(draft.addressType) ? draft.addressType : '',
      formData,
      paymentMethod: draft.paymentMethod === 'cod' ? 'cod' : 'online',
      couponCode: typeof draft.couponCode === 'string' ? draft.couponCode : ''
    };
  } catch {
    return null;
  }
}

function clearCheckoutDraftStorage() {
  try {
    sessionStorage.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // sessionStorage unavailable (private mode etc.) — nothing to clear.
  }
}

// Accept +91 / 91 / 0 prefixes and spaces, normalize to 10 digits.
function normalizePhone(value) {
  let phone = String(value || '').replace(/\D/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  if (phone.length === 11 && phone.startsWith('0')) phone = phone.slice(1);
  return phone;
}

const OrderdetailPage = () => {
  const { cart, clearCart } = useCart();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [initialDraft] = useState(readCheckoutDraft);
  const orderPlacedRef = useRef(false);
  const [addressType, setAddressType] = useState(initialDraft?.addressType || ''); // 'klu' or 'other'
  const labSettings = useLabPricing();
  const [user, setUser] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [formData, setFormData] = useState(initialDraft?.formData || EMPTY_FORM);
  const [paymentMethod, setPaymentMethod] = useState(initialDraft?.paymentMethod || 'online'); // 'online' or 'cod'
  const [error, setError] = useState('');
  const [pendingPayment, setPendingPayment] = useState(null);
  const [fieldError, setFieldError] = useState('');
  // Busy guard: prevents double-submit (double tap / COD + Razorpay).
  // Ref blocks re-entry synchronously; state drives the button UI.
  const [isPlacing, setIsPlacing] = useState(false);
  const placingRef = useRef(false);
  // COD idempotency: one key per (cart + coupon) attempt, so a
  // double-tap or a retry after a lost response returns the same
  // server order instead of placing a second one. A changed cart
  // gets a fresh key.
  const codKeyRef = useRef({ signature: '', key: '' });
  const lastConfirmCodeRef = useRef('');
  const codIdempotencyKey = () => {
    const signature = JSON.stringify([
      cart.map((i) => [i.product_id || i.id, i.quantity, i.page_type || 'double']),
      appliedCoupon?.code || '',
    ]);
    if (codKeyRef.current.signature !== signature) {
      codKeyRef.current = {
        signature,
        key: window.crypto?.randomUUID
          ? window.crypto.randomUUID()
          : `cod-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`,
      };
    }
    return codKeyRef.current.key;
  };
  const endPlacing = () => { placingRef.current = false; setIsPlacing(false); };
  
  // Coupon state
  const [couponCode, setCouponCode] = useState(initialDraft?.couponCode || '');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [discount, setDiscount] = useState(0);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  // Save the in-progress checkout form so leaving to add more books
  // (or an accidental navigation) does not lose the filled address.
  useEffect(() => {
    if (orderPlacedRef.current) return;
    try {
      sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({
        userId: user?.id || initialDraft?.userId || null,
        addressType,
        formData,
        paymentMethod,
        couponCode
      }));
    } catch {
      // sessionStorage unavailable — checkout still works, draft just
      // will not survive navigation.
    }
  }, [user, initialDraft, addressType, formData, paymentMethod, couponCode]);

  // After a successful order the draft must not come back.
  const clearCheckoutDraft = () => {
    orderPlacedRef.current = true;
    clearCheckoutDraftStorage();
  };

  // Check authentication and cart on component mount
  useEffect(() => {
    const checkAuthAndCart = async () => {
      try {
        const { data: { user: currentUser } } = await supabase.auth.getUser();
        
        if (!currentUser) {
          navigate('/signin', { replace: true });
          return;
        }
        
        if (!cart || cart.length === 0) {
          // Order just placed: cart was cleared on purpose and the
          // success navigation owns the redirect — never bounce the
          // customer to the workbook (or a dead route) from here.
          if (orderPlacedRef.current || placingRef.current) return;
          showToast('Your cart is empty!');
          navigate('/workbook', { replace: true });
          return;
        }
        
        // A draft saved by a different account on this tab must not
        // leak into this user's checkout.
        if (initialDraft?.userId && initialDraft.userId !== currentUser.id) {
          clearCheckoutDraftStorage();
          setAddressType('');
          setFormData(EMPTY_FORM);
          setPaymentMethod('online');
          setCouponCode('');
        }

        setUser(currentUser);
      } catch (error) {
        console.error('Auth check error:', error);
        navigate('/signin', { replace: true });
      } finally {
        setIsCheckingAuth(false);
      }
    };
    
    checkAuthAndCart();
  }, [navigate, cart, showToast, initialDraft]);

  const calculateItemBasePrice = (item) => labBookPrice(item.product, item.page_type, labSettings);

  const originalTotal = cart.reduce((acc, item) => 
    acc + (calculateItemBasePrice(item) * item.quantity), 0
  );
  const total = originalTotal;
  const deliveryCharge = labDeliveryCharge(total, labSettings);
  const processingCharge = Number(labSettings.processing_charge);
  const tax = total * (Number(labSettings.tax_rate_percent) / 100); // GST calculation
  const discountedTotalAfterCoupon = Math.max(0, total - discount);
  const finalTotal = discountedTotalAfterCoupon + deliveryCharge + processingCharge + tax;
  const progressPercent = Math.min((total / Number(labSettings.free_delivery_threshold)) * 100, 100);


  // Poll server confirmation (never re-charge): verify is idempotent
  // and creates the order server-side, so retrying is always safe.
  const confirmPendingPayment = async (pending, attempts = 15) => {
    let rateLimitWaits = 0;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const v = await verifyPayment({ ...pending });
        if (v.verified && v.order) return v;
      } catch (e) {
        // Remember the server's non-sensitive diagnostic code so the
        // banner screenshot shows exactly where confirmation failed.
        lastConfirmCodeRef.current = e?.data?.diagnostic_code
          || (e?.status === 429 ? 'rate_limit:429' : `http:${e?.status || 'network'}`);
        if (e?.status === 429) {
          // A paid order must not dead-end on a rate limit: wait
          // for the bucket reset (Retry-After, capped) and retry
          // confirmation automatically. Backend verify is now
          // per-payment with a generous ceiling, so this is only
          // a safety net. Long waits fall back to the manual
          // "Confirm my order" button instead of hanging the page.
          const waitSec = Number(e?.retryAfter) || 10;
          if (waitSec <= 30 && rateLimitWaits < 3) {
            rateLimitWaits += 1;
            attempt -= 1; // a 429 wait does not consume a confirm attempt
            await new Promise((r) => setTimeout(r, (waitSec + 1) * 1000));
            continue;
          }
          return null;
        }
        /* otherwise keep polling */
      }
      if (attempt < attempts - 1) {
        // Start fast (1s) so the success screen follows a UPI app
        // return quickly; back off to 5s if confirmation is slow.
        await new Promise((r) => setTimeout(r, Math.min(1000 * (attempt + 1), 5000)));
      }
    }
    return null;
  };

  // Single success exit for EVERY online confirmation path (fresh
  // Razorpay handler, reload auto-confirm, "Confirm my order"
  // button): pending-payment state and checkout draft are cleared
  // so an old total can never reappear asking to pay again, the
  // cart empties (ordered items are done), then success screen.
  const finishConfirmedOrder = async (pending, verification) => {
    try { sessionStorage.removeItem('px-pending-payment'); } catch {}
    setPendingPayment(null);
    clearCheckoutDraft();
    await clearCart(user?.id);
    navigate('/order-success', { state: { address: pending?.address, order: verification.order } });
  };

  useEffect(() => {
    loadRazorpayScript();
    // Recovery: a payment captured earlier whose confirmation was
    // interrupted — confirm it (never charge again).
    (async () => {
      let pending = null;
      try { pending = JSON.parse(sessionStorage.getItem('px-pending-payment') || 'null'); } catch {}
      if (!pending?.razorpay_payment_id) return;
      placingRef.current = true; setIsPlacing(true);
      setPendingPayment(pending);
      setError('Confirming your earlier payment — please do not pay again…');
      const v = await confirmPendingPayment(pending);
      if (v) {
        await finishConfirmedOrder(pending, v);
        return;
      }
      setError('Payment received (ID ' + pending.razorpay_payment_id + '). Your order is being confirmed — please DO NOT pay again. Tap "Confirm my order" below, check My Orders, or contact support +91 88630 35205.' + (lastConfirmCodeRef.current ? ' (Code: ' + lastConfirmCodeRef.current + ')' : ''));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddressTypeSelect = (type) => {
    setAddressType(type);
    if (type === 'klu') {
      // Pre-fill KL University address
      setFormData(prev => ({
        ...prev,
        streetAddress: 'K L University Campus',
        city: 'Vaddeswaram',
        state: 'Andhra Pradesh',
        pinCode: '522302',
        landmark: 'KL University'
      }));
    } else {
      // Clear form for other address
      setFormData({
        fullName: '',
        phoneNumber: '',
        streetAddress: '',
        city: '',
        state: '',
        pinCode: '',
        landmark: ''
      });
    }
    setError('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (fieldError === name) { setFieldError(''); setError(''); }
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handlePaymentMethodChange = (method) => {
    setPaymentMethod(method);
  };

  // Secure checkout (Phase 2): the server creates the Razorpay order
  // and prices it from its own product data — the browser sends only
  // product ids, quantities and page types, never an amount. After
  // Razorpay returns, the server verifies the signature AND confirms
  // the payment with Razorpay before the order is written as paid.
  const createRazorpayOrder = async () => {
    let serverOrder;
    try {
      const items = cart.map((item) => ({
        productId: item.product_id || item.id,
        quantity: item.quantity,
        pageType: item.page_type || 'double',
      }));
      serverOrder = await createPaymentOrder(items, appliedCoupon?.code, {
        fullName: formData.fullName, phoneNumber: formData.phoneNumber,
        streetAddress: formData.streetAddress, city: formData.city,
        state: formData.state, pinCode: formData.pinCode, landmark: formData.landmark,
      });
    } catch (err) {
      setError('Could not start payment: ' + err.message);
      endPlacing();
      return;
    }

    const options = {
      key: serverOrder.key_id,
      amount: serverOrder.amount, // paise, computed on the server
      currency: serverOrder.currency || 'INR',
      name: 'PadhaiXpress',
      description: 'Order Payment',
      order_id: serverOrder.order_id,
      prefill: {
        name: formData.fullName,
        contact: formData.phoneNumber,
      },
      theme: { color: '#ea580c' },
      config: {
        display: {
          blocks: {
            upi: { name: 'Pay by UPI', instruments: [{ method: 'upi' }] },
          },
          sequence: ['block.upi'],
          preferences: { show_default_blocks: true },
        },
      },
      modal: { ondismiss: () => endPlacing() },
      handler: async function (response) {
        // Payment captured by Razorpay. From here NEVER ask to pay
        // again: the server creates/confirms the order in /verify
        // (idempotent), and we retry confirmation, not payment.
        const fullAddress = `${formData.fullName}\n${formData.streetAddress}\n${formData.landmark ? formData.landmark + '\n' : ''}${formData.city}, ${formData.state} - ${formData.pinCode}\nPhone: ${formData.phoneNumber}`;
        // Store THIS attempt's triple atomically and explicitly —
        // never merge fields across attempts. A new handler call
        // replaces the stored pending payment wholesale, so Confirm
        // retries always send one consistent attempt. (Backend also
        // recovers via Razorpay API fetch if a signature is stale.)
        const pending = {
          razorpay_order_id: response.razorpay_order_id || serverOrder.order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature || '',
          address: fullAddress,
        };
        try { sessionStorage.setItem('px-pending-payment', JSON.stringify(pending)); } catch {}
        setPendingPayment(pending);
        setError('Payment received. Confirming your order — please do not pay again…');
        const verification = await confirmPendingPayment(pending);
        if (verification) {
          await finishConfirmedOrder(pending, verification);
          return;
        }
        setError('Payment received (ID ' + response.razorpay_payment_id + '). Your order is being confirmed — please DO NOT pay again. Tap "Confirm my order" below, check My Orders, or contact support +91 88630 35205 with this payment ID.' + (lastConfirmCodeRef.current ? ' (Code: ' + lastConfirmCodeRef.current + ')' : ''));
      },
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  async function handleApplyCoupon(e) {
    e.preventDefault();
    setCouponError('');
    setCheckingCoupon(true);
    setDiscount(0);
    setAppliedCoupon(null);
    try {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .ilike('code', couponCode.trim().replace(/[%_\\]/g, '\\$&'))
        .eq('is_active', true)
        .maybeSingle();
      if (error) {
        if (error.status === 403) {
          setCouponError('Coupon service unavailable.');
        } else {
          setCouponError('Invalid or expired coupon code.');
        }
        setCheckingCoupon(false);
        return;
      }
      if (!data) {
        setCouponError('Invalid or expired coupon code.');
        setCheckingCoupon(false);
        return;
      }
      if (data.expiry_date && new Date(data.expiry_date) < new Date()) {
        setCouponError('This coupon has expired.');
        setCheckingCoupon(false);
        return;
      }
      if (data.min_order_value && total < data.min_order_value) {
        setCouponError(`Minimum order value for this coupon is ₹${data.min_order_value}`);
        setCheckingCoupon(false);
        return;
      }
      if (data.max_uses && data.times_used >= data.max_uses) {
        setCouponError('This coupon has reached its usage limit.');
        setCheckingCoupon(false);
        return;
      }
      let discountValue = 0;
      if (data.discount_type === 'percent') {
        discountValue = Math.round((total * data.discount_value) / 100);
      } else {
        discountValue = Math.round(data.discount_value);
      }
      setDiscount(discountValue);
      setAppliedCoupon(data);
      setCouponError('');
      showToast('Coupon applied!');
    } catch {
      setCouponError('Error applying coupon.');
    }
    setCheckingCoupon(false);
  }

  function handleRemoveCoupon() {
    setCouponCode('');
    setAppliedCoupon(null);
    setDiscount(0);
    setCouponError('');
    showToast('Coupon removed');
  }

  // Show the error and take the user straight to the field with the
  // problem: scroll it into view, highlight it and focus it.
  const failAtField = (field, message) => {
    setError(message);
    setFieldError(field);
    requestAnimationFrame(() => {
      const el = document.getElementById(field);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      }
    });
  };

  const handlePlaceOrder = async () => {
    if (placingRef.current) return;
    if (!addressType) {
      failAtField('addressType-klu', 'Please select a delivery address option.');
      return;
    }

    const requiredFields = ['fullName', 'phoneNumber', 'streetAddress', 'city', 'state', 'pinCode'];
    const emptyFields = requiredFields.filter(field => !String(formData[field] || '').trim());

    if (emptyFields.length > 0) {
      failAtField(emptyFields[0], 'Please fill in all required address fields.');
      return;
    }

    const normalizedPhone = normalizePhone(formData.phoneNumber);
    if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
      failAtField('phoneNumber', 'Please enter a valid 10-digit phone number.');
      return;
    }
    if (normalizedPhone !== formData.phoneNumber) {
      setFormData(prev => ({ ...prev, phoneNumber: normalizedPhone }));
    }

    if (!/^\d{6}$/.test(String(formData.pinCode).trim())) {
      failAtField('pinCode', 'Please enter a valid 6-digit PIN code.');
      return;
    }

    if (paymentMethod !== 'cod' && !window.Razorpay) {
      setError('Payment gateway is loading. Please try again in a moment.');
      return;
    }

    placingRef.current = true;
    setIsPlacing(true);
    setError('');
    try {
      const fullAddress = `${formData.fullName}\n${formData.streetAddress}\n${formData.landmark ? formData.landmark + '\n' : ''}${formData.city}, ${formData.state} - ${formData.pinCode}\nPhone: ${normalizedPhone}`;

      if (paymentMethod === 'cod') {
        // Server-authoritative COD: send only ids, quantities, page
        // types, address fields and the coupon code. The server
        // recomputes the total, revalidates the coupon and writes
        // the order — the browser never sends a price or total, and
        // a server rejection is shown as-is (no fake success).
        const { order } = await createCodOrder({
          items: cart.map((item) => ({
            productId: item.product_id || item.id,
            quantity: item.quantity,
            pageType: item.page_type || 'double',
          })),
          address: {
            fullName: formData.fullName,
            phoneNumber: normalizedPhone,
            streetAddress: formData.streetAddress,
            city: formData.city,
            state: formData.state,
            pinCode: formData.pinCode,
            landmark: formData.landmark,
          },
          couponCode: appliedCoupon?.code || undefined,
          idempotencyKey: codIdempotencyKey(),
        });
        // COD placed: cart empties and any stale pending-payment
        // state goes too, so nothing asks to pay again afterwards.
        try { sessionStorage.removeItem('px-pending-payment'); } catch {}
        setPendingPayment(null);
        clearCheckoutDraft();
        await clearCart(user.id);
        navigate('/order-success', { state: { address: order.address || fullAddress, order } });
      } else {
        createRazorpayOrder();
      }
    } catch (error) {
      console.error('Order placement error:', error);
      // Show the server's honest reason (e.g. coupon expired, invalid
      // phone) instead of a generic failure.
      const msg = error?.message || 'Failed to place order. Please try again.';
      if (/phone|mobile/i.test(msg)) failAtField('phoneNumber', msg);
      else if (/pin/i.test(msg)) failAtField('pinCode', msg);
      else setError(msg);
      endPlacing();
    }
  };

  return (
    <div className="order-details-container">
      {/* Show loading state while checking authentication */}
      {isCheckingAuth && (
        <div className="order-details-main">
          <div className="order-details-header glass-panel">
            <div className="header-badge">
              <Lock size={13} />
              <span>🔒 Secure Checkout</span>
            </div>
            <h1>Complete Your Order</h1>
            <p>Loading...</p>
          </div>
        </div>
      )}

      {/* If not authenticated or cart is empty, component will redirect */}
      {!isCheckingAuth && (!user || !cart || cart.length === 0) && (
        null
      )}

      {/* Render checkout form only if user is authenticated and cart has items */}
      {!isCheckingAuth && user && cart && cart.length > 0 && (
      <div className="order-details-main">
        {/* Header with Trust Badges */}
        <div className="order-details-header glass-panel">
          <div className="header-badge">
            <Lock size={13} />
            <span>🔒 Secure Checkout</span>
          </div>
          <h1>Complete Your Order</h1>
          <p>Review your order details, select your delivery address, and proceed to payment safely.</p>

          <div className="header-trust-bar">
            <span className="header-trust-chip">
              <ShieldCheck size={14} color="#16a34a" />
              <span>Secure Payment</span>
            </span>
            <span className="header-trust-chip">
              <Truck size={14} color="#ea580c" />
              <span>Fast Doorstep Delivery</span>
            </span>
            <span className="header-trust-chip">
              <CheckCircle2 size={14} color="#2563eb" />
              <span>5,000+ books delivered · COD available</span>
            </span>
          </div>
        </div>

        {/* 2-Column Content Layout */}
        <div className="order-details-content">
          {/* Left Column: Delivery Address & Order Items */}
          <div className="order-details-left">
            {/* Delivery Address Section */}
            <div className="form-section glass-panel">
              <div className="section-title-box">
                <MapPin size={20} className="section-icon" />
                <h2>Delivery Address</h2>
              </div>
              <p className="address-options-hint">Select one option</p>

              {/* Selectable Address Option Cards */}
              <div className="address-options-grid" role="radiogroup" aria-label="Delivery address type">
                <label
                  className={`address-card-item ${addressType === 'klu' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    className="address-card-radio"
                    name="addressType"
                    id="addressType-klu"
                    value="klu"
                    checked={addressType === 'klu'}
                    onChange={() => handleAddressTypeSelect('klu')}
                  />
                  <div className="address-card-body">
                    <div className="address-card-header">
                      <div className="address-card-icon-box"><Building size={20} /></div>
                      <span className="address-card-badge">Campus Order</span>
                    </div>
                    <h4>K L University Campus</h4>
                    <p>Fast doorstep delivery to K L University hostel or department.</p>
                  </div>
                </label>

                <label
                  className={`address-card-item ${addressType === 'other' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    className="address-card-radio"
                    name="addressType"
                    value="other"
                    checked={addressType === 'other'}
                    onChange={() => handleAddressTypeSelect('other')}
                  />
                  <div className="address-card-body">
                    <div className="address-card-header">
                      <div className="address-card-icon-box"><Home size={20} /></div>
                      <span className="address-card-badge">Custom Address</span>
                    </div>
                    <h4>Other Address</h4>
                    <p>Deliver directly to your home, PG, or custom address.</p>
                  </div>
                </label>
              </div>

              {/* Form Fields Container */}
              {addressType && (
                <div className="form-grid-wrapper">
                  <div className="form-grid">
                    <div className="form-field">
                      <label htmlFor="fullName">Full Name *</label>
                      <input
                        type="text"
                        name="fullName"
                        id="fullName"
                        className={`form-input${fieldError === 'fullName' ? ' input-error' : ''}`}
                        aria-invalid={fieldError === 'fullName'}
                        value={formData.fullName}
                        onChange={handleChange}
                        autoComplete="name"
                        placeholder="e.g. Rahul Sharma"
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="phoneNumber">Phone Number *</label>
                      <input
                        type="tel"
                        name="phoneNumber"
                        id="phoneNumber"
                        className={`form-input${fieldError === 'phoneNumber' ? ' input-error' : ''}`}
                        aria-invalid={fieldError === 'phoneNumber'}
                        value={formData.phoneNumber}
                        onChange={handleChange}
                        autoComplete="tel"
                        inputMode="numeric"
                        placeholder="10-digit mobile number"
                      />
                    </div>
                    
                    {addressType === 'other' && (
                      <>
                        <div className="form-field full-width">
                          <label htmlFor="streetAddress">Street Address *</label>
                          <textarea
                            name="streetAddress"
                            id="streetAddress"
                            className={`form-textarea${fieldError === 'streetAddress' ? ' input-error' : ''}`}
                            aria-invalid={fieldError === 'streetAddress'}
                            value={formData.streetAddress}
                            onChange={handleChange}
                            autoComplete="street-address"
                            placeholder="House No., Street Name, Area"
                            rows="3"
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="city">City *</label>
                          <input
                            type="text"
                            name="city"
                            id="city"
                            className={`form-input${fieldError === 'city' ? ' input-error' : ''}`}
                            aria-invalid={fieldError === 'city'}
                            value={formData.city}
                            onChange={handleChange}
                            autoComplete="address-level2"
                            placeholder="City name"
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="state">State *</label>
                          <input
                            type="text"
                            name="state"
                            id="state"
                            className={`form-input${fieldError === 'state' ? ' input-error' : ''}`}
                            aria-invalid={fieldError === 'state'}
                            value={formData.state}
                            onChange={handleChange}
                            autoComplete="address-level1"
                            placeholder="State name"
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="pinCode">PIN Code *</label>
                          <input
                            type="text"
                            name="pinCode"
                            id="pinCode"
                            className={`form-input${fieldError === 'pinCode' ? ' input-error' : ''}`}
                            aria-invalid={fieldError === 'pinCode'}
                            value={formData.pinCode}
                            onChange={handleChange}
                            autoComplete="postal-code"
                            inputMode="numeric"
                            placeholder="6-digit PIN code"
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="landmark">Landmark (Optional)</label>
                          <input
                            type="text"
                            name="landmark"
                            id="landmark"
                            className="form-input"
                            value={formData.landmark}
                            onChange={handleChange}
                            placeholder="Nearby landmark"
                          />
                        </div>
                      </>
                    )}
                    
                    {addressType === 'klu' && (
                      <div className="form-field full-width">
                        <div className="klu-address-confirmed-banner">
                          <CheckCircle2 size={18} />
                          <span>Confirmed Delivery Address: K L University Campus, Vaddeswaram, Andhra Pradesh - 522302</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {error && (
                <div className="error-alert-banner" role="alert">
                  <AlertCircle size={18} />
                  <span>{error}</span>
                  {pendingPayment && (
                    <button type="button" className="coupon-apply-btn"
                      onClick={async () => {
                        setError('Confirming your order — please do not pay again…');
                        const v = await confirmPendingPayment(pendingPayment, 5);
                        if (v) {
                          await finishConfirmedOrder(pendingPayment, v);
                        } else {
                          setError('Payment received (ID ' + pendingPayment.razorpay_payment_id + '). Still confirming — please DO NOT pay again. Check My Orders or contact support +91 88630 35205.' + (lastConfirmCodeRef.current ? ' (Code: ' + lastConfirmCodeRef.current + ')' : ''));
                        }
                      }}>
                      Confirm my order
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Order Items Section */}
            <div className="form-section glass-panel">
              <div className="section-title-box">
                <ShoppingBag size={20} className="section-icon" />
                <h2>Order Items ({cart.length})</h2>
              </div>

              <div className="order-items-stack">
                {cart.map((item) => (
                  <div key={item.id} className="order-item-card glass-panel">
                    <div className="order-item-image">
                      <img
                        src={item.product?.images || item.product?.image || Klimage}
                        alt={item.product?.name || 'Workbook'}
                        loading="lazy"
                        onError={(e) => { if (!e.currentTarget.dataset.fbk) { e.currentTarget.dataset.fbk = '1'; e.currentTarget.src = Klimage; } }}
                      />
                    </div>
                    <div className="order-item-details">
                      <h3 className="order-item-title">{item.product?.name}</h3>
                      <div className="order-item-tags">
                        <span className="order-item-chip code">Code: {item.product?.code}</span>
                        <span className="order-item-chip pages">Pages: {item.product?.pages}</span>
                        <span className="order-item-chip print">{item.page_type === 'single' ? 'Single Side' : 'Double Side'}</span>
                      </div>
                      <div className="order-item-price-row">
                        <div className="order-item-price-stack">
                          <span className="qty-lbl">Qty: {item.quantity}</span>
                          <div className="price-display-inline">
                            <span className="unit-price-text">₹{calculateItemBasePrice(item).toFixed(2)}{labDiscountPercent(item.product, labSettings) > 0 && <> <s style={{ color: '#94a3b8' }}>₹{labBookOriginalPrice(item.product, item.page_type, labSettings).toFixed(2)}</s> <span style={{ color: '#16a34a', fontWeight: 800 }}>{labDiscountPercent(item.product, labSettings)}% OFF</span></>}</span>
                          </div>
                        </div>
                        <span className="item-subtotal-val">₹{(calculateItemBasePrice(item) * item.quantity).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Link to="/workbook" className="add-more-books-btn">
                <Plus size={18} />
                <span>Add More Books</span>
              </Link>
              <p className="add-more-books-hint">
                Need another book? Add it and come back — your filled address will stay saved.
              </p>
            </div>
          </div>

          {/* Right Column: Sticky Price Details & Payment */}
          <div className="order-details-right">
            {/* Free Delivery Progress Banner */}
            <div className={`free-delivery-banner glass-panel ${deliveryCharge === 0 ? 'unlocked' : ''}`}>
              {deliveryCharge === 0 ? (
                <div className="free-delivery-unlocked">
                  <CheckCircle2 size={18} className="success-icon" />
                  <span>🎉 Congratulations! You unlocked FREE Delivery.</span>
                </div>
              ) : (
                <>
                  <div className="free-delivery-text">
                    <Truck size={18} className="truck-icon" />
                    <span>🚚 <strong>₹{(Number(labSettings.free_delivery_threshold) - total).toFixed(2)}</strong> left to unlock FREE Delivery</span>
                  </div>
                  <div className="free-delivery-progress-track">
                    <div className="free-delivery-progress-fill" style={{ width: `${progressPercent}%` }}></div>
                  </div>
                </>
              )}
            </div>

            {/* Price Details Card */}
            <div className="price-card glass-panel">
              <h3 className="price-card-title">💰 Price Summary</h3>
              <div className="price-rows-list">
                <div className="price-row">
                  <span>Items Price ({cart.length} items)</span>
                  <span className="row-val">₹{originalTotal.toFixed(2)}</span>
                </div>
                {appliedCoupon && (
                  <div className="price-row discount-row">
                    <span>Coupon Discount ({appliedCoupon.code})</span>
                    <span className="row-val">-₹{discount}</span>
                  </div>
                )}
                <div className="price-row">
                  <span>Delivery Charges</span>
                  <span className={`row-val ${deliveryCharge === 0 ? 'free-text' : ''}`}>
                    {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
                  </span>
                </div>
                <div className="price-row">
                  <span>Processing Fee</span>
                  <span className="row-val">₹{processingCharge.toFixed(2)}</span>
                </div>
                <div className="price-row">
                  <span>Taxes ({Number(labSettings.tax_rate_percent)}% GST)</span>
                  <span className="row-val">₹{tax.toFixed(2)}</span>
                </div>

                <div className="price-divider"></div>

                <div className="price-total">
                  <div className="price-row total">
                    <span>Grand Total</span>
                    <span className="grand-total-amount">₹{finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Coupon Section */}
            <div className="price-card glass-panel">
              <h3 className="price-card-title">🎫 Apply Coupon</h3>
              <form className="coupon-form" onSubmit={handleApplyCoupon}>
                <input
                  type="text"
                  className="coupon-input"
                  placeholder="Enter coupon code (e.g. SAVE10)"
                  value={couponCode}
                  onChange={e => setCouponCode(e.target.value.toUpperCase())}
                  disabled={!!appliedCoupon}
                />
                {!appliedCoupon ? (
                  <button
                    type="submit"
                    className="coupon-button"
                    disabled={checkingCoupon || !couponCode.trim()}
                  >
                    {checkingCoupon ? 'Checking...' : 'Apply'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="coupon-button coupon-remove"
                    onClick={handleRemoveCoupon}
                  >
                    Remove
                  </button>
                )}
              </form>
              {appliedCoupon && (
                <div className="coupon-success-toast">
                  <CheckCircle2 size={16} />
                  <span>Coupon <b>{appliedCoupon.code}</b> applied! Saved <b>₹{discount}</b>.</span>
                </div>
              )}
              {couponError && (
                <div className="coupon-error-toast" role="alert">
                  <AlertCircle size={16} />
                  <span>{couponError}</span>
                </div>
              )}
            </div>

            {/* Payment Method Section */}
            <div className="price-card glass-panel">
              <h3 className="price-card-title">💳 Payment Method</h3>
              <div className="payment-options-stack">
                <label
                  className={`payment-option-card ${paymentMethod === 'online' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    className="payment-option-radio"
                    name="paymentMethod"
                    value="online"
                    checked={paymentMethod === 'online'}
                    onChange={() => handlePaymentMethodChange('online')}
                  />
                  <div className="payment-option-content">
                    <div className="payment-icon-box online-icon"><CreditCard size={18} /></div>
                    <div>
                      <div className="payment-name">Online Payment (UPI, Cards, NetBanking)</div>
                      <div className="payment-sub">Fast & instant order confirmation</div>
                    </div>
                  </div>
                </label>

                <label
                  className={`payment-option-card ${paymentMethod === 'cod' ? 'selected' : ''}`}
                >
                  <input
                    type="radio"
                    className="payment-option-radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => handlePaymentMethodChange('cod')}
                  />
                  <div className="payment-option-content">
                    <div className="payment-icon-box cod-icon"><DollarSign size={18} /></div>
                    <div>
                      <div className="payment-name">Cash on Delivery (COD)</div>
                      <div className="payment-sub">Pay cash when workbook is delivered</div>
                    </div>
                  </div>
                </label>
              </div>

              {/* Accepted Payment Logos */}
              <div className="accepted-payments-bar">
                <span className="pay-chip">UPI</span>
                <span className="pay-chip">GPay</span>
                <span className="pay-chip">PhonePe</span>
                <span className="pay-chip">Paytm</span>
                <span className="pay-chip">Cards</span>
                <span className="pay-chip">COD</span>
              </div>
            </div>

            {/* Place Order CTA Button */}
            <button
              className="place-order-button"
              onClick={handlePlaceOrder}
              disabled={isPlacing}
              aria-busy={isPlacing}
            >
              <Lock size={18} />
              <span>{isPlacing
                ? (paymentMethod === 'cod' ? 'Placing order…' : 'Opening payment…')
                : paymentMethod === 'cod'
                  ? `Place Order · ₹${finalTotal.toFixed(2)} (Pay on Delivery)`
                  : `Proceed to Payment · ₹${finalTotal.toFixed(2)}`}</span>
            </button>

            <Link to="/workbook" className="checkout-continue-link">
              Continue Shopping
            </Link>

            {/* Micro Trust Badges */}
            <div className="checkout-trust-grid">
              <div className="checkout-trust-item">
                <ShieldCheck size={14} className="trust-icon" />
                <span>Secure Payment</span>
              </div>
              <div className="checkout-trust-item">
                <Lock size={14} className="trust-icon" />
                <span>256-Bit SSL</span>
              </div>
              <div className="checkout-trust-item">
                <Truck size={14} className="trust-icon" />
                <span>Doorstep Delivery</span>
              </div>
              <div className="checkout-trust-item">
                <Headphones size={14} className="trust-icon" />
                <span>Student Support</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Mobile sticky bar: final total + place order always reachable */}
      {!isCheckingAuth && user && cart && cart.length > 0 && (
        <div className="checkout-sticky-bar">
          <div className="checkout-sticky-total">
            <small>Total</small>
            <b>₹{finalTotal.toFixed(2)}</b>
          </div>
          <button
            className="checkout-sticky-btn"
            onClick={handlePlaceOrder}
            disabled={isPlacing}
            aria-busy={isPlacing}
          >
            <Lock size={16} />
            <span>{isPlacing ? 'Placing…' : paymentMethod === 'cod' ? 'Place Order' : `Pay ₹${finalTotal.toFixed(2)}`}</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default OrderdetailPage;