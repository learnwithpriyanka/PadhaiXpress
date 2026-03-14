import React, { useState } from 'react';

const ContactSection = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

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

  const contactMethods = [
    {
      icon: '💬',
      title: 'Feedback',
      description: 'Share your thoughts with us',
      action: () => {
        const element = document.querySelector('.contact-form-section');
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      },
      gradient: 'from-blue-500 to-blue-600'
    },
   
     {
      icon: '📞',
      title: 'Call Us for order related Support',
      description: '+91 8294291858',
      action: () => window.open('tel:+917667761697'),
      gradient: 'from-green-500 to-green-600'
    },
     {
      icon: '📞',
      title: 'Call Us for notes related Support',
      description: '+91 7564917119',
      action: () => window.open('tel:+917564917119'),
      gradient: 'from-green-500 to-green-600'
    },
       {
      icon: '📞',
      title: 'Call Us for technical related Support',
      description: '+91 7667761697',
      action: () => window.open('tel:+917564917119'),
      gradient: 'from-green-500 to-green-600'
    },
    
    {
      icon: '✉️',
      title: 'Email Us',
      description: 'support@padhaixpress.in',
      action: () => window.open('mailto:support@padhaixpress.in'),
      gradient: 'from-purple-500 to-purple-600'
    },
    {
      icon: '📱',
      title: 'Telegram',
      description: 'Join our channel',
      action: () => window.open('https://t.me/padhaixpress', '_blank'),
      gradient: 'from-blue-400 to-blue-500'
    },
    {
      icon: '📷',
      title: 'Instagram',
      description: 'Follow us on Instagram',
      action: () => window.open('https://instagram.com/padhaixpress', '_blank'),
      gradient: 'from-pink-500 to-rose-500'
    }
  ];

  const styles = {
    contactSectionRoot: {
      fontFamily: "'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      lineHeight: '1.6',
      color: '#333',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      minHeight: '100vh',
      width: '100%'
    },
    heroSection: {
      position: 'relative',
      minHeight: '60vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      color: 'white',
      overflow: 'hidden',
      padding: '2rem'
    },
    heroContent: {
      zIndex: 2,
      maxWidth: '800px',
      padding: '0 20px'
    },
    heroTitle: {
      fontSize: 'clamp(2.5rem, 6vw, 4rem)',
      fontWeight: '700',
      marginBottom: '1rem',
      textShadow: '2px 2px 4px rgba(0, 0, 0, 0.3)',
      animation: 'fadeInUp 1s ease-out'
    },
    heroSubtitle: {
      fontSize: 'clamp(1.1rem, 3vw, 1.5rem)',
      opacity: '0.95',
      fontWeight: '300',
      lineHeight: '1.5',
      animation: 'fadeInUp 1s ease-out 0.3s both'
    },
    contactCardsSection: {
      padding: '80px 0',
      background: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(20px)',
      position: 'relative'
    },
    container: {
      maxWidth: '1400px',
      margin: '0 auto',
      padding: '0 20px',
      width: '100%'
    },
    sectionHeader: {
      textAlign: 'center',
      marginBottom: '3rem'
    },
    contactCardsGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
      gap: '25px',
      maxWidth: '1400px',
      margin: '0 auto'
    },
    contactCard: {
      background: 'white',
      borderRadius: '20px',
      padding: '35px 25px',
      textAlign: 'center',
      boxShadow: '0 8px 25px rgba(0, 0, 0, 0.08)',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      cursor: 'pointer',
      border: '2px solid transparent',
      position: 'relative',
      overflow: 'hidden',
      height: '220px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center'
    },
    cardIcon: {
      width: '60px',
      height: '60px',
      margin: '0 auto 15px',
      background: 'linear-gradient(135deg, #667eea, #764ba2)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '1.5rem',
      color: 'white',
      transition: 'all 0.3s ease',
      flexShrink: 0
    },
    contactFormSection: {
      background: 'white',
      padding: '80px 0',
      minHeight: '600px'
    },
    contentGrid: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '60px',
      alignItems: 'start'
    },
    formSection: {
      background: '#f8fafc',
      borderRadius: '20px',
      padding: '40px',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e2e8f0'
    },
    formHeader: {
      marginBottom: '30px'
    },
    contactForm: {
      display: 'flex',
      flexDirection: 'column',
      gap: '20px'
    },
    formRow: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '20px'
    },
    formGroup: {
      display: 'flex',
      flexDirection: 'column'
    },
    formLabel: {
      fontWeight: '500',
      color: '#374151',
      marginBottom: '8px',
      fontSize: '0.95rem'
    },
    formInput: {
      padding: '15px',
      border: '2px solid #e2e8f0',
      borderRadius: '10px',
      fontSize: '1rem',
      transition: 'all 0.3s ease',
      fontFamily: 'inherit',
      outline: 'none'
    },
    formTextarea: {
      padding: '15px',
      border: '2px solid #e2e8f0',
      borderRadius: '10px',
      fontSize: '1rem',
      transition: 'all 0.3s ease',
      fontFamily: 'inherit',
      resize: 'vertical',
      minHeight: '120px',
      outline: 'none'
    },
    submitBtn: {
      background: 'linear-gradient(135deg, #667eea, #764ba2)',
      color: 'white',
      border: 'none',
      padding: '16px 32px',
      borderRadius: '10px',
      fontSize: '1.1rem',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      marginTop: '10px',
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px'
    },
    spinner: {
      width: '20px',
      height: '20px',
      border: '2px solid rgba(255, 255, 255, 0.3)',
      borderTop: '2px solid white',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    },
    statusMessage: {
      padding: '15px',
      borderRadius: '10px',
      marginTop: '10px',
      textAlign: 'center',
      fontWeight: '500'
    },
    infoSection: {
      display: 'flex',
      flexDirection: 'column',
      gap: '30px'
    },
    addressCard: {
      background: '#f8fafc',
      borderRadius: '20px',
      padding: '40px',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e2e8f0',
      transition: 'all 0.3s ease'
    },
    addressHeader: {
      display: 'flex',
      alignItems: 'center',
      gap: '15px',
      marginBottom: '30px'
    },
    addressIcon: {
      width: '60px',
      height: '60px',
      background: 'linear-gradient(135deg, #667eea, #764ba2)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '1.5rem',
      color: 'white'
    },
    addressActions: {
      display: 'flex',
      gap: '15px',
      flexWrap: 'wrap'
    },
    mapBtn: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '8px',
      background: 'linear-gradient(135deg, #667eea, #764ba2)',
      color: 'white',
      textDecoration: 'none',
      padding: '12px 24px',
      borderRadius: '10px',
      fontWeight: '600',
      transition: 'all 0.3s ease',
      border: 'none',
      cursor: 'pointer'
    },
    officeHours: {
      background: '#f8fafc',
      borderRadius: '20px',
      padding: '30px',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e2e8f0'
    },
    hoursHeader: {
      display: 'flex',
      alignItems: 'center',
      gap: '15px',
      marginBottom: '20px'
    },
    hoursIcon: {
      width: '50px',
      height: '50px',
      background: 'linear-gradient(135deg, #667eea, #764ba2)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '1.2rem',
      color: 'white'
    },
    hoursGrid: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    },
    hourItem: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '10px 0',
      borderBottom: '1px solid #e2e8f0'
    },
    responseTime: {
      background: '#f8fafc',
      borderRadius: '20px',
      padding: '30px',
      boxShadow: '0 10px 30px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e2e8f0'
    },
    responseHeader: {
      display: 'flex',
      alignItems: 'center',
      gap: '15px',
      marginBottom: '20px'
    },
    responseIcon: {
      width: '50px',
      height: '50px',
      background: 'linear-gradient(135deg, #10b981, #059669)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '1.2rem',
      color: 'white'
    },
    responseContent: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px'
    },
    responseItem: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '10px 0',
      borderBottom: '1px solid #e2e8f0'
    }
  };

  // Media query styles applied via className
  const mediaStyles = `
    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(30px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }

    .contact-card:hover {
      transform: translateY(-8px);
      box-shadow: 0 15px 35px rgba(102, 126, 234, 0.15);
      border-color: #667eea;
    }

    .contact-card:hover .card-icon {
      transform: scale(1.1);
    }

    .form-input:focus,
    .form-textarea:focus {
      border-color: #667eea;
      box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 10px 20px rgba(102, 126, 234, 0.3);
    }

    .submit-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
      transform: none;
    }

    .map-btn:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 20px rgba(102, 126, 234, 0.3);
    }

    .address-card:hover {
      border-color: #667eea;
      transform: translateY(-5px);
    }

    .status-message.success {
      background: #d4edda;
      color: #155724;
      border: 1px solid #c3e6cb;
    }

    .status-message.error {
      background: #f8d7da;
      color: #721c24;
      border: 1px solid #f5c6cb;
    }

    @media (max-width: 768px) {
      .content-grid {
        grid-template-columns: 1fr !important;
        gap: 40px !important;
      }
      
      .form-row {
        grid-template-columns: 1fr !important;
      }
      
      .contact-cards-grid {
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)) !important;
        gap: 20px !important;
      }
      
      .contact-card {
        height: 180px !important;
        padding: 25px 15px !important;
      }
      
      .hero-section {
        min-height: 50vh !important;
      }
      
      .address-header,
      .hours-header,
      .response-header {
        flex-direction: column !important;
        text-align: center !important;
        gap: 10px !important;
      }
    }

    @media (max-width: 480px) {
      .contact-cards-grid {
        grid-template-columns: 1fr !important;
      }
      
      .contact-card {
        height: 160px !important;
      }
      
      .address-actions {
        flex-direction: column !important;
      }
      
      .map-btn {
        width: 100% !important;
        justify-content: center !important;
      }
    }
  `;

  return (
    <>
      <style>{mediaStyles}</style>
      <div style={styles.contactSectionRoot}>
        {/* Hero Section */}
        <div style={styles.heroSection}>
          <div style={styles.heroContent}>
            <h1 style={styles.heroTitle}>Get In Touch</h1>
            <p style={styles.heroSubtitle}>
              We're here to help and answer any question you might have. 
              We look forward to hearing from you.
            </p>
          </div>
        </div>

        {/* Contact Methods Cards */}
        <div style={styles.contactCardsSection}>
          <div style={styles.container}>
            <div style={styles.sectionHeader}>
              <h2 style={{ fontSize: '2.5rem', fontWeight: '700', color: '#374151', marginBottom: '0.5rem' }}>
                Choose Your Preferred Way to Connect
              </h2>
              <p style={{ color: '#6b7280', fontSize: '1.2rem' }}>
                We're available through multiple channels to assist you
              </p>
            </div>
            <div style={styles.contactCardsGrid}>
              {contactMethods.map((method, index) => (
                <div 
                  key={index}
                  className="contact-card"
                  style={styles.contactCard}
                  onClick={method.action}
                >
                  <div className="card-icon" style={styles.cardIcon}>
                    <span>{method.icon}</span>
                  </div>
                  <h3 style={{ fontSize: '1.2rem', marginBottom: '8px', color: '#374151', fontWeight: '600' }}>
                    {method.title}
                  </h3>
                  <p style={{ color: '#6b7280', fontSize: '0.9rem', margin: 0 }}>
                    {method.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Main Content Section */}
        <div className="contact-form-section" style={styles.contactFormSection}>
          <div style={styles.container}>
            <div className="content-grid" style={styles.contentGrid}>
              {/* Contact Form */}
              <div style={styles.formSection}>
                <div style={styles.formHeader}>
                  <h2 style={{ fontSize: '2rem', color: '#374151', marginBottom: '10px', fontWeight: '600' }}>
                    Send us a Message
                  </h2>
                  <p style={{ color: '#6b7280', fontSize: '1rem' }}>
                    Fill out the form below and we'll get back to you as soon as possible.
                  </p>
                </div>
                
                <div style={styles.contactForm} onSubmit={handleSubmit}>
                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel} htmlFor="name">Full Name *</label>
                      <input
                        style={styles.formInput}
                        className="form-input"
                        type="text"
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        required
                        placeholder="Enter your full name"
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel} htmlFor="email">Email Address *</label>
                      <input
                        style={styles.formInput}
                        className="form-input"
                        type="email"
                        id="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        required
                        placeholder="Enter your email"
                      />
                    </div>
                  </div>
                  
                  <div style={styles.formRow}>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel} htmlFor="phone">Phone Number</label>
                      <input
                        style={styles.formInput}
                        className="form-input"
                        type="tel"
                        id="phone"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="Enter your phone number"
                      />
                    </div>
                    <div style={styles.formGroup}>
                      <label style={styles.formLabel} htmlFor="subject">Subject *</label>
                      <input
                        style={styles.formInput}
                        className="form-input"
                        type="text"
                        id="subject"
                        name="subject"
                        value={formData.subject}
                        onChange={handleInputChange}
                        required
                        placeholder="What's this about?"
                      />
                    </div>
                  </div>
                  
                  <div style={styles.formGroup}>
                    <label style={styles.formLabel} htmlFor="message">Message *</label>
                    <textarea
                      style={styles.formTextarea}
                      className="form-textarea"
                      id="message"
                      name="message"
                      value={formData.message}
                      onChange={handleInputChange}
                      required
                      placeholder="Tell us more about your inquiry..."
                      rows="5"
                    ></textarea>
                  </div>
                  
                  <button 
                    type="button"
                    style={styles.submitBtn}
                    className="submit-btn"
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <div style={styles.spinner}></div>
                        Sending...
                      </>
                    ) : (
                      <>
                        Send Message
                        <span>→</span>
                      </>
                    )}
                  </button>
                  
                  {submitStatus && (
                    <div style={styles.statusMessage} className={`status-message ${submitStatus}`}>
                      {submitStatus === 'success' 
                        ? '✅ Message sent successfully! We\'ll get back to you soon.'
                        : '❌ Failed to send message. Please try again.'
                      }
                    </div>
                  )}
                </div>
              </div>

              {/* Contact Information */}
              <div style={styles.infoSection}>
                <div style={styles.addressCard} className="address-card">
                  <div style={styles.addressHeader} className="address-header">
                    <div style={styles.addressIcon}>
                      <span>🏢</span>
                    </div>
                    <h2 style={{ fontSize: '1.8rem', color: '#374151', fontWeight: '600', margin: 0 }}>
                      Visit Our Office
                    </h2>
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.3rem', color: '#374151', marginBottom: '15px', fontWeight: '600' }}>
                      PadhaiXpress Headquarters
                    </h3>
                    <p style={{ color: '#6b7280', fontSize: '1rem', lineHeight: '1.6', marginBottom: '25px' }}>
                      123 Education Street<br />
                      Vijayawada, Andhra Pradesh<br />
                      India - 520001
                    </p>
                    <div style={styles.addressActions}>
                      <button style={styles.mapBtn} className="map-btn" onClick={() => window.open('https://maps.google.com', '_blank')}>
                        <span>🗺️</span>
                        View on Map
                      </button>
                      <button style={styles.mapBtn} className="map-btn" onClick={() => window.open('https://maps.google.com', '_blank')}>
                        <span>🧭</span>
                        Get Directions
                      </button>
                    </div>
                  </div>
                </div>

                <div style={styles.officeHours}>
                  <div style={styles.hoursHeader} className="hours-header">
                    <div style={styles.hoursIcon}>
                      <span>⏰</span>
                    </div>
                    <h3 style={{ fontSize: '1.5rem', color: '#374151', fontWeight: '600', margin: 0 }}>
                      Office Hours
                    </h3>
                  </div>
                  <div style={styles.hoursGrid}>
                    <div style={styles.hourItem}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Monday - Friday</span>
                      <span style={{ color: '#666', fontWeight: '400' }}>9:00 AM - 6:00 PM</span>
                    </div>
                    <div style={styles.hourItem}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Saturday</span>
                      <span style={{ color: '#666', fontWeight: '400' }}>10:00 AM - 4:00 PM</span>
                    </div>
                    <div style={{...styles.hourItem, borderBottom: 'none'}}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Sunday</span>
                      <span style={{ color: '#666', fontWeight: '400' }}>Closed</span>
                    </div>
                  </div>
                </div>

                <div style={styles.responseTime}>
                  <div style={styles.responseHeader} className="response-header">
                    <div style={styles.responseIcon}>
                      <span>⚡</span>
                    </div>
                    <h3 style={{ fontSize: '1.5rem', color: '#374151', fontWeight: '600', margin: 0 }}>
                      Response Time
                    </h3>
                  </div>
                  <div style={styles.responseContent}>
                    <div style={styles.responseItem}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Email</span>
                      <span style={{ color: '#10b981', fontWeight: '600' }}>Within 2 hours</span>
                    </div>
                    <div style={styles.responseItem}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Phone</span>
                      <span style={{ color: '#10b981', fontWeight: '600' }}>Immediate</span>
                    </div>
                    <div style={{...styles.responseItem, borderBottom: 'none'}}>
                      <span style={{ fontWeight: '500', color: '#333' }}>Telegram</span>
                      <span style={{ color: '#10b981', fontWeight: '600' }}>Within 1 hour</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ContactSection;