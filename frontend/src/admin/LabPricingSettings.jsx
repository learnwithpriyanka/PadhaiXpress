import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { DEFAULT_LAB_SETTINGS, clearLabSettingsCache } from '../services/labPricing';

// Lab Workbook Pricing — admin sets customer rates + printer payout rates.
// Same settings drive book list, cart, checkout and backend payment, so
// the price is identical everywhere. Defaults = old hardcoded values.
const CUSTOMER_FIELDS = [
  ['double_multiplier', 'Double-sided multiplier', 'Book price = per-page price × pages × ye number + binding. Abhi 0.75 hai.'],
  ['single_multiplier', 'Single-sided multiplier', 'Single side ke liye. Abhi 1.30 hai.'],
  ['binding_charge', 'Binding charge (₹ per book)', 'Har book par flat. Abhi ₹70 hai.'],
  ['delivery_charge', 'Delivery charge (₹)', 'Abhi ₹40 hai.'],
  ['free_delivery_threshold', 'Free delivery above (₹)', 'Isse upar ke order par delivery free. Abhi ₹700 hai.'],
  ['processing_charge', 'Processing charge (₹)', 'Abhi ₹8 hai.'],
  ['tax_rate_percent', 'Tax / GST (%)', 'Abhi 4% hai.'],
];
const PRINTER_FIELDS = [
  ['printer_double_rate', 'Printer double-sided rate (₹/page)', 'Printer ko per page. Abhi ₹0.43 hai.'],
  ['printer_single_rate', 'Printer single-sided rate (₹/page)', 'Abhi ₹0.85 hai.'],
  ['printer_book_charge', 'Printer per-book charge (₹)', 'Har book par flat. Abhi ₹53 hai.'],
];

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');

export default function LabPricingSettings() {
  const [form, setForm] = useState(DEFAULT_LAB_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const authHeaders = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/lab-pricing/settings`, { headers: await authHeaders() });
        const data = await res.json().catch(() => ({}));
        setForm({ ...DEFAULT_LAB_SETTINGS, ...(data.settings || {}) });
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
      setForm({ ...DEFAULT_LAB_SETTINGS, ...data.settings });
      setMessage('✅ Pricing save ho gayi. Book list, cart, checkout aur payment — har jagah naya rate lagega.');
    } catch (e) { setMessage(`❌ ${e.message}`); }
    setSaving(false);
  };

  const field = ([key, label, hint]) => (
    <label key={key} style={{ display: 'block', marginBottom: 14 }}>
      <span style={{ fontWeight: 700, fontSize: 14 }}>{label}</span>
      <input type="number" step="any" min="0" value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        style={{ display: 'block', width: '100%', maxWidth: 320, padding: 10, marginTop: 4,
          borderRadius: 10, border: '1px solid #fed7aa' }} />
      <span style={{ fontSize: 12, color: '#64748b' }}>{hint}</span>
    </label>
  );

  const example = (mult) => (2 * 100 * Number(mult || 0) + Number(form.binding_charge || 0)).toFixed(2);

  return (
    <section style={{ margin: '24px auto', maxWidth: 820, padding: '0 16px' }}>
      <h1 style={{ color: '#9a3412' }}>📚 Lab Workbook Pricing</h1>
      <p style={{ color: '#475569' }}>
        Yahan rate badlo to book section, cart, checkout aur payment — har jagah ek hi price dikhega.
        Per-page price har book ka Product Manager se set hota hai.
      </p>
      {loading ? <p>Loading…</p> : (<>
        <h2 style={{ color: '#9a3412' }}>Customer Rates</h2>
        {CUSTOMER_FIELDS.map(field)}
        <p style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 12, padding: 12 }}>
          Example: per-page ₹2, 100 pages wali book — Double-sided <b>₹{example(form.double_multiplier)}</b>,
          Single-sided <b>₹{example(form.single_multiplier)}</b>
        </p>
        <h2 style={{ color: '#9a3412' }}>🧾 Printer Payout Rates</h2>
        <p style={{ color: '#64748b', fontSize: 13 }}>Ye rates customer ko kabhi nahi dikhte, sirf printer payout calculate hota hai.</p>
        {PRINTER_FIELDS.map(field)}
        <button onClick={save} disabled={saving}
          style={{ padding: '12px 28px', borderRadius: 9999, border: 'none', background: '#ea580c',
            color: '#fff', fontWeight: 800, cursor: saving ? 'wait' : 'pointer' }}>
          {saving ? 'Saving…' : 'Save Pricing'}
        </button>
        {message && <p style={{ marginTop: 14 }}>{message}</p>}
      </>)}
    </section>
  );
}
