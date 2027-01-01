import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import "./WorkBook.css";
import { useCart } from '../../cartcomponent/CartContext';
import { checkOrderStatus } from '../../utils/orderControl';
import { useLabPricing, labBookPrice, labBookOriginalPrice, labDiscountPercent } from '../../services/labPricing';
import { useToast } from '../../components/ToastContext';
import Klimage from '../../assets/klimage.png';
import CustomPdfViewer from '../../components/CustomPdfViewer';
import { 
  Search, 
  BookOpen, 
  Tag, 
  FileText, 
  ShoppingBag, 
  ShoppingCart,
  Plus, 
  Minus, 
  Trash2, 
  Eye, 
  X, 
  AlertTriangle,
  GraduationCap,
  Layers,
  Sparkles,
  SearchX,
  RotateCcw,
  ArrowRight
} from 'lucide-react';

const Year = ({
  year = "First",
  sem = "Odd",
  placeholder = "Search workbooks...",
  cart: cartProp = []
}) => {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  // Debounce search so every keystroke doesn't hit Supabase.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(id);
  }, [search]);
  const labSettings = useLabPricing();
  const [products, setProducts] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [orderStatus, setOrderStatus] = useState({ enabled: true, settings: null });
  const [selectedWorkbook, setSelectedWorkbook] = useState(null);
  
  const navigate = useNavigate();
  const location = useLocation();
  const cartContext = useCart();
  const cart = cartContext?.cart ?? cartProp;
  const { addToCart, updateCartItem, removeFromCart } = cartContext || {};
  const toastContext = useToast();
  const showToast = toastContext?.showToast || ((msg) => alert(msg));

  const getOriginalPrice = (product) => labBookPrice(product, 'double', labSettings);

  // Compute total cart items count and total price
  const totalCartCount = cart.reduce((acc, item) => acc + (item.quantity || 1), 0);
  const totalCartPrice = cart.reduce((acc, item) => {
    // Display only: price each cart line with its own page_type (single
    // side costs more) using the same labPricing helper as list/cart.
    const unitPrice = item.product
      ? labBookPrice(item.product, item.page_type || 'double', labSettings)
      : (item.price ? Number(item.price) : getOriginalPrice(item));
    return acc + (unitPrice * (item.quantity || 1));
  }, 0).toFixed(2);

  useEffect(() => {
    const fetchStatus = async () => {
      const status = await checkOrderStatus();
      setOrderStatus(status);
    };
    fetchStatus();
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      let query = supabase
        .from('products')
        .select('*');

      if (year !== 'All') {
        query = query.eq('year', year);
      }

      if (sem !== 'All') {
        query = query.eq('sem', sem);
      }

      if (debouncedSearch.trim()) {
        query = query.ilike('name', `%${debouncedSearch}%`);
      }

      const { data, error } = await query;
      if (!error) { setProducts(data || []); setLoadError(false); }
      else setLoadError(true);
      setLoading(false);
    };
    fetchProducts();
  }, [year, sem, debouncedSearch, retryKey]);

  const displayedData = showAll ? products : products.slice(0, 20);

  // Helper to extract product PDF URL from products table record
  const getPdfUrl = (wb) => {
    if (!wb) return '';
    const candidate = wb.pdf_url || wb.pdf || wb.file_url || wb.drive_link || wb.preview_url || wb.image;
    if (!candidate || typeof candidate !== 'string') return '';
    
    // Ignore static local media placeholders or image extensions
    // (compare on the path only — storage URLs may carry a query string)
    const pathOnly = candidate.split(/[?#]/)[0].toLowerCase();
    if (candidate.startsWith('/media/') || /\.(png|jpe?g|webp|svg|gif)$/.test(pathOnly)) {
      return '';
    }

    if (candidate.startsWith('http://') || candidate.startsWith('https://')) {
      return candidate;
    }

    try {
      const { data } = supabase.storage.from('products').getPublicUrl(candidate);
      return data?.publicUrl || candidate;
    } catch {
      return candidate;
    }
  };

  // Helper to extract cover image URL
  const getCoverImageUrl = (wb) => {
    if (!wb) return Klimage;
    if (wb.image_url) return wb.image_url;
    if (wb.cover_url) return wb.cover_url;
    if (wb.cover_image) return wb.cover_image;

    if (wb.images && typeof wb.images === 'string' && !wb.images.endsWith('.pdf') && !wb.images.endsWith('.docx')) {
      return wb.images;
    }

    if (wb.image && typeof wb.image === 'string' && (wb.image.endsWith('.png') || wb.image.endsWith('.jpg') || wb.image.endsWith('.jpeg') || wb.image.endsWith('.webp') || wb.image.endsWith('.svg'))) {
      return wb.image;
    }

    return Klimage;
  };

  // Click handler for View All Pages / Preview
  const handleViewAllPages = async (wb) => {
    if (!wb) return;
    let pdfUrl = getPdfUrl(wb);

    if (!pdfUrl && wb.id) {
      try {
        const { data, error } = await supabase
          .from('products')
          .select('image, images')
          .eq('id', wb.id)
          .single();
        if (!error && data) {
          pdfUrl = getPdfUrl(data);
        }
      } catch (err) {
        console.error("Error fetching workbook PDF:", err);
      }
    }

    if (!pdfUrl) {
      showToast("PDF not available");
      return;
    }

    setSelectedWorkbook({
      ...wb,
      resolvedPdfUrl: pdfUrl
    });
  };

  const handleResetSearch = () => {
    setSearch("");
  };

  return (
    <div className="year-page">
      <div className="year-content">
        <div className="all">
          {/* Top Info Bar & Search Section */}
          <div className="wb-listing-header">
            <div className="wb-info-badges-row">
              <span className="wb-info-chip count-chip">
                <BookOpen size={14} />
                <span>{products.length} Workbooks Available</span>
              </span>
              {year === 'All' && sem === 'All' ? (
                <span className="wb-info-chip sem-chip">
                  <Layers size={14} />
                  <span>All Workbooks</span>
                </span>
              ) : (
                <>
                  <span className="wb-info-chip year-chip">
                    <GraduationCap size={14} />
                    <span>{year} Year</span>
                  </span>
                  <span className="wb-info-chip sem-chip">
                    <Layers size={14} />
                    <span>{sem === 'All' ? 'All Semesters' : `${sem} Semester`}</span>
                  </span>
                </>
              )}
            </div>

            {/* Modern Search Bar */}
            <div className="ner">
              <div className="search-bar glass-panel">
                <Search size={20} className="search-input-icon" />
                <input
                  type="text"
                  aria-label={placeholder}
                  placeholder={placeholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button className="search-clear-btn" onClick={handleResetSearch} title="Clear search" aria-label="Clear search">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Orders Disabled Notice */}
          {!orderStatus.enabled && (
            <div className="order-disabled-notice glass-panel">
              <AlertTriangle size={20} className="notice-alert-icon" />
              <span>Orders are currently paused by administration. You can browse workbooks, but placing new orders is disabled.</span>
            </div>
          )}

          {/* Main Cards Grid */}
          <div className="grid">
            {loading ? (
              /* Loading Skeleton Cards */
              Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="card wb-skeleton-card">
                  <div className="wb-skeleton-img"></div>
                  <div className="wb-skeleton-line short"></div>
                  <div className="wb-skeleton-line long"></div>
                  <div className="wb-skeleton-badge-row">
                    <div className="wb-skeleton-badge"></div>
                    <div className="wb-skeleton-badge"></div>
                  </div>
                  <div className="wb-skeleton-btn"></div>
                </div>
              ))
            ) : displayedData.length > 0 ? (
              displayedData.map((wb, index) => {
                const cartItem = cart.find((cartItem) => cartItem.product_id === wb.id);
                const originalPrice = getOriginalPrice(wb).toFixed(2);
                const mrpPrice = labBookOriginalPrice(wb, 'double', labSettings).toFixed(2);
                const discountPct = labDiscountPercent(wb, labSettings);

                return (
                  <div 
                    key={wb.id} 
                    className="card glass-panel"
                    style={{
                      animationDelay: `${(index % 8) * 0.05}s`
                    }}
                  >
                    {/* Top Accent Ribbon */}
                    <div className="card-top-gradient-bar"></div>

                    {/* Image & Quick Action Container */}
                    <div className="card-image-box">
                      <img
                        src={getCoverImageUrl(wb)}
                        alt={wb.name}
                        className="card-img"
                        loading="lazy"
                        decoding="async"
                        onError={(e) => { e.target.src = Klimage; }}
                      />
                      <button
                        className="card-quick-view-btn"
                        onClick={() => handleViewAllPages(wb)}
                        title="Quick View Document"
                        aria-label={`Preview ${wb.name || 'workbook'}`}
                      >
                        <Eye size={15} />
                        <span>Preview</span>
                      </button>
                    </div>

                    {/* Workbook Title (Line Clamped) */}
                    <h3 className="card-title" title={`${wb.name} (${wb.code})`}>
                      {wb.name} ({wb.code})
                    </h3>

                    {/* Price & Pages Modern Chips */}
                    <div className="card-badge-row">
                      <span className="card-price-badge">
                        <Tag size={13} />
                        <span className="card-price-text">
                          <span>₹{originalPrice}</span>
                          {discountPct > 0 && <s style={{ color: '#94a3b8', fontWeight: 600 }}>₹{mrpPrice}</s>}
                          {discountPct > 0 && <small style={{ color: '#16a34a', fontWeight: 800 }}>{discountPct}% OFF</small>}
                          <small className="card-price-side">Double Side</small>
                        </span>
                      </span>
                      <span className="card-pages-badge">
                        <FileText size={13} />
                        <span>Pages: {wb.pages || 0}</span>
                      </span>
                    </div>

                    {/* Action Group: Preview & Cart */}
                    <div className="card-action-group">
                      <button 
                        className="view-content-btn"
                        onClick={() => handleViewAllPages(wb)}
                        aria-label="View Content"
                      >
                        <BookOpen size={14} />
                        <span>View All Pages ({wb.pages || 0} Pgs)</span>
                      </button>

                      {cartItem ? (
                        <div className="cart-controls-container">
                          <div className="cart-controls">
                            <button
                              onClick={() => updateCartItem(cartItem.id, { quantity: cartItem.quantity - 1 })}
                              aria-label="Decrease quantity"
                              disabled={cartItem.quantity <= 1}
                              className="cart-qty-btn"
                            >
                              <Minus size={16} />
                            </button>
                            <span className="cart-qty-count">{cartItem.quantity} in cart</span>
                            <button
                              onClick={() => updateCartItem(cartItem.id, { quantity: cartItem.quantity + 1 })}
                              aria-label="Increase quantity"
                              className="cart-qty-btn"
                            >
                              <Plus size={16} />
                            </button>
                            <button
                              onClick={() => removeFromCart(cartItem.id)}
                              aria-label="Remove item"
                              className="deletebutton"
                              title="Remove from cart"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>

                          <button 
                            className="card-view-cart-btn"
                            onClick={() => navigate('/cart')}
                          >
                            <span>View Cart</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      ) : (
                        <button
                          className={`addtocart ${!orderStatus.enabled ? 'disabled' : ''}`}
                          onClick={async () => {
                            if (!orderStatus.enabled) return;
                            const added = await addToCart(wb);
                            if (added) {
                              showToast(`"${wb.name || 'Workbook'}" added to cart!`);
                              return;
                            }
                            const { data: { user } } = await supabase.auth.getUser();
                            if (!user) {
                              // CartContext already showed the sign-in toast.
                              navigate('/signin', { state: { from: location.pathname + location.search } });
                            } else {
                              showToast('Could not add this workbook to your cart. Please try again.');
                            }
                          }}
                          disabled={!orderStatus.enabled}
                          aria-label="Add to cart"
                        >
                          <ShoppingBag size={15} />
                          <span>{orderStatus.enabled ? 'Add to Cart' : 'Orders Paused'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            ) : loadError ? (
              /* Load error — distinct from "no results" */
              <div className="wb-empty-state-card glass-panel" role="alert">
                <div className="wb-empty-icon-box">
                  <AlertTriangle size={36} />
                </div>
                <h3>Workbooks could not be loaded</h3>
                <p>Please check your connection and try again.</p>
                <button className="wb-reset-search-btn" onClick={() => setRetryKey(k => k + 1)}>
                  <RotateCcw size={16} />
                  <span>Retry</span>
                </button>
              </div>
            ) : (
              /* Empty Search State */
              <div className="wb-empty-state-card glass-panel">
                <div className="wb-empty-icon-box">
                  <SearchX size={36} />
                </div>
                <h3>No Workbooks Found</h3>
                <p>
                  We couldn't find any workbooks matching "{search}". Try searching with a different course code or subject keyword.
                </p>
                {search && (
                  <button className="wb-reset-search-btn" onClick={handleResetSearch}>
                    <RotateCcw size={16} />
                    <span>Reset Search Filter</span>
                  </button>
                )}
                <p style={{ marginTop: '16px' }}>
                  Could not find your book here? Contact order support and we will arrange it for you: <strong>+91 88630 35205</strong>
                </p>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '12px' }}>
                  <a
                    href={`https://wa.me/918863035205?text=${encodeURIComponent(`Hello, I need a lab workbook that is not available on the website. Book name/code: ${search || ''} Semester: `)}`}
                    target="_blank" rel="noopener noreferrer"
                    style={{ background: '#25d366', color: '#fff', padding: '10px 20px', borderRadius: '999px', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Ask on WhatsApp
                  </a>
                  <a
                    href="tel:+918863035205"
                    style={{ background: '#ea580c', color: '#fff', padding: '10px 20px', borderRadius: '999px', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Call Now
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Show More Button */}
          {products.length > 20 && (
            <div className="show-more">
              <button onClick={() => setShowAll(!showAll)} className="btn-show-more glass-panel">
                <span>{showAll ? "Show Less Workbooks" : "Show All Workbooks"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Sticky Floating Cart CTA Bar */}
      {totalCartCount > 0 && (
        <div className="mobile-floating-cart-bar">
          <div className="mobile-cart-info" onClick={() => navigate('/cart')}>
            <div className="mobile-cart-badge">
              <ShoppingCart size={20} />
              <span className="mobile-cart-count-pill">{totalCartCount}</span>
            </div>
            <div className="mobile-cart-text-stack">
              <span className="mobile-cart-item-count">{totalCartCount} {totalCartCount === 1 ? 'Workbook' : 'Workbooks'}</span>
              <span className="mobile-cart-total-price">₹{totalCartPrice}</span>
            </div>
          </div>
          <button 
            className="mobile-cart-action-btn"
            onClick={() => navigate('/cart')}
            aria-label="Go to Cart"
          >
            <span>View Cart</span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      {/* Modern View-Only Custom PDF Viewer Modal */}
      {selectedWorkbook && (
        <CustomPdfViewer
          pdfUrl={selectedWorkbook.resolvedPdfUrl || getPdfUrl(selectedWorkbook)}
          title={`${selectedWorkbook.name} (${selectedWorkbook.code})`}
          onClose={() => setSelectedWorkbook(null)}
        />
      )}
    </div>
  );
};

export default Year;