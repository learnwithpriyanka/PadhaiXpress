import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { useLabPricing, labPrinterCost } from '../services/labPricing';

const PrinterPaymentManager = ({ semester }) => {
  const [payments, setPayments] = useState([]);
  const labSettings = useLabPricing();
  const [orders, setOrders] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPayment, setNewPayment] = useState({
    amount: '',
    semester: semester || 'odd', // Default to prop or 'odd'
    note: '',
    date: new Date().toISOString().split('T')[0],
    file: null
  });
  const [uploading, setUploading] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (semester) {
      setNewPayment(prev => ({ ...prev, semester }));
    }
  }, [semester]);

  const fetchData = async () => {
    // Fetch all processed/active orders to calculate total payout
    const { data: ordersData } = await supabase
      .from('orders')
      .select('id, status, created_at, order_items(id, product_id, quantity, page_type, binding_type, product:product_id(id, name, code, pages, image, sem))')
      .neq('status', 'cancelled')
      .order('created_at', { ascending: false });
    
    const rawOrders = ordersData || [];
    const productIds = [];
    rawOrders.forEach(order => {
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

    const enrichedOrders = rawOrders.map(order => ({
      ...order,
      order_items: (order.order_items || []).map(item => ({
        ...item,
        product: item.product || productsMap[item.product_id] || null
      }))
    }));

    setOrders(enrichedOrders);

    // Fetch payments
    const { data: paymentsData, error } = await supabase
      .from('printer_payments')
      .select('*')
      .order('payment_date', { ascending: false });

    if (!error) {
      setPayments(paymentsData || []);
    } else {
      console.warn("Could not fetch payments (table might not exist yet).", error);
    }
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

  const perBookPrinterCost = (pages, pageType) => labPrinterCost(pages, pageType, labSettings);

  const stats = useMemo(() => {
    const calculatePayout = (orderList) => {
      return orderList.reduce((total, order) => {
        let items = Array.isArray(order.order_items) ? order.order_items : [];
        let validItems = items.filter(it => it && (it.product_id || it.product || it.quantity || it.pages));

        if (validItems.length === 0) {
          const qty = Math.max(1, Number(order.quantity || order.book_count || order.total_books || order.item_count) || 1);
          const pages = Number(order.pages || order.total_pages || order.page_count) || 0;
          const pageType = order.page_type || order.print_type || 'double';
          return total + (perBookPrinterCost(pages, pageType) * qty);
        }

        const orderTotal = validItems.reduce((sum, item) => {
          const qty = Math.max(1, Number(item.quantity) || 1);
          const pages = Number(item.product?.pages || item.pages || item.page_count || 0);
          const cost = perBookPrinterCost(pages, item.page_type);
          return sum + (cost * qty);
        }, 0);
        return total + orderTotal;
      }, 0);
    };

    const normalizeStatus = (status) => {
      const raw = String(status || '').trim().toLowerCase();
      if (raw === 'out for delivery' || raw === 'out-for-delivery') return 'out-for-delivery';
      if (raw === 'delivered') return 'delivered';
      if (raw === 'printed' || raw === 'print' || raw === 'printing' || raw === 'in print') return 'printed';
      if (raw === 'placed') return 'placed';
      return raw;
    };

    const isProcessedStatus = (order) => {
      const status = normalizeStatus(order.status);
      return status === 'printed' || status === 'out-for-delivery' || status === 'delivered';
    };

    // Helper to check if an order belongs to Odd Semester
    const isOddSemOrder = (order) => {
      const items = order.order_items || [];
      const hasOddProduct = items.some(item => isOddSem(item.product?.sem));
      if (hasOddProduct) return true;

      const hasEvenProduct = items.some(item => isEvenSem(item.product?.sem));
      if (hasEvenProduct) return false;

      const d = new Date(order.created_at);
      const month = d.getMonth();
      return month >= 5 && month <= 10; // Jun-Nov
    };

    // Helper to check if an order belongs to Even Semester
    const isEvenSemOrder = (order) => {
      const items = order.order_items || [];
      const hasEvenProduct = items.some(item => isEvenSem(item.product?.sem));
      if (hasEvenProduct) return true;

      const hasOddProduct = items.some(item => isOddSem(item.product?.sem));
      if (hasOddProduct) return false;

      const d = new Date(order.created_at);
      const month = d.getMonth();
      return month === 11 || month <= 4; // Dec-May
    };

    const oddOrders = orders.filter(order => isProcessedStatus(order) && isOddSemOrder(order));
    const evenOrders = orders.filter(order => isProcessedStatus(order) && isEvenSemOrder(order));

    const totalOddPayout = calculatePayout(oddOrders);
    const totalEvenPayout = calculatePayout(evenOrders);

    const paidOdd = payments.filter(p => p.semester === 'odd').reduce((sum, p) => sum + Number(p.amount), 0);
    const paidEven = payments.filter(p => p.semester === 'even').reduce((sum, p) => sum + Number(p.amount), 0);

    return {
      odd: {
        total: totalOddPayout,
        paid: paidOdd,
        remaining: totalOddPayout - paidOdd
      },
      even: {
        total: totalEvenPayout,
        paid: paidEven,
        remaining: totalEvenPayout - paidEven
      }
    };
  }, [orders, payments, labSettings]);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setNewPayment({ ...newPayment, file: e.target.files[0] });
    }
  };

  const uploadProof = async (file) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `payment-proofs/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('payment-proofs') // Ensure this bucket exists
      .upload(filePath, file);

    if (uploadError) {
      // Try creating bucket if it doesn't exist (though usually requires admin API or dashboard)
      // Or just fail gracefully
      console.error('Upload failed:', uploadError);
      throw new Error('Failed to upload screenshot: ' + uploadError.message);
    }

    const { data } = supabase.storage.from('payment-proofs').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const amount = Number(newPayment.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError('Amount ₹0 se zyada likho.');
      return;
    }
    if (!newPayment.date) { setPaymentError('Payment date chuno.'); return; }
    setPaymentError('');

    setUploading(true);
    let proofUrl = null;

    try {
      if (newPayment.file) {
        proofUrl = await uploadProof(newPayment.file);
      }

      const paymentData = {
        amount,
        semester: newPayment.semester,
        note: newPayment.note,
        payment_date: newPayment.date,
        proof_url: proofUrl,
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabase
        .from('printer_payments')
        .insert([paymentData])
        .select();

      if (error) {
        throw error;
      }

      if (data) {
        setPayments([data[0], ...payments]);
        setShowAddModal(false);
        setNewPayment({ 
          amount: '', 
          semester: semester || 'odd', 
          note: '', 
          date: new Date().toISOString().split('T')[0],
          file: null 
        });
        alert('Payment recorded successfully!');
      }
    } catch (error) {
      console.error('Error saving payment:', error);
      alert('Failed to save payment. Please ensure the "printer_payments" table exists and you have permission. Error: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const styles = {
    container: {
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      backgroundColor: 'white',
      borderRadius: '12px',
      padding: '24px',
      marginBottom: '30px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
    },
    header: {
      fontSize: '1.5rem',
      fontWeight: '700',
      color: '#1e293b',
      marginBottom: '20px',
      display: 'flex',
      flexWrap: 'wrap',
      gap: '12px',
      justifyContent: 'space-between',
      alignItems: 'center'
    },
    grid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
      gap: '20px'
    },
    card: {
      border: '1px solid #e2e8f0',
      borderRadius: '16px',
      padding: '16px',
      backgroundColor: '#fff7ed'
    },
    cardTitle: {
      fontSize: '1.1rem',
      fontWeight: '600',
      color: '#475569',
      marginBottom: '12px',
      borderBottom: '2px solid #e2e8f0',
      paddingBottom: '8px'
    },
    row: {
      display: 'flex',
      justifyContent: 'space-between',
      marginBottom: '8px',
      fontSize: '0.95rem'
    },
    label: { color: '#64748b' },
    value: { fontWeight: '600', color: '#1e293b' },
    totalRow: {
      display: 'flex',
      justifyContent: 'space-between',
      marginTop: '12px',
      paddingTop: '12px',
      borderTop: '1px solid #cbd5e1',
      fontWeight: '700',
      fontSize: '1.1rem',
      color: '#0f172a'
    },
    addButton: {
      backgroundColor: '#ea580c',
      color: 'white',
      border: 'none',
      minHeight: '44px',
      padding: '10px 18px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontWeight: '600',
      cursor: 'pointer',
      fontSize: '0.9rem'
    },
    modalOverlay: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000
    },
    modal: {
      backgroundColor: 'white',
      padding: '24px',
      borderRadius: '16px',
      width: 'min(400px, calc(100vw - 32px))',
      maxWidth: '400px',
      boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
      maxHeight: '90vh',
      overflowY: 'auto'
    },
    formGroup: { marginBottom: '16px' },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      minHeight: '44px',
      padding: '10px 12px',
      fontSize: '16px',
      fontFamily: 'inherit',
      borderRadius: '12px',
      border: '1px solid #cbd5e1',
      marginTop: '4px'
    },
    modalActions: {
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: '12px',
      marginTop: '24px'
    },
    cancelBtn: {
      minHeight: '44px',
      padding: '10px 18px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '16px',
      border: '1px solid #cbd5e1',
      backgroundColor: 'white',
      cursor: 'pointer'
    },
    saveBtn: {
      minHeight: '44px',
      padding: '10px 18px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '16px',
      border: 'none',
      backgroundColor: '#ea580c',
      color: 'white',
      cursor: 'pointer'
    },
    proofLink: {
      fontSize: '0.85rem',
      color: '#ea580c',
      textDecoration: 'underline',
      marginLeft: '8px'
    }
  };

  // Only show the relevant semester card if a semester prop is provided
  const showOdd = !semester || semester === 'odd';
  const showEven = !semester || semester === 'even';

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span>💰 Payment Status {semester ? `(${semester.charAt(0).toUpperCase() + semester.slice(1)} Sem)` : ''}</span>
        <button style={styles.addButton} onClick={() => setShowAddModal(true)}>+ Record Payment</button>
      </div>

      <div style={styles.grid}>
        {/* Odd Semester Card */}
        {showOdd && (
          <div style={styles.card}>
            <div style={styles.cardTitle}>Odd Semester (Jun-Nov 2025)</div>
            <div style={styles.row}>
              <span style={styles.label}>Total Payout:</span>
              <span style={styles.value}>₹{stats.odd.total.toFixed(2)}</span>
            </div>
            <div style={styles.row}>
              <span style={styles.label}>Paid Amount:</span>
              <span style={{...styles.value, color: '#16a34a'}}>₹{stats.odd.paid.toFixed(2)}</span>
            </div>
            <div style={styles.totalRow}>
              <span>Remaining:</span>
              <span style={{color: stats.odd.remaining > 0 ? '#dc2626' : '#16a34a'}}>
                ₹{stats.odd.remaining.toFixed(2)}
              </span>
            </div>
          </div>
        )}

        {/* Even Semester Card */}
        {showEven && (
          <div style={styles.card}>
            <div style={styles.cardTitle}>Even Semester (Dec 25 - Mar 26)</div>
            <div style={styles.row}>
              <span style={styles.label}>Total Payout:</span>
              <span style={styles.value}>₹{stats.even.total.toFixed(2)}</span>
            </div>
            <div style={styles.row}>
              <span style={styles.label}>Paid Amount:</span>
              <span style={{...styles.value, color: '#16a34a'}}>₹{stats.even.paid.toFixed(2)}</span>
            </div>
            <div style={styles.totalRow}>
              <span>Remaining:</span>
              <span style={{color: stats.even.remaining > 0 ? '#dc2626' : '#16a34a'}}>
                ₹{stats.even.remaining.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Recent Payments List (Filtered by semester if prop exists) */}
      <div style={{marginTop: '24px'}}>
        <h4 style={{marginBottom: '12px', color: '#334155'}}>Recent Payments</h4>
        {payments.filter(p => !semester || p.semester === semester).length === 0 ? (
          <p style={{color: '#94a3b8', fontStyle: 'italic'}}>No payments recorded yet.</p>
        ) : (
          <div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            {payments.filter(p => !semester || p.semester === semester).map(payment => (
              <div key={payment.id} style={{padding: '12px', border: '1px solid #f1f5f9', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <div>
                  <div style={{fontWeight: '600', color: '#1e293b'}}>₹{Number(payment.amount).toFixed(2)}</div>
                  <div style={{fontSize: '0.85rem', color: '#64748b'}}>
                    {new Date(payment.payment_date).toLocaleDateString()} • {payment.semester} sem
                    {payment.note && ` • ${payment.note}`}
                  </div>
                </div>
                {payment.proof_url && (
                  <a href={payment.proof_url} target="_blank" rel="noopener noreferrer" style={styles.proofLink}>
                    View Proof
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Payment Modal */}
      {showAddModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modal}>
            <h3 style={{marginTop: 0, marginBottom: '20px'}}>Record New Payment</h3>
            <form onSubmit={handleAddPayment}>
              <div style={styles.formGroup}>
                <label style={styles.label} htmlFor="ppm-semester">Semester</label>
                <select 
                  style={styles.input} id="ppm-semester"
                  value={newPayment.semester}
                  onChange={e => setNewPayment({...newPayment, semester: e.target.value})}
                  disabled={!!semester} // Disable if semester is fixed via prop
                >
                  <option value="odd">Odd Semester</option>
                  <option value="even">Even Semester</option>
                </select>
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label} htmlFor="ppm-amount">Amount (₹)</label>
                <input 
                  type="number" 
                  step="0.01"
                  required
                  style={styles.input} id="ppm-amount"
                  min="0.01"
                  aria-invalid={!!paymentError}
                  value={newPayment.amount}
                  onChange={e => { setNewPayment({...newPayment, amount: e.target.value}); setPaymentError(''); }}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label} htmlFor="ppm-date">Date</label>
                <input 
                  type="date" 
                  required
                  style={styles.input} id="ppm-date"
                  value={newPayment.date}
                  onChange={e => setNewPayment({...newPayment, date: e.target.value})}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label} htmlFor="ppm-proof">Payment Screenshot</label>
                <input 
                  type="file" 
                  accept="image/*"
                  style={styles.input} id="ppm-proof"
                  onChange={handleFileChange}
                />
              </div>
              <div style={styles.formGroup}>
                <label style={styles.label} htmlFor="ppm-note">Note (Optional)</label>
                <input 
                  type="text" 
                  style={styles.input} id="ppm-note"
                  value={newPayment.note}
                  onChange={e => setNewPayment({...newPayment, note: e.target.value})}
                />
              </div>
              {paymentError && <p role="alert" style={{ color: '#dc2626', fontWeight: 600, fontSize: '0.88rem', margin: '0 0 12px' }}>{paymentError}</p>}
              <div style={styles.modalActions}>
                <button type="button" style={styles.cancelBtn} onClick={() => setShowAddModal(false)} disabled={uploading}>Cancel</button>
                <button type="submit" style={styles.saveBtn} disabled={uploading}>
                  {uploading ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrinterPaymentManager;