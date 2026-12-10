import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Phone, 
  Mail, 
  MessageSquare, 
  Send, 
  Clock, 
  MapPin, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  ChevronDown, 
  ShieldCheck, 
  Zap, 
  Users, 
  BookOpen, 
  Headphones, 
  ArrowRight,
  ExternalLink,
  Laptop
} from 'lucide-react';
import MapComponent from './MapComponent';
import './Contact.css';

const ContactMe = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);
  const [activeFaq, setActiveFaq] = useState(null);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulate API call
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      setSubmitStatus('success');
      setFormData({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
      });
    } catch (error) {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }

    // Clear status after 5 seconds
    setTimeout(() => setSubmitStatus(null), 5000);
  };

  const scrollToForm = () => {
    const element = document.querySelector('.contact-form-section');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const toggleFaq = (index) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  const contactMethods = [
    {
      icon: <MessageSquare size={22} />,
      title: 'Feedback & Inquiry',
      description: 'Share your thoughts or ask questions',
      info: 'Online Form',
      action: scrollToForm,
      badge: 'Quick Response'
    },
    {
      icon: <Phone size={22} />,
      title: 'Order Support',
      description: 'Queries regarding workbook orders & delivery',
      info: '+91 8294291858',
      action: () => window.open('tel:+918294291858'),
      badge: 'Order Line'
    },
    {
      icon: <BookOpen size={22} />,
      title: 'Notes Support',
      description: 'Help with digital notes & study guides',
      info: '+91 7564917119',
      action: () => window.open('tel:+917564917119'),
      badge: 'Notes Line'
    },
    {
      icon: <Headphones size={22} />,
      title: 'Technical Support',
      description: 'Technical issues & account assistance',
      info: '+91 7667761697',
      action: () => window.open('tel:+917667761697'),
      badge: 'Tech Support'
    },
    {
      icon: <Mail size={22} />,
      title: 'Email Us',
      description: 'Send us detailed requests or proposals',
      info: 'support@padhaixpress.in',
      action: () => window.open('mailto:support@padhaixpress.in'),
      badge: 'Email Line'
    },
    {
      icon: <Send size={22} />,
      title: 'Telegram Channel',
      description: 'Join for instant updates & notes',
      info: '@padhaixpress',
      action: () => window.open('https://t.me/padhaiexpress', '_blank'),
      badge: 'Community'
    },
    {
      icon: <Sparkles size={22} />,
      title: 'Instagram',
      description: 'Follow our official Instagram page',
      info: '@padhaixpress',
      action: () => window.open('https://instagram.com/padhaixpress', '_blank'),
      badge: 'Social'
    },
    {
      icon: <Users size={22} />,
      title: 'LinkedIn',
      description: 'Connect with our professional network',
      info: 'PadhaiXpress',
      action: () => window.open('https://linkedin.com', '_blank'),
      badge: 'Network'
    }
  ];

  const faqs = [
    {
      q: 'How long does support usually take to respond?',
      a: 'Our support team typically responds within 15–30 minutes during standard operating hours (Mon-Sat, 9:00 AM - 7:00 PM). Inquiries sent after hours are answered early next morning.'
    },
    {
      q: 'How can I track my printed workbook or project order?',
      a: 'Once your order is verified, you can view real-time status under My Profile > Order History, complete with print status and doorstep delivery tracking updates.'
    },
    {
      q: 'How do I upload custom project PDFs for fast printing?',
      a: 'Head to the Print PDFs page, select your binding and paper preferences, drag-and-drop your project file, and submit your order in under 2 minutes.'
    },
    {
      q: 'What is the refund or order cancellation policy?',
      a: 'Cancellations and refunds are handled promptly per our Cancellation & Refund Policy. Orders can be cancelled prior to printing dispatch with instant refund processing.'
    }
  ];

  return (
    <div className="contact-root-wrapper">
      {/* 1. HERO SECTION */}
      <section className="contact-hero-section">
        <div className="contact-hero-container">
          <div className="contact-hero-grid">
            <div className="contact-hero-content">
              <div className="contact-badge">
                <Sparkles size={14} className="sparkle-icon" />
                <span>📞 Contact Us</span>
              </div>

              <h1 className="contact-hero-title">
                Let's Build Something <span className="title-gradient-orange">Amazing</span> Together
              </h1>

              <p className="contact-hero-desc">
                We're always here to help. Whether you have questions, feedback, partnership opportunities, or technical issues, our team is ready to assist you.
              </p>

              <div className="contact-hero-buttons">
                <button className="btn-primary-gradient" onClick={scrollToForm}>
                  <span>Contact Support</span>
                  <ArrowRight size={16} />
                </button>
                <button className="btn-glass-secondary" onClick={scrollToForm}>
                  <span>Send Message</span>
                </button>
              </div>
            </div>

            {/* Right Hero Visual & Floating Stat Cards */}
            <div className="contact-hero-visual">
              <div className="hero-glow-blob"></div>
              <div className="hero-visual-card glass-panel">
                <img
                  src="/hero_education_banner.jpg"
                  alt="PadhaiXpress Support Team"
                  className="contact-hero-img"
                />

                <div className="contact-floating-badge badge-top-left">
                  <Clock size={16} color="#ea580c" />
                  <div>
                    <div className="f-badge-val">24/7 Support</div>
                    <div className="f-badge-sub">Always Online</div>
                  </div>
                </div>

                <div className="contact-floating-badge badge-bottom-right">
                  <Zap size={16} color="#16a34a" />
                  <div>
                    <div className="f-badge-val">&lt; 15 Mins</div>
                    <div className="f-badge-sub">Fast Response</div>
                  </div>
                </div>

                <div className="contact-floating-badge badge-center-bottom">
                  <Users size={15} color="#ea580c" />
                  <span>5,000+ Students Supported</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 4-COLUMN CONTACT METHODS GRID */}
      <section className="contact-section methods-section">
        <div className="contact-section-header">
          <span className="section-subtitle">Reach Out Directly</span>
          <h2 className="section-title">Dedicated Support Lines</h2>
          <p className="section-desc">Choose the most convenient channel to get in touch with our specialists.</p>
        </div>

        <div className="contact-methods-grid">
          {contactMethods.map((method, index) => (
            <div 
              key={index} 
              className="method-card glass-panel"
              onClick={method.action}
            >
              <div className="method-top-bar">
                <div className="method-icon-circle">{method.icon}</div>
                <span className="method-badge-tag">{method.badge}</span>
              </div>
              <h4 className="method-title">{method.title}</h4>
              <p className="method-desc">{method.description}</p>
              <div className="method-info-action">
                <span className="method-info-text">{method.info}</span>
                <ExternalLink size={14} className="method-arrow" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. CONTACT FORM & OFFICE INFORMATION PANEL */}
      <section className="contact-section contact-form-section">
        <div className="form-info-grid">
          {/* Left: Modern Form */}
          <div className="form-container-card glass-panel">
            <div className="form-card-header">
              <h3 className="form-title">Send Us a Message</h3>
              <p className="form-subtitle">Fill out the details below and our team will get back to you shortly.</p>
            </div>

            <form onSubmit={handleSubmit} className="modern-contact-form">
              <div className="form-grid-2col">
                <div className="form-field-group">
                  <label className="field-label">Your Name</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="e.g. Rahul Sharma"
                    required
                    className="field-input"
                  />
                </div>

                <div className="form-field-group">
                  <label className="field-label">Email Address</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="e.g. rahul@student.com"
                    required
                    className="field-input"
                  />
                </div>
              </div>

              <div className="form-grid-2col">
                <div className="form-field-group">
                  <label className="field-label">Phone Number</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="+91 98765 43210"
                    className="field-input"
                  />
                </div>

                <div className="form-field-group">
                  <label className="field-label">Subject</label>
                  <input
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleInputChange}
                    placeholder="e.g. Order Inquiry / Print Issue"
                    required
                    className="field-input"
                  />
                </div>
              </div>

              <div className="form-field-group">
                <label className="field-label">Your Message</label>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Describe your inquiry in detail..."
                  rows={4}
                  required
                  className="field-textarea"
                ></textarea>
              </div>

              <button type="submit" disabled={isSubmitting} className="form-submit-btn">
                {isSubmitting ? (
                  <>
                    <div className="spinner-loader"></div>
                    <span>Sending Message...</span>
                  </>
                ) : (
                  <>
                    <span>Send Message</span>
                    <Send size={16} />
                  </>
                )}
              </button>

              {submitStatus === 'success' && (
                <div className="status-banner success-banner">
                  <CheckCircle2 size={18} />
                  <span>Your message has been sent successfully! We will contact you soon.</span>
                </div>
              )}

              {submitStatus === 'error' && (
                <div className="status-banner error-banner">
                  <AlertCircle size={18} />
                  <span>Failed to send message. Please try again or call our support lines.</span>
                </div>
              )}
            </form>
          </div>

          {/* Right: Merged Office Info & Leaflet Map */}
          <div className="info-map-column">
            {/* Unified Office Info Panel */}
            <div className="office-info-panel glass-panel">
              <h3 className="office-panel-title">Headquarters & Support Details</h3>

              <div className="office-items-list">
                <div className="office-item">
                  <div className="office-icon-box"><MapPin size={18} /></div>
                  <div>
                    <div className="office-item-title">Campus Location</div>
                    <div className="office-item-desc">Student Educational Hub, New Delhi / Vijayawada Campus, India</div>
                  </div>
                </div>

                <div className="office-item">
                  <div className="office-icon-box"><Clock size={18} /></div>
                  <div>
                    <div className="office-item-title">Working Hours</div>
                    <div className="office-item-desc">Monday - Saturday: 9:00 AM - 7:00 PM IST</div>
                  </div>
                </div>

                <div className="office-item">
                  <div className="office-icon-box"><Zap size={18} /></div>
                  <div>
                    <div className="office-item-title">Expected Response Time</div>
                    <div className="office-item-desc">Under 15 minutes during operating hours</div>
                  </div>
                </div>

                <div className="office-item">
                  <div className="office-icon-box"><Mail size={18} /></div>
                  <div>
                    <div className="office-item-title">Official Support Email</div>
                    <div className="office-item-desc">support@padhaixpress.in</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Glass Map Frame */}
            <div className="map-frame-card glass-panel">
              <MapComponent />
            </div>
          </div>
        </div>
      </section>

      {/* 4. FREQUENTLY ASKED QUESTIONS (FAQ Accordion) */}
      <section className="contact-section faq-section">
        <div className="contact-section-header">
          <span className="section-subtitle">FAQ</span>
          <h2 className="section-title">Frequently Asked Questions</h2>
          <p className="section-desc">Quick answers to common questions about support, orders, and services.</p>
        </div>

        <div className="faq-accordion-list">
          {faqs.map((faq, index) => (
            <div 
              key={index} 
              className={`faq-item-card glass-panel ${activeFaq === index ? 'faq-active' : ''}`}
              onClick={() => toggleFaq(index)}
            >
              <div className="faq-question-bar">
                <div className="faq-question-title">
                  <HelpCircle size={18} className="faq-q-icon" />
                  <span>{faq.q}</span>
                </div>
                <ChevronDown size={18} className={`faq-arrow-icon ${activeFaq === index ? 'arrow-rotated' : ''}`} />
              </div>
              {activeFaq === index && (
                <div className="faq-answer-body">
                  <p>{faq.a}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5. TRUST STATISTICS SECTION */}
      <section className="contact-section trust-section">
        <div className="trust-panel glass-panel">
          <div className="trust-grid">
            <div className="trust-item">
              <div className="trust-val">5,000+</div>
              <div className="trust-lbl">Happy Students</div>
            </div>

            <div className="trust-item">
              <div className="trust-val">2,500+</div>
              <div className="trust-lbl">Books Delivered</div>
            </div>

            <div className="trust-item">
              <div className="trust-val">99%</div>
              <div className="trust-lbl">Support Satisfaction</div>
            </div>

            <div className="trust-item">
              <div className="trust-val">&lt; 15 Mins</div>
              <div className="trust-lbl">Avg. Response Time</div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. SOCIAL MEDIA SECTION */}
      <section className="contact-section social-section">
        <div className="contact-section-header">
          <span className="section-subtitle">Stay Connected</span>
          <h2 className="section-title">Follow Us on Social Media</h2>
        </div>

        <div className="social-cards-grid">
          <a href="https://instagram.com/padhaixpress" target="_blank" rel="noopener noreferrer" className="social-card-item glass-panel">
            <div className="social-icon-wrapper insta-bg"><i className="fa-brands fa-instagram"></i></div>
            <h4>Instagram</h4>
            <p>@padhaixpress</p>
          </a>

          <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="social-card-item glass-panel">
            <div className="social-icon-wrapper linkedin-bg"><i className="fa-brands fa-linkedin-in"></i></div>
            <h4>LinkedIn</h4>
            <p>PadhaiXpress</p>
          </a>

          <a href="https://t.me/padhaiexpress" target="_blank" rel="noopener noreferrer" className="social-card-item glass-panel">
            <div className="social-icon-wrapper telegram-bg"><i className="fa-brands fa-telegram"></i></div>
            <h4>Telegram</h4>
            <p>@padhaiexpress</p>
          </a>

          <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" className="social-card-item glass-panel">
            <div className="social-icon-wrapper youtube-bg"><i className="fa-brands fa-youtube"></i></div>
            <h4>YouTube</h4>
            <p>PadhaiXpress Tutorials</p>
          </a>
        </div>
      </section>

      {/* 7. CALL TO ACTION BANNER */}
      <section className="contact-section cta-banner-section">
        <div className="cta-banner-card glass-panel">
          <div className="cta-banner-content">
            <h2>Need Immediate Assistance?</h2>
            <p>Our student support specialists are online and ready to help you with workbooks, notes, or custom PDF orders.</p>
            <div className="cta-banner-buttons">
              <button className="btn-primary-gradient" onClick={scrollToForm}>
                <span>Contact Support</span>
                <ArrowRight size={16} />
              </button>
              <Link to="/workbook" className="btn-glass-secondary">
                <span>Browse Resources</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ContactMe;