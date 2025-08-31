import React, { useMemo, useState, useEffect } from 'react';
import './CheckoutSummaryCard.css';

/*
  Props:
  - itemsSubtotal: number (required)
  - onApplyCoupon?: (code: string, discountAmount: number) => void
  - initialCoupon?: string

  Coupons supported:
  - SAVE50: flat ₹50 off
  - STUDENT10: 10% off on subtotal
  - FREEDEL: delivery becomes free
*/

const COUPONS = {
  SAVE50: { type: 'flat', value: 50, label: 'Flat ₹50 off' },
  STUDENT10: { type: 'percent', value: 10, label: '10% off' },
  FREEDEL: { type: 'freedel', value: 0, label: 'Free Delivery' },
};

const PROCESSING_CHARGE = 8; // ₹8 fixed
const BASE_DELIVERY_CHARGE = 40; // ₹40 if subtotal <= 500
const FREE_DELIVERY_THRESHOLD = 500; // Free if order > 500
const TAX_RATE = 0.04; // 4% GST on subtotal

export default function CheckoutSummaryCard({ itemsSubtotal, onApplyCoupon, initialCoupon = '' }) {
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [activeCoupon, setActiveCoupon] = useState('');
  const [status, setStatus] = useState({ type: 'idle', message: '' });

  // Normalize number -> at least 0
  const normalizedSubtotal = Math.max(0, Number(itemsSubtotal) || 0);

  const computed = useMemo(() => {
    const tax = normalizedSubtotal * TAX_RATE;
    const delivery = normalizedSubtotal > FREE_DELIVERY_THRESHOLD ? 0 : BASE_DELIVERY_CHARGE;

    // Coupon effects
    let discount = 0;
    let deliveryAfterCoupon = delivery;

    const coupon = COUPONS[activeCoupon?.toUpperCase?.()] || null;
    if (coupon) {
      switch (coupon.type) {
        case 'flat':
          discount += coupon.value;
          break;
        case 'percent':
          discount += (normalizedSubtotal * coupon.value) / 100;
          break;
        case 'freedel':
          deliveryAfterCoupon = 0;
          break;
        default:
          break;
      }
    }

    // Never allow discount to exceed subtotal
    discount = Math.min(discount, normalizedSubtotal);

    const interim = normalizedSubtotal - discount;
    const total = Math.max(0, interim + tax + PROCESSING_CHARGE + deliveryAfterCoupon);

    return {
      delivery,
      deliveryAfterCoupon,
      tax,
      discount,
      total,
    };
  }, [normalizedSubtotal, activeCoupon]);

  useEffect(() => {
    if (initialCoupon) {
      handleApply(initialCoupon);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApply = (code) => {
    const trimmed = (code || couponInput || '').toUpperCase().trim();
    if (!trimmed) {
      setActiveCoupon('');
      setStatus({ type: 'error', message: '❌ Invalid Coupon.' });
      return;
    }

    if (!COUPONS[trimmed]) {
      setActiveCoupon('');
      setStatus({ type: 'error', message: '❌ Invalid Coupon.' });
      return;
    }

    setActiveCoupon(trimmed);
    setCouponInput(trimmed);
    setStatus({ type: 'success', message: '✅ Coupon Applied' });

    if (onApplyCoupon) {
      const { discount } = computed;
      onApplyCoupon(trimmed, discount);
    }
  };

  const quickApply = (code) => {
    setCouponInput(code);
    handleApply(code);
  };

  return (
    <div className="checkout-card">
      <div className="checkout-card__header">Price Summary</div>

      <div className="checkout-card__row">
        <span>Subtotal</span>
        <span>₹{normalizedSubtotal.toFixed(2)}</span>
      </div>

      <div className="checkout-card__row">
        <span>Tax (4% GST)</span>
        <span>₹{computed.tax.toFixed(2)}</span>
      </div>

      <div className="checkout-card__row">
        <span>Processing Charge</span>
        <span>₹{PROCESSING_CHARGE.toFixed(2)}</span>
      </div>

      <div className="checkout-card__row">
        <span>Delivery Charges</span>
        {computed.deliveryAfterCoupon === 0 ? (
          <span className="free-text">Free</span>
        ) : (
          <span>₹{computed.deliveryAfterCoupon.toFixed(2)}</span>
        )}
      </div>

      {computed.discount > 0 && (
        <div className="checkout-card__row savings">
          <span>Coupon Savings</span>
          <span>-₹{computed.discount.toFixed(2)}</span>
        </div>
      )}

      <div className="checkout-card__divider" />

      <div className="checkout-card__row total">
        <span>Total</span>
        <span>₹{computed.total.toFixed(2)}</span>
      </div>

      <div className="checkout-card__divider" />

      <div className="coupon-section">
        <label className="coupon-section__label">Apply Coupon</label>
        <div className="coupon-section__input-row">
          <input
            className="coupon-input"
            type="text"
            placeholder="Enter coupon code"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value)}
          />
          <button className="apply-btn" onClick={() => handleApply()}>
            Apply
          </button>
        </div>

        <div className="coupon-badges">
          <button className="coupon-badge" onClick={() => quickApply('SAVE50')}>SAVE50</button>
          <button className="coupon-badge" onClick={() => quickApply('STUDENT10')}>STUDENT10</button>
          <button className="coupon-badge" onClick={() => quickApply('FREEDEL')}>FREEDEL</button>
        </div>

        {status.type !== 'idle' && (
          <div className={`coupon-status ${status.type}`}>
            {status.message}
          </div>
        )}
      </div>
    </div>
  );
}