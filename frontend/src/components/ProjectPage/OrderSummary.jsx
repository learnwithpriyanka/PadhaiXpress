import React from 'react';
import { Receipt, ShoppingBag, Tag, Check, AlertCircle, Gift } from 'lucide-react';

const OrderSummary = ({
  files = [],
  subtotal = 0,
  tax = 0,
  deliveryAfterCoupon = 0,
  discount = 0,
  total = 0,
  processingCharge = 0,
  formatINR = (amount) => `₹${amount}`,
  calcFileCost = () => 0,
  couponInput = '',
  setCouponInput = () => {},
  handleApplyCoupon = () => {},
  quickApply = () => {},
  topBadges = [],
  couponStatus = { type: 'idle', message: '' }
}) => {
  return (
    <div className="order-summary-section">
      <div className="order-summary-card">
        <div className="summary-header">
          <div className="header-icon">
            <Receipt size={24} strokeWidth={1.5} />
          </div>
          <h3>Order Summary</h3>
          <div className="items-badge">
            <ShoppingBag size={16} />
            <span>{files.length} item{files.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="summary-content">
          {files.length > 0 && (
            <div className="files-breakdown">
              <div className="breakdown-header">
                <span>Document Details</span>
              </div>
              {files.map((file, index) => (
                <div key={file.id} className="summary-file-row">
                  <div className="file-details">
                    <div className="file-name">{file.name}</div>
                    <div className="file-specs">
                      {file.pages} pages • {file.printType === 'single' ? 'Single Side' : 'Double Side'} • {file.bindingType}
                    </div>
                  </div>
                  <div className="file-cost">{formatINR(calcFileCost(file))}</div>
                </div>
              ))}
            </div>
          )}

          <div className="summary-calculations">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <div className="summary-row">
              <span>Tax (4% GST)</span>
              <span>{formatINR(tax)}</span>
            </div>
            <div className="summary-row">
              <span>Processing Fee</span>
              <span>{formatINR(processingCharge)}</span>
            </div>
            <div className="summary-row">
              <span>Delivery</span>
              {deliveryAfterCoupon === 0 ? (
                <span className="free-delivery">
                  <Check size={16} />
                  Free
                </span>
              ) : (
                <span className="delivery-charge">{formatINR(deliveryAfterCoupon)}</span>
              )}
            </div>
            {discount > 0 && (
              <div className="summary-row savings">
                <span>
                  <Gift size={16} />
                  Coupon Savings
                </span>
                <span>-{formatINR(discount)}</span>
              </div>
            )}
          </div>

          <div className="summary-divider" />
          
          <div className="summary-row total">
            <span>Total Amount</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>

        <div className="coupon-section">
          <div className="coupon-header">
            <Tag size={20} />
            <span>Apply Coupon Code</span>
          </div>
          
          <div className="coupon-input-row">
            <div className="input-wrapper">
              <input
                className="coupon-input"
                type="text"
                placeholder="Enter coupon code"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
              />
            </div>
            <button 
              onClick={() => handleApplyCoupon()}
              className="apply-btn"
            >
              Apply
            </button>
          </div>
          
          {topBadges.length > 0 && (
            <div className="coupon-badges-section">
              <span className="badges-label">Quick Apply:</span>
              <div className="coupon-badges">
                {topBadges.map((code) => (
                  <button 
                    key={code} 
                    className="coupon-badge" 
                    onClick={() => quickApply(code)}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {couponStatus.type !== 'idle' && (
            <div className={`coupon-status ${couponStatus.type}`}>
              {couponStatus.type === 'success' ? (
                <Check size={18} />
              ) : (
                <AlertCircle size={18} />
              )}
              <span>{couponStatus.message}</span>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .order-summary-section {
          width: 100%;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        }

        .order-summary-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          padding: 2rem;
          position: relative;
          overflow: hidden;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.06);
          transition: all 0.3s ease;
        }

        .order-summary-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%);
        }

        .order-summary-card:hover {
          box-shadow: 0 16px 48px rgba(0, 0, 0, 0.1);
          transform: translateY(-2px);
        }

        .summary-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .header-icon {
          color: #6366f1;
          background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
          padding: 0.75rem;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .summary-header h3 {
          font-size: 1.375rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0;
          flex: 1;
          letter-spacing: -0.025em;
        }

        .items-badge {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
          padding: 0.5rem 1rem;
          border-radius: 20px;
          font-size: 0.8125rem;
          font-weight: 600;
          color: #475569;
          border: 1px solid #e2e8f0;
        }

        .summary-content {
          margin-bottom: 0;
        }

        .files-breakdown {
          margin: 1.5rem 0;
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.5rem;
          position: relative;
        }

        .breakdown-header {
          font-size: 0.8125rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 1rem;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid #e2e8f0;
        }

        .summary-file-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding: 1rem 0;
          border-bottom: 1px solid #f1f5f9;
          gap: 1rem;
          transition: all 0.2s ease;
        }

        .summary-file-row:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }

        .summary-file-row:hover {
          background: rgba(99, 102, 241, 0.02);
          border-radius: 8px;
          margin: 0 -0.5rem;
          padding-left: 1.5rem;
          padding-right: 1.5rem;
        }

        .file-details {
          flex: 1;
          min-width: 0;
        }

        .file-name {
          font-weight: 600;
          color: #1e293b;
          font-size: 0.9375rem;
          margin-bottom: 0.375rem;
          word-break: break-word;
          line-height: 1.4;
        }

        .file-specs {
          font-size: 0.8125rem;
          color: #64748b;
          font-weight: 500;
          line-height: 1.3;
        }

        .file-cost {
          font-weight: 700;
          color: #6366f1;
          font-size: 0.9375rem;
          flex-shrink: 0;
          background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
          padding: 0.375rem 0.75rem;
          border-radius: 8px;
          border: 1px solid #c7d2fe;
        }

        .summary-calculations {
          margin: 1.5rem 0;
        }

        .summary-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.875rem 0;
          font-size: 0.9375rem;
          transition: all 0.2s ease;
        }

        .summary-row:hover {
          background: rgba(99, 102, 241, 0.02);
          border-radius: 8px;
          margin: 0 -1rem;
          padding-left: 1rem;
          padding-right: 1rem;
        }

        .summary-row span:first-child {
          color: #64748b;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .summary-row span:last-child {
          font-weight: 700;
          color: #1e293b;
        }

        .summary-row.total {
          background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
          border: 2px solid #c7d2fe;
          border-radius: 16px;
          margin-top: 1.5rem;
          padding: 1.25rem 1.5rem;
          font-size: 1.125rem;
          box-shadow: 0 4px 16px rgba(99, 102, 241, 0.1);
        }

        .summary-row.total span:first-child {
          color: #475569;
          font-weight: 700;
        }

        .summary-row.total span:last-child {
          color: #6366f1;
          font-size: 1.5rem;
          font-weight: 800;
          letter-spacing: -0.025em;
        }

        .summary-row.savings {
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          border-radius: 8px;
          margin: 0.5rem 0;
          padding: 0.75rem 1rem;
          border: 1px solid #bbf7d0;
        }

        .summary-row.savings span {
          color: #059669;
          font-weight: 700;
        }

        .free-delivery {
          color: #059669;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 0.375rem;
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          padding: 0.25rem 0.75rem;
          border-radius: 20px;
          border: 1px solid #bbf7d0;
        }

        .delivery-charge {
          color: #dc2626;
          font-weight: 700;
        }

        .summary-divider {
          height: 1px;
          background: linear-gradient(90deg, transparent, #e2e8f0, transparent);
          margin: 1.5rem 0;
        }

        .coupon-section {
          border-top: 1px solid #f1f5f9;
          padding-top: 2rem;
          margin-top: 1rem;
        }

        .coupon-header {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 1.25rem;
          color: #475569;
          font-weight: 600;
          font-size: 1rem;
        }

        .coupon-input-row {
          display: flex;
          gap: 0.75rem;
          margin-bottom: 1.5rem;
        }

        .input-wrapper {
          flex: 1;
          position: relative;
        }

        .coupon-input {
          width: 100%;
          padding: 1rem 1.25rem;
          border: 2px solid #e2e8f0;
          border-radius: 12px;
          font-size: 0.9375rem;
          font-family: inherit;
          font-weight: 500;
          transition: all 0.3s ease;
          background: white;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
        }

        .coupon-input:focus {
          outline: none;
          border-color: #6366f1;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1), 0 4px 12px rgba(0, 0, 0, 0.1);
          transform: translateY(-1px);
        }

        .coupon-input::placeholder {
          color: #94a3b8;
          font-weight: 500;
        }

        .apply-btn {
          background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
          color: white;
          border: none;
          border-radius: 12px;
          padding: 1rem 1.5rem;
          font-size: 0.9375rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.3);
          letter-spacing: -0.025em;
          white-space: nowrap;
        }

        .apply-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(99, 102, 241, 0.4);
          background: linear-gradient(135deg, #5855f7 0%, #7c3aed 100%);
        }

        .apply-btn:active {
          transform: translateY(0);
        }

        .coupon-badges-section {
          margin-bottom: 1.5rem;
        }

        .badges-label {
          font-size: 0.8125rem;
          font-weight: 600;
          color: #64748b;
          margin-bottom: 0.75rem;
          display: block;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .coupon-badges {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .coupon-badge {
          padding: 0.5rem 1rem;
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          color: #475569;
          border: 2px solid #e2e8f0;
          border-radius: 20px;
          font-size: 0.8125rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }

        .coupon-badge::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.1), transparent);
          transition: left 0.5s ease;
        }

        .coupon-badge:hover {
          border-color: #6366f1;
          color: #6366f1;
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(99, 102, 241, 0.2);
        }

        .coupon-badge:hover::before {
          left: 100%;
        }

        .coupon-badge:active {
          transform: translateY(0);
        }

        .coupon-status {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 1rem 1.25rem;
          border-radius: 12px;
          font-size: 0.875rem;
          font-weight: 600;
          animation: slideInUp 0.3s ease;
        }

        .coupon-status.success {
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          color: #059669;
          border: 2px solid #bbf7d0;
          box-shadow: 0 4px 12px rgba(5, 150, 105, 0.1);
        }

        .coupon-status.error {
          background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
          color: #dc2626;
          border: 2px solid #fca5a5;
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.1);
        }

        @keyframes slideInUp {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        .summary-file-row {
          animation: fadeIn 0.4s ease forwards;
        }

        .summary-file-row:nth-child(n+2) {
          animation-delay: 0.1s;
        }

        /* Tablet Styles */
        @media (max-width: 1024px) {
          .order-summary-card {
            padding: 1.75rem;
            border-radius: 18px;
          }
          
          .summary-header {
            flex-wrap: wrap;
            gap: 0.75rem;
          }
          
          .items-badge {
            order: 3;
            flex-basis: 100%;
            justify-content: center;
            margin-top: 0.5rem;
          }
          
          .coupon-input-row {
            gap: 1rem;
          }
          
          .coupon-input {
            padding: 0.875rem 1rem;
            font-size: 1rem;
          }
          
          .apply-btn {
            padding: 0.875rem 1.25rem;
            font-size: 1rem;
          }
        }

        /* Mobile Styles */
        @media (max-width: 768px) {
          .order-summary-card {
            padding: 1.5rem;
            border-radius: 16px;
            margin: 0 auto;
          }
          
          .summary-header {
            flex-direction: column;
            text-align: center;
            gap: 1rem;
          }
          
          .summary-header h3 {
            font-size: 1.5rem;
            font-weight: 800;
          }
          
          .items-badge {
            order: unset;
            flex-basis: auto;
            padding: 0.75rem 1.25rem;
            font-size: 0.9375rem;
          }
          
          .summary-row {
            padding: 1rem 0;
            font-size: 1rem;
          }
          
          .summary-row span:first-child {
            font-weight: 700;
          }
          
          .summary-row span:last-child {
            font-weight: 800;
          }
          
          .summary-row.total {
            padding: 1.5rem;
            margin-top: 1.5rem;
            font-size: 1.25rem;
            border-radius: 16px;
          }
          
          .summary-row.total span:last-child {
            font-size: 1.75rem;
            font-weight: 900;
          }
          
          .files-breakdown {
            padding: 1.25rem;
            margin: 1.5rem 0;
            border-radius: 16px;
          }
          
          .summary-file-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 0.75rem;
            padding: 1rem 0;
          }
          
          .file-name {
            font-size: 1rem;
            font-weight: 700;
            margin-bottom: 0.5rem;
          }
          
          .file-specs {
            font-size: 0.875rem;
            font-weight: 600;
          }
          
          .file-cost {
            align-self: flex-end;
            font-size: 1.125rem;
            font-weight: 800;
            padding: 0.5rem 1rem;
            border-radius: 12px;
          }
          
          .coupon-section {
            padding-top: 1.5rem;
          }
          
          .coupon-header {
            justify-content: center;
            font-size: 1.125rem;
            font-weight: 700;
            margin-bottom: 1.5rem;
          }
          
          .coupon-input-row {
            flex-direction: column;
            gap: 1rem;
          }
          
          .coupon-input {
            padding: 1.125rem 1.25rem;
            font-size: 1rem;
            border-radius: 16px;
            text-align: center;
            font-weight: 600;
          }
          
          .apply-btn {
            width: 100%;
            padding: 1.125rem 1.5rem;
            font-size: 1.125rem;
            font-weight: 700;
            border-radius: 16px;
          }
          
          .badges-label {
            text-align: center;
            font-size: 0.9375rem;
            margin-bottom: 1rem;
          }
          
          .coupon-badges {
            justify-content: center;
            gap: 0.75rem;
          }
          
          .coupon-badge {
            padding: 0.75rem 1.25rem;
            font-size: 0.9375rem;
            font-weight: 700;
            border-radius: 16px;
          }
          
          .coupon-status {
            padding: 1.125rem 1.25rem;
            font-size: 1rem;
            border-radius: 16px;
            text-align: center;
            font-weight: 700;
          }
        }

        /* Small Mobile Styles */
        @media (max-width: 480px) {
          .order-summary-card {
            padding: 1.25rem;
            border-radius: 16px;
          }
          
          .summary-header h3 {
            font-size: 1.375rem;
          }
          
          .summary-row {
            font-size: 0.9375rem;
            padding: 0.875rem 0;
          }
          
          .summary-row.total {
            font-size: 1.125rem;
            padding: 1.25rem;
          }
          
          .summary-row.total span:last-child {
            font-size: 1.5rem;
          }
          
          .file-cost {
            font-size: 1rem;
            padding: 0.375rem 0.875rem;
          }
          
          .coupon-input {
            font-size: 0.9375rem;
            padding: 1rem 1.125rem;
          }
          
          .apply-btn {
            font-size: 1rem;
            padding: 1rem 1.25rem;
          }
          
          .coupon-badge {
            padding: 0.625rem 1rem;
            font-size: 0.875rem;
          }
        }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .order-summary-card {
            background: #0f172a;
            border-color: #334155;
          }
          
          .summary-header h3 {
            color: #f1f5f9;
          }
          
          .items-badge {
            background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
            color: #cbd5e1;
            border-color: #475569;
          }
          
          .files-breakdown {
            background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
            border-color: #475569;
          }
          
          .file-name {
            color: #f1f5f9;
          }
          
          .summary-row span:last-child {
            color: #f1f5f9;
          }
          
          .coupon-input {
            background: #1e293b;
            border-color: #475569;
            color: #f1f5f9;
          }
          
          .coupon-badge {
            background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
            color: #cbd5e1;
            border-color: #475569;
          }
        }

        /* High contrast mode */
        @media (prefers-contrast: high) {
          .order-summary-card {
            border-width: 2px;
          }
          
          .coupon-input {
            border-width: 2px;
          }
          
          .summary-row.total {
            border-width: 3px;
          }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          * {
            animation: none !important;
            transition: none !important;
          }
          
          .order-summary-card:hover {
            transform: none;
          }
          
          .apply-btn:hover {
            transform: none;
          }
          
          .coupon-badge:hover {
            transform: none;
          }
        }

        /* Print styles */
        @media print {
          .order-summary-card {
            box-shadow: none;
            border: 2px solid #000;
          }
          
          .coupon-section {
            display: none;
          }
        }
      `}</style>
    </div>
  );
};

export default OrderSummary;