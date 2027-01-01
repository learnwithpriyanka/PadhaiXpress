import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { DEFAULT_LAB_SETTINGS, clearLabSettingsCache } from '../services/labPricing';
import AdminSidebar from './AdminSidebar';
import './pricingSettings.css';

// Lab Workbook Pricing — admin sets customer rates + printer payout rates.
// Same settings drive book list, cart, checkout and backend payment, so
// the price is identical everywhere. Defaults = old hardcoded values.
// Hints explain what each field does only — the current value is shown
// dynamically from the saved settings (see `field`), never hardcoded here,
// so a hint can never go stale after admin changes a rate.
const CUSTOMER_FIELDS = [
  ['double_multiplier', 'Double-sided multiplier', 'Book price = per-page price × pages × ye number + binding.'],
  ['single_multiplier', 'Single-sided multiplier', 'Single side ke liye multiplier.'],
  ['binding_charge', 'Binding charge (₹ per book)', 'Har book par flat binding charge.'],
  ['delivery_charge', 'Delivery charge (₹)', 'Order par lagne wala delivery charge.'],
  ['free_delivery_threshold', 'Free delivery above (₹)', 'Isse upar ke order par delivery free.'],
  ['processing_charge', 'Processing charge (₹)', 'Order par lagne wala processing charge.'],
  ['tax_rate_percent', 'Tax / GST (%)', 'Order par lagne wala tax percent.'],
];
const PRINTER_FIELDS = [
  ['printer_double_rate', 'Printer double-sided rate (₹/page)', 'Printer ko double-sided per page rate.'],
  ['printer_single_rate', 'Printer single-sided rate (₹/page)', 'Printer ko single-sided per page rate.'],
  ['printer_book_charge', 'Printer per-book charge (₹)', 'Har book par flat printer charge.'],
];

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');

export default function LabPricingSettings() {
  const [form, setForm] = useState(DEFAULT_LAB_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(null); // last saved/loaded values, for hints

  const authHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/lab-pricing/settings`, { headers: await authHeaders() });
        const data = await res.json().catch(() => ({}));
        const loaded = { ...DEFAULT_LAB_SETTINGS, ...(data.settings || {}) };
        setForm(loaded); setSaved(loaded);
        if (!data.configured)
          setMessage('Note: settings table abhi setup nahi hai — pehle SQL 006 run karo, tab tak purane default rates chal rahe hain.');
      } catch { setMessage('Settings load nahi hui, default rates dikh rahe hain.'); }
      setLoading(false);
    })();
  }, []);

  const save = async () => {
    setSaving(true); setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/lab-pricing/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      clearLabSettingsCache();
      const next = { ...DEFAULT_LAB_SETTINGS, ...data.settings };
      setForm(next); setSaved(next);
      setMessage(`✅ Pricing save ho gayi. Book list, cart, checkout aur payment — har jagah naya rate lagega.${data.note ? ' ⚠️ ' + data.note : ''}`);
    } catch (e) { setMessage(`❌ ${e.message}`); }
    setSaving(false);
  };

  const field = ([key, label, hint]) => (
    <label key={key} className="ps-field">
      {label}
      <input type="number" inputMode="decimal" step="any" min="0" value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      <span className="ps-hint">{hint}{saved && saved[key] !== undefined && saved[key] !== null ? ` Saved value: ${saved[key]}.` : ''}</span>
    </label>
  );

  const example = (mult) => (2 * 100 * Number(mult || 0) + Number(form.binding_charge || 0)).toFixed(2);

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
    <section className="ps-wrap">
      <div className="ps-card">
        <h1 className="ps-title">📚 Lab Workbook Pricing</h1>
        <p className="ps-subtitle">
          Yahan rate badlo to book section, cart, checkout aur payment — har jagah ek hi price dikhega.
          Per-page price har book ka Product Manager se set hota hai.
        </p>
        {loading ? <p>Loading…</p> : (<>
          <h2 className="ps-section-title">Customer Rates</h2>
          <div className="ps-grid">{CUSTOMER_FIELDS.map(field)}</div>
          <div className="ps-discount">
            <div className="ps-discount-head">
              <div>
                <h2 className="ps-section-title">🏷️ Discount {form.discount_enabled === false ? 'OFF' : 'ON'}</h2>
                <p className="ps-hint">
                  {form.discount_enabled === false
                    ? 'Discount band hai — customer ko pura price dikhega, koi kaata price nahi.'
                    : 'Discount chalu hai — asli price kaat kar discount wala price dikhega.'}
                  {' '}Kisi book ka alag discount Product Manager me book edit karke set karo; OFF karne par woh bhi band ho jayega.
                </p>
              </div>
              <button type="button" role="switch" aria-checked={form.discount_enabled !== false}
                aria-label="Discount ON/OFF"
                className={`ps-switch${form.discount_enabled === false ? '' : ' on'}`}
                onClick={() => setForm({ ...form, discount_enabled: form.discount_enabled === false })}>
                <span className="ps-switch-knob" />
                <span className="ps-switch-text">{form.discount_enabled === false ? 'OFF' : 'ON'}</span>
              </button>
            </div>
            <label className="ps-field">
              Sab books par discount (%)
              <input type="number" inputMode="decimal" step="any" min="0" max="100"
                value={form.discount_percent} disabled={form.discount_enabled === false}
                onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} />
              <span className="ps-hint">Har book par ye discount lagega. Badal kar Save dabao, customer side turant badal jayega.</span>
            </label>
            <button onClick={save} disabled={saving} className="ps-save">
              {saving ? 'Saving…' : 'Save Discount Setting'}
            </button>
          </div>
          <div className="ps-discount">
            <div className="ps-discount-head">
              <div>
                <h2 className="ps-section-title">🎉 Home Page Special Offer Banner {form.offer_banner_enabled === false ? 'OFF' : 'ON'}</h2>
                <p className="ps-hint">
                  {form.offer_banner_enabled === false
                    ? 'Banner band hai — home page par nahi dikhega.'
                    : 'Banner home page par bade me dikh raha hai. Discount % upar wali discount setting se apne aap aata hai — discount OFF ho to % nahi dikhega.'}
                </p>
              </div>
              <button type="button" role="switch" aria-checked={form.offer_banner_enabled !== false}
                aria-label="Offer banner ON/OFF"
                className={`ps-switch${form.offer_banner_enabled === false ? '' : ' on'}`}
                onClick={() => setForm({ ...form, offer_banner_enabled: form.offer_banner_enabled === false })}>
                <span className="ps-switch-knob" />
                <span className="ps-switch-text">{form.offer_banner_enabled === false ? 'OFF' : 'ON'}</span>
              </button>
            </div>
            <div className="ps-grid">
              <label className="ps-field">
                Offer title (festival text)
                <input type="text" maxLength="80" value={form.offer_title || ''}
                  placeholder="e.g. New Year Special Offer"
                  disabled={form.offer_banner_enabled === false}
                  onChange={(e) => setForm({ ...form, offer_title: e.target.value })} />
                <span className="ps-hint">Festival ke hisaab se badlo — New Year, Diwali, admission season.</span>
              </label>
              <label className="ps-field">
                Coupon code (banner me dikhana ho to)
                <input type="text" maxLength="30" value={form.offer_coupon_code || ''}
                  placeholder="e.g. NEWYEAR10 — khaali chhodo to nahi dikhega"
                  disabled={form.offer_banner_enabled === false}
                  onChange={(e) => setForm({ ...form, offer_coupon_code: e.target.value.toUpperCase() })} />
                <span className="ps-hint">Customer tap karke copy kar sakega. Coupon pehle Coupon Manager me bana hona chahiye.</span>
              </label>
            </div>
            <button onClick={save} disabled={saving} className="ps-save">
              {saving ? 'Saving…' : 'Save Offer Banner'}
            </button>
          </div>
          <p className="ps-example">
            Example: per-page ₹2, 100 pages wali book — Double-sided <b>₹{example(form.double_multiplier)}</b>,
            Single-sided <b>₹{example(form.single_multiplier)}</b>
          </p>
        </>)}
      </div>
      {!loading && <div className="ps-card printer">
        <h2 className="ps-section-title green">🧾 Printer Payout Rates</h2>
        <p className="ps-subtitle">Ye rates customer ko kabhi nahi dikhte, sirf printer payout calculate hota hai.</p>
        <div className="ps-grid">{PRINTER_FIELDS.map(field)}</div>
        <button onClick={save} disabled={saving} className="ps-save">
          {saving ? 'Saving…' : 'Save Pricing'}
        </button>
        {message && <p className={`ps-msg ${message.startsWith('✅') ? 'ok' : message.startsWith('❌') ? 'err' : 'note'}`}>{message}</p>}
      </div>}
    </section>
      </div>
    </div>
  );
}
