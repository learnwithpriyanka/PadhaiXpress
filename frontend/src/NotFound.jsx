import React from 'react';
import { Link } from 'react-router-dom';

const styles = {
  wrap: {
    minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '2rem 1rem', background: '#fff7ed', boxSizing: 'border-box',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  card: {
    background: '#ffffff', border: '1px solid #ffedd5', borderRadius: '20px',
    padding: '2.5rem 1.5rem', maxWidth: '520px', width: '100%', textAlign: 'center',
    boxShadow: '0 8px 30px rgba(234,88,12,0.10)', boxSizing: 'border-box',
  },
  badge: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: '56px', height: '56px', borderRadius: '16px', color: '#ffffff',
    background: 'linear-gradient(135deg,#f97316,#ea580c)', fontWeight: 900, fontSize: '1.15rem',
  },
  code: { fontSize: '3.5rem', fontWeight: 900, color: '#ea580c', margin: '1rem 0 0', lineHeight: 1 },
  title: { fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: '0.75rem 0 0.5rem' },
  text: { color: '#475569', fontSize: '1rem', lineHeight: 1.6, margin: '0 0 1.5rem' },
  links: { display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'center' },
  primary: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '48px',
    padding: '0 1.5rem', borderRadius: '9999px', background: '#ea580c', color: '#ffffff',
    fontWeight: 700, textDecoration: 'none',
  },
  secondary: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: '48px',
    padding: '0 1.5rem', borderRadius: '9999px', background: '#fff7ed', color: '#ea580c',
    border: '1px solid #fed7aa', fontWeight: 700, textDecoration: 'none',
  },
};

function NotFound() {
  return (
    <main style={styles.wrap}>
      <div style={styles.card}>
        <span style={styles.badge} aria-hidden="true">PX</span>
        <p style={styles.code}>404</p>
        <h1 style={styles.title}>Page Not Found</h1>
        <p style={styles.text}>
          The page you are looking for is not here — the link may be old.
          Use the links below to go to the right place.
        </p>
        <div style={styles.links}>
          <Link to="/" style={styles.primary}>Home</Link>
          <Link to="/workbook" style={styles.secondary}>Workbooks</Link>
          <Link to="/contact" style={styles.secondary}>Contact</Link>
        </div>
      </div>
    </main>
  );
}

export default NotFound;
