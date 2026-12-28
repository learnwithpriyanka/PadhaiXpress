import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PartyPopper, Copy, Check, ArrowRight } from 'lucide-react';
import { useLabPricing } from '../services/labPricing';
import './SpecialOfferBanner.css';

// Bada Special Offer banner home page par (hero ke neeche). Sab kuch
// Admin → Lab Workbook Pricing se control hota hai: ON/OFF, title,
// coupon code. Discount % wahi dikhta hai jo admin discount setting
// me hai — discount OFF/0 ho to % wala hissa nahi dikhta, galat
// offer kabhi nahi dikhega.
export default function SpecialOfferBanner() {
  const settings = useLabPricing();
  const [copied, setCopied] = useState(false);

  if (settings.offer_banner_enabled === false) return null;
  const title = String(settings.offer_title || '').trim();
  const coupon = String(settings.offer_coupon_code || '').trim();
  const pct = settings.discount_enabled === false
    ? 0
    : Math.min(100, Math.max(0, Number(settings.discount_percent) || 0));
  if (!title && !coupon && !pct) return null;

  const copyCoupon = async () => {
    try {
      await navigator.clipboard.writeText(coupon);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard na mile to code dikh hi raha hai */ }
  };

  return (
    <section className="offer-banner-wrap" aria-label="Special offer">
      <div className="offer-banner">
        <div className="offer-banner-glow" aria-hidden="true" />
        <div className="offer-banner-text">
          <span className="offer-banner-badge">
            <PartyPopper size={16} /> SPECIAL OFFER
          </span>
          {title && <h2 className="offer-banner-title">{title}</h2>}
          {pct > 0 && (
            <p className="offer-banner-sub">
              Sab Lab Workbooks par <strong>{Number.isInteger(pct) ? pct : pct.toFixed(1)}% OFF</strong>
              {' '}— asli price kaat kar discount wala price, seedha cart me.
            </p>
          )}
          {coupon && (
            <button type="button" className="offer-coupon" onClick={copyCoupon}
              aria-label={`Coupon code ${coupon} copy karo`}>
              <span className="offer-coupon-label">Coupon Code:</span>
              <span className="offer-coupon-code">{coupon}</span>
              {copied ? <Check size={16} /> : <Copy size={16} />}
              <span className="offer-coupon-hint">{copied ? 'Copy ho gaya!' : 'Tap karke copy karo'}</span>
            </button>
          )}
        </div>
        {pct > 0 && (
          <div className="offer-banner-pct" aria-hidden="true">
            <span className="offer-pct-num">{Number.isInteger(pct) ? pct : pct.toFixed(1)}%</span>
            <span className="offer-pct-off">OFF</span>
          </div>
        )}
        <Link to="/workbook" className="offer-banner-cta">
          Abhi Order Karo <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
