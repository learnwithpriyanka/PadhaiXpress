import React, { useEffect, useState } from 'react';
import CustomPrintOrdersPanel from '../components/CustomPrintOrdersPanel';
import { getPrintSettings, updatePrintSettings } from '../services/api';
import './CustomWorkbookOrders.css';

// Admin → Custom Workbooks: Print Your Project orders + pricing settings.
// (Existing section, completed — not a duplicate module.)
const FIELDS = [
  ['bw_single_rate','B&W single-sided ₹/page'],['bw_double_rate','B&W double-sided ₹/page'],
  ['colour_single_rate','Colour single-sided ₹/page'],['colour_double_rate','Colour double-sided ₹/page'],
  ['binding_tape','Tape binding ₹'],['binding_spiral','Spiral binding ₹'],['binding_book','Book binding ₹'],
  ['processing_charge','Processing charge ₹'],['delivery_charge','Delivery charge ₹'],
  ['free_delivery_threshold','Free delivery above ₹'],['tax_rate_percent','Tax %'],
];
const PRINTER_FIELDS = [
  ['printer_bw_single_rate','Printer B&W single ₹/page'],['printer_bw_double_rate','Printer B&W double ₹/page'],
  ['printer_colour_single_rate','Printer Colour single ₹/page'],['printer_colour_double_rate','Printer Colour double ₹/page'],
  ['printer_binding_tape','Printer Tape binding ₹'],['printer_binding_spiral','Printer Spiral binding ₹'],
  ['printer_binding_book','Printer Book binding ₹'],['printer_binding_none','Printer No binding ₹'],
];
export default function CustomWorkbookOrders({ kind = 'all' }) {
  const [settings, setSettings] = useState(null); const [msg, setMsg] = useState('');
  useEffect(() => { getPrintSettings().then(r => setSettings(r.settings)).catch(e => setMsg(e.message)); }, []);
  const save = async () => {
    try { const r = await updatePrintSettings(settings); setSettings(r.settings); setMsg(r.warning || 'Pricing saved ✓'); }
    catch (e) { setMsg(e.message); }
  };
  return (
    <div>
      <section style={{ maxWidth: 1100, margin: '24px auto', padding: '0 12px' }}>
        <h2 style={{ color: '#9a3412' }}>🖨️ Print Pricing Settings</h2>
        <p style={{ color: '#64748b' }}>Ye rates customer page aur server dono use karte hain. Hardcoded kuch nahi hai.</p>
        {settings ? <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 12 }}>
            {FIELDS.map(([k, label]) => (
              <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 700, fontSize: 13 }}>
                {label}
                <input type="number" step="0.1" min="0" value={settings[k] ?? ''}
                  onChange={e => setSettings({ ...settings, [k]: e.target.value })}
                  style={{ padding: 10, borderRadius: 10, border: '1px solid #fed7aa' }} />
              </label>
            ))}
          </div>
          <h3 style={{ color: '#9a3412', marginTop: 22 }}>🧾 Printer Payout Rates</h3>
          <p style={{ color: '#64748b' }}>Printer ko per order kitna dena hai — in rates se payout calculate hota hai. Customer price printer ko nahi dikhta, sirf uska payout dikhta hai.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 12 }}>
            {PRINTER_FIELDS.map(([k, label]) => (
              <label key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontWeight: 700, fontSize: 13 }}>
                {label}
                <input type="number" step="0.1" min="0" value={settings[k] ?? ''}
                  onChange={e => setSettings({ ...settings, [k]: e.target.value })}
                  style={{ padding: 10, borderRadius: 10, border: '1px solid #bbf7d0' }} />
              </label>
            ))}
          </div>
          <button onClick={save} style={{ marginTop: 14, background: '#ea580c', color: '#fff', border: 'none', borderRadius: 999, padding: '11px 24px', fontWeight: 800, cursor: 'pointer' }}>
            Save Pricing</button>
        </> : <p>Loading settings…</p>}
        {msg && <p style={{ color: msg.includes('✓') ? '#16a34a' : '#b91c1c' }}>{msg}</p>}
      </section>
      <CustomPrintOrdersPanel mode="admin" defaultKind={kind} />
    </div>
  );
}
