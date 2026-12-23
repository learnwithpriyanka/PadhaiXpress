import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Maximize, 
  Minimize, 
  X, 
  AlertTriangle, 
  RotateCcw, 
  Lock, 
  FileText, 
  Loader2 
} from 'lucide-react';
import './CustomPdfViewer.css';
// Bundle the PDF.js worker with the app (same origin). Loading it from a
// CDN is blocked by the site CSP (worker-src 'self' blob:), which made
// every preview fail with "Unable to Load PDF".
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const CustomPdfViewer = ({ pdfUrl, title = 'Workbook Document', onClose }) => {
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [inputPageNum, setInputPageNum] = useState('1');

  const pdfDocRef = useRef(null);
  const viewportRef = useRef(null);
  const pageRefs = useRef({});
  const renderTasksRef = useRef({});

  // Prevent background body scroll when open
  useEffect(() => {
    const originalStyle = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, []);

  // Prevent keyboard shortcuts (Save Ctrl+S, Print Ctrl+P, View Source Ctrl+U)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isFullscreen) {
          if (document.exitFullscreen) document.exitFullscreen();
          setIsFullscreen(false);
        } else if (onClose) {
          onClose();
        }
      }

      // Block Save (Ctrl+S / Cmd+S), Print (Ctrl+P / Cmd+P), View Source (Ctrl+U)
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isFullscreen]);

  // Load PDF Document
  const loadPdf = useCallback(async () => {
    if (!pdfUrl) {
      setError('PDF URL is invalid or missing.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const loadingTask = pdfjsLib.getDocument({
        url: pdfUrl,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
        cMapPacked: true,
      });

      const doc = await loadingTask.promise;
      pdfDocRef.current = doc;
      setNumPages(doc.numPages);
      setLoading(false);
    } catch (err) {
      console.error('PDF loading error:', err);
      setError('Failed to load PDF document. Please try again.');
      setLoading(false);
    }
  }, [pdfUrl]);

  useEffect(() => {
    loadPdf();
  }, [loadPdf]);

  // Render a specific page onto its canvas
  const renderPage = useCallback(async (pageNum, canvas, containerWidth) => {
    if (!pdfDocRef.current || !canvas) return;

    // Cancel existing render task for this page if running
    if (renderTasksRef.current[pageNum]) {
      try {
        renderTasksRef.current[pageNum].cancel();
      } catch (e) {
        // Ignore cancellation errors
      }
    }

    try {
      const page = await pdfDocRef.current.getPage(pageNum);

      // Determine scale based on fit-width vs zoom scale
      let calculatedScale = scale;
      if (containerWidth && containerWidth > 0) {
        const unscaledViewport = page.getViewport({ scale: 1.0 });
        const fitScale = (containerWidth - 32) / unscaledViewport.width;
        calculatedScale = Math.max(0.6, Math.min(2.5, fitScale * scale));
      }

      const viewport = page.getViewport({ scale: calculatedScale });
      const context = canvas.getContext('2d');

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };

      const renderTask = page.render(renderContext);
      renderTasksRef.current[pageNum] = renderTask;
      await renderTask.promise;
      delete renderTasksRef.current[pageNum];
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error(`Page ${pageNum} render error:`, err);
      }
    }
  }, [scale]);

  // Observer to track which page is currently visible as user scrolls
  useEffect(() => {
    if (!numPages || loading) return;

    const viewportEl = viewportRef.current;
    if (!viewportEl) return;

    const containerWidth = viewportEl.clientWidth;

    // Render pages when visible
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const pageNum = Number(entry.target.dataset.page);
          if (entry.isIntersecting) {
            const canvas = pageRefs.current[pageNum];
            if (canvas) {
              renderPage(pageNum, canvas, containerWidth);
            }
          }
        });

        // Determine most visible page for current page counter
        let maxRatio = 0;
        let mostVisiblePage = currentPage;
        entries.forEach((entry) => {
          if (entry.intersectionRatio > maxRatio) {
            maxRatio = entry.intersectionRatio;
            mostVisiblePage = Number(entry.target.dataset.page);
          }
        });
        if (maxRatio > 0.2) {
          setCurrentPage(mostVisiblePage);
          setInputPageNum(String(mostVisiblePage));
        }
      },
      {
        root: viewportEl,
        threshold: [0.1, 0.5, 0.8],
      }
    );

    const pageCards = viewportEl.querySelectorAll('.pdf-page-card');
    pageCards.forEach((card) => observer.observe(card));

    return () => observer.disconnect();
  }, [numPages, loading, renderPage, currentPage]);

  // Re-render visible pages when scale changes
  useEffect(() => {
    if (!pdfDocRef.current || loading || !viewportRef.current) return;
    const containerWidth = viewportRef.current.clientWidth;
    Object.keys(pageRefs.current).forEach((pageNumStr) => {
      const pageNum = Number(pageNumStr);
      const canvas = pageRefs.current[pageNum];
      if (canvas) {
        renderPage(pageNum, canvas, containerWidth);
      }
    });
  }, [scale, loading, renderPage]);

  // Navigation handlers
  const scrollToPage = (pageNum) => {
    const targetPage = Math.max(1, Math.min(numPages, pageNum));
    const cardEl = viewportRef.current?.querySelector(`[data-page="${targetPage}"]`);
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentPage(targetPage);
      setInputPageNum(String(targetPage));
    }
  };

  const handlePrevPage = () => scrollToPage(currentPage - 1);
  const handleNextPage = () => scrollToPage(currentPage + 1);

  const handlePageInputSubmit = (e) => {
    if (e.key === 'Enter') {
      const val = parseInt(inputPageNum, 10);
      if (!isNaN(val)) scrollToPage(val);
    }
  };

  const handleZoomIn = () => setScale((prev) => Math.min(2.5, prev + 0.25));
  const handleZoomOut = () => setScale((prev) => Math.max(0.6, prev - 0.25));
  const handleResetZoom = () => setScale(1.0);

  const toggleFullscreen = () => {
    const container = document.getElementById('custom-pdf-viewer-modal');
    if (!container) return;

    if (!isFullscreen) {
      if (container.requestFullscreen) {
        container.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  return (
    <div 
      className="pdf-viewer-overlay" 
      onClick={onClose}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div 
        id="custom-pdf-viewer-modal"
        className={`pdf-viewer-container ${isFullscreen ? 'fullscreen' : ''}`}
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Header Bar */}
        <div className="pdf-header-bar">
          <div className="pdf-header-title-box">
            <FileText className="pdf-header-icon" size={20} />
            <div className="pdf-header-info">
              <h3 className="pdf-header-title">{title}</h3>
              <div className="pdf-header-meta">
                <span className="pdf-header-badge">View Only</span>
                {numPages > 0 && <span>• {numPages} Pages</span>}
              </div>
            </div>
          </div>

          <div className="pdf-header-actions">
            <div className="pdf-security-chip" title="Protected Content - Downloading & Printing Disabled">
              <Lock size={12} />
              <span>Protected View</span>
            </div>

            <button 
              className="pdf-btn-icon" 
              onClick={toggleFullscreen}
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Mode"}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>

            <button 
              className="pdf-btn-icon pdf-btn-close" 
              onClick={onClose}
              title="Close Viewer (ESC)"
              aria-label="Close Viewer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Viewport Area */}
        <div className="pdf-body-viewport" ref={viewportRef}>
          {loading ? (
            <div className="pdf-state-box">
              <Loader2 size={40} className="pdf-spinner" />
              <p>Loading document pages...</p>
            </div>
          ) : error ? (
            <div className="pdf-state-box">
              <div className="pdf-error-card">
                <AlertTriangle size={36} color="#ef4444" />
                <h4 className="pdf-error-title">Unable to Load PDF</h4>
                <p className="pdf-error-desc">{error}</p>
                <button className="pdf-retry-btn" onClick={loadPdf}>
                  <RotateCcw size={16} />
                  <span>Retry Document</span>
                </button>
              </div>
            </div>
          ) : (
            Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
              <div 
                key={pageNum} 
                className="pdf-page-card" 
                data-page={pageNum}
                style={{
                  minHeight: '400px',
                  width: `${Math.min(96, Math.max(50, 75 * scale))}%`,
                }}
              >
                <canvas 
                  ref={(el) => (pageRefs.current[pageNum] = el)} 
                  className="pdf-page-canvas" 
                  onContextMenu={(e) => e.preventDefault()}
                />
                <div className="pdf-page-number-tag">Page {pageNum} of {numPages}</div>
              </div>
            ))
          )}
        </div>

        {/* Sticky Floating Control Toolbar */}
        {!loading && !error && numPages > 0 && (
          <div className="pdf-toolbar-floating">
            <div className="pdf-toolbar-group">
              <button 
                className="pdf-btn-icon" 
                onClick={handlePrevPage} 
                disabled={currentPage <= 1}
                title="Previous Page"
                aria-label="Previous Page"
              >
                <ChevronLeft size={18} />
              </button>

              <div className="pdf-page-input-wrapper">
                <input 
                  type="text"
                  value={inputPageNum}
                  onChange={(e) => setInputPageNum(e.target.value)}
                  onKeyDown={handlePageInputSubmit}
                  className="pdf-page-input"
                  aria-label="Page number input"
                />
                <span>/ {numPages}</span>
              </div>

              <button 
                className="pdf-btn-icon" 
                onClick={handleNextPage} 
                disabled={currentPage >= numPages}
                title="Next Page"
                aria-label="Next Page"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="pdf-toolbar-divider"></div>

            <div className="pdf-toolbar-group">
              <button 
                className="pdf-btn-icon" 
                onClick={handleZoomOut} 
                disabled={scale <= 0.6}
                title="Zoom Out"
                aria-label="Zoom Out"
              >
                <ZoomOut size={18} />
              </button>

              <span className="pdf-zoom-badge">{Math.round(scale * 100)}%</span>

              <button 
                className="pdf-btn-icon" 
                onClick={handleZoomIn} 
                disabled={scale >= 2.5}
                title="Zoom In"
                aria-label="Zoom In"
              >
                <ZoomIn size={18} />
              </button>

              <button 
                className="pdf-btn-icon" 
                onClick={handleResetZoom}
                title="Fit Width"
                aria-label="Fit Width"
              >
                <Maximize2 size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomPdfViewer;
