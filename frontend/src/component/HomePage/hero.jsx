import React from 'react';
import './HomePage.css';
import { Link } from 'react-router-dom';
import { 
  Sparkles, 
  BookOpen, 
  Printer, 
  NotebookPen, 
  FileText, 
  ArrowRight 
} from 'lucide-react';

function Hero() {
  return (
    <section className="services-section-wrapper">
      {/* Section Header */}
      <div className="services-header-box">
        <div className="services-badge">
          <Sparkles size={14} className="badge-sparkle-icon" />
          <span>Our Services</span>
        </div>
        <h2 className="services-main-heading">Everything You Need in One Place</h2>
        <p className="services-sub-description">
          Order lab workbooks, print your project PDF, print your capstone diary, and access study notes—all from one platform.
        </p>
      </div>

      {/* 4-Column Responsive Services Grid */}
      <div className="services-grid-container">
        {/* Card 1: Lab Workbook */}
        <Link to="/workbook" className="service-card-item">
          <div className="card-image-box">
            <img loading="lazy" decoding="async" width="992" height="518" src="/media/image/klimage.png" alt="Lab Workbook" className="service-img" />
          </div>

          <div className="card-content-body">
            <div className="card-icon-badge">
              <BookOpen size={24} />
            </div>
            <div className="card-info-stack">
              <h3 className="service-title">Lab Workbook</h3>
              <p className="service-desc">Lab workbooks for KL University courses.</p>
            </div>
          </div>

          <div className="card-action-bar">
            <span className="explore-pill-btn">
              <span>Explore</span>
              <ArrowRight size={16} className="btn-arrow-icon" />
            </span>
          </div>
        </Link>

        {/* Card 2: Print Your Project */}
        <Link to="/project" className="service-card-item">
          <div className="card-image-box">
            <img loading="lazy" decoding="async" width="882" height="494" src="/media/image/print.png" alt="Print Your Project" className="service-img" />
          </div>

          <div className="card-content-body">
            <div className="card-icon-badge">
              <Printer size={24} />
            </div>
            <div className="card-info-stack">
              <h3 className="service-title">Print Your Project</h3>
              <p className="service-desc">High-quality document & project printing.</p>
            </div>
          </div>

          <div className="card-action-bar">
            <span className="explore-pill-btn">
              <span>Explore</span>
              <ArrowRight size={16} className="btn-arrow-icon" />
            </span>
          </div>
        </Link>

        {/* Card 3: Capstone Diary */}
        <Link to="/capstone-diary" className="service-card-item">
          <div className="card-image-box">
            <img loading="lazy" decoding="async" width="512" height="512" src="/media/image/note.png" alt="Capstone Diary" className="service-img" />
          </div>

          <div className="card-content-body">
            <div className="card-icon-badge">
              <NotebookPen size={24} />
            </div>
            <div className="card-info-stack">
              <h3 className="service-title">Capstone Diary</h3>
              <p className="service-desc">Capstone diary printing &amp; binding for KL University students.</p>
            </div>
          </div>

          <div className="card-action-bar">
            <span className="explore-pill-btn">
              <span>Explore</span>
              <ArrowRight size={16} className="btn-arrow-icon" />
            </span>
          </div>
        </Link>

        {/* Card 4: Notes */}
        <Link to="/notes" className="service-card-item">
          <div className="card-image-box">
            <img loading="lazy" decoding="async" width="512" height="512" src="/media/image/note.png" alt="Study Notes" className="service-img" />
          </div>

          <div className="card-content-body">
            <div className="card-icon-badge">
              <FileText size={24} />
            </div>
            <div className="card-info-stack">
              <h3 className="service-title">Notes</h3>
              <p className="service-desc">Download notes & verified study resources.</p>
            </div>
          </div>

          <div className="card-action-bar">
            <span className="explore-pill-btn">
              <span>Explore</span>
              <ArrowRight size={16} className="btn-arrow-icon" />
            </span>
          </div>
        </Link>
      </div>
    </section>
  );
}

export default Hero;