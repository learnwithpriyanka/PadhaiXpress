// frontend/src/printer/PrinterDashboard.jsx
import React, { useEffect, useState, useMemo } from 'react';
import CustomPrintOrdersPanel from '../components/CustomPrintOrdersPanel';
import { supabase } from '../supabaseClient';
import { useLabPricing, labPrinterCost } from '../services/labPricing';
import './PrinterDashboard.css';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';

const PrinterDashboard = () => {
  const [rawActiveOrders, setRawActiveOrders] = useState([]);
  const labSettings = useLabPricing();
  const [rawPrintedOrders, setRawPrintedOrders] = useState([]);
  const [checkedItems, setCheckedItems] = useState({});
  const [filter, setFilter] = useState('all');
  const [openPanel, setOpenPanel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(''); // 'custom' | 'capstone' | null — panels hidden until button click

  useEffect(() => {
    fetchOrders();
  }, []);

  // REACTIVE FILTERING: This ensures UI updates INSTANTLY
  const activeOrders = useMemo(() => {
    return (rawActiveOrders || [])
      .map(order => ({
        ...order,
        order_items: (order.order_items || [])
      }))
      .filter(order => order.order_items.length > 0);
  }, [rawActiveOrders]);

  const printedOrders = useMemo(() => {
    return (rawPrintedOrders || [])
      .map(order => ({
        ...order,
        order_items: (order.order_items || [])
      }))
      .filter(order => order.order_items.length > 0);
  }, [rawPrintedOrders]);

  const fetchOrders = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { data: placedOrders, error: placedError } = await supabase
        .from('orders')
        .select('id, status, created_at, order_items(id, product_id, quantity, page_type, binding_type, product:product_id(id, name, code, pages, image, sem))')
        .eq('status', 'placed');
      if (placedError) throw placedError;

      const { data: printed, error: printedError } = await supabase
        .from('orders')
        .select('id, status, created_at, order_items(id, product_id, quantity, page_type, binding_type, product:product_id(id, name, code, pages, image, sem))')
        .in('status', ['printed', 'out-for-delivery', 'out for delivery', 'delivered'])
        .order('created_at', { ascending: false });
      if (printedError) throw printedError;

      const enrichOrders = async (orderList) => {
        const rawList = orderList || [];
        const productIds = [];
        rawList.forEach(order => {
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

        return rawList.map(order => ({
          ...order,
          order_items: (order.order_items || []).map(item => ({
            ...item,
            product: item.product || productsMap[item.product_id] || null
          }))
        }));
      };

      const enrichedActive = await enrichOrders(placedOrders);
      const enrichedPrinted = await enrichOrders(printed);

      setRawActiveOrders(enrichedActive);
      setRawPrintedOrders(enrichedPrinted);

      // Initialize checked items for active orders
      const initialChecked = {};
      enrichedActive.forEach(order => {
        initialChecked[order.id] = new Set();
      });
      setCheckedItems(initialChecked);
    } catch (error) {
      console.error('Error fetching orders:', error);
      setLoadError(error.message || 'Orders load nahi hue.');
    } finally {
      setLoading(false);
    }
  };

  const markPrinted = async (orderId) => {
    try {
      const { error } = await supabase.from('orders').update({ status: 'printed' }).eq('id', orderId);
      if (error) throw error;
      await fetchOrders(); // Refresh both lists
    } catch (error) {
      alert('Error marking as printed: ' + error.message);
    }
  };

  const handleCheck = (orderId, itemId, checked) => {
    setCheckedItems(prev => {
      const newChecked = { ...prev };
      const set = new Set(newChecked[orderId] || []);
      if (checked) set.add(itemId);
      else set.delete(itemId);
      newChecked[orderId] = set;
      return newChecked;
    });
  };

  const exportToExcel = (items, date) => {
    const data = items.map(item => ({
      'Product Code': item.productCode,
      'Book Name': item.bookName,
      'Page Type': item.pageType,
      'Binding': item.binding,
      'Quantity': item.quantity,
      'PDF URL': item.pdfUrl || ''
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Consolidated ${date}`);
    XLSX.writeFile(wb, `consolidated_${date.replace(/\s/g, '_')}.xlsx`);
  };

  // Helper to get signed URL for PDF
  const getSignedPdfUrl = async (pdfUrl) => {
    try {
      const url = new URL(pdfUrl);
      const pathParts = url.pathname.split('/');
      const objectIdx = pathParts.findIndex(p => p === 'object');
      const bucket = pathParts[objectIdx + 1];
      const filePath = pathParts.slice(objectIdx + 2).join('/');
      if (!bucket || !filePath) {
        alert('Could not extract bucket or file path for PDF.');
        return pdfUrl;
      }
      const { data, error } = await supabase.storage.from(bucket).createSignedUrl(filePath, 60);
      if (error || !data?.signedUrl) {
        alert('Could not generate signed URL for PDF.');
        return pdfUrl;
      }
      return data.signedUrl;
    } catch (e) {
      alert('Error preparing PDF download: ' + e.message);
      return pdfUrl;
    }
  };

  const filteredPrintedOrders = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayOfWeek = today.getDay();
    const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - dayOfWeek);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    return printedOrders.filter(order => {
      const orderDate = new Date(order.created_at);
      if (filter === 'today') return orderDate >= today;
      if (filter === 'week') return orderDate >= weekStart;
      if (filter === 'month') return orderDate >= monthStart;
      return true; // 'all'
    });
  }, [printedOrders, filter]);

  const perBookPrinterCost = (pages, pageType) => labPrinterCost(pages, pageType, labSettings);

  const printedStats = useMemo(() => {
    return filteredPrintedOrders.reduce(
      (acc, order) => {
        let items = Array.isArray(order.order_items) ? order.order_items : [];
        let validItems = items.filter(it => it && (it.product_id || it.product || it.quantity || it.pages));

        let orderBooks = 0;
        let orderPayout = 0;

        if (validItems.length === 0) {
          orderBooks = Math.max(1, Number(order.quantity || order.book_count || order.total_books || order.item_count) || 1);
          const pages = Number(order.pages || order.total_pages || order.page_count) || 0;
          const pageType = order.page_type || order.print_type || 'double';
          orderPayout = perBookPrinterCost(pages, pageType) * orderBooks;
        } else {
          orderBooks = validItems.reduce((sum, item) => sum + Math.max(1, Number(item.quantity) || 1), 0);
          orderPayout = validItems.reduce((sum, item) => {
            const qty = Math.max(1, Number(item.quantity) || 1);
            const pages = Number(item.product?.pages || item.pages || item.page_count || 0);
            return sum + (perBookPrinterCost(pages, item.page_type) * qty);
          }, 0);
        }

        acc.totalOrders += 1;
        acc.totalBooks += orderBooks;
        acc.totalPayout += orderPayout;
        return acc;
      },
      { totalOrders: 0, totalBooks: 0, totalPayout: 0 }
    );
  }, [filteredPrintedOrders, labSettings]);

  const consolidatedByDate = useMemo(() => {
    const byDate = {};
    activeOrders.forEach(order => {
      const date = new Date(order.created_at).toDateString();
      if (!byDate[date]) byDate[date] = [];
      byDate[date].push(order);
    });
    const result = {};
    Object.keys(byDate).sort((a, b) => new Date(a) - new Date(b)).forEach(date => {
      const grouped = {};
      byDate[date].forEach(order => {
        order.order_items.forEach(item => {
          const key = `${item.product?.name || item.product_id} - ${item.page_type} - ${item.binding_type || item.bindingType || '-'}`;
          if (!grouped[key]) {
            grouped[key] = {
              productCode: item.product?.code || '-',
              bookName: item.product?.name || item.product_id,
              pageType: item.page_type,
              binding: item.binding_type || item.bindingType || '-',
              quantity: 0,
              pdfUrl: item.product?.image && item.product.image.toLowerCase().endsWith('.pdf') ? item.product.image : null
            };
          }
          grouped[key].quantity += item.quantity;
        });
      });
      result[date] = {
        items: Object.values(grouped),
        totalBooks: Object.values(grouped).reduce((sum, item) => sum + item.quantity, 0)
      };
    });
    return result;
  }, [activeOrders]);

  const activeOrdersByDate = useMemo(() => {
    const byDate = {};
    activeOrders.forEach(order => {
      const date = new Date(order.created_at).toDateString();
      if (!byDate[date]) byDate[date] = [];
      byDate[date].push(order);
    });
    return Object.keys(byDate).sort((a, b) => new Date(a) - new Date(b)).reduce((acc, date) => {
      acc[date] = byDate[date];
      return acc;
    }, {});
  }, [activeOrders]);

  const styles = {
    container: {
      maxWidth: '1200px',
      margin: '0 auto',
      padding: '20px',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      backgroundColor: '#fff7ed',
      minHeight: '100vh'
    },
    header: {
      textAlign: 'center',
      marginBottom: '30px',
      color: '#1e293b',
      fontSize: 'clamp(1.75rem, 6vw, 2.5rem)',
      fontWeight: '700',
      background: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text'
    },
    sectionHeader: {
      fontSize: 'clamp(1.4rem, 5vw, 2rem)',
      fontWeight: '600',
      color: '#334155',
      marginBottom: '20px',
      paddingBottom: '10px',
      borderBottom: '3px solid #e2e8f0'
    },
    ordersGrid: {
      display: 'grid',
      gap: '20px',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(400px, 100%), 1fr))'
    },
    orderCard: {
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      padding: '24px',
      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      border: '1px solid #e2e8f0',
      position: 'relative',
      overflow: 'hidden'
    },
    orderCardHover: {
      transform: 'translateY(-2px)',
      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
    },
    orderHeader: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '8px',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '16px',
      paddingBottom: '12px',
      borderBottom: '2px solid #f1f5f9'
    },
    orderId: {
      fontSize: '1.1rem',
      fontWeight: '600',
      color: '#1e293b'
    },
    statusBadge: {
      padding: '4px 12px',
      borderRadius: '20px',
      fontSize: '0.8rem',
      fontWeight: '500',
      textTransform: 'uppercase',
      letterSpacing: '0.5px'
    },
    placed: { backgroundColor: '#fef3c7', color: '#d97706' },
    printed: { backgroundColor: '#dcfce7', color: '#16a34a' },
    infoSection: { marginBottom: '16px' },
    infoLabel: {
      fontSize: '0.9rem',
      fontWeight: '600',
      color: '#475569',
      marginBottom: '4px',
      display: 'block'
    },
    infoValue: { fontSize: '1rem', color: '#1e293b', lineHeight: '1.4' },
    itemsList: {
      backgroundColor: '#fefefe',
      borderRadius: '12px',
      padding: '12px',
      border: '1px solid #e2e8f0'
    },
    itemsUl: { listStyle: 'none', padding: '0', margin: '8px 0 0 0' },
    itemsLi: {
      padding: '12px 0',
      borderBottom: '1px solid #f1f5f9',
      fontSize: '0.95rem',
      color: '#475569',
      marginBottom: '6px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px'
    },
    itemDetails: { flex: 1, lineHeight: '1.4' },
    itemName: { fontWeight: '600', color: '#1e293b', fontSize: '1rem' },
    itemCode: { color: '#64748b', fontSize: '0.9rem' },
    itemSpecs: {
      color: '#64748b',
      fontSize: '0.85rem',
      marginTop: '4px',
      display: 'flex',
      flexWrap: 'wrap',
      gap: '8px'
    },
    itemSpec: {
      backgroundColor: '#f1f5f9',
      padding: '2px 8px',
      borderRadius: '4px',
      fontSize: '0.8rem'
    },
    markPrintedBtn: {
      backgroundColor: '#10b981',
      color: 'white',
      border: 'none',
      minHeight: '48px',
      padding: '12px 24px',
      borderRadius: '12px',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      marginTop: '16px',
      width: '100%',
      textTransform: 'uppercase',
      letterSpacing: '0.5px'
    },
    markPrintedBtnDisabled: {
      backgroundColor: '#a7f3d0',
      color: '#6b7280',
      cursor: 'not-allowed',
      opacity: 0.7
    },
    emptyState: {
      textAlign: 'center',
      padding: '60px 20px',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      color: '#64748b',
      fontSize: '1.2rem'
    },
    statsContainer: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'space-around',
      gap: '20px',
      marginBottom: '20px',
      padding: '20px',
      backgroundColor: '#fff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
    },
    statBox: {
      flex: '1 1 120px',
      textAlign: 'center',
      color: '#475569'
    },
    statValue: {
      fontSize: '2rem',
      fontWeight: '700',
      color: '#1e293b'
    },
    statLabel: {
      fontSize: '1rem',
      fontWeight: '500'
    },
    filterContainer: {
      marginBottom: '20px',
      textAlign: 'center'
    },
    filterButton: {
      margin: '0 5px 8px',
      minHeight: '44px',
      padding: '10px 18px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '16px',
      border: '1px solid #ccc',
      cursor: 'pointer'
    },
    table: {
      width: '100%',
      borderCollapse: 'collapse',
      marginTop: '20px',
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      overflow: 'hidden',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
    },
    th: {
      backgroundColor: '#f8fafc',
      padding: '12px',
      whiteSpace: 'nowrap',
      textAlign: 'left',
      fontWeight: '600',
      color: '#1e293b',
      borderBottom: '2px solid #e2e8f0'
    },
    td: {
      padding: '12px',
      borderBottom: '1px solid #f1f5f9',
      color: '#475569'
    },
    exportBtn: {
      backgroundColor: '#ea580c',
      color: 'white',
      border: 'none',
      minHeight: '44px',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '10px 20px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      marginBottom: '20px'
    },
    dateCard: {
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      padding: '24px',
      marginBottom: '20px',
      border: '1px solid #e2e8f0'
    },
    dateHeader: {
      fontSize: '1.5rem',
      fontWeight: '600',
      color: '#334155',
      marginBottom: '20px',
      paddingBottom: '10px',
      borderBottom: '2px solid #e2e8f0'
    }
  };

  const renderOrderCard = (order, isPrinted = false) => {
    const allChecked = !isPrinted && order.order_items.length > 0 && checkedItems[order.id]?.size === order.order_items.length;
    return (
      <div 
        key={order.id} 
        style={styles.orderCard}
        onMouseEnter={e => Object.assign(e.currentTarget.style, styles.orderCardHover)}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = styles.orderCard.boxShadow;
        }}
      >
        <div style={styles.orderHeader}>
          <span style={styles.orderId}>Order #{order.id}</span>
          <span style={{...styles.statusBadge, ...(order.status === 'placed' ? styles.placed : styles.printed)}}>
            {order.status}
          </span>
        </div>
        <div style={styles.infoSection}>
          <label style={styles.infoLabel}>Order Date</label>
          <div style={styles.infoValue}>{order.created_at ? new Date(order.created_at).toLocaleString() : '-'}</div>
        </div>
        <div style={styles.infoSection}>
          <label style={styles.infoLabel}>Order Items</label>
          <div style={styles.itemsList}>
            <ul style={styles.itemsUl}>
              {order.order_items.map(item => (
                <li key={item.id} style={styles.itemsLi}>
                  {!isPrinted && (
                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '44px', height: '44px', flexShrink: 0, cursor: 'pointer' }} aria-label={`Mark ${item.product?.name || 'item'} as checked`}>
                      <input
                        type="checkbox"
                        checked={checkedItems[order.id]?.has(item.id) || false}
                        onChange={e => handleCheck(order.id, item.id, e.target.checked)}
                        style={{ width: '20px', height: '20px', accentColor: '#ea580c' }}
                      />
                    </label>
                  )}
                  <div style={styles.itemDetails}>
                    <div style={styles.itemName}>{item.product?.name || item.product_id}</div>
                    {item.product?.image && item.product.image.toLowerCase().endsWith('.pdf') && (
                      <button
                        type="button"
                        onClick={async () => {
                          const url = await getSignedPdfUrl(item.product.image);
                          window.open(url, '_blank');
                        }}
                        style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', margin: '6px 0', color: '#ea580c', fontWeight: 600, textDecoration: 'underline', fontSize: '0.95rem', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', fontFamily: 'inherit' }}
                      >
                        📄 Download PDF
                      </button>
                    )}
                    <div style={styles.itemCode}>Code: {item.product?.code || '-'}</div>
                    <div style={styles.itemSpecs}>
                      <span style={styles.itemSpec}>Pages: {item.product?.pages || '-'}</span>
                      <span style={styles.itemSpec}>Quantity: {item.quantity}</span>
                      <span style={styles.itemSpec}>Page Type: {item.page_type}</span>
                      <span style={styles.itemSpec}>Binding: {item.binding_type || item.bindingType || '-'}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {!isPrinted && (
          <button
            style={{...styles.markPrintedBtn, ...(!allChecked && styles.markPrintedBtnDisabled)}}
            onClick={() => markPrinted(order.id)}
            disabled={!allChecked}
          >
            Mark as Printed
          </button>
        )}
      </div>
    );
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>🖨️ Printer Dashboard</div>
      
      <div style={{ textAlign: 'center', marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={() => setOpenPanel(openPanel === 'custom' ? null : 'custom')}
          style={{
            flex: '1 1 220px', minHeight: '52px', padding: '13px 20px',
            background: openPanel === 'custom' ? 'linear-gradient(135deg,#c2410c,#9a3412)' : 'linear-gradient(135deg,#f97316,#ea580c)',
            color: 'white', border: 'none', cursor: 'pointer', fontSize: '15px',
            borderRadius: '999px', fontWeight: '800',
            boxShadow: '0 12px 24px -12px rgba(234,88,12,0.85)', transition: 'all 0.2s ease'
          }}
        >
          📚 Custom Workbook Orders {openPanel === 'custom' ? '▲' : '▼'}
        </button>
        <button
          type="button"
          onClick={() => setOpenPanel(openPanel === 'capstone' ? null : 'capstone')}
          style={{
            flex: '1 1 220px', minHeight: '52px', padding: '13px 20px',
            background: openPanel === 'capstone' ? 'linear-gradient(135deg,#c2410c,#9a3412)' : 'linear-gradient(135deg,#f97316,#ea580c)',
            color: 'white', border: 'none', cursor: 'pointer', fontSize: '15px',
            borderRadius: '999px', fontWeight: '800',
            boxShadow: '0 12px 24px -12px rgba(234,88,12,0.85)', transition: 'all 0.2s ease'
          }}
        >
          📓 Capstone Diary Orders {openPanel === 'capstone' ? '▲' : '▼'}
        </button>
        <Link to="/printed-orders/odd" style={{ ...styles.exportBtn, textDecoration: 'none', display: 'inline-block', marginBottom: 0 }}>
          View Printed Orders (Odd Sem)
        </Link>
        <Link to="/printed-orders/even" style={{ ...styles.exportBtn, textDecoration: 'none', display: 'inline-block', marginBottom: 0 }}>
          View Printed Orders (Even Sem)
        </Link>
      </div>

      {openPanel && (
        <div style={{ marginBottom: '16px' }}>
          <button type="button" onClick={() => setOpenPanel(null)}
            style={{ minHeight: '50px', padding: '12px 22px', backgroundColor: '#ffffff', color: '#ea580c', border: '2px solid #fdba74',
              cursor: 'pointer', borderRadius: '999px', fontWeight: '800', fontSize: '15px',
              boxShadow: '0 10px 22px -14px rgba(234,88,12,0.55)' }}>
            ← Back to Printer Home
          </button>
        </div>
      )}
      {openPanel === 'custom' && (
        <div id="custom-workbook-orders"><CustomPrintOrdersPanel mode="printer" defaultKind="custom_print" /></div>
      )}
      {openPanel === 'capstone' && (
        <div id="capstone-diary-orders"><CustomPrintOrdersPanel mode="printer" defaultKind="capstone_diary" /></div>
      )}
      {!openPanel && loading && (
        <div style={styles.emptyState} role="status" aria-live="polite"><p>Orders load ho rahe hain…</p></div>
      )}
      {!openPanel && !loading && loadError && (
        <div style={{ ...styles.emptyState, color: '#b91c1c' }} role="alert">
          <p>Orders load nahi hue: {loadError}</p>
          <button type="button" onClick={fetchOrders} style={{ ...styles.exportBtn, marginTop: '12px' }}>Dobara try karo (Retry)</button>
        </div>
      )}
      {!openPanel && !loading && !loadError && (<>
      {/* Consolidated Print List Section */}
      <div style={{marginBottom: '40px'}}>
        <h2 style={styles.sectionHeader}>📑 Consolidated Print List</h2>
        {Object.keys(consolidatedByDate).length === 0 ? (
          <div style={styles.emptyState}>
            <div style={{fontSize: '4rem', marginBottom: '16px'}}>📋</div>
            <p>No active orders to consolidate.</p>
          </div>
        ) : (
          <div>
            {Object.keys(consolidatedByDate).map(date => (
              <div key={date} style={styles.dateCard}>
                <h3 style={styles.dateHeader}>📅 Consolidated List - {date}</h3>
                <button onClick={() => exportToExcel(consolidatedByDate[date].items, date)} style={styles.exportBtn}>Export to Excel</button>
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ ...styles.table, minWidth: '640px' }}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Product Code</th>
                      <th style={styles.th}>Book Name</th>
                      <th style={styles.th}>Page Type</th>
                      <th style={styles.th}>Binding</th>
                      <th style={styles.th}>Quantity</th>
                      <th style={styles.th}>Download PDF</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consolidatedByDate[date].items.map((item, index) => (
                      <tr key={index}>
                        <td style={styles.td}>{item.productCode}</td>
                        <td style={{ ...styles.td, minWidth: '170px' }}>{item.bookName}</td>
                        <td style={styles.td}>{item.pageType}</td>
                        <td style={styles.td}>{item.binding}</td>
                        <td style={styles.td}>{item.quantity}</td>
                        <td style={styles.td}>
                          {item.pdfUrl ? (
                            <button
                              onClick={async () => {
                                const url = await getSignedPdfUrl(item.pdfUrl);
                                window.open(url, '_blank');
                              }}
                              style={{ display: 'inline-flex', alignItems: 'center', minHeight: '44px', color: '#ea580c', fontWeight: 600, textDecoration: 'underline', fontSize: '0.95rem', background: 'none', border: 'none', cursor: 'pointer', padding: '10px 4px', fontFamily: 'inherit' }}
                            >
                              📄 Download PDF
                            </button>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
                <p style={{ marginTop: '20px', fontWeight: '600', color: '#1e293b' }}>Total Books: {consolidatedByDate[date].totalBooks}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Orders Section */}
      <div style={{marginBottom: '40px'}}>
        <h2 style={styles.sectionHeader}>Active Orders</h2>
        {activeOrders.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={{fontSize: '4rem', marginBottom: '16px'}}>📦</div>
            <p>No active orders to print.</p>
          </div>
        ) : (
          <div>
            {Object.keys(activeOrdersByDate).map(date => (
              <div key={date} style={styles.dateCard}>
                <h3 style={styles.dateHeader}>📅 Active Orders - {date}</h3>
                <div style={styles.ordersGrid}>
                  {activeOrdersByDate[date].map(order => renderOrderCard(order, false))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Printed Orders Section */}
      <div>
        <h2 style={styles.sectionHeader}>Printed Orders History</h2>
        <div style={styles.filterContainer}>
          <button style={{...styles.filterButton, backgroundColor: filter === 'all' ? '#e0e0e0' : ''}} onClick={() => setFilter('all')}>All Time</button>
          <button style={{...styles.filterButton, backgroundColor: filter === 'today' ? '#e0e0e0' : ''}} onClick={() => setFilter('today')}>Today</button>
          <button style={{...styles.filterButton, backgroundColor: filter === 'week' ? '#e0e0e0' : ''}} onClick={() => setFilter('week')}>This Week</button>
          <button style={{...styles.filterButton, backgroundColor: filter === 'month' ? '#e0e0e0' : ''}} onClick={() => setFilter('month')}>This Month</button>
        </div>
        <div style={styles.statsContainer}>
          <div style={styles.statBox}>
            <div style={styles.statValue}>{printedStats.totalOrders}</div>
            <div style={styles.statLabel}>Total Orders</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statValue}>{printedStats.totalBooks}</div>
            <div style={styles.statLabel}>Total Books</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statValue}>₹{printedStats.totalPayout.toFixed(2)}</div>
            <div style={styles.statLabel}>Total Printer Payout</div>
          </div>
        </div>
        {filteredPrintedOrders.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={{fontSize: '4rem', marginBottom: '16px'}}>📜</div>
            <p>No printed orders in this period.</p>
          </div>
        ) : (
          <div style={styles.ordersGrid}>
            {filteredPrintedOrders.map(order => renderOrderCard(order, true))}
          </div>
        )}
      </div>
      </>)}
    </div>
  );
};

export default PrinterDashboard;
