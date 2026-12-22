import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { PRINT_STATUS_LABELS, orderKindLabel } from '../components/CustomPrintOrdersPanel';

const inr = (n) => `₹${(Number(n)||0).toFixed(2)}`;
export default function CustomWorkbookOrderDetails() {
  const { orderid } = useParams();
  const [order, setOrder] = useState(null); const [error, setError] = useState('');
  useEffect(() => {
    supabase.from('custom_workbook_orders').select('*').eq('id', orderid).maybeSingle()
      .then(({ data, error }) => error || !data ? setError('Order nahi mila.') : setOrder(data));
  }, [orderid]);
  if (error) return <main style={{padding:24}}><p>{error}</p><Link to="/orders">← Mere Orders</Link></main>;
  if (!order) return <main style={{padding:24}}>Loading…</main>;
  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '24px 14px 60px' }}>
      <Link to="/orders" style={{ color: '#ea580c', fontWeight: 700 }}>← Mere Orders</Link>
      <h1 style={{ color: '#9a3412' }}>📚 {orderKindLabel(order)} Order {order.order_code || `#${order.id}`}</h1>
      <p><b>Status:</b> {PRINT_STATUS_LABELS[order.status] || order.status} ·
         <b> Payment:</b> {String(order.payment_method||'').toUpperCase()} ({order.payment_status || '—'}) ·
         <b> Total:</b> {inr(order.total_amount)}</p>
      {(Array.isArray(order.items) ? order.items : []).map((it, i) => (
        <div key={i} style={{ background:'#fff', border:'1px solid #ffedd5', borderRadius:12, padding:14, marginBottom:10 }}>
          <b>{it.fileName}</b><br/>
          {it.pages} pages × {it.copies} copies · {it.colourMode==='colour'?'Colour':'Black & White'} ·
          {it.sideType}-sided · {it.bindingType} binding<br/>
          Printing {inr(it.printingCharge)} + Binding {inr(it.bindingCharge)} = <b>{inr(it.lineTotal)}</b>
        </div>
      ))}
      {order.price_breakdown && <p style={{color:'#475569'}}>
        Subtotal {inr(order.price_breakdown.subtotal)} · Processing {inr(order.price_breakdown.processingCharge)} ·
        Delivery {inr(order.price_breakdown.deliveryCharge)} · Tax {inr(order.price_breakdown.tax)}</p>}
      <p style={{color:'#475569'}}>{order.delivery_name}, {order.phone}<br/>
        {order.address}{order.city?`, ${order.city}`:''}{order.state?`, ${order.state}`:''} {order.pincode}
        {order.landmark?` (${order.landmark})`:''}</p>
    </main>
  );
}
