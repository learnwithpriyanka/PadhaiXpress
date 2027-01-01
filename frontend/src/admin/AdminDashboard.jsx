import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useLabPricing, labBookPrice } from '../services/labPricing';
import { Link, useNavigate } from 'react-router-dom';
import OrderStatusProgressBar from '../component/OrderStatusProgressBar';
import { 
  Calendar, 
  Package, 
  Eye, 
  Trash2, 
  Clock, 
  IndianRupee, 
  ShoppingCart, 
  CheckCircle,
  TrendingUp,
  Filter,
  RotateCcw,
  Search,
  BookOpen,
  Truck,
  Printer,
  CheckCircle2,
  AlertCircle,
  MapPin,
  ExternalLink,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import styles from './AdminDashboard.module.css';

import ProductManager from './ProductManager';
import AdminSidebar from './AdminSidebar';
import OrderControl from './OrderControl';

const statusOptions = [
  'placed',
  'printed',
  'out-for-delivery'
];

const AdminDashboard = () => {
  const [orders, setOrders] = useState([]);
  const labSettings = useLabPricing();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingOrderId, setDeletingOrderId] = useState(null);
  const navigate = useNavigate();
  const [books, setBooks] = useState([]);
  const [bookLoading, setBookLoading] = useState(true);
  const [bookError, setBookError] = useState('');
  const [showAddBook, setShowAddBook] = useState(false);
  const [addingBook, setAddingBook] = useState(false);
  const [deletingBookId, setDeletingBookId] = useState(null);
  const [newBook, setNewBook] = useState({ name: '', code: '', price: '', pages: '', image: '' });
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    paymentMethod: '',
    status: '',
    product: '',
    addressType: '',
  });
  const [filteredOrders, setFilteredOrders] = useState([]);

  useEffect(() => {
    fetchOrders();
    fetchBooks();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [orders, filters]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  // Helper function to check if an address is K L University
  const isKLUniversityAddress = (address) => {
    if (!address) return false;
    const addressLower = address.toLowerCase();
    return addressLower.includes('k l university') || 
           addressLower.includes('klu') ||  
           addressLower.includes('k.l university') ||
           addressLower.includes('kl university') ||
           addressLower.includes('kl') ||
           addressLower.includes('kluniversity') ||
           addressLower.includes('klef');
  };

  const applyFilters = () => {
    let updatedOrders = [...orders];

    // Local calendar-day bounds; end date is inclusive (whole day counts,
    // not just midnight at its start).
    const dayBound = (value, endOfDay) => {
      const [y, m, d] = value.split('-').map(Number);
      return endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d);
    };
    if (filters.startDate) {
      const start = dayBound(filters.startDate, false);
      updatedOrders = updatedOrders.filter(order => new Date(order.created_at) >= start);
    }
    if (filters.endDate) {
      const end = dayBound(filters.endDate, true);
      updatedOrders = updatedOrders.filter(order => new Date(order.created_at) <= end);
    }
    if (filters.paymentMethod) {
      updatedOrders = updatedOrders.filter(order => order.payment_method === filters.paymentMethod);
    }
    // Cancelled orders live in Admin > Cancelled Orders (Navnit,
    // 2027-01-01) — never in this main list, whatever the filters.
    updatedOrders = updatedOrders.filter(
      order => !['cancelled', 'canceled'].includes(String(order.status || '').toLowerCase())
    );
    if (filters.status) {
      updatedOrders = updatedOrders.filter(order => order.status === filters.status);
    } else {
      // Default: exclude delivered orders if no specific status filter is applied
      updatedOrders = updatedOrders.filter(order => order.status !== 'delivered');
    }
    if (filters.product) {
      updatedOrders = updatedOrders.filter(order => 
        order.order_items.some(item => item.product?.name?.toLowerCase().includes(filters.product.toLowerCase()))
      );
    }
    // Address type filter
    if (filters.addressType) {
      updatedOrders = updatedOrders.filter(order => {
        const isKLAddress = isKLUniversityAddress(order.address);
        if (filters.addressType === 'klu') {
          return isKLAddress;
        } else if (filters.addressType === 'other') {
          return !isKLAddress;
        }
        return true;
      });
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
      addressType: '',
    });
  };

  const fetchOrders = async () => {
    setLoading(true);
    setError('');
    const { data, error } = await supabase
      .from('orders')
      .select(`*, 
        order_items(*, product:product_id(*)),
        delivered_by_user:delivered_by (name, email)
      `)
      .order('created_at', { ascending: false });
    if (error) setError('Failed to fetch orders');
    // Attach customer name/phone/email (admin only) so an order whose
    // address could not be captured can still be followed up by phone.
    let withCustomer = data || [];
    const userIds = [...new Set(withCustomer.map((o) => o.user_id).filter(Boolean))];
    if (userIds.length) {
      let { data: customers } = await supabase
        .from('users').select('id, name, email, phone').in('id', userIds);
      if (!customers) {
        // users.phone may not exist live — name/email still help.
        ({ data: customers } = await supabase
          .from('users').select('id, name, email').in('id', userIds));
      }
      if (customers) {
        const byId = new Map(customers.map((c) => [String(c.id), c]));
        withCustomer = withCustomer.map((o) => ({
          ...o, customer: byId.get(String(o.user_id)) || null,
        }));
      }
    }
    setOrders(withCustomer);
    setLoading(false);
  };

  const updateOrder = async (orderId, updates) => {
    await supabase.from('orders').update(updates).eq('id', orderId);
    fetchOrders();
  };

  const deleteOrder = async (orderId) => {
    const isConfirmed = window.confirm(
      `Are you sure you want to delete Order #${orderId}? This action cannot be undone and will remove the order from both admin dashboard and user history.`
    );

    if (!isConfirmed) return;

    try {
      setDeletingOrderId(orderId);
      setError('');

      const { data: deletedOrder, error: orderError } = await supabase
        .from('orders')
        .delete()
        .eq('id', orderId)
        .select();

      if (orderError) {
        const { error: itemsError } = await supabase
          .from('order_items')
          .delete()
          .eq('order_id', orderId);

        if (itemsError) throw new Error(`Failed to delete order items: ${itemsError.message}`);

        const { error: finalOrderError } = await supabase
          .from('orders')
          .delete()
          .eq('id', orderId);

        if (finalOrderError) throw new Error(`Failed to delete order: ${finalOrderError.message}`);
      }

      await fetchOrders();
      alert(`Order #${orderId} has been successfully deleted.`);
    } catch (error) {
      console.error('Error deleting order:', error);
      setError(`Failed to delete order: ${error.message}`);
      alert(`Error deleting order: ${error.message}`);
    } finally {
      setDeletingOrderId(null);
    }
  };

  const fetchBooks = async () => {
    setBookLoading(true);
    setBookError('');
    const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
    if (error) setBookError('Failed to fetch books');
    setBooks(data || []);
    setBookLoading(false);
  };

  const handleAddBook = async (e) => {
    e.preventDefault();
    setAddingBook(true);
    setBookError('');
    if (!newBook.name || !newBook.code || !newBook.price || !newBook.pages) {
      setBookError('Please fill all required fields.');
      setAddingBook(false);
      return;
    }
    const { data, error } = await supabase.from('products').insert([
      {
        name: newBook.name,
        code: newBook.code,
        price: Number(newBook.price),
        pages: Number(newBook.pages),
        image: newBook.image || null,
      }
    ]);
    if (error) {
      setBookError('Failed to add book: ' + error.message);
    } else {
      setShowAddBook(false);
      setNewBook({ name: '', code: '', price: '', pages: '', image: '' });
      fetchBooks();
    }
    setAddingBook(false);
  };

  const handleDeleteBook = async (bookId) => {
    if (!window.confirm('Are you sure you want to delete this book?')) return;
    setDeletingBookId(bookId);
    setBookError('');
    const { error } = await supabase.from('products').delete().eq('id', bookId);
    if (error) {
      setBookError('Failed to delete book: ' + error.message);
    } else {
      fetchBooks();
    }
    setDeletingBookId(null);
  };

  const handleViewDetails = (orderId) => {
    navigate(`/viewdetails/${orderId}`);
  };

  const getStatusBadgeClass = (status) => {
    if (status === 'placed') return `${styles.statusBadge} ${styles.placed}`;
    if (status === 'printed') return `${styles.statusBadge} ${styles.printed}`;
    if (status === 'out-for-delivery') return `${styles.statusBadge} ${styles.outForDelivery}`;
    if (status === 'delivered') return `${styles.statusBadge} ${styles.delivered}`;
    return styles.statusBadge;
  };

  const getPaymentStatusText = (order) => {
    if (order.payment_method === 'cod') {
      return `Cash on Delivery - Pay ₹${order.total ? order.total.toFixed(2) : '0.00'}`;
    } else if (order.payment_method === 'online') {
      return 'Online Payment - Paid';
    } else {
      return `Cash on Delivery - Pay ₹${order.total ? order.total.toFixed(2) : '0.00'}`;
    }
  };

  const getPaymentStatusColor = (order) => {
    if (order.payment_method === 'cod') return '#f59e0b';
    if (order.payment_method === 'online') return '#10b981';
    return '#6b7280';
  };

  // Historical price charged, stored on the order item at order time.
  // Only legacy items without a stored price fall back to today's rate.
  const calculateItemPrice = (item) => {
    const stored = Number(item?.price);
    if (item?.price !== null && item?.price !== undefined && item?.price !== '' && Number.isFinite(stored))
      return stored.toFixed(2);
    return labBookPrice(item.product, item.page_type, labSettings).toFixed(2);
  };

  const totalBooksCount = filteredOrders.reduce(
    (sum, order) => sum + ((order.order_items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0)),
    0
  );

  // Revenue cards: date/payment/product/address filters apply, but the
  // status filter does not (the list hides delivered by default, which
  // would hide collected COD). Cancelled orders never count.
  const revenueOrders = orders.filter((order) => {
    if (String(order.status || '').toLowerCase() === 'cancelled') return false;
    const created = new Date(order.created_at);
    if (filters.startDate) {
      const [y, m, d] = filters.startDate.split('-').map(Number);
      if (created < new Date(y, m - 1, d)) return false;
    }
    if (filters.endDate) {
      const [y, m, d] = filters.endDate.split('-').map(Number);
      if (created > new Date(y, m - 1, d, 23, 59, 59, 999)) return false;
    }
    if (filters.paymentMethod && order.payment_method !== filters.paymentMethod) return false;
    if (filters.product && !(order.order_items || []).some(item =>
      item.product?.name?.toLowerCase().includes(filters.product.toLowerCase()))) return false;
    if (filters.addressType) {
      const isKL = isKLUniversityAddress(order.address);
      if (filters.addressType === 'klu' && !isKL) return false;
      if (filters.addressType === 'other' && isKL) return false;
    }
    return true;
  });
  const isCod = (order) => String(order.payment_method || 'cod').toLowerCase() === 'cod';
  // Collected = online payments + COD orders already delivered (cash taken).
  const collectedRevenue = revenueOrders
    .filter(order => !isCod(order) || order.status === 'delivered')
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0)
    .toFixed(2);
  // COD pending = cash still to collect on undelivered COD orders.
  const codPendingRevenue = revenueOrders
    .filter(order => isCod(order) && order.status !== 'delivered')
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0)
    .toFixed(2);

  if (loading) {
    return (
      <div className="admin-main-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="loading-spinner" style={{ borderColor: '#ea580c', borderTopColor: 'transparent', width: '48px', height: '48px' }}></div>
          <p style={{ marginTop: '16px', color: '#64748b', fontWeight: 600 }}>Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-main-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '16px', padding: '32px', maxWidth: '420px', textAlign: 'center' }}>
          <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 12px auto' }} />
          <h3 style={{ color: '#991b1b', fontSize: '1.2rem', fontWeight: 800 }}>Dashboard Load Error</h3>
          <p style={{ color: '#7f1d1d', marginTop: '6px', fontSize: '0.9rem' }}>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        {/* Header Hero Banner */}
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.headerTop}>
              <div className={styles.titleGroup}>
                <div className={styles.titleIconBox}>
                  <Package size={26} />
                </div>
                <div>
                  <h1 className={styles.title}>Admin Control Dashboard</h1>
                  <p className={styles.subtitle}>Real-time order fulfillment, status tracking & store controls</p>
                </div>
              </div>

              <Link to="/admin-dashboard/product-manager" className={styles.pmNavBtn}>
                <BookOpen size={16} />
                <span>Product Manager</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            {/* Stat Cards Row */}
            <div className={styles.statGrid}>
              <div className={styles.statCard}>
                <div className={`${styles.statIcon} ${styles.indigo}`}>
                  <ShoppingCart size={20} />
                </div>
                <div>
                  <div className={styles.statValue}>{filteredOrders.length}</div>
                  <div className={styles.statLabel}>Active Orders</div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={`${styles.statIcon} ${styles.amber}`}>
                  <BookOpen size={20} />
                </div>
                <div>
                  <div className={styles.statValue}>{totalBooksCount}</div>
                  <div className={styles.statLabel}>Total Books</div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={`${styles.statIcon} ${styles.emerald}`}>
                  <IndianRupee size={20} />
                </div>
                <div>
                  <div className={styles.statValue}>₹{collectedRevenue}</div>
                  <div className={styles.statLabel}>Collected Revenue</div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>Online + COD delivered · cancelled excluded</div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={`${styles.statIcon} ${styles.amber}`}>
                  <IndianRupee size={20} />
                </div>
                <div>
                  <div className={styles.statValue}>₹{codPendingRevenue}</div>
                  <div className={styles.statLabel}>COD Pending</div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>Cash to collect · not yet delivered</div>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={`${styles.statIcon} ${styles.purple}`}>
                  <Sparkles size={20} />
                </div>
                <div>
                  <div className={styles.statValue}>{orders.filter(o => !['cancelled', 'canceled'].includes(String(o.status || '').toLowerCase())).length}</div>
                  <div className={styles.statLabel}>Total Catalog Orders</div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>Cancelled orders are in the Cancelled Orders section</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Order Intake Control Module */}
        <OrderControl />

        {/* Filter Section Card */}
        <div className={styles.filterContainer}>
          <div className={styles.filterHeader}>
            <div className={styles.filterHeaderTitle}>
              <Filter size={18} color="#ea580c" />
              <span>Filter & Search Orders</span>
            </div>
            {(filters.startDate || filters.endDate || filters.paymentMethod || filters.status || filters.product || filters.addressType) && (
              <button onClick={resetFilters} className={styles.resetButton}>
                <RotateCcw size={14} />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          <div className={styles.filterGrid}>
            <div className={styles.filterGroup}>
              <label htmlFor="ad-product">Search Product</label>
              <input 
                type="text" 
                id="ad-product" name="product" 
                placeholder="Subject name..." 
                value={filters.product} 
                onChange={handleFilterChange} 
                className={styles.filterInput} 
              />
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="ad-status">Status Filter</label>
              <select id="ad-status" name="status" value={filters.status} onChange={handleFilterChange} className={styles.filterSelect}>
                <option value="">All Statuses (Excl. Delivered & Cancelled)</option>
                {statusOptions.map(status => (
                  <option key={status} value={status}>{status.replace('-', ' ').toUpperCase()}</option>
                ))}
                <option value="delivered">DELIVERED</option>
              </select>
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="ad-payment">Payment Method</label>
              <select id="ad-payment" name="paymentMethod" value={filters.paymentMethod} onChange={handleFilterChange} className={styles.filterSelect}>
                <option value="">All Payment Methods</option>
                <option value="cod">Cash on Delivery (COD)</option>
                <option value="online">Online Payment</option>
              </select>
            </div>

            <div className={styles.filterGroup}>
              <label htmlFor="ad-address">Address Type</label>
              <select id="ad-address" name="addressType" value={filters.addressType} onChange={handleFilterChange} className={styles.filterSelect}>
                <option value="">All Delivery Locations</option>
                <option value="klu">KL University Campus</option>
                <option value="other">Outside Addresses</option>
              </select>
            </div>

            <div className={styles.filterGroup}>
              <label>Date Range</label>
              <div className={styles.dateInputs}>
                <input type="date" aria-label="Start date" name="startDate" value={filters.startDate} onChange={handleFilterChange} className={styles.filterInput} />
                <input type="date" aria-label="End date" name="endDate" value={filters.endDate} onChange={handleFilterChange} className={styles.filterInput} />
              </div>
            </div>
          </div>
        </div>

        {/* Orders Card List */}
        {filteredOrders.length > 0 ? (
          filteredOrders.map(order => (
            <div key={order.id} className={styles.orderCard}>
              {/* Order Header */}
              <div className={styles.orderHeader}>
                <div className={styles.orderMeta}>
                  <div className={styles.orderIdRow}>
                    <span className={styles.orderId}>Order #{order.id}</span>
                    <span className={getStatusBadgeClass(order.status)}>
                      {order.status}
                    </span>
                  </div>

                  <div className={styles.orderInfo}>
                    <span><Calendar size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> {new Date(order.created_at).toLocaleDateString()}</span>
                    <span><IndianRupee size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> ₹{order.total ? Number(order.total).toFixed(2) : '0.00'}</span>
                    <span><Clock size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: '4px' }} /> {order.delivery_time ? new Date(order.delivery_time).toLocaleString() : 'Delivery Pending'}</span>
                  </div>

                  {/* Payment Status Tag */}
                  <div style={{ 
                    marginTop: '4px',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: '700',
                    backgroundColor: getPaymentStatusColor(order) === '#f59e0b' ? '#fff7ed' : '#ecfdf5',
                    color: getPaymentStatusColor(order),
                    border: `1px solid ${getPaymentStatusColor(order) === '#f59e0b' ? '#ffedd5' : '#a7f3d0'}`,
                    display: 'inline-block',
                    width: 'fit-content'
                  }}>
                    {getPaymentStatusText(order)}
                  </div>
                </div>

                <button onClick={() => handleViewDetails(order.id)} className={styles.viewDetailsBtn}>
                  <Eye size={16} />
                  <span>View Details</span>
                </button>
              </div>

              {/* Delivery Agent Info */}
              {order.delivered_by_user && (
                <div style={{
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  padding: '10px 16px',
                  margin: '12px 1.5rem',
                  borderRadius: '10px',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  color: '#0369a1',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <Truck size={16} />
                  <span>Delivered By: <strong>{order.delivered_by_user.name}</strong> ({order.delivered_by_user.email})</span>
                </div>
              )}

              {/* Customer Delivery Address */}
              {order.address && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '14px',
                  margin: '12px 1.5rem',
                  position: 'relative'
                }}>
                  <div style={{
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: '#334155',
                    marginBottom: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <MapPin size={16} color="#ea580c" />
                    <span>Delivery Address</span>
                    {isKLUniversityAddress(order.address) && (
                      <span style={{
                        background: '#10b981',
                        color: '#ffffff',
                        fontSize: '0.72rem',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        fontWeight: 700
                      }}>
                        KL University
                      </span>
                    )}
                  </div>
                  <div style={{
                    fontSize: '0.88rem',
                    color: '#0f172a',
                    lineHeight: '1.5',
                    whiteSpace: 'pre-line',
                    fontFamily: 'monospace',
                    background: '#ffffff',
                    padding: '8px 12px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0'
                  }}>
                    {order.address}
                  </div>
                  {order.customer && (order.customer.name || order.customer.phone || order.customer.email) && (
                    <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '8px' }}>
                      Customer: {[order.customer.name, order.customer.phone, order.customer.email]
                        .filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>
              )}

              {/* Progress Bar Section */}
              <div className={styles.progressBarSection}>
                <OrderStatusProgressBar status={order.status} />
              </div>

              {/* Order Items Section */}
              <div className={styles.productList}>
                <div className={styles.productListTitle}>
                  <ShoppingCart size={18} color="#ea580c" />
                  <span>Order Items ({order.order_items ? order.order_items.length : 0})</span>
                </div>

                <div className={styles.productsGrid}>
                  {order.order_items && order.order_items.map((item) => (
                    <div key={item.id} className={styles.productCard}>
                      <img 
                        src={item.product?.images || item.product?.image} 
                        alt={item.product?.name}
                        className={styles.productImage}
                        loading="lazy" decoding="async"
                        onError={(e) => { e.target.style.display = 'none'; }}
                      />
                      <div className={styles.productDetails}>
                        <div className={styles.productName}>{item.product?.name}</div>
                        <div className={styles.productMeta}>
                          <span>Code: <strong>{item.product?.code}</strong></span>
                          <span>Base Price: <strong>₹{calculateItemPrice(item)}</strong></span>
                          <span>Pages: <strong>{item.product?.pages || 0}</strong></span>
                          <span>Print: <strong>{item.page_type === 'single' ? 'Single Side' : 'Double Side'}</strong></span>
                        </div>
                      </div>
                      <div className={styles.productQtyStack}>
                        <div className={styles.productQty}>Qty: {item.quantity}</div>
                        <div className={styles.productTotal}>₹{(Number(calculateItemPrice(item)) * item.quantity).toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Order Actions Control Bar */}
              <div className={styles.orderActions}>
                <div className={styles.actionGroup}>
                  <label>Update Status:</label>
                  <select
                    aria-label={`Update status for order ${order.id}`}
                    value={order.status}
                    onChange={e => updateOrder(order.id, { status: e.target.value })}
                    className={styles.statusSelect}
                  >
                    {statusOptions.map(opt => (
                      <option key={opt} value={opt}>{opt.replace('-', ' ').toUpperCase()}</option>
                    ))}
                    <option value="delivered">DELIVERED</option>
                  </select>

                  <label>Estimated Delivery:</label>
                  <input
                    aria-label={`Estimated delivery for order ${order.id}`}
                    type="datetime-local"
                    value={order.delivery_time ? new Date(order.delivery_time).toISOString().slice(0, 16) : ''}
                    onChange={e => updateOrder(order.id, { delivery_time: e.target.value })}
                    className={styles.deliveryInput}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button 
                    onClick={() => {
                      if (window.confirm(`Mark Order #${order.id} as Delivered?`)) {
                        updateOrder(order.id, { 
                          status: 'delivered',
                          delivered_at: new Date().toISOString() 
                        });
                      }
                    }}
                    className={styles.btnDelivered}
                  >
                    <CheckCircle2 size={16} /> 
                    <span>Mark Delivered</span>
                  </button>

                  <button 
                    onClick={() => deleteOrder(order.id)}
                    className={styles.btnDeleteOrder}
                    title="Delete Order Record"
                    aria-label="Delete Order Record"
                  >
                    <Trash2 size={16} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div style={{ textAlign: 'center', padding: '4rem 2rem', background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0' }}>
            <Package size={54} color="#cbd5e1" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a' }}>No Orders Found</h3>
            <p style={{ color: '#64748b', marginTop: '4px', fontSize: '0.9rem' }}>
              No orders match your current filter settings.
            </p>
            <button onClick={resetFilters} className={styles.resetButton} style={{ marginTop: '14px' }}>
              <RotateCcw size={14} />
              <span>Reset Filters</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;