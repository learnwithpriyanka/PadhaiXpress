import React from "react";
import { Link } from "react-router-dom";
import { 
  Sparkles, 
  BookOpen, 
  Printer, 
  FileText, 
  Recycle, 
  ShieldCheck, 
  Zap, 
  Users, 
  Target, 
  Eye, 
  Award, 
  Heart, 
  TrendingUp, 
  CheckCircle2, 
  ArrowRight,
  Clock,
  Layers,
  Smile
} from "lucide-react";
import "./About.css";

function Hero() {
  const scrollToTeam = () => {
    const teamEl = document.getElementById("team-section");
    if (teamEl) {
      teamEl.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="about-page-wrapper">
      {/* 1. HERO SECTION */}
      <section className="about-hero-section">
        <div className="about-hero-container">
          <div className="about-hero-grid">
            {/* Left Content */}
            <div className="about-hero-content">
              <div className="about-badge">
                <Sparkles size={14} className="badge-sparkle" />
                <span>About PadhaiXpress</span>
              </div>

              <h1 className="about-hero-title">
                Building the <span className="title-accent-orange">Future</span> of{" "}
                <span className="title-accent-blue">Student Learning</span>
              </h1>

              <p className="about-hero-description">
                PadhaiXpress is an innovative educational marketplace designed to empower students with 
                instant access to quality workbooks, print-ready PDFs, and eco-friendly book recycling solutions. 
                Making learning affordable, accessible, and sustainable for everyone.
              </p>

              <div className="about-hero-cta-group">
                <button className="cta-btn-primary" onClick={scrollToTeam}>
                  <span>Meet Our Team</span>
                  <ArrowRight size={16} />
                </button>
                <Link to="/workbook" className="cta-btn-secondary">
                  <span>Explore Platform</span>
                </Link>
              </div>
            </div>

            {/* Right Visual & Floating Cards */}
            <div className="about-hero-visual">
              <div className="visual-glow-bg"></div>
              <div className="visual-card-frame">
                <img
                  src="/hero_education_banner.jpg"
                  alt="PadhaiXpress Educational Platform"
                  className="about-visual-image"
                />

                {/* Floating Stat Badges */}
                <div className="about-floating-stat stat-top-left">
                  <div className="stat-icon-box orange-box">📚</div>
                  <div>
                    <div className="stat-value">2,500+</div>
                    <div className="stat-lbl">Books Printed</div>
                  </div>
                </div>

                <div className="about-floating-stat stat-bottom-right">
                  <div className="stat-icon-box green-box">🌱</div>
                  <div>
                    <div className="stat-value">100%</div>
                    <div className="stat-lbl">Eco Friendly</div>
                  </div>
                </div>

                <div className="about-floating-stat stat-center-bottom">
                  <Smile size={16} color="#ea580c" />
                  <span>5,000+ Happy Students</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION DIVIDER */}
      <div className="section-divider-wave"></div>

      {/* 2. OUR STORY TIMELINE */}
      <section className="about-section timeline-section">
        <div className="about-section-header">
          <span className="section-subtitle">Our Journey</span>
          <h2 className="section-title">The Story Behind PadhaiXpress</h2>
          <p className="section-desc">From a simple classroom idea to a nationwide student learning platform.</p>
        </div>

        <div className="timeline-grid">
          <div className="timeline-card">
            <div className="timeline-step">01</div>
            <div className="timeline-icon"><Sparkles size={22} /></div>
            <h4 className="timeline-title">Idea & Vision</h4>
            <p className="timeline-text">Recognized the challenge students face in sourcing affordable lab workbooks and fast PDF printing.</p>
          </div>

          <div className="timeline-card">
            <div className="timeline-step">02</div>
            <div className="timeline-icon"><Layers size={22} /></div>
            <h4 className="timeline-title">Research & Prototype</h4>
            <p className="timeline-text">Partnered with university departments & local eco-printers to standardise print specifications.</p>
          </div>

          <div className="timeline-card">
            <div className="timeline-step">03</div>
            <div className="timeline-icon"><Zap size={22} /></div>
            <h4 className="timeline-title">Platform Launch</h4>
            <p className="timeline-text">Released PadhaiXpress web platform featuring workbooks, custom PDF printing, and book recycling rewards.</p>
          </div>

          <div className="timeline-card">
            <div className="timeline-step">04</div>
            <div className="timeline-icon"><TrendingUp size={22} /></div>
            <h4 className="timeline-title">Growing Community</h4>
            <p className="timeline-text">Empowered 5000+ students across multiple institutions with doorstep delivery and eco-rewards.</p>
          </div>
        </div>
      </section>

      {/* 3. MISSION & VISION */}
      <section className="about-section mission-vision-section">
        <div className="mission-vision-grid">
          <div className="mission-card glass-panel">
            <div className="mv-icon-wrapper orange-glow">
              <Target size={28} />
            </div>
            <h3 className="mv-title">Our Mission</h3>
            <p className="mv-text">
              To make quality study materials, lab workbooks, and custom print solutions accessible, engaging, and highly affordable for every student, regardless of location.
            </p>
          </div>

          <div className="vision-card glass-panel">
            <div className="mv-icon-wrapper blue-glow">
              <Eye size={28} />
            </div>
            <h3 className="mv-title">Our Vision</h3>
            <p className="mv-text">
              To build India’s premier paper-smart educational ecosystem by seamlessly combining instant digital materials with doorstep delivery and eco-friendly book recycling.
            </p>
          </div>
        </div>
      </section>

      {/* 4. KEY FEATURES (2x2 Grid) */}
      <section className="about-section features-section">
        <div className="about-section-header">
          <span className="section-subtitle">Platform Features</span>
          <h2 className="section-title">Everything Students Need in One Hub</h2>
        </div>

        <div className="hero2-container">
          <div className="hero2-content feature-glass-card">
            <div className="feature-icon-badge blue-icon">
              <BookOpen size={24} />
            </div>
            <h5>Printable Workbooks</h5>
            <p>
              Meticulously structured lab workbooks with exercises, practice diagrams, and problem sets tailored to university curriculums.
            </p>
          </div>

          <div className="hero2-content feature-glass-card">
            <div className="feature-icon-badge green-icon">
              <Printer size={24} />
            </div>
            <h5>Print-Ready PDFs</h5>
            <p>
              Upload project PDFs and get high-quality physical prints delivered rapidly with crisp formatting and durable binding.
            </p>
          </div>

          <div className="hero2-content feature-glass-card">
            <div className="feature-icon-badge orange-icon">
              <FileText size={24} />
            </div>
            <h5>Comprehensive Study Notes</h5>
            <p>
              Access curated lecture notes and study guides created by top academic rankers for year-by-year syllabus preparation.
            </p>
          </div>

          <div className="hero2-content feature-glass-card">
            <div className="feature-icon-badge yellow-icon">
              <Recycle size={24} />
            </div>
            <h5>Eco Book Recycling</h5>
            <p>
              Donate or recycle old workbooks & paper waste to earn eco-points and reduce paper footprint across campuses.
            </p>
          </div>
        </div>
      </section>

      {/* 5. WHY PADHAIXPRESS (Benefits) */}
      <section className="about-section why-section">
        <div className="about-section-header">
          <span className="section-subtitle">Why Choose Us</span>
          <h2 className="section-title">Designed for Student Success</h2>
        </div>

        <div className="why-grid">
          <div className="why-card">
            <div className="why-icon-box"><Zap size={20} /></div>
            <h4>Affordable Printing</h4>
            <p>Competitive student pricing with no hidden charges.</p>
          </div>

          <div className="why-card">
            <div className="why-icon-box"><BookOpen size={20} /></div>
            <h4>Digital Library</h4>
            <p>Instant access to semester notes & past papers.</p>
          </div>

          <div className="why-card">
            <div className="why-icon-box"><Recycle size={20} /></div>
            <h4>Eco-Friendly</h4>
            <p>Sustainable recycling program with student rewards.</p>
          </div>

          <div className="why-card">
            <div className="why-icon-box"><Clock size={20} /></div>
            <h4>Fast Doorstep Delivery</h4>
            <p>Rapid printing and prompt doorstep delivery.</p>
          </div>

          <div className="why-card">
            <div className="why-icon-box"><Users size={20} /></div>
            <h4>Student Community</h4>
            <p>Connect with peers and share valuable study materials.</p>
          </div>

          <div className="why-card">
            <div className="why-icon-box"><ShieldCheck size={20} /></div>
            <h4>Secure & Reliable</h4>
            <p>100% secure order verification and tracking.</p>
          </div>
        </div>
      </section>

      {/* 6. OUR IMPACT STATS */}
      <section className="about-section impact-section">
        <div className="impact-container glass-panel">
          <div className="impact-grid">
            <div className="impact-item">
              <div className="impact-number">2,500+</div>
              <div className="impact-label">Books & Projects Printed</div>
            </div>
            <div className="impact-item">
              <div className="impact-number">5,000+</div>
              <div className="impact-label">Active Students</div>
            </div>
            <div className="impact-item">
              <div className="impact-number">50+</div>
              <div className="impact-label">Institutions Covered</div>
            </div>
            <div className="impact-item">
              <div className="impact-number">98%</div>
              <div className="impact-label">Customer Satisfaction</div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. OUR VALUES */}
      <section className="about-section values-section">
        <div className="about-section-header">
          <span className="section-subtitle">Core Pillars</span>
          <h2 className="section-title">The Values That Drive Us</h2>
        </div>

        <div className="values-grid">
          <div className="value-card">
            <div className="value-bullet">01</div>
            <h4>Innovation</h4>
            <p>Continuously upgrading learning and print technology.</p>
          </div>

          <div className="value-card">
            <div className="value-bullet">02</div>
            <h4>Accessibility</h4>
            <p>Ensuring study materials are available anytime, anywhere.</p>
          </div>

          <div className="value-card">
            <div className="value-bullet">03</div>
            <h4>Affordability</h4>
            <p>Keeping educational costs fair for all students.</p>
          </div>

          <div className="value-card">
            <div className="value-bullet">04</div>
            <h4>Sustainability</h4>
            <p>Promoting paper recycling and eco-conscious habits.</p>
          </div>

          <div className="value-card">
            <div className="value-bullet">05</div>
            <h4>Quality</h4>
            <p>Maintaining high printing standards and verified notes.</p>
          </div>

          <div className="value-card">
            <div className="value-bullet">06</div>
            <h4>Community</h4>
            <p>Building a supportive collaborative learning network.</p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Hero;
