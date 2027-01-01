import React, { useContext, useState, useRef, useEffect } from 'react';
import './index.css';
import './Navbar.css';

import { Link, useNavigate, useLocation } from "react-router-dom";
import { useCart } from './cartcomponent/CartContext';
import { AuthContext } from './context/AuthContext';
import { supabase } from './supabaseClient';
import { 
  Home, 
  Info, 
  PhoneCall, 
  ShoppingCart, 
  User, 
  Package, 
  LogOut, 
  LogIn, 
  UserPlus, 
  LayoutDashboard, 
  Printer, 
  Truck, 
  X, 
  ChevronRight,
  BookOpen,
  FileText,
  NotebookText
} from "lucide-react";

function Navbar() {
  const { isLoggedIn, logout } = useContext(AuthContext);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const profileButtonRef = useRef(null);
  const { cart } = useCart();
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const [userRole, setUserRole] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const toggleDropdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDropdown((prev) => !prev);
  };

  const handleMobileMenuToggle = () => {
    setShowDropdown(false);
    setMobileMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  const handleClickOutside = (e) => {
    if (
      dropdownRef.current &&
      !dropdownRef.current.contains(e.target) &&
      profileButtonRef.current &&
      !profileButtonRef.current.contains(e.target)
    ) {
      setShowDropdown(false);
    }
  };

  useEffect(() => {
    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  // Always close menus after route changes
  useEffect(() => {
    if (showDropdown) setShowDropdown(false);
    if (mobileMenuOpen) setMobileMenuOpen(false);
  }, [location.pathname]);

  // Lock background scroll while the mobile drawer is open.
  // overflow:hidden alone does not stop touch scrolling on mobile
  // browsers, so the body is pinned with position:fixed and the
  // scroll position is restored on close.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      overflow: body.style.overflow,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.overflow = 'hidden';
    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [mobileMenuOpen]);

  // Keydown event for ESC key to close mobile menu
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setUserEmail(user.email || '');
        const { data, error } = await supabase
          .from('users')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        if (!error && data && data.role) {
          setUserRole(data.role);
        }
      } catch (err) {
        // Ignore errors
      }
    };
    if (isLoggedIn) {
      fetchUserData();
    } else {
      setUserRole('');
      setUserEmail('');
    }
  }, [isLoggedIn]);

  const handleDropdownItemClick = () => setShowDropdown(false);

  const handleLogout = async () => {
    setShowDropdown(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/signin', { replace: true });
  };

  return (
    <>
    <nav className="navbar-modern">
      <div className="navbar-container">
        <Link className="navbar-brand-modern" to="/">
          <span className="px-logo-badge"><span className="px-logo-text">PX</span></span>
          <span className="brand-text-box">
            <span className="brand-title">PadhaiXpress</span>
            <span className="brand-subtitle">Study Materials</span>
          </span>
        </Link>
        <button
          className={`navbar-toggle-modern${mobileMenuOpen ? ' active' : ''}`}
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-drawer"
          onClick={handleMobileMenuToggle}
        >
          <span className="navbar-toggle-bar top-bar" /><span className="navbar-toggle-bar middle-bar" /><span className="navbar-toggle-bar bottom-bar" />
        </button>
        <div className="navbar-links-modern desktop-only">
          <ul className="navbar-list-modern">
            <li className="nav-item ">
              <Link className={`nav-link-item ${location.pathname === '/' ? 'active' : ''}`} aria-current={location.pathname === '/' ? 'page' : undefined} to="/">
                Home
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link-item ${location.pathname.startsWith('/workbook') ? 'active' : ''}`} aria-current={location.pathname.startsWith('/workbook') ? 'page' : undefined} to="/workbook">
                Lab Workbooks
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link-item ${location.pathname === '/project' ? 'active' : ''}`} aria-current={location.pathname === '/project' ? 'page' : undefined} to="/project">
                Print PDFs
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link-item ${location.pathname === '/capstone-diary' ? 'active' : ''}`} aria-current={location.pathname === '/capstone-diary' ? 'page' : undefined} to="/capstone-diary">
                Capstone Diary
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link-item ${location.pathname.includes('notes') ? 'active' : ''}`} aria-current={location.pathname.includes('notes') ? 'page' : undefined} to="/notes">
                Study Notes
              </Link>
            </li>
            <li className="nav-item">
              <Link className={`nav-link-item ${location.pathname === '/about' ? 'active' : ''}`} aria-current={location.pathname === '/about' ? 'page' : undefined} to="/about">
                About
              </Link>
            </li>
            <li className="nav-item ">
              <Link className={`nav-link-item ${location.pathname === '/contact' ? 'active' : ''}`} aria-current={location.pathname === '/contact' ? 'page' : undefined} to="/contact">
                Contact
              </Link>
            </li>
            {!isLoggedIn && (
              <li className="nav-item">
                <Link className={`nav-link-item ${location.pathname === '/signup' ? 'active' : ''}`} aria-current={location.pathname === '/signup' ? 'page' : undefined} to="/signup">
                  <UserPlus size={16} />
                  <span>Signup</span>
                </Link>
              </li>
            )}
              {!isLoggedIn && (
                <li className="nav-item">
                  <Link className={`nav-link-item ${location.pathname === '/signin' ? 'active' : ''}`} aria-current={location.pathname === '/signin' ? 'page' : undefined} to="/signin">
                    <LogIn size={16} />
                    <span>SignIn</span>
                  </Link>
                </li>
              )}
              {isLoggedIn && (
                <li className="nav-item profile-dropdown-container" ref={dropdownRef}>
                  <button
                    className="profile-trigger-btn"
                    onClick={toggleDropdown}
                    ref={profileButtonRef}
                    aria-label="User Account Menu"
                    aria-expanded={showDropdown}
                    aria-haspopup="true"
                    aria-controls="profile-dropdown-menu"
                  >
                    <div className="profile-avatar-box">
                      {userEmail ? userEmail.charAt(0).toUpperCase() : <User size={18} />}
                    </div>
                  </button>
                  {showDropdown && (
                    <div className="modern-dropdown-menu" id="profile-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                      <div className="dropdown-header-card">
                        <div className="dropdown-user-email">{userEmail || 'Account'}</div>
                        <span className="dropdown-role-tag">{userRole ? userRole.toUpperCase() : 'STUDENT'}</span>
                      </div>
                      <div className="dropdown-items">
                        {userRole === 'admin' && (
                          <Link className="dropdown-item-modern" to="/admin-dashboard" onClick={handleDropdownItemClick}>
                            <LayoutDashboard size={16} />
                            <span>Admin Dashboard</span>
                          </Link>
                        )}
                        {(userRole === 'admin' || userRole === 'delivery') && (
                          <Link className="dropdown-item-modern" to="/delivery-dash" onClick={handleDropdownItemClick}>
                            <Truck size={16} />
                            <span>Delivery Dashboard</span>
                          </Link>
                        )}
                        {(userRole === 'admin' || userRole === 'printer') && (
                          <Link className="dropdown-item-modern" to="/printer-dashboard" onClick={handleDropdownItemClick}>
                            <Printer size={16} />
                            <span>Printer Dashboard</span>
                          </Link>
                        )}
                        <Link className="dropdown-item-modern" to="/profile" onClick={handleDropdownItemClick}>
                          <User size={16} />
                          <span>Profile</span>
                        </Link>
                        <Link className="dropdown-item-modern" to="/orders" onClick={handleDropdownItemClick}>
                          <Package size={16} />
                          <span>Order History</span>
                        </Link>
                        <button className="dropdown-item-modern logout-item" onClick={handleLogout}>
                          <LogOut size={16} />
                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )}
              <li className="nav-item">
                <Link className={`nav-cart-pill ${location.pathname === '/cart' ? 'active' : ''}`} aria-current={location.pathname === '/cart' ? 'page' : undefined} to="/cart">
                  <ShoppingCart size={18} />
                  <span>Cart</span>
                  <span className="cart-count-badge">{totalItems}</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* MOBILE SLIDE-IN RIGHT DRAWER */}
      {mobileMenuOpen && (
        <div 
          className="mobile-drawer-backdrop" 
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      <aside
        id="mobile-drawer"
        className={`mobile-drawer-panel ${mobileMenuOpen ? 'open' : ''}`}
        aria-label="Mobile Menu Navigation"
        aria-hidden={!mobileMenuOpen}
      >
        {/* Drawer Top Bar */}
        <div className="drawer-top-bar">
          <div className="drawer-brand-chip">
            <span className="drawer-logo-badge">PX</span>
            <span className="drawer-logo-title">PadhaiXpress</span>
          </div>

          <button 
            type="button" 
            className="drawer-close-btn" 
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
          >
            <X size={22} />
          </button>
        </div>

        {/* Drawer Profile / Greeting Header */}
        <div className="drawer-profile-card">
          <div className="avatar-circle">
            {isLoggedIn ? (
              <span className="avatar-initials">
                {userEmail ? userEmail.charAt(0).toUpperCase() : "U"}
              </span>
            ) : (
              <User size={24} className="avatar-guest-icon" />
            )}
          </div>

          <div className="profile-info-stack">
            {isLoggedIn ? (
              <>
                <div className="profile-name-row">
                  <span className="profile-user-name">
                    {userEmail ? userEmail.split('@')[0] : "Student User"}
                  </span>
                  <span className={`role-badge ${userRole || 'student'}`}>
                    {userRole ? userRole.toUpperCase() : "STUDENT"}
                  </span>
                </div>
                <span className="profile-user-email">{userEmail}</span>
              </>
            ) : (
              <>
                <h4 className="profile-guest-title">Welcome 👋</h4>
                <p className="profile-guest-sub">Sign in to access your account & orders</p>
              </>
            )}
          </div>
        </div>

        {/* Menu Items Container (EXACT Navbar items ONLY) */}
        <div className="drawer-menu-scroll" ref={(el) => { if (el && mobileMenuOpen) el.scrollTop = 0; }}>
          <div className="drawer-cards-stack">
            {/* 1. Home Card */}
            <Link to="/" aria-current={location.pathname === '/' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <Home size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Home</span>
                <span className="card-desc">Go to homepage</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            <Link to="/workbook" aria-current={location.pathname.startsWith('/workbook') ? 'page' : undefined} className={`drawer-menu-card ${location.pathname.startsWith('/workbook') ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <BookOpen size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Lab Workbooks</span>
                <span className="card-desc">Semester lab workbooks</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            <Link to="/project" aria-current={location.pathname === '/project' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/project' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <Printer size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Print PDFs</span>
                <span className="card-desc">Print your project or notes</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            <Link to="/capstone-diary" aria-current={location.pathname === '/capstone-diary' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/capstone-diary' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <NotebookText size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Capstone Diary</span>
                <span className="card-desc">Print and bind your diary</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            <Link to="/notes" aria-current={location.pathname.includes('notes') ? 'page' : undefined} className={`drawer-menu-card ${location.pathname.includes('notes') ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <FileText size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Study Notes</span>
                <span className="card-desc">Year-wise study notes</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            {/* 2. About Card */}
            <Link to="/about" aria-current={location.pathname === '/about' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/about' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <Info size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">About</span>
                <span className="card-desc">Learn about us</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            {/* 3. Contact Card */}
            <Link to="/contact" aria-current={location.pathname === '/contact' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/contact' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle">
                <PhoneCall size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Contact</span>
                <span className="card-desc">Reach our support</span>
              </div>
              <ChevronRight size={18} className="card-arrow" />
            </Link>

            {/* Logged Out Specific Items (Signup & SignIn) */}
            {!isLoggedIn && (
              <>
                <Link to="/signup" aria-current={location.pathname === '/signup' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/signup' ? 'active' : ''}`} onClick={closeMobileMenu}>
                  <div className="card-icon-circle dark-btn">
                    <UserPlus size={20} />
                  </div>
                  <div className="card-text-stack">
                    <span className="card-title">Signup</span>
                    <span className="card-desc">Create your account</span>
                  </div>
                  <ChevronRight size={18} className="card-arrow" />
                </Link>

                <Link to="/signin" aria-current={location.pathname === '/signin' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/signin' ? 'active' : ''}`} onClick={closeMobileMenu}>
                  <div className="card-icon-circle orange-btn">
                    <LogIn size={20} />
                  </div>
                  <div className="card-text-stack">
                    <span className="card-title">SignIn</span>
                    <span className="card-desc">Access your account</span>
                  </div>
                  <ChevronRight size={18} className="card-arrow" />
                </Link>
              </>
            )}

            {/* Logged In Specific Items (Profile, Dashboards & Logout) */}
            {isLoggedIn && (
              <>
                {userRole === 'admin' && (
                  <Link to="/admin-dashboard" className="drawer-menu-card" onClick={closeMobileMenu}>
                    <div className="card-icon-circle blue">
                      <LayoutDashboard size={20} />
                    </div>
                    <div className="card-text-stack">
                      <span className="card-title">Admin Dashboard</span>
                      <span className="card-desc">Manage system</span>
                    </div>
                    <ChevronRight size={18} className="card-arrow" />
                  </Link>
                )}

                {(userRole === 'admin' || userRole === 'printer') && (
                  <Link to="/printer-dashboard" className="drawer-menu-card" onClick={closeMobileMenu}>
                    <div className="card-icon-circle green">
                      <Printer size={20} />
                    </div>
                    <div className="card-text-stack">
                      <span className="card-title">Printer Dashboard</span>
                      <span className="card-desc">Manage print queues</span>
                    </div>
                    <ChevronRight size={18} className="card-arrow" />
                  </Link>
                )}

                {(userRole === 'admin' || userRole === 'delivery') && (
                  <Link to="/delivery-dash" className="drawer-menu-card" onClick={closeMobileMenu}>
                    <div className="card-icon-circle purple">
                      <Truck size={20} />
                    </div>
                    <div className="card-text-stack">
                      <span className="card-title">Delivery Dashboard</span>
                      <span className="card-desc">Track dispatches</span>
                    </div>
                    <ChevronRight size={18} className="card-arrow" />
                  </Link>
                )}

                <Link to="/profile" aria-current={location.pathname === '/profile' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/profile' ? 'active' : ''}`} onClick={closeMobileMenu}>
                  <div className="card-icon-circle">
                    <User size={20} />
                  </div>
                  <div className="card-text-stack">
                    <span className="card-title">Profile</span>
                    <span className="card-desc">Manage your account</span>
                  </div>
                  <ChevronRight size={18} className="card-arrow" />
                </Link>

                <Link to="/orders" aria-current={location.pathname === '/orders' ? 'page' : undefined} className={`drawer-menu-card ${location.pathname === '/orders' ? 'active' : ''}`} onClick={closeMobileMenu}>
                  <div className="card-icon-circle">
                    <Package size={20} />
                  </div>
                  <div className="card-text-stack">
                    <span className="card-title">Order History</span>
                    <span className="card-desc">Track past orders</span>
                  </div>
                  <ChevronRight size={18} className="card-arrow" />
                </Link>

                <button 
                  type="button" 
                  className="drawer-menu-card logout-menu-card" 
                  onClick={handleLogout}
                >
                  <div className="card-icon-circle red">
                    <LogOut size={20} />
                  </div>
                  <div className="card-text-stack">
                    <span className="card-title red-text">Logout</span>
                    <span className="card-desc">Sign out safely</span>
                  </div>
                </button>
              </>
            )}

            {/* Cart Card (Always shown at end) */}
            <Link to="/cart" aria-current={location.pathname === '/cart' ? 'page' : undefined} className={`drawer-menu-card cart-highlight-card ${location.pathname === '/cart' ? 'active' : ''}`} onClick={closeMobileMenu}>
              <div className="card-icon-circle orange-glow">
                <ShoppingCart size={20} />
              </div>
              <div className="card-text-stack">
                <span className="card-title">Cart</span>
                <span className="card-desc">View shopping cart</span>
              </div>
              <span className="cart-badge-chip">
                {totalItems} {totalItems === 1 ? 'Item' : 'Items'}
              </span>
            </Link>
          </div>
        </div>

        {/* Drawer Footer Credit */}
        <div className="drawer-bottom-support">
          <div className="drawer-footer-credit">
            Made with <span className="heart">❤️</span> by PadhaiXpress
          </div>
        </div>
      </aside>
    </>
  );
}

export default Navbar;
