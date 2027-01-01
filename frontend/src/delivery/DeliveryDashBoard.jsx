import React, { useEffect, useState } from "react";
import CustomPrintOrdersPanel from '../components/CustomPrintOrdersPanel';
import { supabase } from "../supabaseClient";
import { Link } from "react-router-dom";

const DeliveryDashboard = () => {
  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [outOfDeliveryMarked, setOutOfDeliveryMarked] = useState({});
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [addressFilter, setAddressFilter] = useState("all"); // "all", "klu", "other"

  // Check if address is KL University related
  const isKLUAddress = (address) => {
    if (!address) return false;
    const addressLower = address.toLowerCase();
    return addressLower.includes('klu') || 
           addressLower.includes('k l university') || 
           addressLower.includes('k.l university') ||
           addressLower.includes('kl university') ||
           addressLower.includes('kluniversity') ||
           addressLower.includes('klef');
  };

  // Extract phone number from address
  const extractPhoneFromAddress = (address) => {
    if (!address) return '';
    const phoneRegex = /(\+91|91)?[\s-]?[789]\d{9}|\b\d{10}\b/g;
    const matches = address.match(phoneRegex);
    return matches ? matches.join(', ') : '';
  };

  const clearSearch = () => {
    setSearchTerm("");
  };

  const resetAllFilters = () => {
    setSearchTerm("");
    setAddressFilter("all");
  };

  // Filter orders based on search term and address filter
  useEffect(() => {
    let filtered = orders;

    // Apply address filter first
    if (addressFilter === "klu") {
      filtered = filtered.filter(order => isKLUAddress(order.address));
    } else if (addressFilter === "other") {
      filtered = filtered.filter(order => !isKLUAddress(order.address));
    }

    // Apply search term filter
    if (searchTerm.trim()) {
      filtered = filtered.filter((order) => {
        const customerName = order.users?.name?.toLowerCase() || '';
        const customerEmail = order.users?.email?.toLowerCase() || '';
        const address = order.address?.toLowerCase() || '';
        const phoneFromAddress = extractPhoneFromAddress(order.address).toLowerCase();
        const search = searchTerm.toLowerCase();
        
        return customerName.includes(search) || 
               customerEmail.includes(search) || 
               address.includes(search) ||
               phoneFromAddress.includes(search);
      });
    }

    setFilteredOrders(filtered);
  }, [orders, searchTerm, addressFilter]);

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      
      // Use a single query with proper joins
      const { data: orders, error } = await supabase
        .from("orders")
        .select(`
          id, status, address, user_id, created_at, total,payment_method,
          users!user_id (id, name, email),
          order_items (
            id, quantity, price, page_type, product_id
          )
        `)
        .in("status", ["printed", "out-for-delivery"]);

      if (error) {
        setError(error.message);
        console.error("Orders fetch error:", error);
        setLoading(false);
        return;
      }

      // Fetch products separately to handle the text-based product_id
      const productIds = [];
      (orders || []).forEach(order => {
        if (order.order_items && Array.isArray(order.order_items)) {
          order.order_items.forEach(item => {
            if (item.product_id && !productIds.includes(item.product_id)) {
              productIds.push(item.product_id);
            }
          });
        }
      });

      let products = {};
      if (productIds.length > 0) {
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select("id, name, code, pages, image")
          .in("id", productIds);
        
        if (productsError) {
          console.error("Products fetch error:", productsError);
        } else {
          productsData.forEach(product => {
            products[product.id] = product;
          });
        }
      }

      // Merge products with order items
      const ordersWithProducts = (orders || []).map(order => ({
        ...order,
        order_items: order.order_items ? order.order_items.map(item => ({
          ...item,
          product: products[item.product_id] || null
        })) : []
      }));

      console.log("Fetched orders with items:", ordersWithProducts);
      setOrders(ordersWithProducts);
      
      // Reset out-of-delivery state for new orders
      const initialMarked = {};
      ordersWithProducts.forEach(order => {
        initialMarked[order.id] = order.status === "out-for-delivery";
      });
      setOutOfDeliveryMarked(initialMarked);
      
      setLoading(false);
    };

    fetchOrders();

    // Set up real-time subscription for new orders
    const subscription = supabase
      .channel('delivery-orders')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'orders',
          filter: 'status=in.(printed,out-for-delivery)' // This correctly listens for printed orders
        }, 
        (payload) => {
          console.log('Order status changed:', payload);
          // Add a small delay to ensure database is updated
          setTimeout(() => {
            console.log('Refreshing orders after status change...');
            fetchOrders();
          }, 500);
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Add periodic refresh every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('Periodic refresh triggered...');
      const fetchOrders = async () => {
        const { data: orders, error } = await supabase
          .from("orders")
          .select(`
            id, status, address, user_id, created_at, total,payment_method,
            users!user_id (id, name, email),
            order_items (
              id, quantity, price, page_type, product_id
            )
          `)
          .in("status", ["printed", "out-for-delivery"]);

        if (error) {
          console.error("Periodic refresh orders error:", error);
          return;
        }

        // Fetch products separately to handle the text-based product_id
        const productIds = [];
        (orders || []).forEach(order => {
          if (order.order_items && Array.isArray(order.order_items)) {
            order.order_items.forEach(item => {
              if (item.product_id && !productIds.includes(item.product_id)) {
                productIds.push(item.product_id);
              }
            });
          }
        });

        let products = {};
        if (productIds.length > 0) {
          const { data: productsData, error: productsError } = await supabase
            .from("products")
            .select("id, name, code, pages, image")
            .in("id", productIds);
          
          if (productsError) {
            console.error("Products fetch error:", productsError);
          } else {
            productsData.forEach(product => {
              products[product.id] = product;
            });
          }
        }

        // Merge products with order items
        const ordersWithProducts = (orders || []).map(order => ({
          ...order,
          order_items: order.order_items ? order.order_items.map(item => ({
            ...item,
            product: products[item.product_id] || null
          })) : []
        }));

        console.log("Periodic refresh - Orders with items:", ordersWithProducts);
        setOrders(ordersWithProducts);
        
        const initialMarked = {};
        ordersWithProducts.forEach(order => {
          initialMarked[order.id] = order.status === "out-for-delivery";
        });
        setOutOfDeliveryMarked(initialMarked);
      };
      
      fetchOrders();
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, []);

  // Manual refresh function
  const handleRefresh = async () => {
    setLoading(true);
    
    const { data: orders, error } = await supabase
      .from("orders")
      .select(`
        id, status, address, user_id, created_at, total,payment_method,
        users!user_id (id, name, email),
        order_items (
          id, quantity, price, page_type, product_id
        )
      `)
      .in("status", ["printed", "out-for-delivery"]);

    if (error) {
      setError(error.message);
      console.error("Manual refresh orders error:", error);
      setLoading(false);
      return;
    }

    // Fetch products separately to handle the text-based product_id
    const productIds = [];
    (orders || []).forEach(order => {
      if (order.order_items && Array.isArray(order.order_items)) {
        order.order_items.forEach(item => {
          if (item.product_id && !productIds.includes(item.product_id)) {
            productIds.push(item.product_id);
          }
        });
      }
    });

    let products = {};
    if (productIds.length > 0) {
      const { data: productsData, error: productsError } = await supabase
        .from("products")
        .select("id, name, code, pages, image")
        .in("id", productIds);
      
      if (productsError) {
        console.error("Products fetch error:", productsError);
      } else {
        productsData.forEach(product => {
          products[product.id] = product;
        });
      }
    }

    // Merge products with order items
    const ordersWithProducts = (orders || []).map(order => ({
      ...order,
      order_items: order.order_items ? order.order_items.map(item => ({
        ...item,
        product: products[item.product_id] || null
      })) : []
    }));

    console.log("Manual refresh - Orders with items:", ordersWithProducts);
    setOrders(ordersWithProducts);
    
    const initialMarked = {};
    ordersWithProducts.forEach(order => {
      initialMarked[order.id] = order.status === "out-for-delivery";
    });
    setOutOfDeliveryMarked(initialMarked);
    
    setLoading(false);
  };

  const markAsDelivered = async (orderId) => {
    const user = (await supabase.auth.getUser()).data.user;
    const { error } = await supabase
      .from("orders")
      .update({ status: "delivered", delivered_by: user.id })
      .eq("id", orderId);
    if (error) {
      alert("Failed to update order: " + error.message);
    } else {
      setOrders((prev) => prev.filter((order) => order.id !== orderId));
      setIsModalOpen(false);
      setSelectedOrder(null);
    }
  };

  const handleMarkOutOfDelivery = async (orderId) => {
    const { error } = await supabase
      .from("orders")
      .update({ status: "out-for-delivery" })
      .eq("id", orderId);
    
    if (error) {
      alert("Failed to update order: " + error.message);
    } else {
      setOutOfDeliveryMarked(prev => ({ ...prev, [orderId]: true }));
      
      // Refresh orders with the same improved query structure
      const { data: orders, error: refreshError } = await supabase
        .from("orders")
        .select(`
          id, status, address, user_id, created_at, total,payment_method,
          users!user_id (id, name, email),
          order_items (
            id, quantity, price, page_type, product_id
          )
        `)
        .in("status", ["printed", "out-for-delivery"]);

      if (refreshError) {
        console.error("Orders refresh error:", refreshError);
        return;
      }

      // Fetch products separately to handle the text-based product_id
      const productIds = [];
      (orders || []).forEach(order => {
        if (order.order_items && Array.isArray(order.order_items)) {
          order.order_items.forEach(item => {
            if (item.product_id && !productIds.includes(item.product_id)) {
              productIds.push(item.product_id);
            }
          });
        }
      });

      let products = {};
      if (productIds.length > 0) {
        const { data: productsData, error: productsError } = await supabase
          .from("products")
          .select("id, name, code, pages, image")
          .in("id", productIds);
        
        if (productsError) {
          console.error("Products fetch error:", productsError);
        } else {
          productsData.forEach(product => {
            products[product.id] = product;
          });
        }
      }

      // Merge products with order items
      const ordersWithProducts = (orders || []).map(order => ({
        ...order,
        order_items: order.order_items ? order.order_items.map(item => ({
          ...item,
          product: products[item.product_id] || null
        })) : []
      }));

      setOrders(ordersWithProducts);
      
      // Update selected order if modal is open
      if (selectedOrder && selectedOrder.id === orderId) {
        const updatedOrder = ordersWithProducts.find(o => o.id === orderId);
        setSelectedOrder(updatedOrder);
      }
    }
  };

  const markPrinted = async (orderId) => {
    const { error } = await supabase
      .from('orders')
      .update({ status: 'printed' })
      .eq('id', orderId);
      
    if (error) {
      console.error('Error marking order as printed:', error);
      alert('Failed to mark order as printed: ' + error.message);
    } else {
      console.log(`Order ${orderId} marked as printed`);
      // Refresh the orders list
      handleRefresh();
    }
  };

  // Historical price charged for this item, stored on the order item at
  // order time. Never recompute with a formula — rates may have changed.
  const calculateItemPrice = (item) => {
    const stored = Number(item?.price);
    return Number.isFinite(stored) && item?.price !== null && item?.price !== '' ? stored : null;
  };

  const openModal = (order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedOrder(null);
  };

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isModalOpen]);

  const styles = {
    container: {
      maxWidth: '1400px',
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
      fontSize: 'clamp(1.6rem, 6vw, 2.5rem)',
      margin: 0,
      fontWeight: '700',
      background: 'linear-gradient(135deg, #f97316 0%, #c2410c 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text'
    },
    searchContainer: {
      backgroundColor: '#ffffff',
      borderRadius: '12px',
      padding: '20px',
      marginBottom: '24px',
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
      border: '1px solid #e2e8f0'
    },
    filterButtonsContainer: {
      display: 'flex',
      gap: '12px',
      marginBottom: '16px',
      justifyContent: 'center',
      flexWrap: 'wrap'
    },
    filterButton: {
      minHeight: '44px',
      padding: '10px 16px',
      border: '2px solid #e2e8f0',
      borderRadius: '12px',
      fontFamily: 'inherit',
      backgroundColor: '#ffffff',
      color: '#64748b',
      cursor: 'pointer',
      fontWeight: '500',
      fontSize: '0.9rem',
      transition: 'all 0.2s ease'
    },
    filterButtonActive: {
      minHeight: '44px',
      padding: '10px 16px',
      border: '2px solid #ea580c',
      borderRadius: '12px',
      fontFamily: 'inherit',
      backgroundColor: '#ea580c',
      color: '#ffffff',
      cursor: 'pointer',
      fontWeight: '600',
      fontSize: '0.9rem',
      transition: 'all 0.2s ease',
      boxShadow: '0 2px 4px rgba(234, 88, 12, 0.3)'
    },
    resetFiltersButton: {
      minHeight: '44px',
      padding: '10px 16px',
      border: '2px solid #ef4444',
      borderRadius: '12px',
      fontFamily: 'inherit',
      backgroundColor: '#ffffff',
      color: '#ef4444',
      cursor: 'pointer',
      fontWeight: '500',
      fontSize: '0.9rem',
      transition: 'all 0.2s ease'
    },
    searchInputContainer: {
      position: 'relative',
      maxWidth: '500px',
      margin: '0 auto'
    },
    searchInput: {
      width: '100%',
      minHeight: '48px',
      boxSizing: 'border-box',
      padding: '12px 96px 12px 16px',
      fontSize: '16px',
      border: '2px solid #e2e8f0',
      borderRadius: '12px',
      transition: 'border-color 0.2s ease',
      fontFamily: 'inherit'
    },
    searchIcon: {
      position: 'absolute',
      right: '12px',
      top: '50%',
      transform: 'translateY(-50%)',
      color: '#64748b',
      fontSize: '1.2rem',
      pointerEvents: 'none'
    },
    clearButton: {
      position: 'absolute',
      right: '36px',
      width: '44px',
      height: '44px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      color: '#64748b',
      fontSize: '1.2rem',
      cursor: 'pointer',
      padding: '4px',
      borderRadius: '4px',
      transition: 'color 0.2s ease'
    },
    searchResultsInfo: {
      textAlign: 'center',
      marginTop: '12px',
      color: '#64748b',
      fontSize: '0.95rem'
    },
    loadingContainer: {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '300px',
      fontSize: '1.2rem',
      color: '#64748b'
    },
    spinner: {
      width: '40px',
      height: '40px',
      border: '4px solid #e2e8f0',
      borderTop: '4px solid #f97316',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite',
      marginRight: '15px'
    },
    errorContainer: {
      backgroundColor: '#fee2e2',
      border: '1px solid #fecaca',
      borderRadius: '12px',
      padding: '16px',
      color: '#dc2626',
      textAlign: 'center',
      fontSize: '1.1rem'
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
    // Small card styles for dashboard
    ordersGrid: {
      display: 'grid',
      gap: '16px',
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))'
    },
    smallCard: {
      backgroundColor: '#ffffff',
      borderRadius: '10px',
      boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
      padding: '16px',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      border: '1px solid #e2e8f0',
      position: 'relative'
    },
    smallCardHover: {
      transform: 'translateY(-2px)',
      boxShadow: '0 8px 25px rgba(0, 0, 0, 0.15)'
    },
    smallCardHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '12px'
    },
    smallOrderId: {
      fontSize: '1rem',
      fontWeight: '600',
      color: '#1e293b'
    },
    smallStatusBadge: {
      backgroundColor: '#fef3c7',
      color: '#d97706',
      padding: '2px 8px',
      borderRadius: '12px',
      fontSize: '0.7rem',
      fontWeight: '500',
      textTransform: 'uppercase'
    },
    smallInfo: {
      fontSize: '0.85rem',
      color: '#64748b',
      marginBottom: '6px',
      display: 'flex',
      alignItems: 'center',
      gap: '6px'
    },
    smallInfoValue: {
      color: '#1e293b',
      fontWeight: '500'
    },
    clickHint: {
      fontSize: '0.7rem',
      color: '#94a3b8',
      fontStyle: 'italic',
      textAlign: 'center',
      marginTop: '8px'
    },
    // Modal styles
    modalOverlay: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000,
      padding: '20px'
    },
    modalContent: {
      backgroundColor: '#ffffff',
      borderRadius: '16px',
      padding: '24px',
      maxWidth: '600px',
      width: '100%',
      maxHeight: '80vh',
      overflowY: 'auto',
      position: 'relative'
    },
    modalHeader: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: '20px',
      paddingBottom: '12px',
      borderBottom: '2px solid #f1f5f9'
    },
    modalTitle: {
      fontSize: '1.5rem',
      fontWeight: '700',
      color: '#1e293b'
    },
    closeButton: {
      backgroundColor: 'transparent',
      border: 'none',
      fontSize: '1.5rem',
      cursor: 'pointer',
      color: '#64748b',
      width: '44px',
      height: '44px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '4px',
      borderRadius: '12px',
      transition: 'color 0.2s'
    },
    infoSection: {
      marginBottom: '16px'
    },
    infoLabel: {
      fontSize: '0.9rem',
      fontWeight: '600',
      color: '#475569',
      marginBottom: '4px',
      display: 'block'
    },
    infoValue: {
      fontSize: '1rem',
      color: '#1e293b',
      lineHeight: '1.4'
    },
    customerInfo: {
      backgroundColor: '#f8fafc',
      padding: '12px',
      borderRadius: '12px',
      border: '1px solid #e2e8f0'
    },
    addressInfo: {
      backgroundColor: '#fff7ed',
      padding: '12px',
      borderRadius: '12px',
      border: '1px solid #fed7aa'
    },
    itemsList: {
      backgroundColor: '#fefefe',
      borderRadius: '12px',
      padding: '12px',
      border: '1px solid #e2e8f0'
    },
    itemsUl: {
      listStyle: 'none',
      padding: '0',
      margin: '8px 0 0 0'
    },
    itemsLi: {
      padding: '12px 0',
      borderBottom: '1px solid #f1f5f9',
      fontSize: '0.95rem',
      color: '#475569',
      marginBottom: '6px'
    },
    itemContainer: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: '12px'
    },
    itemImage: {
      width: '50px',
      height: '50px',
      objectFit: 'cover',
      borderRadius: '6px',
      border: '1px solid #e2e8f0',
      flexShrink: 0
    },
    itemDetails: {
      flex: 1,
      lineHeight: '1.4'
    },
    itemName: {
      fontWeight: '600',
      color: '#1e293b',
      fontSize: '1rem'
    },
    itemCode: {
      color: '#64748b',
      fontSize: '0.9rem'
    },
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
    errorText: {
      color: '#dc2626',
      fontWeight: '500',
      fontSize: '0.9rem'
    },
    modalButtonsContainer: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: '12px',
      marginTop: '20px'
    },
    deliverButton: {
      backgroundColor: '#10b981',
      color: 'white',
      border: 'none',
      minHeight: '48px',
      padding: '12px 24px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      flex: '1 1 200px',
      textTransform: 'uppercase',
      letterSpacing: '0.5px'
    },
    markOutBtn: {
      backgroundColor: '#ea580c',
      color: 'white',
      border: 'none',
      minHeight: '48px',
      padding: '12px 24px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'background 0.2s',
      flex: '1 1 200px',
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    },
    markOutBtnMarked: {
      backgroundColor: '#22c55e',
      color: 'white',
      border: 'none',
      minHeight: '48px',
      padding: '12px 24px',
      borderRadius: '12px',
      fontFamily: 'inherit',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'background 0.2s',
      flex: '1 1 200px',
      letterSpacing: '0.5px',
      textTransform: 'uppercase'
    }
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loadingContainer} role="status" aria-live="polite">
          <div style={styles.spinner}></div>
          Loading orders...
        </div>
        <style jsx>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.container}>
        <div style={styles.errorContainer}>
          <strong>Error:</strong> {error}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container} className="delivery-dashboard">
      <style>{`.delivery-dashboard button:focus-visible,.delivery-dashboard input:focus-visible,.delivery-dashboard [role="button"]:focus-visible{outline:3px solid rgba(234,88,12,.55);outline-offset:2px}`}</style>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px'}}>
        <h2 style={styles.header}>🚚 Delivery Dashboard</h2>
        <button 
          onClick={handleRefresh}
          disabled={loading}
          style={{
            backgroundColor: '#ea580c',
            color: 'white',
            border: 'none',
            minHeight: '44px',
            padding: '10px 20px',
            borderRadius: '12px',
            fontFamily: 'inherit',
            fontSize: '1rem',
            fontWeight: '600',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.6 : 1,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}
        >
          🔄 {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* Search Section */}
      <div style={styles.searchContainer}>
        {/* Filter Buttons */}
        <div style={styles.filterButtonsContainer}>
          <button
            style={addressFilter === "all" ? styles.filterButtonActive : styles.filterButton}
            onClick={() => setAddressFilter("all")}
            onMouseEnter={(e) => {
              if (addressFilter !== "all") {
                e.target.style.borderColor = '#cbd5e1';
                e.target.style.backgroundColor = '#f8fafc';
              }
            }}
            onMouseLeave={(e) => {
              if (addressFilter !== "all") {
                e.target.style.borderColor = '#e2e8f0';
                e.target.style.backgroundColor = '#ffffff';
              }
            }}
          >
            🏢 All Orders ({orders.length})
          </button>
          
          <button
            style={addressFilter === "klu" ? styles.filterButtonActive : styles.filterButton}
            onClick={() => setAddressFilter("klu")}
            onMouseEnter={(e) => {
              if (addressFilter !== "klu") {
                e.target.style.borderColor = '#cbd5e1';
                e.target.style.backgroundColor = '#f8fafc';
              }
            }}
            onMouseLeave={(e) => {
              if (addressFilter !== "klu") {
                e.target.style.borderColor = '#e2e8f0';
                e.target.style.backgroundColor = '#ffffff';
              }
            }}
          >
            🎓 KL University ({orders.filter(order => isKLUAddress(order.address)).length})
          </button>
          
          <button
            style={addressFilter === "other" ? styles.filterButtonActive : styles.filterButton}
            onClick={() => setAddressFilter("other")}
            onMouseEnter={(e) => {
              if (addressFilter !== "other") {
                e.target.style.borderColor = '#cbd5e1';
                e.target.style.backgroundColor = '#f8fafc';
              }
            }}
            onMouseLeave={(e) => {
              if (addressFilter !== "other") {
                e.target.style.borderColor = '#e2e8f0';
                e.target.style.backgroundColor = '#ffffff';
              }
            }}
          >
            🏠 Other Addresses ({orders.filter(order => !isKLUAddress(order.address)).length})
          </button>
        </div>

        <div style={styles.searchInputContainer}>
          <input
            type="text"
            aria-label="Search orders by customer name, email, phone number, or address"
            placeholder="Search by customer name, email, phone number, or address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              ...styles.searchInput,
              borderColor: searchTerm ? '#ea580c' : '#e2e8f0'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = '#ea580c';
              e.target.style.boxShadow = '0 0 0 3px rgba(234, 88, 12, 0.25)';
            }}
            onBlur={(e) => {
              if (!searchTerm) {
                e.target.style.borderColor = '#e2e8f0';
              }
              e.target.style.boxShadow = 'none';
            }}
          />
          {searchTerm && (
            <button
              onClick={clearSearch}
              style={styles.clearButton}
              onMouseEnter={(e) => {
                e.target.style.color = '#ef4444';
                e.target.style.backgroundColor = '#fef2f2';
              }}
              onMouseLeave={(e) => {
                e.target.style.color = '#64748b';
                e.target.style.backgroundColor = 'transparent';
              }}
              title="Clear search"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}
          <span style={styles.searchIcon}>🔍</span>
        </div>
        
        {searchTerm && (
          <div style={styles.searchResultsInfo}>
            {filteredOrders.length === 0 
              ? `No orders found for "${searchTerm}"`
              : `Found ${filteredOrders.length} order${filteredOrders.length !== 1 ? 's' : ''} matching "${searchTerm}"`
            }
          </div>
        )}

        {(searchTerm || addressFilter !== "all") && (
          <div style={{
            ...styles.searchResultsInfo,
            marginTop: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}>
            <span>
              Showing {filteredOrders.length} of {orders.length} total orders
              {addressFilter === "klu" && " (KL University only)"}
              {addressFilter === "other" && " (Other addresses only)"}
            </span>
            <button
              onClick={resetAllFilters}
              style={{
                background: 'none',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                minHeight: '44px',
                padding: '10px 14px',
                fontFamily: 'inherit',
                fontSize: '0.85rem',
                color: '#64748b',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = '#f1f5f9';
                e.target.style.borderColor = '#cbd5e1';
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = 'transparent';
                e.target.style.borderColor = '#e2e8f0';
              }}
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <button 
          onClick={() => document.getElementById('custom-workbook-orders')?.scrollIntoView({behavior:'smooth'})}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            minHeight: '44px',
            padding: '10px 16px',
            backgroundColor: '#ea580c',
            color: 'white',
            border: 'none',
            borderRadius: '12px',
            fontFamily: 'inherit',
            fontWeight: '600',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            transition: 'all 0.3s ease',
            cursor: 'pointer'
          }}
        >
          Custom Workbook Orders (neeche)
        </button>
      </div>

      {/* Two panels by design: Custom and Capstone stay separate sections (user instruction) — do not merge. */}
      <div id="custom-workbook-orders"><CustomPrintOrdersPanel key="delivery-custom_print" mode="delivery" defaultKind="custom_print" /></div>
      <div id="capstone-diary-orders"><CustomPrintOrdersPanel key="delivery-capstone_diary" mode="delivery" defaultKind="capstone_diary" /></div>
      {filteredOrders.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={{fontSize: '4rem', marginBottom: '16px'}}>
            {searchTerm ? '🔍' : addressFilter === "klu" ? '🎓' : addressFilter === "other" ? '🏠' : '📦'}
          </div>
          <p>
            {searchTerm 
              ? `No orders found for "${searchTerm}"${addressFilter !== "all" ? ` in ${addressFilter === "klu" ? "KL University" : "other addresses"}` : ""}`
              : addressFilter === "klu" 
                ? "No KL University orders at the moment."
                : addressFilter === "other"
                ? "No other delivery orders at the moment."
                : "No orders out for delivery at the moment."
            }
          </p>
          <p style={{fontSize: '1rem', color: '#94a3b8'}}>
            {searchTerm 
              ? "Try searching with a different term or check other filters"
              : "Check back later for new deliveries!"
            }
          </p>
        </div>
      ) : (
        <div style={styles.ordersGrid}>
          {filteredOrders.map((order) => {
            const phoneFromAddress = extractPhoneFromAddress(order.address);
            const isKLU = isKLUAddress(order.address);
            
            return (
              <div 
                key={order.id} 
                style={{
                  ...styles.smallCard,
                  borderLeft: `4px solid ${isKLU ? '#ea580c' : '#64748b'}`
                }}
                onMouseEnter={(e) => {
                  Object.assign(e.currentTarget.style, styles.smallCardHover);
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = styles.smallCard.boxShadow;
                }}
                onClick={() => openModal(order)}
                role="button"
                tabIndex={0}
                aria-label={`Order ${order.id}, ${order.users?.name || 'customer'} — details dekho`}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(order); } }}
              >
                <div style={styles.smallCardHeader}>
                  <span style={styles.smallOrderId}>Order #{order.id}</span>
                  <div style={{display: 'flex', gap: '4px', alignItems: 'center'}}>
                    {isKLU && (
                      <span style={{
                        backgroundColor: '#ffedd5',
                        color: '#c2410c',
                        padding: '2px 6px',
                        borderRadius: '12px',
                        fontSize: '0.6rem',
                        fontWeight: '600'
                      }}>
                        KLU
                      </span>
                    )}
                    <span style={styles.smallStatusBadge}>
                      {order.status === 'printed' ? 'Printed' : 'Out for Delivery'}
                    </span>
                  </div>
                </div>

                <div style={styles.smallInfo}>
                  <span>👤</span>
                  <span style={styles.smallInfoValue}>
                    {order.users?.name || 'Unknown Customer'}
                  </span>
                </div>

                {phoneFromAddress && (
                  <div style={styles.smallInfo}>
                    <span>📱</span>
                    <span style={styles.smallInfoValue}>
                      {phoneFromAddress}
                    </span>
                  </div>
                )}

                <div style={styles.smallInfo}>
                  <span>💳</span>
                  <span style={styles.smallInfoValue}>
                    {['online','razorpay'].includes(order.payment_method) ? 'Paid' : `₹${order.total}`}
                  </span>
                </div>

                <div style={styles.smallInfo}>
                  <span>📦</span>
                  <span style={styles.smallInfoValue}>
                    {order.order_items?.length || 0} items
                  </span>
                </div>

                <div style={styles.clickHint}>
                  Click to view details
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && selectedOrder && (
        <div style={styles.modalOverlay} onClick={closeModal}>
          <div style={styles.modalContent} role="dialog" aria-modal="true" aria-label={`Order ${selectedOrder.id} details`} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={styles.modalTitle}>Order #{selectedOrder.id}</h3>
              <button style={styles.closeButton} onClick={closeModal} aria-label="Close order details">×</button>
            </div>

            <div style={styles.infoSection}>
              <label style={styles.infoLabel}>👤 Customer</label>
              <div style={{...styles.infoValue, ...styles.customerInfo}}>
                {selectedOrder.users && selectedOrder.users.name && selectedOrder.users.email
                  ? `${selectedOrder.users.name} (${selectedOrder.users.email})`
                  : <span style={styles.errorText}>Customer info missing! Order ID: {selectedOrder.id}</span>
                }
              </div>
            </div>

            <div style={styles.infoSection}>
              <label style={styles.infoLabel}>📍 Delivery Address</label>
              <div style={{...styles.infoValue, ...styles.addressInfo}}>
                {selectedOrder.address || <span style={styles.errorText}>Address missing!</span>}
              </div>
            </div>

            <div style={styles.infoSection}>
              <label style={styles.infoLabel}>💳 Payment Method</label>
              <div style={{...styles.infoValue, background: '#f1f5f9', borderRadius: '12px', padding: '10px', border: '1px solid #e2e8f0'}}>
                {['online','razorpay'].includes(selectedOrder.payment_method) ? (
                  <span style={{ color: '#16a34a', fontWeight: 'bold' }}>Paid</span>
                ) : selectedOrder.payment_method ? (
                  <>
                    {selectedOrder.payment_method} <span style={{ color: '#16a34a', fontWeight: 'bold' }}>₹{selectedOrder.total}</span>
                  </>
                ) : (
                  <span style={styles.errorText}>Not specified</span>
                )}
              </div>
            </div>

            <div style={styles.infoSection}>
              <label style={styles.infoLabel}>📦 Order Items</label>
              <div style={styles.itemsList}>
                {selectedOrder.order_items && Array.isArray(selectedOrder.order_items) && selectedOrder.order_items.length > 0 ? (
                  <ul style={styles.itemsUl}>
                    {selectedOrder.order_items.map((item) => (
                      <li key={item.id} style={styles.itemsLi}>
                        <div style={styles.itemContainer}>
                          <img 
                            src={'/media/image/klimage.png'} 
                            alt={item.product?.name || 'Product'} 
                            style={styles.itemImage} loading="lazy" decoding="async"
                            onError={(e) => {
                              e.target.src = '/media/image/placeholder.jpg';
                            }}
                          />
                          <div style={styles.itemDetails}>
                            <div style={styles.itemName}>
                              {item.product?.name || `Product ID: ${item.product_id}`}
                            </div>
                            <div style={styles.itemCode}>
                              (Code: {item.product?.code || 'N/A'})
                            </div>
                            <div style={styles.itemSpecs}>
                              <span style={styles.itemSpec}>Pages: {item.product?.pages || 'N/A'}</span>
                              <span style={styles.itemSpec}>Quantity: {item.quantity || 'N/A'}</span>
                              <span style={styles.itemSpec}>Price: ₹{calculateItemPrice(item) || 'N/A'}</span>
                              <span style={styles.itemSpec}>Print: {item.page_type || 'N/A'}</span>
                            </div>
                          </div>
                        </div>
                        {!item.product && (
                          <span style={styles.errorText}>
                            Product info missing for product_id: {item.product_id}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div>
                    <span style={styles.errorText}>
                      No order items found! 
                      {selectedOrder.order_items ? 
                        ` Items array length: ${selectedOrder.order_items.length}` : 
                        ' Items array is null/undefined'
                      }
                    </span>
                    <div style={{fontSize: '0.8rem', color: '#64748b', marginTop: '4px'}}>
                      Order ID: {selectedOrder.id} | Status: {selectedOrder.status} | Total Items: {selectedOrder.order_items?.length || 0}
                    </div>
                    <div style={{fontSize: '0.8rem', color: '#64748b', marginTop: '2px'}}>
                      Last updated: {new Date().toLocaleTimeString()}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div style={styles.modalButtonsContainer}>
              <button
                style={outOfDeliveryMarked[selectedOrder.id] ? styles.markOutBtnMarked : styles.markOutBtn}
                onClick={() => handleMarkOutOfDelivery(selectedOrder.id)}
                disabled={outOfDeliveryMarked[selectedOrder.id]}
              >
                {outOfDeliveryMarked[selectedOrder.id] ? 'Out-of-Delivery Marked' : 'Mark Out-of-Delivery'}
              </button>
              
              <button 
                style={styles.deliverButton}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#059669';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.3)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = styles.deliverButton.backgroundColor;
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
                onClick={() => markAsDelivered(selectedOrder.id)}
              >
                ✅ Mark as Delivered
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeliveryDashboard;