import React, { useEffect, useState } from 'react';
import './AnnouncementBar.css';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '');
const FALLBACK = ['MAIN GATE DELIVERY', 'LAB WORKBOOKS', 'PRINT YOUR PROJECT', 'CAPSTONE DIARY', 'STUDY NOTES', 'CASH ON DELIVERY'];

// Scrolling announcement strip above the header. Items come from
// Admin → Announcement Bar (GET /api/announcement). Pass previewItems
// (array of strings) to render without fetching — used in admin preview.
export default function AnnouncementBar({ previewItems }) {
  const [items, setItems] = useState(previewItems || null);

  useEffect(() => {
    if (previewItems) { setItems(previewItems); return; }
    let live = true;
    fetch(`${API_URL}/api/announcement`)
      .then((r) => r.json())
      .then((d) => { if (live) setItems(Array.isArray(d.items) ? d.items : []); })
      .catch(() => { if (live) setItems(FALLBACK); });
    return () => { live = false; };
  }, [previewItems]);

  if (!items || items.length === 0) return null;

  // Repeat the sequence so one half always fills wide screens, then
  // render two identical halves for a seamless -50% loop.
  const sequence = Array.from({ length: Math.max(1, Math.ceil(8 / items.length)) }, () => items).flat();
  const half = (key) => (
    <div className="ann-half" key={key} aria-hidden={key === 1}>
      {sequence.map((text, i) => (
        <span className="ann-item" key={i}>{text}<span className="ann-star" aria-hidden="true">★</span></span>
      ))}
    </div>
  );

  return (
    <div className="ann-bar" role="region" aria-label="Announcements">
      <div className="ann-track" style={{ animationDuration: `${Math.max(18, sequence.length * 4)}s` }}>
        {half(0)}{half(1)}
      </div>
    </div>
  );
}
