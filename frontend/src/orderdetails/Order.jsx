import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';

const STATUS_FLOW = ['Placed', 'Printed', 'Out for Delivery', 'Delivered'];
const STATUS_COLORS = {
  Placed: '#facc15', // Yellow
  Printed: '#a855f7', // Purple
  'Out for Delivery': '#3b82f6', // Blue
  Delivered: '#22c55e', // Green
};

function normalizeStatus(raw) {
  const v = (raw || '').toString().toLowerCase();
  if (v === 'placed') return 'Placed';
  if (v === 'printed' || v === 'in print' || v === 'print' || v === 'printing') return 'Printed';
  if (v === 'out for delivery' || v === 'out_for_delivery' || v === 'outfordelivery' || v === 'shipped') return 'Out for Delivery';
  if (v === 'delivered') return 'Delivered';
  // Fallback: treat anything else as Placed to keep within allowed set
  return 'Placed';
}

const Order = () => {
  const [orderHistory, setOrderHistory] = useState([]);
  const [loading, setLoading] = useState({});
  const [cancelLoading, setCancelLoading] = useState({});
  const navigate = useNavigate();

  useEffect(() => {
    const fetchOrderHistory = async () => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user) return;

      try {
        // Fetch regular orders with product details
        const { data: regularOrders, error: regularError } = await supabase
          .from('orders')
          .select('*, order_items(*, product:product_id(*))')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        // Fetch custom workbook orders
        const { data: customOrders, error: customError } = await supabase
          .from('custom_workbook_orders')
          .select('*')
          .eq('user_id', user.id)
          .order('placed_at', { ascending: false });

        if (regularError) console.error('Error fetching regular orders:', regularError);
        if (customError) console.error('Error fetching custom orders:', customError);

        // Combine and format orders
        const formattedRegularOrders = (regularOrders || []).map(order => ({
          ...order,
          orderType: 'regular',
          displayDate: order.created_at,
          displayTotal: order.total,
          normalizedStatus: normalizeStatus(order.status)
        }));

        const formattedCustomOrders = (customOrders || []).map(order => ({
          ...order,
          orderType: 'custom',
          displayDate: order.placed_at,
          displayTotal: order.total_amount,
          normalizedStatus: normalizeStatus(order.status)
        }));

        // Combine and sort by date (newest first)
        const allOrders = [...formattedRegularOrders, ...formattedCustomOrders]
          .sort((a, b) => new Date(b.displayDate) - new Date(a.displayDate));

        setOrderHistory(allOrders);
      } catch (error) {
        console.error('Error fetching order history:', error);
      }
    };

    fetchOrderHistory();
  }, []);

  const handleViewDetails = (order) => {
    if (order.orderType === 'custom') {
      navigate(`/custom-workbook-details/${order.id}`);
    } else {
      navigate(`/viewdetails/${order.id}`);
    }
  };

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayNow = async (order) => {
    setLoading(prev => ({ ...prev, [order.id]: true }));
    try {
      await loadRazorpayScript();
      if (!window.Razorpay) {
        alert('Payment gateway is loading. Please try again in a moment.');
        return;
      }

      // Pre-update order to mark payment as processing
      await supabase
        .from('orders')
        .update({ payment_method: 'processing', status: 'payment_processing' })
        .eq('id', order.id);

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: Math.round(order.total * 100),
        currency: 'INR',
        name: 'PadhaiXpress',
        description: `Payment for Order #${order.id}`,
        receipt: `receipt_${Date.now()}`,
        theme: { color: '#3399cc' },
        modal: {
          ondismiss: function () {
            supabase
              .from('orders')
              .update({ payment_method: 'cod', status: 'pending' })
              .eq('id', order.id);
            setLoading(prev => ({ ...prev, [order.id]: false }));
          },
        },
        prefill: { name: 'Customer', email: 'customer@example.com' },
        handler: async function (response) {
          let retryCount = 0;
          const maxRetries = 3;
          const updateOrder = async () => {
            try {
              const { error: updateError } = await supabase
                .from('orders')
                .update({
                  payment_method: 'online',
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature,
                  status: 'confirmed',
                })
                .eq('id', order.id);
              if (updateError) throw updateError;

              const { data: orders, error } = await supabase
                .from('orders')
                .select('*, order_items(*, product:product_id(*))')
                .eq('user_id', (await supabase.auth.getUser()).data.user.id)
                .order('created_at', { ascending: false });
              if (!error) setOrderHistory(orders);

              alert('Payment successful! Your order has been updated.');
              setLoading(prev => ({ ...prev, [order.id]: false }));
              return true;
            } catch (err) {
              retryCount++;
              if (retryCount < maxRetries) {
                setTimeout(updateOrder, 1000);
                return false;
              } else {
                alert('Payment successful but order update failed. Please contact support.');
                setLoading(prev => ({ ...prev, [order.id]: false }));
                return false;
              }
            }
          };
          updateOrder();
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error) {
      alert('Failed to initiate payment. Please try again.');
      setLoading(prev => ({ ...prev, [order.id]: false }));
    }
  };

  const getPaymentStatusText = (order) => {
    const total = order.orderType === 'custom' ? order.displayTotal : order.total;
    if (order.payment_method === 'cod') return `Cash on Delivery - Pay ₹${Number(total).toFixed(2)} on delivery`;
    if (order.payment_method === 'online') return 'Online Payment - Paid';
    return 'Payment Method: Not specified';
  };

  const getPaymentStatusColor = (order) => {
    if (order.payment_method === 'cod') return '#f59e0b';
    if (order.payment_method === 'online') return '#10b981';
    return '#6b7280';
  };

  const StatusStepper = ({ current }) => {
    const currentIdx = STATUS_FLOW.indexOf(current);
    return (
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 12px' }}>
        {STATUS_FLOW.map((label, idx) => {
          const active = idx === currentIdx;
          const completed = idx < currentIdx;
          const color = STATUS_COLORS[label];
          const baseStyle = {
            padding: '6px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            border: `1px solid ${color}33`,
            background: active ? color : '#f9fafb',
            color: active ? '#fff' : color,
          };
          return (
            <span key={label} style={baseStyle}>
              {label}
            </span>
          );
        })}
      </div>
    );
  };

  const handleCancelCustomOrder = async (order) => {
    if (!order || order.orderType !== 'custom') return;
    if (normalizeStatus(order.normalizedStatus || order.status) !== 'Placed') return;
    if (!window.confirm('Cancel this order? This action cannot be undone.')) return;
    try {
      setCancelLoading((p) => ({ ...p, [order.id]: true }));
      // Delete the order to keep allowed statuses strict (no Cancelled state)
      const { error } = await supabase
        .from('custom_workbook_orders')
        .delete()
        .eq('id', order.id);
      if (error) throw error;
      // Refresh list
      setOrderHistory((list) => list.filter((o) => !(o.orderType === 'custom' && o.id === order.id)));
      alert('Order canceled.');
    } catch (err) {
      alert('Failed to cancel the order. Please try again.');
    } finally {
      setCancelLoading((p) => ({ ...p, [order.id]: false }));
    }
  };

  return (
    <div className="order-history">
      <h2>📋 Complete Order History</h2>
      <p style={{ marginBottom: '20px', color: '#4b5563', fontSize: '14px', backgroundColor: '#f3f4f6', padding: '10px', borderRadius: '8px', display: 'inline-block' }}>
        📞 For any queries, contact <strong>+91 8294291858</strong>. This number is for fast resolution.
      </p>
      {orderHistory.length > 0 ? (
        orderHistory.map((order) => {
          const status = order.normalizedStatus || normalizeStatus(order.status);
          const badgeStyle = {
            display: 'inline-block',
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 700,
            color: '#fff',
            background: STATUS_COLORS[status] || '#6b7280',
          };
          return (
            <div key={`${order.orderType}-${order.id}`} className="order-item" style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.06)', borderRadius: 12, padding: 16, marginBottom: 16, background: '#fff' }}>
              <div className={`order-type-badge ${order.orderType}`} style={{ marginBottom: 6 }}>
                {order.orderType === 'custom' ? '📚 Custom Workbook' : '📖 Lab Workbook'}
              </div>
              <div className="order-header" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Order ID: #{order.id}</h3>
                  <p>📅 Date: {new Date(order.displayDate).toLocaleDateString()}</p>
                  <p>💰 Total: ₹{Number(order.displayTotal).toFixed(2)}</p>

                  {/* Unified status badge */}
                  <div style={badgeStyle}>{status}</div>

                  {/* Regular orders: existing delivery time */}
                  {order.orderType === 'regular' && order.delivery_time && (
                    <p style={{ marginTop: 6 }}>🚚 Delivery By: {new Date(order.delivery_time).toLocaleString()}</p>
                  )}

                  {/* Custom orders: stepper */}
                  {order.orderType === 'custom' && (
                    <>
                      <StatusStepper current={status} />
                      <p>📄 Pages: {order.pages}</p>
                    </>
                  )}

                  {/* Payment status */}
                  <p
                    className="order-payment-status"
                    style={{
                      color: getPaymentStatusColor(order),
                      backgroundColor:
                        getPaymentStatusColor(order) === '#f59e0b'
                          ? '#fef3c7'
                          : getPaymentStatusColor(order) === '#10b981'
                          ? '#d1fae5'
                          : '#f3f4f6',
                      padding: '6px 10px',
                      borderRadius: 8,
                      display: 'inline-block',
                      marginTop: 6,
                    }}
                  >
                    {getPaymentStatusText(order)}
                  </p>

                  {/* Actions */}
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {/* Pay Now Button for COD Orders (only for regular orders) */}
                    {order.orderType === 'regular' && order.payment_method === 'cod' && status !== 'Delivered' && (
                      <button className="pay-now-btn" onClick={() => handlePayNow(order)} disabled={loading[order.id]}>
                        {loading[order.id] ? 'Processing...' : '💳 Pay Now'}
                      </button>
                    )}

                    {/* Cancel for custom orders when status is Placed */}
                    {order.orderType === 'custom' && status === 'Placed' && (
                      <button
                        className="cancel-btn"
                        onClick={() => handleCancelCustomOrder(order)}
                        disabled={cancelLoading[order.id]}
                        style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', padding: '6px 10px', borderRadius: 8, fontWeight: 600 }}
                      >
                        {cancelLoading[order.id] ? 'Cancelling…' : '❌ Cancel Order'}
                      </button>
                    )}
                    {/* Verify Books Button for Delivered Orders */}
                    {status === 'Delivered' && (
                      <button 
                        className="verify-btn" 
                        onClick={() => navigate(`/order-verify/${order.id}`)}
                        style={{ background: '#22c55e', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: 8, fontWeight: 600 }}
                      >
                        ✅ Verify Books & Raise Issue
                      </button>
                    )}
                  </div>
                </div>

                <button onClick={() => handleViewDetails(order)} className={`view-details-btn ${order.orderType}`}>
                  👁️ View Details
                </button>
              </div>

              {/* Custom Order Summary */}
              {order.orderType === 'custom' && (
                <div className="custom-order-summary" style={{ marginTop: 10 }}>
                  <h4>📋 Order Summary</h4>
                  <p><strong>Customer:</strong> {order.delivery_name}</p>
                  <p><strong>Phone:</strong> {order.phone}</p>
                  <p><strong>Address:</strong> {order.address}</p>
                  {order.landmark && <p><strong>Landmark:</strong> {order.landmark}</p>}
                  <p><strong>Pincode:</strong> {order.pincode}</p>
                </div>
              )}
            </div>
          );
        })
      ) : (
        <div className="order-empty-state">
          <div className="order-empty-icon">📋</div>
          <h3>No Orders Found</h3>
          <p>You haven't placed any orders yet.</p>
          <div className="order-empty-actions">
            <button className="primary-button" onClick={() => navigate('/workbook')}>
              📖 Browse Lab Workbooks
            </button>
            <button className="secondary-button" onClick={() => navigate('/project')}>
              📚 Create Custom Workbook
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Order;