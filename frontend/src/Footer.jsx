import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Mail, 
  Phone, 
  MapPin, 
  Clock, 
  Sparkles, 
  Send, 
  CheckCircle2, 
  ArrowRight,
  GraduationCap,
  BookOpen,
  FileText,
  Recycle,
  HelpCircle,
  ShieldCheck,
  User,
  ShoppingBag,
  Heart
} from 'lucide-react';
import './Footer.css';

function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
      setTimeout(() => setSubscribed(false), 4000);
    }
  };

  return (
    <footer className="modern-footer">
      {/* Background Glow Effects */}
      <div className="footer-glow footer-glow-orange"></div>
      <div className="footer-glow footer-glow-blue"></div>

      <div className="footer-main-wrapper">
        {/* Top Newsletter Card */}
        <div className="footer-newsletter-card">
          <div className="newsletter-info">
            <span className="newsletter-tag">
              <Sparkles size={14} />
              Stay Connected
            </span>
            <h3 className="newsletter-title">Stay Updated with PadhaiXpress</h3>
            <p className="newsletter-subtitle">
              Get updates about new workbooks, notes, print projects, and exclusive student offers directly in your inbox.
            </p>
          </div>

          {subscribed ? (
            <div className="newsletter-success">
              <CheckCircle2 size={20} inline style={{ marginRight: '6px' }} />
              Thank you for subscribing!
            </div>
          ) : (
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <div className="newsletter-input-wrapper">
                <Mail className="newsletter-input-icon" />
                <input
                  type="email"
                  className="newsletter-input"
                  placeholder="Enter your email address..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="newsletter-button">
                <span>Subscribe</span>
                <Send size={15} />
              </button>
            </form>
          )}
        </div>

        {/* Main 5-Column Grid */}
        <div className="footer-grid">
          {/* Column 1: Brand */}
          <div className="footer-col footer-col-brand">
            <Link className="footer-logo-link" to="/">
              <div className="footer-logo-box">
                <div className="footer-logo-badge">PX</div>
                <h3 className="footer-logo-title">PadhaiXpress</h3>
              </div>
            </Link>
            <p className="footer-slogan-text">Your One-Stop Hub for Study Materials!</p>
            <p className="footer-desc-text">
              Empowering students with quality educational resources, sustainable book recycling, fast PDF printing, and affordable workbooks.
            </p>
            
            {/* Social Media Icons */}
            <div className="footer-social-wrapper">
              <div className="social-icons-group">
                <a 
                  href="https://www.instagram.com/padhai_xpress/" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="social-icon-btn" 
                  title="Instagram"
                >
                  <i className="fa-brands fa-instagram"></i>
                </a>
                <a 
                  href="https://t.me/padhaiexpress1122" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="social-icon-btn" 
                  title="Telegram"
                >
                  <i className="fa-brands fa-telegram"></i>
                </a>
                <a 
                  href="https://x.com" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="social-icon-btn" 
                  title="Twitter/X"
                >
                  <i className="fa-brands fa-x-twitter"></i>
                </a>
                <a 
                  href="https://linkedin.com" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="social-icon-btn" 
                  title="LinkedIn"
                >
                  <i className="fa-brands fa-linkedin-in"></i>
                </a>
                <a 
                  href="https://github.com" 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="social-icon-btn" 
                  title="GitHub"
                >
                  <i className="fa-brands fa-github"></i>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Services */}
          <div className="footer-col">
            <h4 className="footer-col-title">Services</h4>
            <ul className="footer-nav-list">
              <li className="footer-nav-item">
                <Link to="/workbook" className="footer-nav-link">
                  <BookOpen size={14} /> Buy Workbooks
                </Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/project" className="footer-nav-link">
                  <FileText size={14} /> Print PDFs
                </Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/notes" className="footer-nav-link">
                  <GraduationCap size={14} /> Notes
                </Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/recycle" className="footer-nav-link">
                  <Recycle size={14} /> Recycle Books
                </Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/project" className="footer-nav-link">
                  <FileText size={14} /> Projects
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Quick Links */}
          <div className="footer-col">
            <h4 className="footer-col-title">Quick Links</h4>
            <ul className="footer-nav-list">
              <li className="footer-nav-item">
                <Link to="/" className="footer-nav-link">Home</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/about" className="footer-nav-link">About Us</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/contact" className="footer-nav-link">Contact Us</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/contact" className="footer-nav-link">FAQ & Support</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/privacy" className="footer-nav-link">Privacy Policy</Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Account */}
          <div className="footer-col">
            <h4 className="footer-col-title">Account</h4>
            <ul className="footer-nav-list">
              <li className="footer-nav-item">
                <Link to="/signin" className="footer-nav-link">Sign In</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/signup" className="footer-nav-link">Sign Up</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/profile" className="footer-nav-link">My Profile</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/orders" className="footer-nav-link">Order History</Link>
              </li>
              <li className="footer-nav-item">
                <Link to="/cart" className="footer-nav-link">Shopping Cart</Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Contact & Support */}
          <div className="footer-col footer-col-contact">
            <h4 className="footer-col-title">Contact Us</h4>
            <div className="footer-contact-list">
              <div className="footer-contact-item">
                <Mail className="contact-icon" />
                <a href="mailto:support@padhaiexpress.com" className="contact-link">
                  support@padhaiexpress.com
                </a>
              </div>
              <div className="footer-contact-item">
                <Phone className="contact-icon" />
                <a href="tel:+919876543210" className="contact-link">
                  +91 98765 43210
                </a>
              </div>
              <div className="footer-contact-item">
                <MapPin className="contact-icon" />
                <span>Educational Hub Campus, India</span>
              </div>
              <div className="footer-contact-item">
                <Clock className="contact-icon" />
                <span>Mon - Sat: 9:00 AM - 7:00 PM</span>
              </div>
            </div>
          </div>
        </div>

        {/* Divider */}
        <div className="footer-divider"></div>

        {/* Bottom Bar */}
        <div className="footer-bottom-bar">
          <p className="footer-copy">&copy; 2026 PadhaiXpress. All rights reserved.</p>
          <div className="footer-legal-links">
            <Link to="/privacy" className="footer-legal-link">Privacy Policy</Link>
            <Link to="/terms" className="footer-legal-link">Terms and Conditions</Link>
            <Link to="/shipping" className="footer-legal-link">Shipping & Delivery</Link>
            <Link to="/cancellation" className="footer-legal-link">Cancellation & Refund</Link>
          </div>
          <p className="footer-credit">
            Made with <Heart size={14} className="heart-icon" /> for Students
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;