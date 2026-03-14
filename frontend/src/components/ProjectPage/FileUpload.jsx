import React, { useRef } from 'react';
import { Upload, FileText, X, Plus } from 'lucide-react';

const FileUpload = ({ 
  files = [], 
  onFilesChange = () => {}, 
  onRemoveFile = () => {}, 
  onUpdateFileOption = () => {}, 
  fileError = null,
  formatINR = (amount) => `₹${amount}`,
  calcFileCost = () => 0
}) => {
  const fileInputRef = useRef(null);

  const formatFileSize = (bytes) => {
    return (bytes / (1024 * 1024)).toFixed(2);
  };

  const handleAddMoreClick = (e) => {
    e.preventDefault();
    // Programmatically trigger the hidden input to open the file dialog
    fileInputRef.current?.click();
  };

  const getTotalSize = () => {
    return files.reduce((sum, f) => sum + (f.size || 0), 0);
  };

  return (
    <div className="file-upload-section">
      <div className={`file-upload-area ${files.length ? 'has-files' : ''}`}>
        <input
          type="file"
          accept=".pdf"
          multiple
          onChange={onFilesChange}
          className="file-input"
          id="pdf-upload"
          ref={fileInputRef}
        />
        <label htmlFor="pdf-upload" className="upload-label">
          {files.length ? (
            <div className="file-selected">
              <div className="file-status-icon">
                <FileText size={48} strokeWidth={1.5} />
              </div>
              <div className="file-info">
                <span className="file-count">{files.length} file{files.length > 1 ? 's' : ''} selected</span>
                <span className="file-size">
                  {formatFileSize(getTotalSize())} MB total
                </span>
              </div>
            </div>
          ) : (
            <div className="upload-prompt">
              <div className="upload-icon-container">
                <Upload size={56} strokeWidth={1.5} />
              </div>
              <div className="upload-content">
                <span className="upload-text">Drop your PDFs here or click to browse</span>
                <span className="upload-subtext">Maximum file size per PDF: 25MB</span>
              </div>
            </div>
          )}
        </label>
      </div>

      {fileError && (
        <div className="error-message">
          <div className="error-icon">
            <X size={20} />
          </div>
          <span>{fileError}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="file-list">
          {files.map((file) => (
            <div key={file.id} className="file-card">
              <div className="file-card-header">
                <div className="file-info">
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">
                    <span>{formatFileSize(file.size)} MB</span>
                    <span className="separator">•</span>
                    <span>{file.pages} pages</span>
                  </div>
                </div>
                <button 
                  onClick={() => onRemoveFile(file.id)}
                  className="remove-btn"
                  aria-label="Remove file"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="file-options">
                <div className="option-group">
                  <label className="option-label">Printing Type</label>
                  <select
                    value={file.printType}
                    onChange={(e) => onUpdateFileOption(file.id, 'printType', e.target.value)}
                    className="option-select"
                  >
                    <option value="single">Single Side (₹1/page)</option>
                    <option value="double">Double Side (₹0.6/page)</option>
                  </select>
                </div>
                
                <div className="option-group">
                  <label className="option-label">Binding</label>
                  <select
                    value={file.bindingType}
                    onChange={(e) => onUpdateFileOption(file.id, 'bindingType', e.target.value)}
                    className="option-select"
                  >
                    <option value="spiral">Spiral (₹40)</option>
                    <option value="tape">Tape (₹30)</option>
                    <option value="white">White (₹60)</option>
                    <option value="none">None (₹0)</option>
                  </select>
                </div>
                
                <div className="option-group cost-group">
                  <label className="option-label">Total Cost</label>
                  <div className="cost-value">{formatINR(calcFileCost(file))}</div>
                </div>
              </div>
            </div>
          ))}
          
          <div className="add-more-section">
            <label htmlFor="pdf-upload">
              <button type="button" className="add-more-btn" onClick={handleAddMoreClick}>
                <Plus size={20} />
                Add more PDFs
              </button>
            </label>
          </div>
        </div>
      )}

      <style jsx>{`
        .file-upload-section {
          width: 100%;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        }

        .file-upload-area {
          border: 2px dashed #e2e8f0;
          border-radius: 16px;
          padding: 3rem 2rem;
          text-align: center;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          cursor: pointer;
          margin-bottom: 2rem;
          position: relative;
          overflow: hidden;
          backdrop-filter: blur(10px);
        }

        .file-upload-area::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.08), transparent);
          transition: left 0.6s ease;
        }

        .file-upload-area:hover {
          border-color: #6366f1;
          background: linear-gradient(135deg, #fafbff 0%, #f0f4ff 100%);
          transform: translateY(-2px);
          box-shadow: 0 20px 40px rgba(99, 102, 241, 0.1), 0 8px 16px rgba(0, 0, 0, 0.05);
        }

        .file-upload-area:hover::before {
          left: 100%;
        }

        .file-upload-area.has-files {
          border-color: #059669;
          border-style: solid;
          background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
          box-shadow: 0 16px 32px rgba(5, 150, 105, 0.1);
        }

        .file-input {
          display: none;
        }

        .upload-label {
          cursor: pointer;
          display: block;
          width: 100%;
        }

        .upload-prompt {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.5rem;
        }

        .upload-icon-container {
          color: #94a3b8;
          transition: all 0.3s ease;
          opacity: 0.8;
        }

        .file-upload-area:hover .upload-icon-container {
          color: #6366f1;
          transform: scale(1.05);
          opacity: 1;
        }

        .upload-content {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .upload-text {
          font-size: 1.125rem;
          font-weight: 600;
          color: #334155;
          letter-spacing: -0.025em;
        }

        .upload-subtext {
          font-size: 0.875rem;
          color: #64748b;
          font-weight: 500;
        }

        .file-selected {
          display: flex;
          align-items: center;
          gap: 1.5rem;
          text-align: left;
          justify-content: center;
        }

        .file-status-icon {
          color: #059669;
          opacity: 0.9;
        }

        .file-info {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }

        .file-count {
          font-weight: 600;
          color: #334155;
          font-size: 1rem;
        }

        .file-size {
          font-size: 0.875rem;
          color: #64748b;
          font-weight: 500;
        }

        .error-message {
          margin-bottom: 2rem;
          padding: 1rem 1.25rem;
          background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
          border: 1px solid #fca5a5;
          border-radius: 12px;
          color: #dc2626;
          font-size: 0.875rem;
          display: flex;
          align-items: center;
          gap: 0.75rem;
          font-weight: 500;
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.1);
        }

        .error-icon {
          color: #dc2626;
          flex-shrink: 0;
        }

        .file-list {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .file-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.5rem;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
          position: relative;
          overflow: hidden;
        }

        .file-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #6366f1, #8b5cf6);
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .file-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 32px rgba(0, 0, 0, 0.1);
          border-color: #c7d2fe;
        }

        .file-card:hover::before {
          opacity: 1;
        }

        .file-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1.5rem;
          gap: 1rem;
        }

        .file-card .file-info {
          flex: 1;
          min-width: 0;
        }

        .file-card .file-name {
          font-size: 1rem;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.375rem;
          word-break: break-word;
          overflow-wrap: break-word;
          line-height: 1.4;
        }

        .file-meta {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.8125rem;
          color: #64748b;
          font-weight: 500;
        }

        .separator {
          color: #cbd5e1;
        }

        .remove-btn {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 0.5rem;
          color: #64748b;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .remove-btn:hover {
          background: #fee2e2;
          border-color: #fca5a5;
          color: #dc2626;
          transform: scale(1.05);
        }

        .file-options {
          display: grid;
          grid-template-columns: 1fr 1fr auto;
          gap: 1.5rem;
          align-items: end;
        }

        .option-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          min-width: 0;
        }

        .option-label {
          font-size: 0.8125rem;
          font-weight: 600;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .option-select {
          padding: 0.75rem 1rem;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          font-size: 0.875rem;
          font-family: inherit;
          font-weight: 500;
          background: white;
          transition: all 0.2s ease;
          cursor: pointer;
          appearance: none;
          background-image: url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2364748b' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e");
          background-position: right 0.75rem center;
          background-repeat: no-repeat;
          background-size: 1em 1em;
          padding-right: 2.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }

        .option-select:focus {
          outline: none;
          border-color: #6366f1;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1), 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .option-select:hover {
          border-color: #c7d2fe;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        .cost-group {
          text-align: right;
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          padding: 1rem;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          min-width: fit-content;
        }

        .cost-value {
          font-size: 1.125rem;
          font-weight: 700;
          color: #6366f1;
          margin-top: 0.25rem;
          letter-spacing: -0.025em;
        }

        .add-more-section {
          margin-top: 1.5rem;
          text-align: center;
        }

        .add-more-btn {
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
          color: white;
          border: none;
          border-radius: 12px;
          padding: 0.875rem 1.5rem;
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          display: flex;
          align-items: center;
          gap: 0.5rem;
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.2);
          letter-spacing: -0.025em;
        }

        .add-more-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(99, 102, 241, 0.3);
          background: linear-gradient(135deg, #5855f7 0%, #8b5cf6 100%);
        }

        .add-more-btn:active {
          transform: translateY(0);
        }

        /* Tablet Styles */
        @media (max-width: 1024px) {
          .file-options {
            grid-template-columns: 1fr 1fr;
            gap: 1.5rem;
          }
          
          .cost-group {
            grid-column: 1 / -1;
            text-align: center;
            margin-top: 1rem;
            background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
            padding: 1.25rem;
            border-radius: 12px;
          }
          
          .option-select {
            padding: 1rem 1.25rem;
            font-size: 0.9375rem;
            padding-right: 3rem;
          }
        }

        /* Mobile Styles */
        @media (max-width: 768px) {
          .file-upload-area {
            padding: 2.5rem 1.5rem;
            border-radius: 20px;
            border-width: 2px;
            min-height: 12rem;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          
          .upload-prompt {
            gap: 2rem;
          }
          
          .upload-text {
            font-size: 1.25rem;
            font-weight: 700;
            line-height: 1.3;
          }
          
          .upload-subtext {
            font-size: 1rem;
            font-weight: 600;
          }
          
          .file-selected {
            flex-direction: column;
            gap: 1.5rem;
            text-align: center;
          }
          
          .file-count {
            font-size: 1.125rem;
            font-weight: 700;
          }
          
          .file-size {
            font-size: 1rem;
            font-weight: 600;
          }
          
          .file-card {
            border-radius: 20px;
            padding: 2rem;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
          }
          
          .file-card-header {
            flex-direction: column;
            align-items: stretch;
            gap: 1.5rem;
            margin-bottom: 2rem;
          }
          
          .file-card .file-name {
            font-size: 1.25rem;
            font-weight: 700;
            line-height: 1.3;
            margin-bottom: 0.75rem;
          }
          
          .file-meta {
            font-size: 1rem;
            gap: 0.75rem;
            font-weight: 600;
          }
          
          .remove-btn {
            align-self: flex-end;
            padding: 0.75rem;
            border-radius: 12px;
            background: #fef2f2;
            border-color: #fecaca;
            color: #dc2626;
          }
          
          .file-options {
            grid-template-columns: 1fr;
            gap: 1.5rem;
          }
          
          .cost-group {
            grid-column: auto;
            text-align: center;
            background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
            padding: 1.5rem;
            border-radius: 16px;
            border: 2px solid #c7d2fe;
            margin-top: 1rem;
          }
          
          .option-select {
            padding: 1rem 1.25rem;
            font-size: 1rem;
            border-radius: 12px;
            border-width: 2px;
            padding-right: 3rem;
            font-weight: 600;
            min-height: 3.5rem;
          }
          
          .option-label {
            font-size: 0.9375rem;
            font-weight: 700;
            margin-bottom: 0.75rem;
          }
          
          .cost-value {
            font-size: 1.5rem;
            font-weight: 800;
            color: #6366f1;
          }
          
          .add-more-btn {
            padding: 1rem 2rem;
            font-size: 1rem;
            border-radius: 16px;
          }
        }

        /* Small Mobile Styles */
        @media (max-width: 480px) {
          .file-upload-area {
            padding: 2rem 1rem;
            margin-bottom: 2rem;
          }
          
          .upload-text {
            font-size: 1.125rem;
            text-align: center;
            line-height: 1.4;
          }
          
          .upload-subtext {
            font-size: 0.9375rem;
            text-align: center;
            line-height: 1.4;
          }
          
          .file-card {
            padding: 1.5rem;
            border-radius: 16px;
          }
          
          .file-card .file-name {
            font-size: 1.125rem;
            line-height: 1.4;
          }
          
          .option-select {
            font-size: 0.9375rem;
            min-height: 3.25rem;
          }
          
          .option-label {
            font-size: 0.875rem;
          }
          
          .cost-value {
            font-size: 1.375rem;
          }
        }

        /* Enhanced animations and micro-interactions */
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .file-card {
          animation: fadeInUp 0.4s ease forwards;
        }

        .file-card:nth-child(n+2) {
          animation-delay: 0.1s;
        }

        .file-card:nth-child(n+3) {
          animation-delay: 0.2s;
        }

        /* Focus styles for accessibility */
        .upload-label:focus-within .file-upload-area {
          border-color: #6366f1;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
        }

        .remove-btn:focus {
          outline: none;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
        }

        .add-more-btn:focus {
          outline: none;
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
        }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .file-upload-area {
            background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
            border-color: #475569;
          }
          
          .file-upload-area:hover {
            background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);
            border-color: #6366f1;
          }
          
          .upload-text {
            color: #f1f5f9;
          }
          
          .upload-subtext {
            color: #94a3b8;
          }
          
          .file-card {
            background: #1e293b;
            border-color: #334155;
          }
          
          .file-card .file-name {
            color: #f1f5f9;
          }
          
          .option-select {
            background: #1e293b;
            border-color: #334155;
            color: #f1f5f9;
          }
        }

        /* High contrast mode */
        @media (prefers-contrast: high) {
          .file-upload-area {
            border-width: 3px;
          }
          
          .file-card {
            border-width: 2px;
          }
          
          .option-select {
            border-width: 2px;
          }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          * {
            animation: none !important;
            transition: none !important;
          }
          
          .file-upload-area:hover {
            transform: none;
          }
          
          .file-card:hover {
            transform: none;
          }
        }
      `}</style>
    </div>
  );
};

export default FileUpload;