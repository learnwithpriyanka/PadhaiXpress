import React from 'react';
import { ArrowRight, ShoppingBag, Recycle, FileText, Sparkles, Star, Zap } from 'lucide-react';
import './Hero1.css';
import { useNavigate } from 'react-router-dom';

const Hero1 = () => {
  const navigate = useNavigate();
  return (
    <section className="hero-section">
      {/* Background Glows & Grid Pattern */}
      <div className="hero-bg-glow hero-bg-glow-orange"></div>
      <div className="hero-bg-glow hero-bg-glow-blue"></div>
      <div className="hero-bg-glow hero-bg-glow-green"></div>
      <div className="hero-bg-grid-pattern"></div>

      {/* Floating Background Micro Icons */}
      <div className="hero-floating-shape shape-1">🎓</div>
      <div className="hero-floating-shape shape-2">📚</div>
      <div className="hero-floating-shape shape-3">✨</div>
      <div className="hero-floating-shape shape-4">🌿</div>
      <div className="hero-floating-shape shape-5">⚡</div>

      <div className="hero-container">
        <div className="hero-grid">
          {/* Left Column Content */}
          <div className="hero-content">
            <div className="hero-badge-tag">
              <Sparkles size={14} className="badge-sparkle-icon" />
              <span>Educational Hub for Students & Learners</span>
            </div>

            {/* Discount Banner */}
            <div className="hero-discount-banner">
              <span className="discount-badge">🎉 SPECIAL OFFER</span>
              <span className="discount-text"><strong>New prices</strong> on workbooks!</span>
            </div>

            <div className="hero-text">
              <h1 className="hero-title">
                Buy, Print & 
                <span className="hero-title-accent">Recycle</span>
                Educational Materials
              </h1>
              <p className="hero-description">
                Your one-stop marketplace for workbooks, print-ready PDFs, and eco-friendly book recycling. Quality education materials at affordable prices.
              </p>
            </div>

            {/* Quick Action Cards */}
            <div className="hero-actions">
              <div className="action-card" onClick={() => navigate('/workbook')}>
                <div className="action-icon-wrapper action-icon-blue">
                  <ShoppingBag size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Buy Workbooks</div>
                  <div className="action-sub">Explore Catalog</div>
                </div>
              </div>

              <div className="action-card" onClick={() => navigate('/project')}>
                <div className="action-icon-wrapper action-icon-green">
                  <FileText size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Print PDFs</div>
                  <div className="action-sub">Fast Print Ready</div>
                </div>
              </div>

              <div className="action-card" onClick={() => navigate('/recycle')}>
                <div className="action-icon-wrapper action-icon-orange">
                  <Recycle size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Recycle Books</div>
                  <div className="action-sub">Eco Rewards</div>
                </div>
              </div>
            </div>

            {/* CTA & Trust Bar */}
            <div className="hero-cta-group">
              <button className="cta-button" onClick={() => navigate('/workbook')}>
                <span>Start Shopping</span>
                <ArrowRight className="cta-arrow" />
              </button>
              
              <div className="hero-trust-rating">
                <div className="rating-stars">
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                  <Star size={14} fill="#f59e0b" color="#f59e0b" />
                </div>
                <span className="rating-text">4.9/5 from 1,000+ Students</span>
              </div>
            </div>
          </div>

          {/* Right Column Hero Image & Interactive Graphic */}
          <div className="hero-image-container">
            <div className="hero-image-glow"></div>
            <img
              src="/hero_education_banner.jpg"
              alt="Educational Workbooks, Print PDFs and Eco Recycling"
              className="hero-image"
            />

            {/* Floating Stat Badges */}
            <div className="floating-stat floating-stat-left">
              <div className="stat-icon-box">📚</div>
              <div>
                <div className="stat-number">500+</div>
                <div className="stat-label">Workbooks</div>
              </div>
            </div>

            <div className="floating-stat floating-stat-right">
              <div className="stat-icon-box">⚡</div>
              <div>
                <div className="stat-number">100%</div>
                <div className="stat-label">Eco Friendly</div>
              </div>
            </div>

            <div className="floating-stat floating-stat-center">
              <Zap size={14} color="#ea580c" />
              <span>Fast Doorstep Delivery</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero1;