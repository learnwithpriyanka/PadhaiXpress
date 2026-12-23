import React from 'react';
import { Link } from 'react-router-dom';
import { Recycle, BookOpen, Printer, NotebookPen, ArrowRight } from 'lucide-react';
import Footer from '../../Footer';
import './RecyclePage.css';

// Book recycling is not a live service yet. Keep this page honest:
// clearly Coming Soon, no fake collection/eco-points claims, and a
// clear path back to the services that do exist.
function RecyclePage() {
  return (
    <>
      <main className="recycle-soon">
        <div className="recycle-soon-card">
          <div className="recycle-soon-icon" aria-hidden="true">
            <Recycle size={30} />
          </div>
          <span className="recycle-soon-badge">Coming Soon</span>
          <h1>Book Recycling Is Not Live Yet</h1>
          <p>
            We are still working on a book recycling and donation service, so it
            is not available to use right now. Meanwhile, our workbook, printing
            and capstone diary services are live for KL University students in
            Vijayawada.
          </p>
          <div className="recycle-soon-actions">
            <Link to="/workbook" className="recycle-soon-btn primary">
              <BookOpen size={18} aria-hidden="true" />
              <span>Lab Workbooks</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/project" className="recycle-soon-btn">
              <Printer size={18} aria-hidden="true" />
              <span>Print Your Project</span>
            </Link>
            <Link to="/capstone-diary" className="recycle-soon-btn">
              <NotebookPen size={18} aria-hidden="true" />
              <span>Capstone Diary</span>
            </Link>
          </div>
          <Link to="/" className="recycle-soon-home">Back to home</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default RecyclePage;
