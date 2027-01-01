import { Component } from 'react';

// Never show a blank white page: if any route/component crashes (including a
// stale lazy-chunk load after a redeploy), show a recoverable message.
export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Chunk-load failures happen when an old tab requests a hashed file that
    // a newer deploy removed. One automatic reload fetches fresh assets.
    const msg = String(error?.message || error || '');
    if (/dynamically imported module|Loading chunk|Failed to fetch/i.test(msg)) {
      const key = 'px-chunk-reload';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', fontFamily: 'inherit' }}>
        <h2>Something went wrong</h2>
        <p>Please refresh the page. If it keeps happening, contact support at +91 88630 35205.</p>
        <button
          type="button"
          onClick={() => { sessionStorage.removeItem('px-chunk-reload'); window.location.reload(); }}
          style={{ padding: '0.7rem 1.6rem', borderRadius: 10, border: 'none', background: '#f97316', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
        >
          Refresh page
        </button>
      </div>
    );
  }
}
