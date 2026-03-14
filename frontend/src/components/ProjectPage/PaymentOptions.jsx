import React from 'react';
import { Banknote, CreditCard, Shield, Check, ArrowRight } from 'lucide-react';

const PaymentOptions = ({ 
  paymentMethod = 'cod', 
  handlePaymentMethodChange = () => {}, 
  total = 0, 
  formatINR = (amount) => `₹${amount}` 
}) => {
  return (
    <div className="payment-options-section">
      <div className="section-header">
        <h3>Payment Method</h3>
        <p>Choose your preferred payment option</p>
      </div>

      <div className="payment-methods">
        <div 
          className={`payment-option ${paymentMethod === 'cod' ? 'selected' : ''}`}
          onClick={() => handlePaymentMethodChange({ target: { value: 'cod' } })}
        >
          <input 
            type="radio" 
            name="payment" 
            value="cod" 
            checked={paymentMethod === 'cod'} 
            onChange={handlePaymentMethodChange}
            className="payment-radio"
          />
          <div className="payment-content">
            <div className="payment-icon cod-icon">
              <Banknote size={24} strokeWidth={1.5} />
            </div>
            <div className="payment-details">
              <span className="payment-title">Cash on Delivery</span>
              <span className="payment-description">Pay when you receive your order</span>
              <div className="payment-features">
                <span className="feature-tag">No advance payment</span>
                <span className="feature-tag">Inspect before paying</span>
              </div>
            </div>
            <div className="payment-status">
              {paymentMethod === 'cod' && <Check size={20} />}
            </div>
          </div>
        </div>

        <div 
          className={`payment-option ${paymentMethod === 'online' ? 'selected' : ''}`}
          onClick={() => handlePaymentMethodChange({ target: { value: 'online' } })}
        >
          <input 
            type="radio" 
            name="payment" 
            value="online" 
            checked={paymentMethod === 'online'} 
            onChange={handlePaymentMethodChange}
            className="payment-radio"
          />
          <div className="payment-content">
            <div className="payment-icon online-icon">
              <CreditCard size={24} strokeWidth={1.5} />
            </div>
            <div className="payment-details">
              <span className="payment-title">Online Payment</span>
              <span className="payment-description">Pay securely with card/UPI/wallet</span>
              <div className="payment-features">
                <span className="feature-tag">
                  <Shield size={12} />
                  Secure
                </span>
                <span className="feature-tag">Instant confirmation</span>
              </div>
            </div>
            <div className="payment-status">
              {paymentMethod === 'online' && <Check size={20} />}
            </div>
          </div>
        </div>
      </div>

      <div className="final-total">
        <div className="total-content">
          <div className="total-info">
            <span className="total-label">Total Payable</span>
            <span className="total-amount">{formatINR(total)}</span>
          </div>
          <div className="proceed-indicator">
            <ArrowRight size={20} />
          </div>
        </div>
      </div>

      <style jsx>{`
        .payment-options-section {
          width: 100%;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        }

        .section-header {
          margin-bottom: 2rem;
          text-align: center;
        }

        .section-header h3 {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0 0 0.5rem 0;
          letter-spacing: -0.025em;
        }

        .section-header p {
          font-size: 0.9375rem;
          color: #64748b;
          margin: 0;
          font-weight: 500;
        }

        .payment-methods {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          margin-bottom: 2rem;
        }

        .payment-option {
          background: white;
          border: 2px solid #e2e8f0;
          border-radius: 16px;
          padding: 1.5rem;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
        }

        .payment-option::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(99, 102, 241, 0.06), transparent);
          transition: left 0.6s ease;
        }

        .payment-option:hover {
          border-color: #c7d2fe;
          transform: translateY(-4px);
          box-shadow: 0 12px 32px rgba(99, 102, 241, 0.1);
        }

        .payment-option:hover::before {
          left: 100%;
        }

        .payment-option.selected {
          border-color: #6366f1;
          background: linear-gradient(135deg, #f8faff 0%, #f0f4ff 100%);
          box-shadow: 0 12px 32px rgba(99, 102, 241, 0.15);
          transform: translateY(-2px);
        }

        .payment-option.selected::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 100%);
        }

        .payment-radio {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }

        .payment-content {
          display: flex;
          align-items: center;
          gap: 1.25rem;
          position: relative;
          z-index: 1;
        }

        .payment-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 56px;
          height: 56px;
          border-radius: 16px;
          transition: all 0.3s ease;
          flex-shrink: 0;
        }

        .cod-icon {
          background: linear-gradient(135deg, #fef3c7 0%, #fcd34d 100%);
          color: #d97706;
          border: 2px solid #fbbf24;
        }

        .online-icon {
          background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%);
          color: #2563eb;
          border: 2px solid #60a5fa;
        }

        .payment-option.selected .payment-icon {
          transform: scale(1.1);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.15);
        }

        .payment-details {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .payment-title {
          font-weight: 700;
          color: #1e293b;
          font-size: 1.125rem;
          letter-spacing: -0.025em;
          transition: color 0.3s ease;
        }

        .payment-option.selected .payment-title {
          color: #6366f1;
        }

        .payment-description {
          font-size: 0.875rem;
          color: #64748b;
          font-weight: 500;
          line-height: 1.4;
        }

        .payment-features {
          display: flex;
          gap: 0.5rem;
          flex-wrap: wrap;
          margin-top: 0.5rem;
        }

        .feature-tag {
          background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
          color: #475569;
          padding: 0.25rem 0.75rem;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 600;
          border: 1px solid #e2e8f0;
          display: flex;
          align-items: center;
          gap: 0.25rem;
        }

        .payment-option.selected .feature-tag {
          background: linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%);
          color: #6366f1;
          border-color: #a5b4fc;
        }

        .payment-status {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
          color: white;
          opacity: 0;
          transform: scale(0.8);
          transition: all 0.3s ease;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
        }

        .payment-option.selected .payment-status {
          opacity: 1;
          transform: scale(1);
        }

        .final-total {
          background: linear-gradient(135deg, #1e293b 0%, #334155 100%);
          color: white;
          border-radius: 20px;
          padding: 2rem;
          position: relative;
          overflow: hidden;
          box-shadow: 0 16px 40px rgba(30, 41, 59, 0.2);
        }

        .final-total::before {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 100%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
          animation: shimmer 3s ease-in-out infinite;
        }

        @keyframes shimmer {
          0% { left: -100%; }
          50% { left: 100%; }
          100% { left: 100%; }
        }

        .total-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: relative;
          z-index: 1;
        }

        .total-info {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .total-label {
          font-size: 1rem;
          font-weight: 600;
          color: #cbd5e1;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .total-amount {
          font-size: 2rem;
          font-weight: 900;
          color: white;
          letter-spacing: -0.025em;
          text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }

        .proceed-indicator {
          color: #cbd5e1;
          animation: bounce 2s ease-in-out infinite;
        }

        @keyframes bounce {
          0%, 20%, 50%, 80%, 100% { transform: translateX(0); }
          40% { transform: translateX(4px); }
          60% { transform: translateX(2px); }
        }

        /* Desktop Styles */
        @media (min-width: 1025px) {
          .payment-methods {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1.5rem;
          }
          
          .payment-option {
            min-height: 160px;
          }
          
          .payment-content {
            flex-direction: column;
            text-align: center;
            gap: 1rem;
          }
          
          .payment-details {
            text-align: center;
          }
          
          .payment-features {
            justify-content: center;
          }
        }

        /* Laptop Styles */
        @media (min-width: 769px) and (max-width: 1024px) {
          .payment-methods {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1.25rem;
          }
          
          .payment-option {
            padding: 1.25rem;
          }
          
          .final-total {
            padding: 1.75rem;
          }
        }

        /* Tablet Styles */
        @media (max-width: 768px) {
          .section-header {
            margin-bottom: 1.5rem;
          }
          
          .section-header h3 {
            font-size: 1.375rem;
          }
          
          .payment-methods {
            gap: 1.25rem;
            margin-bottom: 2rem;
          }
          
          .payment-option {
            padding: 1.25rem;
            border-radius: 16px;
          }
          
          .payment-content {
            gap: 1rem;
          }
          
          .payment-icon {
            width: 48px;
            height: 48px;
          }
          
          .payment-title {
            font-size: 1rem;
          }
          
          .payment-description {
            font-size: 0.8125rem;
          }
          
          .final-total {
            padding: 1.75rem;
            border-radius: 18px;
          }
          
          .total-amount {
            font-size: 1.75rem;
          }
        }

        /* Mobile Styles */
        @media (max-width: 600px) {
          .payment-options-section {
            padding: 0 0.5rem;
          }
          
          .section-header {
            margin-bottom: 2rem;
            padding: 0 0.5rem;
          }
          
          .section-header h3 {
            font-size: 1.5rem;
            font-weight: 800;
          }
          
          .section-header p {
            font-size: 1rem;
            font-weight: 600;
          }
          
          .payment-methods {
            gap: 1.5rem;
            margin-bottom: 2.5rem;
          }
          
          .payment-option {
            padding: 1.5rem;
            border-radius: 20px;
            border-width: 3px;
            min-height: 120px;
          }
          
          .payment-content {
            gap: 1.25rem;
          }
          
          .payment-icon {
            width: 56px;
            height: 56px;
            border-radius: 18px;
          }
          
          .payment-details {
            gap: 0.75rem;
          }
          
          .payment-title {
            font-size: 1.25rem;
            font-weight: 800;
          }
          
          .payment-description {
            font-size: 0.9375rem;
            font-weight: 600;
            line-height: 1.4;
          }
          
          .payment-features {
            gap: 0.75rem;
            margin-top: 0.75rem;
          }
          
          .feature-tag {
            padding: 0.375rem 0.875rem;
            font-size: 0.8125rem;
            font-weight: 700;
            border-radius: 16px;
          }
          
          .payment-status {
            width: 44px;
            height: 44px;
          }
          
          .final-total {
            padding: 2rem 1.5rem;
            border-radius: 20px;
            box-shadow: 0 20px 48px rgba(30, 41, 59, 0.3);
          }
          
          .total-content {
            flex-direction: column;
            gap: 1rem;
            text-align: center;
          }
          
          .total-info {
            gap: 0.75rem;
          }
          
          .total-label {
            font-size: 1.125rem;
            font-weight: 700;
          }
          
          .total-amount {
            font-size: 2.25rem;
            font-weight: 900;
          }
          
          .proceed-indicator {
            transform: rotate(90deg);
          }
        }

        /* Small Mobile Styles */
        @media (max-width: 480px) {
          .payment-option {
            padding: 1.25rem;
            min-height: 110px;
          }
          
          .payment-icon {
            width: 48px;
            height: 48px;
          }
          
          .payment-title {
            font-size: 1.125rem;
          }
          
          .payment-description {
            font-size: 0.875rem;
          }
          
          .feature-tag {
            padding: 0.25rem 0.75rem;
            font-size: 0.75rem;
          }
          
          .payment-status {
            width: 40px;
            height: 40px;
          }
          
          .final-total {
            padding: 1.75rem 1.25rem;
          }
          
          .total-amount {
            font-size: 2rem;
          }
        }

        /* Extra Small Mobile */
        @media (max-width: 360px) {
          .payment-option {
            padding: 1rem;
          }
          
          .payment-content {
            gap: 1rem;
          }
          
          .payment-icon {
            width: 44px;
            height: 44px;
          }
          
          .payment-title {
            font-size: 1rem;
          }
          
          .payment-description {
            font-size: 0.8125rem;
          }
          
          .final-total {
            padding: 1.5rem 1rem;
          }
          
          .total-amount {
            font-size: 1.75rem;
          }
        }

        /* Touch device optimizations */
        @media (hover: none) and (pointer: coarse) {
          .payment-option:hover {
            transform: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
          }
          
          .payment-option:hover::before {
            left: -100%;
          }
          
          .payment-option:active {
            transform: scale(0.98);
          }
          
          .payment-option.selected:active {
            transform: scale(0.98);
          }
        }

        /* Focus styles for accessibility */
        .payment-option:focus-within {
          outline: 3px solid rgba(99, 102, 241, 0.4);
          outline-offset: 2px;
        }

        .payment-radio:focus {
          outline: none;
        }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .payment-option {
            background: #1e293b;
            border-color: #475569;
          }
          
          .payment-option:hover {
            border-color: #6366f1;
          }
          
          .payment-option.selected {
            background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);
            border-color: #6366f1;
          }
          
          .section-header h3 {
            color: #f1f5f9;
          }
          
          .section-header p {
            color: #94a3b8;
          }
          
          .payment-title {
            color: #f1f5f9;
          }
          
          .payment-description {
            color: #94a3b8;
          }
          
          .feature-tag {
            background: linear-gradient(135deg, #334155 0%, #475569 100%);
            color: #cbd5e1;
            border-color: #475569;
          }
          
          .payment-option.selected .feature-tag {
            background: linear-gradient(135deg, #312e81 0%, #3730a3 100%);
            color: #c7d2fe;
            border-color: #6366f1;
          }
        }

        /* High contrast mode */
        @media (prefers-contrast: high) {
          .payment-option {
            border-width: 3px;
          }
          
          .payment-option.selected {
            border-width: 4px;
          }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          * {
            animation: none !important;
            transition: none !important;
          }
          
          .payment-option:hover {
            transform: none;
          }
          
          .payment-option.selected .payment-icon {
            transform: none;
          }
        }

        /* Print styles */
        @media print {
          .final-total {
            background: white !important;
            color: black !important;
            border: 2px solid #000;
          }
          
          .payment-option {
            border: 1px solid #000;
          }
          
          .payment-option.selected {
            background: #f5f5f5 !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PaymentOptions;