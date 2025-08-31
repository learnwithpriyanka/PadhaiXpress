import React from 'react';
import Card from '../UI/Card';
import Button from '../UI/Button';
import './FileUpload.css';

const FileUpload = ({ 
  files, 
  onFilesChange, 
  onRemoveFile, 
  onUpdateFileOption, 
  fileError,
  formatINR,
  calcFileCost 
}) => {
  const formatFileSize = (bytes) => {
    return (bytes / (1024 * 1024)).toFixed(2);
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
        />
        <label htmlFor="pdf-upload" className="upload-label">
          {files.length ? (
            <div className="file-selected">
              <div className="file-icon">📄</div>
              <div className="file-info">
                <span className="file-name">{files.length} file(s) selected</span>
                <span className="file-size">
                  {formatFileSize(getTotalSize())} MB total
                </span>
              </div>
            </div>
          ) : (
            <div className="upload-prompt">
              <div className="upload-icon">📤</div>
              <span className="upload-text">Click to upload PDFs</span>
              <span className="upload-subtext">Maximum file size per PDF: 25MB</span>
            </div>
          )}
        </label>
      </div>

      {fileError && (
        <div className="error-message">
          <span className="error-icon">⚠️</span>
          {fileError}
        </div>
      )}

      {files.length > 0 && (
        <div className="file-list">
          {files.map((file) => (
            <Card key={file.id} variant="outlined" padding="medium" className="file-card">
              <div className="file-card-header">
                <div className="file-info">
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">
                    <span>{formatFileSize(file.size)} MB</span>
                    <span className="separator">•</span>
                    <span>{file.pages} pages</span>
                  </div>
                </div>
                <Button 
                  variant="outline" 
                  size="small" 
                  onClick={() => onRemoveFile(file.id)}
                  className="remove-btn"
                >
                  Remove
                </Button>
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
                  <label className="option-label">Cost</label>
                  <div className="cost-value">{formatINR(calcFileCost(file))}</div>
                </div>
              </div>
            </Card>
          ))}
          
          <div className="add-more-section">
            <label htmlFor="pdf-upload">
              <Button variant="secondary" size="medium" className="add-more-btn">
                Add more PDFs
              </Button>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUpload;