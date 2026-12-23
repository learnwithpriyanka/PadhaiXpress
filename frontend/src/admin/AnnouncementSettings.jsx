import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import AdminSidebar from './AdminSidebar';
import './pricingSettings.css';
import './announcementSettings.css';

// Announcement Bar — admin types offers/announcements here; they scroll
// in the dark strip at the very top of every page.
const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');

export default function AnnouncementSettings() {
  const [enabled, setEnabled] = useState(true);
  const [items, setItems] = useState([]);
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
        const res = await fetch(`${API_URL}/api/announcement`, { headers: await authHeaders() });
        const data = await res.json().catch(() => ({}));
        setEnabled(data.enabled !== false);
        setItems(data.allItems || (data.items || []).map((text) => ({ text, enabled: true })));
        if (!data.configured)
          setMessage('Note: announcement table abhi setup nahi hai — pehle SQL 007 run karo, tab tak default items chal rahe hain.');
      } catch { setMessage('Settings load nahi hui.'); }
      setLoading(false);
    })();
  }, []);

  const update = (i, patch) => setItems(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };

  const save = async () => {
    setSaving(true); setMessage('');
    try {
      const res = await fetch(`${API_URL}/api/announcement`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ enabled, items: items.filter((i) => i.text.trim()) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setItems(data.allItems || []);
      setMessage('✅ Announcement save ho gaya. Site ke upar wali strip me ab yahi chalega.');
    } catch (e) { setMessage(`❌ ${e.message}`); }
    setSaving(false);
  };

  const preview = enabled ? items.filter((i) => i.enabled && i.text.trim()).map((i) => i.text.trim()) : [];

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
    <section className="ps-wrap">
      <div className="ps-card">
        <h1 className="ps-title">📢 Announcement Bar</h1>
        <p className="ps-subtitle">
          Yahan jo type karoge wo site ke sabse upar wali kaali strip me scroll hota rahega —
          offer aaye to yahan likh do, offer khatm ho to hata do ya band kar do.
        </p>
        {loading ? <p>Loading…</p> : (<>
          <label className="ann-toggle">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Announcement bar chalu rakho
          </label>

          <div className="ann-preview-label">Preview — site par aisa dikhega:</div>
          {preview.length
            ? <AnnouncementBar previewItems={preview} />
            : <p className="ps-hint">Bar band hai ya koi item chalu nahi hai — strip nahi dikhegi.</p>}

          <div className="ann-rows">
            {items.map((item, i) => (
              <div className="ann-row" key={i}>
                <input type="checkbox" checked={item.enabled} aria-label="Item chalu"
                  onChange={(e) => update(i, { enabled: e.target.checked })} />
                <input type="text" maxLength={80} value={item.text}
                  placeholder="Jaise: 50% OFF LAB WORKBOOKS"
                  onChange={(e) => update(i, { text: e.target.value })} />
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Upar">↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label="Neeche">↓</button>
                <button type="button" className="ann-del"
                  onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Hatao">✕</button>
              </div>
            ))}
          </div>
          {items.length < 20 && (
            <button type="button" className="ann-add"
              onClick={() => setItems([...items, { text: '', enabled: true }])}>
              ＋ Naya Announcement Add Karo
            </button>
          )}
          <button onClick={save} disabled={saving} className="ps-save">
            {saving ? 'Saving…' : 'Save Announcement'}
          </button>
          {message && <p className={`ps-msg ${message.startsWith('✅') ? 'ok' : message.startsWith('❌') ? 'err' : 'note'}`}>{message}</p>}
        </>)}
      </div>
    </section>
      </div>
    </div>
  );
}
