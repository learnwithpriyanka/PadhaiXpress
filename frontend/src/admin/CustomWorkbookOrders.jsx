import React, { useEffect, useState } from 'react';
import CustomPrintOrdersPanel from '../components/CustomPrintOrdersPanel';
import { getPrintSettings, updatePrintSettings } from '../services/api';
import './CustomWorkbookOrders.css';
import './pricingSettings.css';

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
      <section className="ps-wrap">
        <div className="ps-card">
          <h2 className="ps-title">🖨️ Print Pricing Settings</h2>
          <p className="ps-subtitle">Ye rates customer page aur server dono use karte hain. Hardcoded kuch nahi hai.</p>
          {settings ? <>
            <div className="ps-grid">
              {FIELDS.map(([k, label]) => (
                <label key={k} className="ps-field">
                  {label}
                  <input type="number" inputMode="decimal" step="0.1" min="0" value={settings[k] ?? ''}
                    onChange={e => setSettings({ ...settings, [k]: e.target.value })} />
                </label>
              ))}
            </div>
          </> : <p>Loading settings…</p>}
        </div>
        {settings && <div className="ps-card printer">
          <h3 className="ps-section-title green">🧾 Printer Payout Rates</h3>
          <p className="ps-subtitle">Printer ko per order kitna dena hai — in rates se payout calculate hota hai. Customer price printer ko nahi dikhta, sirf uska payout dikhta hai.</p>
          <div className="ps-grid">
            {PRINTER_FIELDS.map(([k, label]) => (
              <label key={k} className="ps-field">
                {label}
                <input type="number" inputMode="decimal" step="0.1" min="0" value={settings[k] ?? ''}
                  onChange={e => setSettings({ ...settings, [k]: e.target.value })} />
              </label>
            ))}
          </div>
          <button onClick={save} className="ps-save">Save Pricing</button>
          {msg && <p className={`ps-msg ${msg.includes('✓') ? 'ok' : 'err'}`}>{msg}</p>}
        </div>}
        {!settings && msg && <p className="ps-msg err">{msg}</p>}
      </section>
      <CustomPrintOrdersPanel mode="admin" defaultKind={kind} />
    </div>
  );
}
