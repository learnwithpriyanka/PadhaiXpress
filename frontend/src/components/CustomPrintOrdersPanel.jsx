import React, { useEffect, useState, useCallback } from 'react';
import { listPrintOrders, setPrintOrderStatus, assignPrintOrder, listPrintStaff, getPrintFileUrl } from '../services/api';
import './CustomPrintOrdersPanel.css';

// Shared Custom Workbook orders panel for Admin / Printer / Delivery.
// mode: 'admin' | 'printer' | 'delivery' — backend scopes rows + transitions.
// Custom Workbook + Capstone Diary use the same 4 statuses as Lab
// Workbook (Navnit, 2027-01-01): Placed → Printed → Out for Delivery →
// Delivered. Internal/legacy raw statuses are preserved in the database
// (assign-printer flow, existing orders) and mapped to those 4 stages
// for display, filtering and status updates everywhere.
export const PRINT_STATUS_STAGES = {
  placed: 'placed', uploaded: 'placed', accepted_by_printer: 'placed',
  printing: 'printed', in_print: 'printed', printed: 'printed', ready_for_dispatch: 'printed',
  assigned_to_delivery: 'out_for_delivery', picked_up: 'out_for_delivery',
  out_for_delivery: 'out_for_delivery', delivery_failed: 'out_for_delivery',
  delivered: 'delivered', cancelled: 'cancelled', canceled: 'cancelled',
};
export const printStatusStage = (status) =>
  PRINT_STATUS_STAGES[String(status || '').toLowerCase()] || 'placed';
export const PRINT_STATUS_LABELS = {
  placed: 'Placed', uploaded: 'Placed', accepted_by_printer: 'Placed',
  printing: 'Printed', in_print: 'Printed', printed: 'Printed', ready_for_dispatch: 'Printed',
  assigned_to_delivery: 'Out for Delivery', picked_up: 'Out for Delivery',
  out_for_delivery: 'Out for Delivery', delivery_failed: 'Out for Delivery',
  delivered: 'Delivered', cancelled: 'Cancelled', canceled: 'Cancelled',
};
const STAGE_OPTIONS = ['placed', 'printed', 'out_for_delivery', 'delivered'];
const NEXT = {
  admin: [...STAGE_OPTIONS, 'cancelled'],
  printer: ['printed'],
  delivery: ['out_for_delivery', 'delivered'],
};
const inr = (n) => `₹${(Number(n)||0).toFixed(2)}`;
const statusClass = (status) => {
  const stage = printStatusStage(status);
  return stage === 'delivered' ? 'done'
    : stage === 'cancelled' ? 'bad'
    : stage === 'printed' ? 'ready'
    : stage === 'out_for_delivery' ? 'working'
    : 'new';
};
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
    (filter === 'all' || printStatusStage(o.status) === filter) &&
    (!search || JSON.stringify(o).toLowerCase().includes(search.toLowerCase())));

  return (
    <section className="cpop">
      <h2 className="cpop-title">{defaultKind === 'capstone_diary' ? '📓 Capstone Diary Orders' : '📚 Custom Workbook — Print Orders'}</h2>
      <div className="cpop-toolbar">
        <input type="search" aria-label={mode === 'printer' ? 'Search print orders by order ID' : 'Search print orders by name, phone or order ID'} value={search} onChange={e => setSearch(e.target.value)} placeholder={mode === 'printer' ? 'Search order ID…' : 'Search name, phone, order ID…'} />
        <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Status filter">
          <option value="all">All statuses</option>
          {STAGE_OPTIONS.map(s => <option key={s} value={s}>{PRINT_STATUS_LABELS[s]}</option>)}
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
            <div className="cpop-payout-amount">{inr(visible.filter(o => printStatusStage(o.status) === 'printed').reduce((sum, o) => sum + (Number(o.printerPayout) || 0), 0))}</div>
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
          {/* Printer privacy: no customer name/address/phone for printer. */}
          <div className="cpop-meta">
            {mode !== 'printer' && <><b>{o.delivery_name}</b> · {o.phone}<br />
            {o.address}{o.city ? `, ${o.city}` : ''}{o.state ? `, ${o.state}` : ''} {o.pincode}
            {o.landmark ? ` (Landmark: ${o.landmark})` : ''}</>}
            {o.placed_at ? <>{mode !== 'printer' && <br />}{new Date(o.placed_at).toLocaleString('en-IN')}</> : null}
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
