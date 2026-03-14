import React, {useContext,useState,useRef,useEffect} from 'react'
import './index.css'
import './Navbar.css'; // Add a new CSS file for modern responsive styles

import { Link, useNavigate, useLocation } from "react-router-dom";
import { useCart } from './cartcomponent/CartContext';
import { AuthContext } from './context/AuthContext';
import { supabase } from './supabaseClient';

function Navbar() {
  const { isLoggedIn, logout } = useContext(AuthContext);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null); // Ref for the dropdown menu
  const profileButtonRef = useRef(null); // Ref for the profile button
  const { cart } = useCart();
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
  const [userRole, setUserRole] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Toggle dropdown
  const toggleDropdown = (e) => {
    e.preventDefault();
    e.stopPropagation(); // Prevent outside click listener from immediately closing
    setShowDropdown((prev) => !prev);
  };

  // When mobile menu opens, always close profile dropdown
  const handleMobileMenuToggle = () => {
    setShowDropdown(false); // Close profile dropdown
    setMobileMenuOpen((prev) => !prev);
  };

  // Add state for mobile menu open/close
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleClickOutside = (e) => {
    if (
      dropdownRef.current &&
      !dropdownRef.current.contains(e.target) &&
      profileButtonRef.current &&
      !profileButtonRef.current.contains(e.target)
    ) {
      setShowDropdown(false); // Close the dropdown if clicked outside
    }
  };

  useEffect(() => {
    document.addEventListener("click", handleClickOutside);
    return () => {
      document.removeEventListener("click", handleClickOutside);
    };
  }, []);

  // Always close menus after any route change (covers all link clicks)
  useEffect(() => {
    if (showDropdown) setShowDropdown(false);
    if (mobileMenuOpen) setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const fetchUserRole = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data, error } = await supabase
          .from('users')
          .select('role')
          .eq('id', user.id)
          .single();
        if (!error && data && data.role) {
          setUserRole(data.role);
        }
      } catch (err) {
        // Ignore errors for now
      }
    };
    if (isLoggedIn) {
      fetchUserRole();
    } else {
      setUserRole('');
    }
  }, [isLoggedIn]);

  // Close dropdown when any item is clicked
  const handleDropdownItemClick = () => setShowDropdown(false);

  const handleLogout = async () => {
    setShowDropdown(false); // Close before navigating
    await logout();
    navigate('/signin', { replace: true });
  };


  return (
    <nav className="navbar-modern">
      <div className="navbar-container">
        <Link className="navbar-brand-modern" to="/" state={{ color: "black" }}>
          <div className='px' style={{ display: 'flex', color: 'black', fontSize: '30px', fontWeight: 'bold', marginLeft: '-50px' }}>
            <div className='px4' style={{ width: "70px", height: "20px", borderColor: "black", borderRadius: "50%" }}>
              <h3 style={{ backgroundColor: "green", padding: "10px", marginRight: "15px", borderRadius: "50%", fontWeight: "800", color: 'white' }}>PX</h3>
            </div>
            <div>
              <h3 className='px2 ' style={{ marginTop: "10px", color: 'black' }}>PadhaiXpress</h3>
            </div>
          </div>
        </Link>
        <button
          className="navbar-toggle-modern"
          type="button"
          aria-label="Toggle navigation"
          onClick={handleMobileMenuToggle}
        >
          <span className="navbar-toggle-icon" />
        </button>
        <div className={`navbar-links-modern${mobileMenuOpen ? ' open' : ''}`}>
          <ul className="navbar-list-modern">
            <li className="nav-item ">
              <Link className="nav-link active" to="/" style={{ color: 'black' }}>
                Home
              </Link>
            </li>
            <li className="nav-item">
              <Link className="nav-link active" aria-current="page" to="about" state={{ color: "black" }} style={{ color: 'black' }}>
                About 
              </Link>
            </li>

            
            <li className="nav-item ">
              <Link className="nav-link active" to="contact" style={{ color: 'black' }}>
                Contact
              </Link>
            </li>
            {!isLoggedIn && (
              <li className="nav-item">
                <Link className="nav-link active" to="signup" style={{ color: 'black' }}>
                  Signup
                </Link>
              </li>
            )}
            {!isLoggedIn && (
              <li className="nav-item">
                <Link className="nav-link active" to="signin" style={{ color: 'black' }}>
                  SignIn
                </Link>
              </li>
            )}
            {isLoggedIn && (
              <li className="nav-item dropdown" ref={dropdownRef}>
                <button
                  className="nav-link active dropdown-toggle"
                  onClick={toggleDropdown}
                  style={{ color: 'black', background: 'transparent' }}
                  ref={profileButtonRef}
                >
                  <div className="profile-icon-container">
                    <i className="fa-solid fa-user profile-icon"></i>
                  </div> {/* Profile Icon */}
                </button>
                {showDropdown && (
                  <div className="modern-dropdown-menu" onClick={(e) => e.stopPropagation()}>
                    <div className="dropdown-items">
                      {userRole === 'admin' && (
                        <Link className="dropdown-item-modern" to="/admin-dashboard" onClick={handleDropdownItemClick}>
                          <i className="fa-solid fa-chart-line"></i>
                          <span>Admin Dashboard</span>
                        </Link>
                      )}
                      {userRole === 'admin' && (
                        <Link className="dropdown-item-modern" to="/delivery-dash" onClick={handleDropdownItemClick}>
                          <i className="fa-solid fa-truck"></i>
                          <span>Delivery Dashboard</span>
                        </Link>
                      )}
                      {/* printer dashboard  */}
                        {userRole === 'admin' && (
                        <Link className="dropdown-item-modern" to="/printer-dashboard" onClick={handleDropdownItemClick}>
                          <i className="fa-solid fa-truck"></i>
                          <span>Printer Dashboard</span>
                        </Link>
                        
                      )}
                          {/* {userRole === 'admin' && (
                        <Link className="dropdown-item-modern" to="/printed-orders" onClick={handleDropdownItemClick}>
                          <i className="fa-solid fa-truck"></i>
                          <span>Printed orders</span>
                        </Link>
                        
                      )} */}
                      {userRole === 'printer' && (
                        <>
                          <Link className="dropdown-item-modern" to="/printer-dashboard" onClick={handleDropdownItemClick}>
                            <i className="fa-solid fa-print"></i>
                            <span>Printer Dashboard</span>
                          </Link>
                          {/* <Link className="dropdown-item-modern" to="/printed-orders" onClick={handleDropdownItemClick}>
                            <i className="fa-solid fa-list-check"></i>
                            <span>Printed Orders</span>
                          </Link> */}
                        </>
                      )}
                      {userRole === 'delivery' && (
                        <Link className="dropdown-item-modern" to="/delivery-dash" onClick={handleDropdownItemClick}>
                          <i className="fa-solid fa-truck"></i>
                          <span>Delivery Dashboard</span>
                        </Link>
                      )}
                      <Link className="dropdown-item-modern" to="/profile" onClick={handleDropdownItemClick}>
                        <i className="fa-solid fa-user-circle"></i>
                        <span>Profile</span>
                      </Link>
                      <Link className="dropdown-item-modern" to="/orders" onClick={handleDropdownItemClick}>
                        <i className="fa-solid fa-history"></i>
                        <span>Order History</span>
                      </Link>
                      <button className="dropdown-item-modern logout-item" onClick={handleLogout}>
                        <i className="fa-solid fa-sign-out-alt"></i>
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )}
            <li className="nav-item" >
              <Link className="nav-link active cart-link" to="cart">
                <div className="cart-icon-container">
                  <i className="fa-solid fa-shopping-cart cart-icon"></i>
                  <span className="cart-count">{totalItems}</span>
                </div>
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
