// frontend/src/admin/CancelledOrders.jsx
// Cancelled orders reference section (Navnit, 2027-01-01): cancelled
// orders do not show in the main admin order lists; they collect here —
// regular Lab Workbook orders + custom print / Capstone Diary orders.
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useNavigate } from 'react-router-dom';
import { Calendar, Eye, IndianRupee, Search } from 'lucide-react';
import styles from './AdminDashboard.module.css';
import AdminSidebar from './AdminSidebar';
import { listPrintOrders } from '../services/api';
import { orderKindLabel } from '../components/CustomPrintOrdersPanel';

const isCancelled = (o) =>
  ['cancelled', 'canceled'].includes(String(o?.status || '').toLowerCase());
const inr = (n) => `₹${(Number(n) || 0).toFixed(2)}`;

const CancelledOrders = () => {
  const [regular, setRegular] = useState([]);
  const [custom, setCustom] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [reg, cus] = await Promise.allSettled([
        supabase
          .from('orders')
          .select('*, order_items(*, product:product_id(*))')
          .in('status', ['cancelled', 'canceled'])
          .order('created_at', { ascending: false }),
        listPrintOrders(),
      ]);
      if (reg.status === 'fulfilled' && !reg.value.error) {
        setRegular((reg.value.data || []).filter(isCancelled));
      } else {
        setError('Failed to fetch cancelled workbook orders');
      }
      if (cus.status === 'fulfilled') {
        setCustom((cus.value.orders || []).filter(isCancelled));
      } else if (!error) {
        setError('Failed to fetch cancelled custom orders');
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const matches = (o) =>
    !search || JSON.stringify(o).toLowerCase().includes(search.toLowerCase());
  const showRegular = typeFilter !== 'custom' ? regular.filter(matches) : [];
  const showCustom = typeFilter !== 'regular' ? custom.filter(matches) : [];
  const totalAmount =
    showRegular.reduce((s, o) => s + (Number(o.total) || 0), 0) +
    showCustom.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);

  const badge = (
    <span
      className={styles.statusBadge}
      style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' }}
    >
      Cancelled
    </span>
  );

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div>
              <div className={styles.title}>Cancelled Orders</div>
              <div className={styles.subtitle}>
                Orders cancelled by customers — kept here for reference, out of the main order lists
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div className={styles.totalOrders}>
                Total Cancelled: {showRegular.length + showCustom.length}
              </div>
              <div className={styles.totalOrders}>Lab Workbooks: {showRegular.length}</div>
              <div className={styles.totalOrders}>Custom / Capstone: {showCustom.length}</div>
              <div className={styles.totalOrders}>Cancelled Amount: {inr(totalAmount)}</div>
            </div>
          </div>
        </div>

        <div className={styles.filterContainer}>
          <div className={styles.filterGroup}>
            <label htmlFor="co-search">
              <Search size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Search
            </label>
            <input
              id="co-search"
              type="search"
              placeholder="Order ID, name, phone, product…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.filterInput}
            />
          </div>
          <div className={styles.filterGroup}>
            <label htmlFor="co-type">Order Type</label>
            <select
              id="co-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={styles.filterSelect}
            >
              <option value="all">All Cancelled Orders</option>
              <option value="regular">Lab Workbooks</option>
              <option value="custom">Custom Print / Capstone Diary</option>
            </select>
          </div>
        </div>

        {loading && (
          <p role="status" aria-live="polite" style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontWeight: 600 }}>
            Loading cancelled orders…
          </p>
        )}
        {error && !loading && (
          <p role="alert" style={{ padding: '1rem', color: '#b91c1c', fontWeight: 600 }}>{error}</p>
        )}

        {!loading && showRegular.length === 0 && showCustom.length === 0 && (
          <div className={styles.emptyState}>
            <div style={{ fontSize: 18, fontWeight: 600, color: '#555' }}>
              No cancelled orders{search ? ' match your search' : ' yet'}
            </div>
          </div>
        )}

        <div className={styles.mainContent}>
          {showRegular.map((order) => (
            <div key={`reg-${order.id}`} className={styles.orderCard}>
              <div className={styles.orderHeader}>
                <div className={styles.orderMeta}>
                  <div className={styles.orderId}>Order #{order.id} · Lab Workbook</div>
                  <div className={styles.orderInfo}>
                    <span>
                      <Calendar style={{ width: 16, height: 16, marginRight: 4, verticalAlign: 'middle' }} />
                      {order.created_at ? new Date(order.created_at).toLocaleString('en-IN') : '—'}
                    </span>
                    <span>
                      <IndianRupee style={{ width: 16, height: 16, marginRight: 4, verticalAlign: 'middle' }} />
                      {inr(order.total)}
                    </span>
                    <span>{String(order.payment_method || 'cod').toUpperCase()}</span>
                  </div>
                  {(order.name || order.phone) && (
                    <div style={{ fontSize: '0.88rem', color: '#475569', marginTop: 4 }}>
                      {[order.name, order.phone].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                {badge}
                <button onClick={() => navigate(`/viewdetails/${order.id}`)} className={styles.viewDetailsBtn}>
                  <Eye style={{ width: 18, height: 18, marginRight: 6, verticalAlign: 'middle' }} />
                  View Details
                </button>
              </div>
              {order.address && (
                <div style={{ padding: '0 1.25rem', fontSize: '0.88rem', color: '#475569', whiteSpace: 'pre-line' }}>
                  {order.address}
                </div>
              )}
              <div className={styles.itemsList}>
                {(order.order_items || []).map((item, idx) => (
                  <div key={idx} className={styles.itemRow}>
                    <div className={styles.itemLeft}>
                      <div className={styles.itemName}>{item.product?.name || 'Product'}</div>
                      <div className={styles.itemMeta}>
                        <span>Code: {item.product?.code || '—'}</span>
                        <span>Qty: {item.quantity}</span>
                        <span>Pages: {item.product?.pages ?? '-'}</span>
                        <span>Print: {item.page_type === 'single' ? 'Single Side' : 'Double Side'}</span>
                      </div>
                    </div>
                    <div className={styles.itemRight}>{inr(item.price)}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {showCustom.map((order) => (
            <div key={`cus-${order.id}`} className={styles.orderCard}>
              <div className={styles.orderHeader}>
                <div className={styles.orderMeta}>
                  <div className={styles.orderId}>
                    {order.order_code || `Order #${order.id}`} · {orderKindLabel(order)}
                  </div>
                  <div className={styles.orderInfo}>
                    <span>
                      <Calendar style={{ width: 16, height: 16, marginRight: 4, verticalAlign: 'middle' }} />
                      {order.placed_at ? new Date(order.placed_at).toLocaleString('en-IN') : '—'}
                    </span>
                    <span>
                      <IndianRupee style={{ width: 16, height: 16, marginRight: 4, verticalAlign: 'middle' }} />
                      {inr(order.total_amount)}
                    </span>
                    <span>
                      {String(order.payment_method || '').toUpperCase()}
                      {order.payment_status ? ` · ${order.payment_status}` : ''}
                    </span>
                  </div>
                  {(order.delivery_name || order.phone) && (
                    <div style={{ fontSize: '0.88rem', color: '#475569', marginTop: 4 }}>
                      {[order.delivery_name, order.phone].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
                {badge}
                <button
                  onClick={() => navigate(`/custom-workbook-details/${order.id}`)}
                  className={styles.viewDetailsBtn}
                >
                  <Eye style={{ width: 18, height: 18, marginRight: 6, verticalAlign: 'middle' }} />
                  View Details
                </button>
              </div>
              {order.address && (
                <div style={{ padding: '0 1.25rem', fontSize: '0.88rem', color: '#475569', whiteSpace: 'pre-line' }}>
                  {[order.address, order.city, order.state, order.pincode].filter(Boolean).join(', ')}
                </div>
              )}
              <div className={styles.itemsList}>
                {(Array.isArray(order.items) ? order.items : []).map((item, idx) => (
                  <div key={idx} className={styles.itemRow}>
                    <div className={styles.itemLeft}>
                      <div className={styles.itemName}>{item.fileName || 'PDF'}</div>
                      <div className={styles.itemMeta}>
                        <span>{item.pages} pages × {item.copies} copies</span>
                        <span>{item.colourMode === 'colour' ? 'Colour' : 'Black & White'}</span>
                        <span>{item.sideType}-sided</span>
                        <span>{item.bindingType} binding</span>
                      </div>
                    </div>
                    <div className={styles.itemRight}>{inr(item.lineTotal)}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CancelledOrders;
