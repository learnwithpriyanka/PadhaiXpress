// frontend/src/printer/PrintedOrders.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useLabPricing, labPrinterCost } from '../services/labPricing';
import { Link, useParams } from 'react-router-dom';
import PrinterPaymentManager from './PrinterPaymentManager';

// A read-only page that lists all processed orders (Printed, Out-for-Delivery, Delivered)
// with date range filters and aggregate stats specifically for the printer payout.
// This does not change any existing logic elsewhere; it's an isolated page.

const normalizeStatus = (status) => {
  const raw = String(status || '').trim().toLowerCase();
  if (raw === 'out for delivery' || raw === 'out-for-delivery') return 'out-for-delivery';
  if (raw === 'delivered') return 'delivered';
  if (raw === 'printed' || raw === 'print' || raw === 'printing' || raw === 'in print') return 'printed';
  if (raw === 'placed') return 'placed';
  return raw;
};

const PROCESSED_STATUSES = new Set(['printed', 'out-for-delivery', 'delivered']);

const PrintedOrders = () => {
  const [orders, setOrders] = useState([]);
  const labSettings = useLabPricing();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { semester } = useParams();

  // Date range filters (YYYY-MM-DD strings)
  const [filters, setFilters] = useState({ startDate: '', endDate: '' });

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      setError('');
      try {
        const { data: rawOrders, error: regularError } = await supabase
          .from('orders')
          .select('id, status, created_at, order_items(id, product_id, quantity, page_type, binding_type, product:product_id(id, name, code, pages, image, sem))')
          .neq('status', 'cancelled')
          .order('created_at', { ascending: false });

        if (regularError) throw regularError;

        const { data: customOrders } = await supabase
          .from('custom_workbook_orders')
          .select('id, order_code, status, placed_at, pages, items, order_kind')
          .neq('status', 'cancelled')
          .order('placed_at', { ascending: false });

        const regularList = rawOrders || [];
        const productIds = [];
        regularList.forEach(order => {
          (order.order_items || []).forEach(item => {
            if (item.product_id && (!item.product || typeof item.product !== 'object') && !productIds.includes(item.product_id)) {
              productIds.push(item.product_id);
            }
          });
        });

        let productsMap = {};
        if (productIds.length > 0) {
          const { data: productsData } = await supabase
            .from('products')
            .select('id, name, code, pages, image, sem')
            .in('id', productIds);
          if (productsData) {
            productsData.forEach(p => {
              productsMap[p.id] = p;
            });
          }
        }

        const enrichedRegular = regularList.map(order => ({
          ...order,
          status: normalizeStatus(order.status),
          order_items: (order.order_items || []).map(item => ({
            ...item,
            product: item.product || productsMap[item.product_id] || null
          }))
        }));

        const formattedCustom = (customOrders || []).map(co => ({
          ...co,
          status: normalizeStatus(co.status || co.order_status || co.status_text),
          ...co,
          created_at: co.placed_at || co.created_at,
          order_items: [{
            id: `custom-item-${co.id}`,
            quantity: Number(co.quantity) || 1,
            page_type: co.page_type || co.print_type || 'double',
            product: {
              name: co.workbook_name || co.title || 'Custom Workbook',
              code: 'CUSTOM',
              pages: Number(co.pages) || 0,
              image: co.pdf_url || co.file_url || null
            }
          }]
        }));

        const combined = [...enrichedRegular, ...formattedCustom].sort((a, b) => {
          return new Date(b.created_at || b.placed_at) - new Date(a.created_at || a.placed_at);
        });

        setOrders(combined);
      } catch (err) {
        setError('Failed to fetch orders: ' + err.message);
        setOrders([]);
      }
      setLoading(false);
    };

    fetchOrders();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const isOddSem = (semVal) => {
    if (semVal === undefined || semVal === null) return false;
    const str = String(semVal).toLowerCase().trim();
    if (str.includes('odd')) return true;
    if (str.includes('even')) return false;
    const num = parseInt(str.replace(/\D/g, ''), 10);
    if (!isNaN(num)) {
      return num % 2 === 1;
    }
    return false;
  };

  const isEvenSem = (semVal) => {
    if (semVal === undefined || semVal === null) return false;
    const str = String(semVal).toLowerCase().trim();
    if (str.includes('even')) return true;
    if (str.includes('odd')) return false;
    const num = parseInt(str.replace(/\D/g, ''), 10);
    if (!isNaN(num)) {
      return num % 2 === 0;
    }
    return false;
  };

  // Inclusive date range filtering helper
  const filteredOrders = useMemo(() => {
    let filtered = orders.filter(order => PROCESSED_STATUSES.has(normalizeStatus(order.status)));

    // Semester Filter Logic
    if (semester === 'odd') {
      filtered = filtered.filter(order => {
        const items = order.order_items || [];
        const hasOddProduct = items.some(item => isOddSem(item.product?.sem));
        if (hasOddProduct) return true;
        const hasEvenProduct = items.some(item => isEvenSem(item.product?.sem));
        if (hasEvenProduct) return false;
        const d = new Date(order.created_at);
        const month = d.getMonth();
        return month >= 5 && month <= 10;
      });
    } else if (semester === 'even') {
      filtered = filtered.filter(order => {
        const items = order.order_items || [];
        const hasEvenProduct = items.some(item => isEvenSem(item.product?.sem));
        if (hasEvenProduct) return true;
        const hasOddProduct = items.some(item => isOddSem(item.product?.sem));
        if (hasOddProduct) return false;
        const d = new Date(order.created_at);
        const month = d.getMonth();
        return month === 11 || month <= 4;
      });
    }

    if (!filters.startDate && !filters.endDate) return filtered;

    const start = filters.startDate ? new Date(filters.startDate) : null;
    const end = filters.endDate ? new Date(filters.endDate) : null;

    // Normalize start to start-of-day
    if (start) start.setHours(0, 0, 0, 0);
    // Normalize end to end-of-day to make it inclusive
    if (end) end.setHours(23, 59, 59, 999);

    return filtered.filter((order) => {
      const d = order.created_at ? new Date(order.created_at) : null;
      if (!d) return false;
      if (start && d < start) return false;
      if (end && d > end) return false;
      return true;
    });
  }, [orders, filters.startDate, filters.endDate, semester]);

  // Printer payout helpers
  const perBookPrinterCost = (pages, pageType) => labPrinterCost(pages, pageType, labSettings);

  const getOrderPrinterTotals = (order) => {
    let items = Array.isArray(order.order_items) ? order.order_items : [];
    let validItems = items.filter(it => it && (it.product_id || it.product || it.quantity || it.pages));

    if (validItems.length === 0) {
      const qty = Math.max(1, Number(order.quantity || order.book_count || order.total_books || order.item_count) || 1);
      const pages = Number(order.pages || order.total_pages || order.page_count) || 0;
      const pageType = order.page_type || order.print_type || 'double';
      const perBook = perBookPrinterCost(pages, pageType);
      return {
        totalBooks: qty,
        totalPages: pages * qty,
        totalPayout: perBook * qty,
        synthesizedItems: [{
          id: `synth-${order.id}`,
          quantity: qty,
          page_type: pageType,
          product: {
            name: order.title || order.workbook_name || order.product_name || 'Workbook',
            code: 'WB',
            pages: pages
          }
        }]
      };
    }

    return validItems.reduce(
      (acc, it) => {
        const qty = Math.max(1, Number(it.quantity) || 1);
        const pages = Number(it.product?.pages || it.pages || it.page_count || 0);
        const perBook = perBookPrinterCost(pages, it.page_type);
        const itemPayout = perBook * qty;
        acc.totalBooks += qty;
        acc.totalPages += pages * qty;
        acc.totalPayout += itemPayout;
        return acc;
      },
      { totalBooks: 0, totalPages: 0, totalPayout: 0, synthesizedItems: null }
    );
  };

  // Aggregates across filtered orders (printer-focused)
  const overall = useMemo(() => {
    return filteredOrders.reduce(
      (acc, order) => {
        const { totalBooks, totalPages, totalPayout } = getOrderPrinterTotals(order);
        acc.totalOrders += 1;
        acc.totalBooks += totalBooks;
        acc.totalPages += totalPages;
        acc.totalPayout += totalPayout;
        return acc;
      },
      { totalOrders: 0, totalBooks: 0, totalPages: 0, totalPayout: 0 }
    );
  }, [filteredOrders, labSettings]);

  const styles = {
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '20px',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      backgroundColor: '#fff7ed',
      minHeight: '100vh',
    },
    header: {
      textAlign: 'center',
      marginBottom: '24px',
      color: '#1e293b',
      fontSize: 'clamp(1.5rem, 5vw, 2rem)',
      fontWeight: 700,
      overflowWrap: 'anywhere',
    },
    toolbar: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: '12px',
      marginBottom: '16px',
      alignItems: 'center',
    },
    filterGroup: {
      display: 'flex',
      gap: '8px',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    input: {
      minHeight: '44px',
      padding: '10px 12px',
      fontSize: '16px',
      fontFamily: 'inherit',
      border: '1px solid #cbd5e1',
      borderRadius: '12px',
      backgroundColor: '#fff',
    },
    sectionHeader: {
      marginTop: '20px',
      marginBottom: '12px',
      fontSize: '1.25rem',
      fontWeight: 700,
      color: '#334155',
      borderBottom: '2px solid #e2e8f0',
      paddingBottom: '6px',
    },
    ordersGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', // responsive on small screens
      gap: '16px',
    },
    orderCard: {
      backgroundColor: '#ffffff',
      borderRadius: '16px',
      padding: '16px',
      border: '1px solid #e2e8f0',
      boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
    },
    orderHeader: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: '10px',
      gap: '8px',
      flexWrap: 'wrap',
    },
    orderId: { fontWeight: 700, color: '#0f172a' },
    statusBadge: {
      padding: '4px 10px',
      borderRadius: '9999px',
      fontSize: '0.8rem',
      fontWeight: 600,
      textTransform: 'capitalize',
    },
    statusColors: {
      printed: { backgroundColor: '#dcfce7', color: '#166534' },
      'out-for-delivery': { backgroundColor: '#fee2e2', color: '#7f1d1d' },
      delivered: { backgroundColor: '#bbf7d0', color: '#14532d' },
      default: { backgroundColor: '#e5e7eb', color: '#374151' },
    },
    infoRow: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '8px',
      marginBottom: '8px',
    },
    infoLabel: { color: '#64748b', fontSize: '0.85rem' },
    infoValue: { color: '#0f172a', fontWeight: 600 },
    itemsList: {
      marginTop: '8px',
      borderTop: '1px solid #f1f5f9',
      paddingTop: '8px',
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
    },
    item: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: '8px',
      padding: '8px 0',
      borderBottom: '1px solid #f8fafc',
      color: '#475569',
      alignItems: 'center',
      flexWrap: 'wrap',
    },
    itemLeft: { flex: 1, minWidth: 0 },
    itemRight: { fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' },
    itemName: { fontWeight: 600, color: '#0f172a' },
    itemMeta: { fontSize: '0.85rem', color: '#64748b' },
    orderPayoutBar: {
      marginTop: '8px',
      paddingTop: '8px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      fontWeight: 700,
      color: '#0f172a',
    },
    overallBar: {
      marginTop: '16px',
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      padding: '16px',
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
      gap: '12px',
    },
    summaryBar: {
      marginTop: '8px',
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      padding: '16px',
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
      gap: '12px',
    },
  };

  const getStatusStyle = (status) => styles.statusColors[status] || styles.statusColors.default;
  const formatDateTime = (iso) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return String(iso);
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>🖨️ Printed Orders {semester ? `(${semester.charAt(0).toUpperCase() + semester.slice(1)} Sem)` : ''}</div>
        <p role="status" aria-live="polite">Loading...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>🖨️ Printed Orders {semester ? `(${semester.charAt(0).toUpperCase() + semester.slice(1)} Sem)` : ''}</div>
        <div style={{ color: '#b91c1c', background: '#fee2e2', padding: '12px', borderRadius: '12px' }}>{error}</div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>🖨️ Printed Orders {semester ? `(${semester.charAt(0).toUpperCase() + semester.slice(1)} Sem)` : ''}</div>

      {/* Payment Manager Section */}
      <PrinterPaymentManager semester={semester} />

      <div className="toolbar" style={styles.toolbar}>
        <div style={styles.filterGroup}>
          <label htmlFor="startDate">Start Date</label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            value={filters.startDate}
            onChange={handleFilterChange}
            style={styles.input}
          />
          <label htmlFor="endDate">End Date</label>
          <input
            id="endDate"
            name="endDate"
            type="date"
            value={filters.endDate}
            onChange={handleFilterChange}
            style={styles.input}
          />
        </div>
        <div>
          <Link
            to="/printer-dashboard"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              minHeight: '44px',
              padding: '10px 16px',
              background: '#ea580c',
              color: '#fff',
              borderRadius: '12px',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            Back to Printer Dashboard
          </Link>
        </div>
      </div>

      {/* Summary bar (updates with filters) */}
      <div style={styles.summaryBar}>
        <div>
          <div style={styles.infoLabel}>📦 Total Orders</div>
          <div style={styles.infoValue}>{overall.totalOrders}</div>
        </div>
        <div>
          <div style={styles.infoLabel}>📚 Total Books</div>
          <div style={styles.infoValue}>{overall.totalBooks}</div>
        </div>
        <div>
          <div style={styles.infoLabel}>💰 Total Price (Printer Payout)</div>
          <div style={{ ...styles.infoValue, fontSize: '1.1rem' }}>₹{overall.totalPayout.toFixed(2)}</div>
        </div>
      </div>

      <h2 style={styles.sectionHeader}>Order History</h2>

      {filteredOrders.length === 0 ? (
        <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', textAlign: 'center', color: '#64748b' }}>
          No orders found for the selected period.
        </div>
      ) : (
        <>
          <div style={styles.ordersGrid}>
            {filteredOrders.map((order) => {
              const orderTotals = getOrderPrinterTotals(order);
              return (
                <div key={order.id} style={styles.orderCard}>
                  <div style={styles.orderHeader}>
                    <span style={styles.orderId}>Order #{order.id}</span>
                    <span style={{ ...styles.statusBadge, ...getStatusStyle(order.status) }}>{order.status}</span>
                  </div>

                  <div style={styles.infoRow}>
                    <div>
                      <div style={styles.infoLabel}>Order Date</div>
                      <div style={styles.infoValue}>{formatDateTime(order.created_at)}</div>
                    </div>
                    <div>
                      <div style={styles.infoLabel}>Books in Order</div>
                      <div style={styles.infoValue}>{orderTotals.totalBooks}</div>
                    </div>
                  </div>

                  <div style={styles.itemsList}>
                    {(order.order_items && order.order_items.length > 0 ? order.order_items : (orderTotals.synthesizedItems || [])).map((item) => {
                      const qty = Number(item.quantity) || 1;
                      const pages = Number(item.product?.pages) || Number(item.pages) || 0;
                      const perBook = perBookPrinterCost(pages, item.page_type);
                      const itemPayout = perBook * qty;
                      const bindLabel = String(item.page_type || '').toLowerCase().includes('single') ? 'Single side' : 'Double side';
                      return (
                        <div key={item.id} style={styles.item}>
                          <div style={styles.itemLeft}>
                            <div style={styles.itemName}>{item.product?.name || item.name || `Product ${item.product_id || ''}`}</div>
                            <div style={styles.itemMeta}>
                              Pages: {pages} • Binding Type: {bindLabel} • Qty: x{qty}
                            </div>
                          </div>
                          <div style={styles.itemRight}>₹{itemPayout.toFixed(2)}</div>
                        </div>
                      );
                    })}
                  </div>

                  <div style={styles.orderPayoutBar}>
                    <div>Order Printer Payout</div>
                    <div>₹{orderTotals.totalPayout.toFixed(2)}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Overall Totals (bottom) */}
          <div style={styles.overallBar}>
            <div>
              <div style={styles.infoLabel}>Total Books Printed</div>
              <div style={styles.infoValue}>{overall.totalBooks}</div>
            </div>
            <div>
              <div style={styles.infoLabel}>Total Pages Printed</div>
              <div style={styles.infoValue}>{overall.totalPages}</div>
            </div>
            <div>
              <div style={styles.infoLabel}>Total Payout (Printer)</div>
              <div style={{ ...styles.infoValue, fontSize: '1.1rem' }}>₹{overall.totalPayout.toFixed(2)}</div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default PrintedOrders;