import React from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Home, BookOpen } from 'lucide-react';
import './WorkbookExplorer.css';

const years = [
  { id: 1, label: 'First Year', color: '#e7edfd', path: 'firstyearworkbooks' },
  { id: 2, label: 'Second Year', color: '#e6faea', path: 'secondyearworkbooks' },
  { id: 3, label: 'Third Year', color: '#f3e7fd', path: 'thirdyearworkbooks' },
  { id: 4, label: 'Fourth Year', color: '#fff4e6', path: 'fourthyearworkbooks' },
];

const WorkbookExplorer = () => {
  const navigate = useNavigate();

  return (
    <div className="workbook-explorer">
      {/* Breadcrumb Navigation */}
      <nav className="breadcrumb">
        <Link to="/"><Home size={16} /> Home</Link>
        <ChevronRight size={16} />
        <span>Workbooks</span>
      </nav>

      <div className="explorer-container">
        <header className="explorer-header">
          <h1>Academic Workbooks</h1>
          <p>Access your semester workbooks and practice materials.</p>
        </header>

        {/* Year Selection Cards */}
        <div className="year-selector">
          {years.map((year) => (
            <motion.button
              key={year.id}
              whileHover={{ scale: 1.05, translateY: -5 }}
              whileTap={{ scale: 0.95 }}
              className="year-card"
              style={{ backgroundColor: year.color }}
              onClick={() => navigate(`/workbook/${year.path}`)}
            >
              <div className="year-badge">{year.id}st</div>
              <span className="year-label">{year.label}</span>
              <BookOpen className="year-icon" size={20} />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default WorkbookExplorer;
