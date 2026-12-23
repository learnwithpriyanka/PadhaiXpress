import React from 'react';
import { ArrowRight, ShoppingBag, NotebookPen, FileText, Sparkles, Zap } from 'lucide-react';
import './Hero1.css';
import { Link, useNavigate } from 'react-router-dom';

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
                Workbooks, Print &amp; 
                <span className="hero-title-accent">Capstone Diary</span>
                {' — Sab Ek Jagah'}
              </h1>
              <p className="hero-description">
                Semester lab workbooks, project PDF printing aur capstone diary print & binding — KL University students ke liye, affordable prices par.
              </p>
            </div>

            {/* Quick Action Cards */}
            <div className="hero-actions">
              <Link to="/workbook" className="action-card">
                <div className="action-icon-wrapper action-icon-blue">
                  <ShoppingBag size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Buy Workbooks</div>
                  <div className="action-sub">Explore Catalog</div>
                </div>
              </Link>

              <Link to="/project" className="action-card">
                <div className="action-icon-wrapper action-icon-green">
                  <FileText size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Print PDFs</div>
                  <div className="action-sub">Fast Print Ready</div>
                </div>
              </Link>

              <Link to="/capstone-diary" className="action-card">
                <div className="action-icon-wrapper action-icon-orange">
                  <NotebookPen size={20} />
                </div>
                <div className="action-text-group">
                  <div className="action-title">Capstone Diary</div>
                  <div className="action-sub">Print &amp; Binding</div>
                </div>
              </Link>
            </div>

            {/* CTA & Trust Bar */}
            <div className="hero-cta-group">
              <button className="cta-button" onClick={() => navigate('/workbook')}>
                <span>Start Shopping</span>
                <ArrowRight className="cta-arrow" />
              </button>
              
              <div className="hero-trust-rating">
                <span className="rating-text">5,000+ books delivered · 2,000+ students · KL University, Vijayawada</span>
              </div>
            </div>
          </div>

          {/* Right Column Hero Image & Interactive Graphic */}
          <div className="hero-image-container">
            <div className="hero-image-glow"></div>
            <img
              src="/hero_education_banner.jpg"
              alt="PadhaiXpress workbooks, project printing and capstone diary"
              className="hero-image"
              width="1200"
              height="896"
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />

            {/* Floating Stat Badges */}
            <div className="floating-stat floating-stat-left">
              <div className="stat-icon-box">📚</div>
              <div>
                <div className="stat-number">Semester</div>
                <div className="stat-label">Workbooks</div>
              </div>
            </div>

            <div className="floating-stat floating-stat-right">
              <div className="stat-icon-box">⚡</div>
              <div>
                <div className="stat-number">Capstone</div>
                <div className="stat-label">Print &amp; Binding</div>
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