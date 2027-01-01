import React, { useEffect, useState, useCallback } from 'react';
import { listPrintOrders, setPrintOrderStatus, assignPrintOrder, listPrintStaff, getPrintFileUrl } from '../services/api';
import './CustomPrintOrdersPanel.css';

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
const statusClass = (status) =>
  ['delivered'].includes(status) ? 'done'
  : ['delivery_failed','cancelled'].includes(status) ? 'bad'
  : ['printed','ready_for_dispatch'].includes(status) ? 'ready'
  : ['accepted_by_printer','printing','in_print','assigned_to_delivery','picked_up','out_for_delivery'].includes(status) ? 'working'
  : 'new';
export const ORDER_KIND_LABELS = { capstone_diary: 'Capstone Diary', custom_print: 'Custom Print' };
export const orderKindLabel = (o) => ORDER_KIND_LABELS[o?.order_kind] || 'Custom Print';

export default function CustomPrintOrdersPanel({ mode = 'admin', defaultKind = 'all' }) {
  const [orders, setOrders] = useState([]); const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [search, setSearch] = useState(''); const [filter, setFilter] = useState('all'); const [kindFilter, setKindFilter] = useState(defaultKind);
  const [openId, setOpenId] = useState(null); const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { orders: rows } = await listPrintOrders(); setOrders(rows || []);
      if (mode === 'admin') { const { staff: s } = await listPrintStaff().catch(() => ({ staff: [] })); setStaff(s || []); }
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  }, [mode]);
  useEffect(() => { load(); }, [load]);
  // Route/panel kind changed (custom <-> capstone): sync the kind filter and
  // clear stale search/status/open-row state from the previous section.
  useEffect(() => {
    setKindFilter(defaultKind); setFilter('all'); setSearch(''); setOpenId(null);
  }, [defaultKind]);

  const act = async (fn) => { setBusy(true); setActionError(''); try { await fn(); await load(); } catch (e) { setActionError(e.message); } finally { setBusy(false); } };
  const download = async (order, idx) => {
    try { const { url } = await getPrintFileUrl(order.id, idx); window.open(url, '_blank'); }
    catch (e) { setActionError(e.message); }
  };
  const visible = orders.filter(o =>
    // Admin main lists never show cancelled orders — they live in
    // Admin > Cancelled Orders (Navnit, 2027-01-01).
    !(mode === 'admin' && ['cancelled', 'canceled'].includes(String(o.status || '').toLowerCase())) &&
    (kindFilter === 'all' || (o.order_kind || 'custom_print') === kindFilter) &&
    (filter === 'all' || o.status === filter) &&
    (!search || JSON.stringify(o).toLowerCase().includes(search.toLowerCase())));

  return (
    <section className="cpop">
      <h2 className="cpop-title">{defaultKind === 'capstone_diary' ? '📓 Capstone Diary Orders' : '📚 Custom Workbook — Print Orders'}</h2>
      <div className="cpop-toolbar">
        <input type="search" aria-label="Search print orders by name, phone or order ID" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, phone, order ID…" />
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Status filter">
          <option value="all">All statuses</option>
          {NEXT.admin.filter(s => !(mode === 'admin' && s === 'cancelled')).map(s => <option key={s} value={s}>{PRINT_STATUS_LABELS[s]}</option>)}
        </select>
        <select value={kindFilter} onChange={e => setKindFilter(e.target.value)} aria-label="Order type filter">
          <option value="all">All order types</option>
          <option value="capstone_diary">Capstone Diary</option>
          <option value="custom_print">Custom Print</option>
        </select>
        <button onClick={load} className="cpop-refresh">Refresh</button>
      </div>
      {mode === 'printer' && !loading && visible.length > 0 && (
        <div className="cpop-payouts">
          <div className="cpop-payout-card total">
            <div className="cpop-payout-label">TOTAL PAYOUT ({visible.length} orders)</div>
            <div className="cpop-payout-amount">{inr(visible.reduce((sum, o) => sum + (Number(o.printerPayout) || 0), 0))}</div>
          </div>
          <div className="cpop-payout-card ready">
            <div className="cpop-payout-label">PRINTED / READY PAYOUT</div>
            <div className="cpop-payout-amount">{inr(visible.filter(o => ['printed','ready_for_dispatch'].includes(o.status)).reduce((sum, o) => sum + (Number(o.printerPayout) || 0), 0))}</div>
          </div>
        </div>
      )}
      {loading && <p role="status" aria-live="polite">Loading orders…</p>}
      {actionError && <p className="cpop-error" role="alert">{actionError}</p>}
      {error && <p className="cpop-error" role="alert">{error}</p>}
      {!loading && !error && visible.length === 0 && <p className="cpop-empty">{kindFilter === 'capstone_diary' ? 'No Capstone Diary orders yet.' : 'No custom print orders yet.'}</p>}
      {visible.map(o => (
        <article key={o.id} className="cpop-card">
          <div className="cpop-card-head">
            <span className="cpop-order-code">{o.order_code || `#${o.id}`}
              <span className={`cpop-kind ${o.order_kind === 'capstone_diary' ? 'capstone' : 'custom'}`}>{orderKindLabel(o)}</span></span>
            <span className={`cpop-status ${statusClass(o.status)}`}>
              {PRINT_STATUS_LABELS[o.status] || o.status}</span>
          </div>
          <div className="cpop-meta">
            <b>{o.delivery_name}</b> · {o.phone}<br />
            {o.address}{o.city ? `, ${o.city}` : ''}{o.state ? `, ${o.state}` : ''} {o.pincode}
            {o.landmark ? ` (Landmark: ${o.landmark})` : ''}
            {o.placed_at ? <><br />{new Date(o.placed_at).toLocaleString('en-IN')}</> : null}
          </div>
          <div className="cpop-money">
            {mode !== 'printer' && <span>Total <b>{inr(o.total_amount)}</b></span>}
            {mode !== 'printer' && <span>{String(o.payment_method || '').toUpperCase()} · {o.payment_status || '—'}</span>}
            {mode === 'printer' && o.printerPayout != null && <span>Your payout <b className="green">{inr(o.printerPayout)}</b></span>}
            {mode === 'admin' && o.printerPayout != null && <span>Printer payout <b>{inr(o.printerPayout)}</b></span>}
            {mode === 'admin' && o.printerPayout != null && <span>Margin <b className="green">{inr(o.margin)}</b></span>}
          </div>
          <button onClick={() => setOpenId(openId === o.id ? null : o.id)} className="cpop-toggle"
            aria-expanded={openId === o.id}>
            {openId === o.id ? 'Hide details ▲' : (mode === 'printer' ? 'View books & download PDF ▼' : 'View books & price breakdown ▼')}
          </button>
          {openId === o.id && (
            <div className="cpop-items">
              {(Array.isArray(o.items) ? o.items : []).map((it, i) => (
                <div key={i} className="cpop-item">
                  <span><b>{it.fileName}</b><br />{it.pages} pages × {it.copies} copies · {it.colourMode === 'colour' ? 'Colour' : 'Black & White'} · {it.sideType}-sided · {it.bindingType} binding
                    {mode !== 'printer' && <><br />Print {inr(it.printingCharge)} + Binding {inr(it.bindingCharge)} = <b>{inr(it.lineTotal)}</b></>}
                    {it.printerPayout != null && <><br />{mode === 'printer' ? 'Your payout' : 'Printer payout'}: <b style={{ color: '#047857' }}>{inr(it.printerPayout)}</b></>}
                  </span>
                  <button onClick={() => download(o, i)} className="cpop-download">⬇ Download PDF</button>
                </div>
              ))}
              {mode !== 'printer' && o.price_breakdown && <div className="cpop-breakdown">
                Subtotal {inr(o.price_breakdown.subtotal)} · Processing {inr(o.price_breakdown.processingCharge)} ·
                Delivery {inr(o.price_breakdown.deliveryCharge)} · Tax {inr(o.price_breakdown.tax)}</div>}
            </div>
          )}
          <div className="cpop-actions">
            <label>Update status:</label>
            <select defaultValue="" disabled={busy} aria-label="Update status"
              onChange={e => e.target.value && act(() => setPrintOrderStatus(o.id, e.target.value))}>
              <option value="">Choose…</option>
              {NEXT[mode].map(s => <option key={s} value={s}>{PRINT_STATUS_LABELS[s]}</option>)}
            </select>
            {mode === 'admin' && <>
              <select defaultValue={o.assigned_printer_id || ''} disabled={busy} aria-label="Assign printer"
                onChange={e => act(() => assignPrintOrder(o.id, { printerId: e.target.value || null }))}>
                <option value="">Assign printer…</option>
                {staff.filter(s => s.role === 'printer' || s.role === 'admin').map(s => <option key={s.id} value={s.id}>{s.email} ({s.role})</option>)}
              </select>
              <select defaultValue={o.assigned_delivery_id || ''} disabled={busy} aria-label="Assign delivery"
                onChange={e => act(() => assignPrintOrder(o.id, { deliveryId: e.target.value || null }))}>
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
