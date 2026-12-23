import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { PRINT_STATUS_LABELS, orderKindLabel } from '../components/CustomPrintOrdersPanel';
import './CustomWorkbookOrderDetails.css';

const inr = (n) => `₹${(Number(n)||0).toFixed(2)}`;
export default function CustomWorkbookOrderDetails() {
  const { orderid } = useParams();
  const [order, setOrder] = useState(null); const [error, setError] = useState('');
  useEffect(() => {
    supabase.from('custom_workbook_orders').select('*').eq('id', orderid).maybeSingle()
      .then(({ data, error }) => error || !data ? setError('Order nahi mila.') : setOrder(data));
  }, [orderid]);
  if (error) return <main className="cwod-state" role="alert"><p>{error}</p><Link className="cwod-back" to="/orders">← Mere Orders</Link></main>;
  if (!order) return <main className="cwod-state" role="status">Loading…</main>;
  return (
    <main className="cwod-wrap">
      <Link className="cwod-back" to="/orders">← Mere Orders</Link>
      <section className="cwod-card">
        <h1>📚 {orderKindLabel(order)} Order {order.order_code || `#${order.id}`}</h1>
        <div className="cwod-meta">
          <span className="cwod-status-pill">{PRINT_STATUS_LABELS[order.status] || order.status}</span>
          <span><b>Payment:</b> {String(order.payment_method||'').toUpperCase()} ({order.payment_status || '—'})</span>
          <span className="cwod-total">{inr(order.total_amount)}</span>
        </div>
        {(Array.isArray(order.items) ? order.items : []).map((it, i) => (
          <div key={i} className="cwod-item">
            <span className="cwod-file">{it.fileName}</span><br/>
            {it.pages} pages × {it.copies} copies · {it.colourMode==='colour'?'Colour':'Black & White'} ·
            {it.sideType}-sided · {it.bindingType} binding<br/>
            Printing {inr(it.printingCharge)} + Binding {inr(it.bindingCharge)} = <b>{inr(it.lineTotal)}</b>
          </div>
        ))}
        {order.price_breakdown && (
          <div className="cwod-breakdown">
            <div><span>Subtotal</span><span>{inr(order.price_breakdown.subtotal)}</span></div>
            <div><span>Processing</span><span>{inr(order.price_breakdown.processingCharge)}</span></div>
            <div><span>Delivery</span><span>{inr(order.price_breakdown.deliveryCharge)}</span></div>
            <div><span>Tax</span><span>{inr(order.price_breakdown.tax)}</span></div>
          </div>
        )}
        <p className="cwod-address">{order.delivery_name}, {order.phone}<br/>
          {order.address}{order.city?`, ${order.city}`:''}{order.state?`, ${order.state}`:''} {order.pincode}
          {order.landmark?` (${order.landmark})`:''}</p>
      </section>
    </main>
  );
}
