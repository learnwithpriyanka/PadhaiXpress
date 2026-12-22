import React, { useEffect, useState, useCallback } from 'react';
import { listPrintOrders, setPrintOrderStatus, assignPrintOrder, listPrintStaff, getPrintFileUrl } from '../services/api';

// Shared Custom Workbook orders panel for Admin / Printer / Delivery.
// mode: 'admin' | 'printer' | 'delivery' — backend scopes rows + transitions.
export const PRINT_STATUS_LABELS = {
  placed: 'Order Received', uploaded: 'Order Received',
  accepted_by_printer: 'Accepted by Printer', printing: 'Printing in Progress', in_print: 'Printing in Progress',
  printed: 'Printing Completed', ready_for_dispatch: 'Ready for Dispatch',
  assigned_to_delivery: 'Assigned to Delivery Partner', picked_up: 'Picked Up',
  out_for_delivery: 'Out for Delivery', delivered: 'Delivered',
  delivery_failed: 'Delivery Failed', cancelled: 'Cancelled',
};
const NEXT = {
  admin: Object.keys(PRINT_STATUS_LABELS).filter(s => !['uploaded','in_print'].includes(s)),
  printer: ['accepted_by_printer','printing','printed','ready_for_dispatch'],
  delivery: ['assigned_to_delivery','picked_up','out_for_delivery','delivered','delivery_failed'],
};
const inr = (n) => `₹${(Number(n)||0).toFixed(2)}`;
export const ORDER_KIND_LABELS = { capstone_diary: 'Capstone Diary', custom_print: 'Custom Print' };
export const orderKindLabel = (o) => ORDER_KIND_LABELS[o?.order_kind] || 'Custom Print';

export default function CustomPrintOrdersPanel({ mode = 'admin', defaultKind = 'all' }) {
  const [orders, setOrders] = useState([]); const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [search, setSearch] = useState(''); const [filter, setFilter] = useState('all'); const [kindFilter, setKindFilter] = useState(defaultKind);
  const [openId, setOpenId] = useState(null); const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { orders: rows } = await listPrintOrders(); setOrders(rows || []);
      if (mode === 'admin') { const { staff: s } = await listPrintStaff().catch(() => ({ staff: [] })); setStaff(s || []); }
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [mode]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn) => { setBusy(true); try { await fn(); await load(); } catch (e) { alert(e.message); } finally { setBusy(false); } };
  const download = async (order, idx) => {
    try { const { url } = await getPrintFileUrl(order.id, idx); window.open(url, '_blank'); }
    catch (e) { alert(e.message); }
  };
  const visible = orders.filter(o =>
    (kindFilter === 'all' || (o.order_kind || 'custom_print') === kindFilter) &&
    (filter === 'all' || o.status === filter) &&
    (!search || JSON.stringify(o).toLowerCase().includes(search.toLowerCase())));

  return (
    <section style={{ margin: '24px auto', maxWidth: 1100, padding: '0 12px' }}>
      <h2 style={{ color: '#9a3412' }}>{defaultKind === 'capstone_diary' ? '📓 Capstone Diary Orders' : '📚 Custom Workbook — Print Orders'}</h2>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, phone, order ID…"
          style={{ flex: '1 1 220px', padding: 10, borderRadius: 10, border: '1px solid #fed7aa' }} />
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{ padding: 10, borderRadius: 10, border: '1px solid #fed7aa' }}>
          <option value="all">All statuses</option>
          {NEXT.admin.map(s => <option key={s} value={s}>{PRINT_STATUS_LABELS[s]}</option>)}
        </select>
        <select value={kindFilter} onChange={e => setKindFilter(e.target.value)} style={{ padding: 10, borderRadius: 10, border: '1px solid #fed7aa' }}>
          <option value="all">All order types</option>
          <option value="capstone_diary">Capstone Diary</option>
          <option value="custom_print">Custom Print</option>
        </select>
        <button onClick={load} style={{ padding: '10px 16px', borderRadius: 10, border: 'none', background: '#ea580c', color: '#fff', fontWeight: 700 }}>Refresh</button>
      </div>
      {mode === 'printer' && !loading && visible.length > 0 && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '12px 0' }}>
          <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 14, padding: '12px 18px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#9a3412' }}>TOTAL PAYOUT ({visible.length} orders)</div>
            <div style={{ fontSize: 24, fontWeight: 900, color: '#ea580c' }}>{inr(visible.reduce((sum, o) => sum + (Number(o.printerPayout) || 0), 0))}</div>
          </div>
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 14, padding: '12px 18px' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>PRINTED / READY PAYOUT</div>
            <div style={{ fontSize: 24, fontWeight: 900, color: '#16a34a' }}>{inr(visible.filter(o => ['printed','ready_for_dispatch'].includes(o.status)).reduce((sum, o) => sum + (Number(o.printerPayout) || 0), 0))}</div>
          </div>
        </div>
      )}
      {loading && <p>Loading orders…</p>}
      {error && <p style={{ color: '#b91c1c', background: '#fef2f2', padding: 12, borderRadius: 10 }}>{error}</p>}
      {!loading && !error && visible.length === 0 && <p style={{ color: '#64748b' }}>{kindFilter === 'capstone_diary' ? 'Abhi koi Capstone Diary order nahi aaya.' : 'No custom print orders yet.'}</p>}
      {visible.map(o => (
        <article key={o.id} style={{ background: '#fff', border: '1px solid #ffedd5', borderRadius: 14, padding: 14, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <span><b>{o.order_code || `#${o.id}`}</b>{' '}
              <span style={{ background: o.order_kind === 'capstone_diary' ? '#ea580c' : '#e0e7ff',
                color: o.order_kind === 'capstone_diary' ? '#fff' : '#3730a3',
                padding: '2px 10px', borderRadius: 999, fontWeight: 700, fontSize: 12 }}>{orderKindLabel(o)}</span></span>
            <span style={{ background: '#fff7ed', color: '#9a3412', padding: '2px 10px', borderRadius: 999, fontWeight: 700, fontSize: 13 }}>
              {PRINT_STATUS_LABELS[o.status] || o.status}</span>
          </div>
          <div style={{ color: '#475569', fontSize: 14, marginTop: 6 }}>
            {o.delivery_name} · {o.phone} · {o.address}{o.city ? `, ${o.city}` : ''}{o.state ? `, ${o.state}` : ''} {o.pincode}
            {o.landmark ? ` (Landmark: ${o.landmark})` : ''}<br />
            {mode !== 'printer' && <>Total <b>{inr(o.total_amount)}</b> · {String(o.payment_method || '').toUpperCase()} · Payment: {o.payment_status || '—'}</>}
            {mode === 'printer' && o.printerPayout != null && <>Your payout: <b style={{ color: '#16a34a' }}>{inr(o.printerPayout)}</b></>}
            {mode === 'admin' && o.printerPayout != null && <><br />Printer payout: <b>{inr(o.printerPayout)}</b> · Margin: <b style={{ color: '#16a34a' }}>{inr(o.margin)}</b></>}
            {o.placed_at ? ` · ${new Date(o.placed_at).toLocaleString('en-IN')}` : ''}
          </div>
          <button onClick={() => setOpenId(openId === o.id ? null : o.id)}
            style={{ marginTop: 8, background: 'none', border: 'none', color: '#ea580c', fontWeight: 700, cursor: 'pointer', padding: 0 }}>
            {openId === o.id ? 'Hide details' : (mode === 'printer' ? 'View books & download PDF' : 'View books & price breakdown')}
          </button>
          {openId === o.id && (
            <div style={{ marginTop: 8, fontSize: 14 }}>
              {(Array.isArray(o.items) ? o.items : []).map((it, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, padding: '6px 0', borderTop: '1px solid #fff7ed' }}>
                  <span>{it.fileName} — {it.pages} pages × {it.copies} copies, {it.colourMode === 'colour' ? 'Colour' : 'Black & White'}, {it.sideType}-sided, {it.bindingType} binding</span>
                  <span>{mode !== 'printer' && <>Print {inr(it.printingCharge)} + Binding {inr(it.bindingCharge)} = <b>{inr(it.lineTotal)}</b>{' '}</>}
                    {it.printerPayout != null && <>{mode === 'printer' ? 'Your payout' : 'Printer payout'}: <b style={{ color: '#16a34a' }}>{inr(it.printerPayout)}</b>{' '}</>}
                    <button onClick={() => download(o, i)} style={{ color: '#ea580c', fontWeight: 700, background: 'none', border: 'none', cursor: 'pointer' }}>Download PDF</button></span>
                </div>
              ))}
              {mode !== 'printer' && o.price_breakdown && <div style={{ color: '#475569' }}>
                Subtotal {inr(o.price_breakdown.subtotal)} · Processing {inr(o.price_breakdown.processingCharge)} ·
                Delivery {inr(o.price_breakdown.deliveryCharge)} · Tax {inr(o.price_breakdown.tax)}</div>}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10, alignItems: 'center' }}>
            <label style={{ fontSize: 13, fontWeight: 700 }}>Update status:</label>
            <select defaultValue="" disabled={busy} onChange={e => e.target.value && act(() => setPrintOrderStatus(o.id, e.target.value))}
              style={{ padding: 8, borderRadius: 8, border: '1px solid #fed7aa' }}>
              <option value="">Choose…</option>
              {NEXT[mode].map(s => <option key={s} value={s}>{PRINT_STATUS_LABELS[s]}</option>)}
            </select>
            {mode === 'admin' && <>
              <select defaultValue={o.assigned_printer_id || ''} disabled={busy}
                onChange={e => act(() => assignPrintOrder(o.id, { printerId: e.target.value || null }))}
                style={{ padding: 8, borderRadius: 8, border: '1px solid #fed7aa' }}>
                <option value="">Assign printer…</option>
                {staff.filter(s => s.role === 'printer' || s.role === 'admin').map(s => <option key={s.id} value={s.id}>{s.email} ({s.role})</option>)}
              </select>
              <select defaultValue={o.assigned_delivery_id || ''} disabled={busy}
                onChange={e => act(() => assignPrintOrder(o.id, { deliveryId: e.target.value || null }))}
                style={{ padding: 8, borderRadius: 8, border: '1px solid #fed7aa' }}>
                <option value="">Assign delivery…</option>
                {staff.filter(s => s.role === 'delivery' || s.role === 'admin').map(s => <option key={s.id} value={s.id}>{s.email} ({s.role})</option>)}
              </select>
            </>}
          </div>
        </article>
      ))}
    </section>
  );
}
