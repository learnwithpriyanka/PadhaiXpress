// frontend/src/admin/DeliveredOrders.jsx
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Calendar, Eye, Clock, IndianRupee } from 'lucide-react';
import styles from './AdminDashboard.module.css';
import AdminSidebar from './AdminSidebar';

// Standalone page to list only delivered orders
const DeliveredOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { semester } = useParams();

  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    paymentMethod: '',
    status: '',
    product: '',
  });
  const [filteredOrders, setFilteredOrders] = useState([]);

  useEffect(() => {
    fetchDeliveredOrders();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [orders, filters, semester]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    let updatedOrders = [...orders];

    // Semester Filter Logic
    if (semester === 'odd') {
      updatedOrders = updatedOrders.filter(order => {
        const items = order.order_items || [];
        const hasOddProduct = items.some(item => item.product?.sem?.toLowerCase() === 'odd');
        if (hasOddProduct) return true;
        const hasEvenProduct = items.some(item => item.product?.sem?.toLowerCase() === 'even');
        if (hasEvenProduct) return false;
        const d = new Date(order.created_at);
        const month = d.getMonth();
        return month >= 5 && month <= 10;
      });
    } else if (semester === 'even') {
      updatedOrders = updatedOrders.filter(order => {
        const items = order.order_items || [];
        const hasEvenProduct = items.some(item => item.product?.sem?.toLowerCase() === 'even');
        if (hasEvenProduct) return true;
        const hasOddProduct = items.some(item => item.product?.sem?.toLowerCase() === 'odd');
        if (hasOddProduct) return false;
        const d = new Date(order.created_at);
        const month = d.getMonth();
        return month === 11 || month <= 4;
      });
    }

    if (filters.startDate) {
      updatedOrders = updatedOrders.filter(order => new Date(order.created_at) >= new Date(filters.startDate));
    }
    if (filters.endDate) {
      updatedOrders = updatedOrders.filter(order => new Date(order.created_at) <= new Date(filters.endDate));
    }
    if (filters.paymentMethod) {
      updatedOrders = updatedOrders.filter(order => order.payment_method === filters.paymentMethod);
    }
    if (filters.status) {
      updatedOrders = updatedOrders.filter(order => order.status === filters.status);
    }
    if (filters.product) {
      updatedOrders = updatedOrders.filter(order => 
        order.order_items.some(item => item.product.name.toLowerCase().includes(filters.product.toLowerCase()))
      );
    }

    setFilteredOrders(updatedOrders);
  };

  const resetFilters = () => {
    setFilters({
      startDate: '',
      endDate: '',
      paymentMethod: '',
      status: '',
      product: '',
    });
  };

  const fetchDeliveredOrders = async () => {
    setLoading(true);
    setError('');
    const { data, error } = await supabase
      .from('orders')
      .select(`*, 
        order_items(*, product:product_id(*)),
        delivered_by_user:delivered_by (name, email)
      `)
      .eq('status', 'delivered')
      .order('created_at', { ascending: false });
    if (error) setError('Failed to fetch delivered orders');
    setOrders(data || []);
    setLoading(false);
  };

  const handleViewDetails = (orderId) => {
    navigate(`/viewdetails/${orderId}`);
  };

  const getPaymentStatusText = (order) => {
    if (order.payment_method === 'cod') {
      return `Cash on Delivery - Pay ₹${order.total?.toFixed?.(2) ?? '0.00'} on delivery`;
    } else if (order.payment_method === 'online') {
      return 'Online Payment - Paid';
    }
    return `Cash on Delivery - Pay ₹${order.total?.toFixed?.(2) ?? '0.00'} on delivery`;
  };

  const getPaymentStatusColor = (order) => {
    if (order.payment_method === 'cod') return '#f59e0b';
    if (order.payment_method === 'online') return '#10b981';
    return '#6b7280';
  };

  if (loading) {
    return (
      <div className={styles.adminDashboard} style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'100vh'}}>
        <div>
          <div style={{margin:'0 auto',width:48,height:48,border:'4px solid #ea580c',borderRadius:'50%',borderTop:'4px solid transparent',animation:'spin 1s linear infinite'}}></div>
          <p style={{marginTop:16,color:'#666'}}>Loading delivered orders...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.adminDashboard} style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'100vh'}}>
        <div style={{background:'#fee2e2',border:'1px solid #fecaca',borderRadius:12,padding:32,maxWidth:400}}>
          <div style={{display:'flex',alignItems:'center'}}>
            <svg style={{height:24,width:24,color:'#ef4444'}} viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <div style={{marginLeft:12}}>
              <h3 style={{fontWeight:600,color:'#991b1b',fontSize:16}}>Error</h3>
              <p style={{color:'#991b1b',fontSize:14}}>{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div>
              <div className={styles.title}>Delivered Orders {semester ? `(${semester.charAt(0).toUpperCase() + semester.slice(1)} Sem)` : ''}</div>
              <div className={styles.subtitle}>All orders with status "delivered"</div>
            </div>
            <div style={{display:'flex', gap: '12px', flexWrap:'wrap'}}>
              <div className={styles.totalOrders}>Total Delivered: {filteredOrders.length}</div>
              <div className={styles.totalOrders}>
                Total Books: {filteredOrders.reduce((sum, order) => sum + ((order.order_items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0)), 0)}
              </div>
              <div className={styles.totalOrders}>
                Total Amount: ₹{filteredOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0).toFixed(2)}
              </div>
            </div>
          </div>
        </div>

        {/* Filter Section */}
        <div className={styles.filterContainer}>
          <div className={styles.filterGroup}>
            <label>Date Range</label>
            <div className={styles.dateInputs}>
              <input type="date" aria-label="Start date" name="startDate" value={filters.startDate} onChange={handleFilterChange} className={styles.filterInput} />
              <input type="date" aria-label="End date" name="endDate" value={filters.endDate} onChange={handleFilterChange} className={styles.filterInput} />
            </div>
          </div>
          <div className={styles.filterGroup}>
            <label htmlFor="do-payment">Payment Method</label>
            <select id="do-payment" name="paymentMethod" value={filters.paymentMethod} onChange={handleFilterChange} className={styles.filterSelect}>
              <option value="">All</option>
              <option value="cod">Cash on Delivery</option>
              <option value="online">Online</option>
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label htmlFor="do-status">Status</label>
            <select id="do-status" name="status" value={filters.status} onChange={handleFilterChange} className={styles.filterSelect}>
              <option value="">All</option>
              <option value="delivered">delivered</option>
            </select>
          </div>
          <div className={styles.filterGroup}>
            <label htmlFor="do-product">Product Name</label>
            <input type="text" id="do-product" name="product" placeholder="Enter product name..." value={filters.product} onChange={handleFilterChange} className={styles.filterInput} />
          </div>
          <div className={styles.filterActions}>
            <button onClick={resetFilters} className={styles.resetButton}>Reset Filters</button>
          </div>
        </div>

        {/* Main Content */}
        <div className={styles.mainContent}>
          {filteredOrders.length > 0 ? (
            filteredOrders.map(order => (
              <div key={order.id} className={styles.orderCard}>
                {/* Order Header */}
                <div className={styles.orderHeader}>
                  <div className={styles.orderMeta}>
                    <div className={styles.orderId}>Order #{order.id}</div>
                    <div className={styles.orderInfo}>
                      <span><Calendar style={{width:16,height:16,marginRight:4,verticalAlign:'middle'}} /> {new Date(order.created_at).toLocaleDateString()}</span>
                      <span><IndianRupee style={{width:16,height:16,marginRight:4,verticalAlign:'middle'}} /> {order.total}</span>
                      <span><Clock style={{width:16,height:16,marginRight:4,verticalAlign:'middle'}} /> {order.delivery_time ? new Date(order.delivery_time).toLocaleString() : 'TBD'}</span>
                    </div>
                    <div style={{ 
                      marginTop: '8px',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '0.9rem',
                      fontWeight: '600',
                      backgroundColor: getPaymentStatusColor(order) === '#f59e0b' ? '#fef3c7' : 
                                     getPaymentStatusColor(order) === '#10b981' ? '#d1fae5' : '#f3f4f6',
                      color: getPaymentStatusColor(order),
                      display: 'inline-block'
                    }}>
                      {getPaymentStatusText(order)}
                    </div>
                  </div>
                  <div>
                    <span className={styles.statusBadge + ' ' + styles.delivered}>delivered</span>
                  </div>
                  <button onClick={() => handleViewDetails(order.id)} className={styles.viewDetailsBtn}>
                    <Eye style={{width:18,height:18,marginRight:6,verticalAlign:'middle'}} /> View Details
                  </button>
                </div>

                {/* Delivery Info Section */}
                {order.delivered_by_user && (
                  <div style={{
                    background: '#e0f2fe',
                    border: '1px solid #fed7aa',
                    borderRadius: '12px',
                    padding: '10px 16px',
                    margin: '12px 0',
                    fontWeight: 500,
                    color: '#0369a1',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.98rem'
                  }}>
                    <span style={{fontWeight:600}}>Delivered By:</span>
                    <span>{order.delivered_by_user.name} ({order.delivered_by_user.email})</span>
                  </div>
                )}

                {/* Delivery Address Section */}
                {order.address && (
                  <div style={{
                    background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '16px',
                    margin: '16px 0',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      position: 'absolute',
                      top: '0',
                      left: '0',
                      width: '4px',
                      height: '100%',
                      background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)'
                    }}></div>
                    <div style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px'
                    }}>
                      <div style={{
                        background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
                        color: 'white',
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)'
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                          <circle cx="12" cy="10" r="3"/>
                        </svg>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{
                          fontSize: '0.875rem',
                          fontWeight: '600',
                          color: '#374151',
                          marginBottom: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}>
                          <span>📍</span>
                          Delivery Address
                        </div>
                        <div style={{
                          fontSize: '0.875rem',
                          color: '#4b5563',
                          lineHeight: '1.5',
                          whiteSpace: 'pre-line',
                          fontFamily: 'monospace',
                          background: 'white',
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: '1px solid #e5e7eb'
                        }}>
                          {`${order.name || ''}\n${order.address || ''}\n${order.city || ''}, ${order.state || ''} - ${order.pincode || ''}\nPhone: ${order.phone || ''}`}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Items List */}
                <div className={styles.itemsList}>
                  {(order.order_items || []).map((item, idx) => (
                    <div key={idx} className={styles.itemRow}>
                      <div className={styles.itemLeft}>
                        <div className={styles.itemName}>{item.product?.name || 'Product'}</div>
                        <div className={styles.itemMeta}>
                          <span>Qty: {item.quantity}</span>
                          <span>Pages: {item.product?.pages ?? '-'}</span>
                          <span>Print: {item.page_type === 'single' ? 'Single Side' : 'Double Side'}</span>
                        </div>
                      </div>
                      <div className={styles.itemRight}>
                        ₹{Number(item.price || 0).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            ))
          ) : (
            <div className={styles.emptyState}>
              <div style={{fontSize:18, fontWeight:600, color:'#555'}}>No delivered orders found</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DeliveredOrders;