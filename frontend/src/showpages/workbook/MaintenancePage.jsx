import React from 'react';
import { Wrench, Clock, Phone, BookOpen, Zap } from 'lucide-react';
import './Maint.css';
const MaintenancePage = () => {
  return (
    <div className="project-maintenance-container">
      <div className="project-content-wrapper">
        {/* Main Card */}
        <div className="main-card">
          {/* Animated Icon */}
          <div className="icon-container">
            <div className="main-icon">
              <Wrench className="wrench-icon" />
            </div>
            <div className="lightning-badge">
              <Zap className="zap-icon" />
            </div>
          </div>

          {/* Title */}
          <h1 className="main-title">
          Lab Workbook Section Under Maintenance
          </h1>

          {/* Subtitle */}
          <p className="subtitle">
            We are currently updating our lab workbook section with exciting new features. Please check back soon to see what's new and improved.
          </p>

          {/* Status Badge */}
          <div className="status-badge">
            <Clock className="clock-icon" />
            <span>Updates in Progress</span>
          </div>

          {/* Lab Workbook Section */}
          <div className="lab-workbook-section">
            <div className="section-header">
              <BookOpen className="book-icon" />
              <h2>Lab Workbook Section</h2>
            </div>
            
            <div className="important-note">
              <h3 className="note-title">
                <span className="pulse-dot"></span>
                Important Note
              </h3>
                <p className="note-text">   if any query related to the previous order contact me as soon as possible.</p>
              <p>

              </p>
            </div>

            {/* Contact Information */}
            <div className="contact-section">
              <div className="contact-header">
                <Phone className="phone-icon" />
                <span>Quick Support</span>
              </div>
              <a 
                href="tel:7667761697" 
                className="contact-button"
              >
                📞 Call: 7667761697
              </a>
              <p>
                ⚡ Available within 5 minutes
              </p>
            </div>
          </div>

          {/* Progress Animation */}
          <div className="progress-bar">
            <div className="progress-fill"></div>
          </div>

          {/* Footer Text */}
          <p>
            Thank you for your patience while we make improvements
          </p>
        </div>

        {/* Floating Elements */}
        <div className="floating-element-1"></div>
        <div className="floating-element-2"></div>
        <div className="floating-element-3"></div>
      </div>
    </div>
  );
};

export default MaintenancePage;