import React, { useState } from 'react';
import { User, Phone, MapPin, Navigation, Package } from 'lucide-react';

const DeliveryForm = ({ 
  formData = {
    fullName: '',
    phoneNumber: '',
    address: '',
    pincode: '',
    landmark: ''
  }, 
  handleInputChange = () => {} 
}) => {
  const [focusedField, setFocusedField] = useState(null);

  const handleFocus = (fieldName) => {
    setFocusedField(fieldName);
  };

  const handleBlur = () => {
    setFocusedField(null);
  };

  const inputFields = [
    {
      name: 'fullName',
      label: 'Full Name',
      type: 'text',
      placeholder: 'Enter your full name',
      icon: User,
      required: true,
      gridArea: 'name'
    },
    {
      name: 'phoneNumber',
      label: 'Phone Number',
      type: 'tel',
      placeholder: '10-digit mobile number',
      icon: Phone,
      required: true,
      gridArea: 'phone'
    },
    {
      name: 'address',
      label: 'Delivery Address',
      type: 'textarea',
      placeholder: 'Enter complete address with area details',
      icon: MapPin,
      required: true,
      rows: 3,
      gridArea: 'address'
    },
    {
      name: 'pincode',
      label: 'Pincode',
      type: 'text',
      placeholder: '6-digit pincode',
      icon: Navigation,
      required: true,
      gridArea: 'pincode'
    },
    {
      name: 'landmark',
      label: 'Landmark',
      type: 'text',
      placeholder: 'Nearby landmark (optional)',
      icon: Package,
      required: false,
      gridArea: 'landmark'
    }
  ];

  return (
    <div className="delivery-form-section">
      <div className="delivery-form-card">
        <div className="form-header">
          <div className="header-icon">
            <Package size={24} strokeWidth={1.5} />
          </div>
          <div className="header-content">
            <h3>Delivery Information</h3>
            <p>Please provide your delivery details for order fulfillment</p>
          </div>
        </div>

        <div className="form-container">
          {inputFields.map((field) => {
            const Icon = field.icon;
            const isFocused = focusedField === field.name;
            const hasValue = formData[field.name]?.length > 0;
            
            return (
              <div key={field.name} className={`input-group ${field.gridArea}`}>
                <label className="input-label">
                  {field.label}
                  {field.required && <span className="required-indicator">*</span>}
                </label>
                
                <div className={`input-wrapper ${isFocused ? 'focused' : ''} ${hasValue ? 'has-value' : ''}`}>
                  <div className="input-icon">
                    <Icon size={20} strokeWidth={1.5} />
                  </div>
                  
                  {field.type === 'textarea' ? (
                    <textarea
                      name={field.name}
                      value={formData[field.name] || ''}
                      onChange={handleInputChange}
                      onFocus={() => handleFocus(field.name)}
                      onBlur={handleBlur}
                      placeholder={field.placeholder}
                      rows={field.rows}
                      required={field.required}
                      className="form-input textarea-input"
                    />
                  ) : (
                    <input
                      type={field.type}
                      name={field.name}
                      value={formData[field.name] || ''}
                      onChange={handleInputChange}
                      onFocus={() => handleFocus(field.name)}
                      onBlur={handleBlur}
                      placeholder={field.placeholder}
                      required={field.required}
                      className="form-input"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="form-footer">
          <div className="security-note">
            <div className="security-icon">🔒</div>
            <span>Your information is secure and will only be used for delivery purposes</span>
          </div>
        </div>
      </div>

      <style jsx>{`
        .delivery-form-section {
          width: 100%;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        }

        .delivery-form-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          padding: 2rem;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.06);
          position: relative;
          overflow: hidden;
          transition: all 0.3s ease;
        }

        .delivery-form-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 4px;
          background: linear-gradient(90deg, #6366f1 0%, #8b5cf6 50%, #ec4899 100%);
        }

        .delivery-form-card:hover {
          box-shadow: 0 16px 48px rgba(0, 0, 0, 0.1);
          transform: translateY(-2px);
        }

        .form-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 2rem;
          padding-bottom: 1.5rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .header-icon {
          background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%);
          color: #6366f1;
          padding: 0.75rem;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #c7d2fe;
        }

        .header-content h3 {
          font-size: 1.5rem;
          font-weight: 700;
          color: #1e293b;
          margin: 0 0 0.25rem 0;
          letter-spacing: -0.025em;
        }

        .header-content p {
          font-size: 0.875rem;
          color: #64748b;
          margin: 0;
          font-weight: 500;
        }

        .form-container {
          display: grid;
          grid-template-areas:
            "name phone"
            "address address"
            "pincode landmark";
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
        }

        .input-group {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .input-group.name { grid-area: name; }
        .input-group.phone { grid-area: phone; }
        .input-group.address { grid-area: address; }
        .input-group.pincode { grid-area: pincode; }
        .input-group.landmark { grid-area: landmark; }

        .input-label {
          font-size: 0.875rem;
          font-weight: 600;
          color: #374151;
          display: flex;
          align-items: center;
          gap: 0.25rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .required-indicator {
          color: #dc2626;
          font-weight: 700;
        }

        .input-wrapper {
          position: relative;
          transition: all 0.3s ease;
        }

        .input-wrapper.focused {
          transform: translateY(-2px);
        }

        .input-icon {
          position: absolute;
          left: 1rem;
          top: 50%;
          transform: translateY(-50%);
          color: #94a3b8;
          transition: all 0.3s ease;
          z-index: 2;
        }

        .input-wrapper.focused .input-icon,
        .input-wrapper.has-value .input-icon {
          color: #6366f1;
          transform: translateY(-50%) scale(1.1);
        }

        .form-input {
          width: 100%;
          padding: 1rem 1rem 1rem 3rem;
          border: 2px solid #e2e8f0;
          border-radius: 12px;
          font-size: 0.9375rem;
          font-family: inherit;
          font-weight: 600;
          background: white !important;
          color: #1e293b !important;
          transition: all 0.3s ease;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.04);
          resize: none;
          box-sizing: border-box;
          -webkit-text-fill-color: #1e293b !important;
        }

        .textarea-input {
          padding-top: 1rem;
          line-height: 1.5;
          min-height: 120px;
        }

        .form-input:focus {
          outline: none;
          border-color: #6366f1;
          box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1), 0 4px 12px rgba(0, 0, 0, 0.1);
          background: #fafbff;
        }

        .form-input::placeholder {
          color: #94a3b8;
          font-weight: 500;
        }

        .form-input:valid {
          border-color: #10b981;
        }

        .form-input:invalid:not(:placeholder-shown) {
          border-color: #ef4444;
        }

        .form-footer {
          margin-top: 2rem;
          padding-top: 1.5rem;
          border-top: 1px solid #f1f5f9;
        }

        .security-note {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          justify-content: center;
          background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
          padding: 1rem 1.5rem;
          border-radius: 12px;
          border: 1px solid #bbf7d0;
          font-size: 0.875rem;
          color: #059669;
          font-weight: 600;
        }

        .security-icon {
          font-size: 1rem;
        }

        /* Tablet Styles */
        @media (max-width: 1024px) {
          .delivery-form-card {
            padding: 1.75rem;
            border-radius: 18px;
          }
          
          .form-container {
            gap: 1.25rem;
          }
          
          .form-input {
            padding: 0.875rem 0.875rem 0.875rem 2.75rem;
            font-size: 1rem;
          }
          
          .input-icon {
            left: 0.875rem;
          }
        }

        /* Mobile Styles */
        @media (max-width: 768px) {
          .delivery-form-card {
            padding: 1.5rem;
            border-radius: 16px;
          }
          
          .form-header {
            flex-direction: column;
            text-align: center;
            gap: 1rem;
          }
          
          .header-content h3 {
            font-size: 1.375rem;
            font-weight: 800;
          }
          
          .header-content p {
            font-size: 1rem;
            font-weight: 600;
          }
          
          .form-container {
            grid-template-areas:
              "name"
              "phone"
              "address"
              "pincode"
              "landmark";
            grid-template-columns: 1fr;
            gap: 1.5rem;
          }
          
          .input-label {
            font-size: 1rem;
            font-weight: 700;
            margin-bottom: 0.5rem;
          }
          
          .form-input {
            padding: 1.125rem 1.125rem 1.125rem 3.25rem;
            font-size: 1rem;
            border-radius: 16px;
            border-width: 3px;
            min-height: 3.5rem;
          }
          
          .textarea-input {
            min-height: 140px;
            padding-top: 1.125rem;
            line-height: 1.5;
          }
          
          .input-icon {
            left: 1.125rem;
            z-index: 2;
          }
          
          .form-input:focus {
            box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.15), 0 8px 20px rgba(0, 0, 0, 0.1);
          }
          
          .security-note {
            padding: 1.25rem;
            font-size: 1rem;
            border-radius: 16px;
            text-align: center;
            font-weight: 700;
          }
        }

        /* Small Mobile Styles */
        @media (max-width: 480px) {
          .delivery-form-card {
            padding: 1.25rem;
          }
          
          .form-header {
            margin-bottom: 1.5rem;
            padding-bottom: 1rem;
          }
          
          .header-content h3 {
            font-size: 1.25rem;
          }
          
          .header-content p {
            font-size: 0.9375rem;
          }
          
          .form-container {
            gap: 1.25rem;
          }
          
          .input-label {
            font-size: 0.9375rem;
          }
          
          .form-input {
            padding: 1rem 1rem 1rem 3rem;
            font-size: 0.9375rem;
            min-height: 3.25rem;
            border-radius: 14px;
          }
          
          .textarea-input {
            min-height: 120px;
            padding-top: 1rem;
          }
          
          .input-icon {
            left: 1rem;
          }
          
          .security-note {
            padding: 1rem;
            font-size: 0.9375rem;
            gap: 0.5rem;
          }
        }

        /* Extra Small Mobile */
        @media (max-width: 360px) {
          .delivery-form-card {
            padding: 1rem;
            border-radius: 14px;
          }
          
          .form-input {
            padding: 0.875rem 0.875rem 0.875rem 2.75rem;
            font-size: 0.875rem;
            min-height: 3rem;
          }
          
          .input-icon {
            left: 0.875rem;
          }
          
          .security-note {
            flex-direction: column;
            gap: 0.5rem;
            text-align: center;
          }
        }

        /* Animation for form fields */
        @keyframes slideInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .input-group {
          animation: slideInUp 0.4s ease forwards;
        }

        .input-group:nth-child(2) { animation-delay: 0.1s; }
        .input-group:nth-child(3) { animation-delay: 0.2s; }
        .input-group:nth-child(4) { animation-delay: 0.3s; }
        .input-group:nth-child(5) { animation-delay: 0.4s; }

        /* Focus ring animations */
        @keyframes focusRing {
          0% { box-shadow: 0 0 0 0 rgba(99, 102, 241, 0.4); }
          50% { box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1); }
          100% { box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.1); }
        }

        .input-wrapper.focused .form-input {
          animation: focusRing 0.3s ease;
        }

        /* Validation states */
        .form-input:valid:not(:placeholder-shown) {
          border-color: #10b981;
          background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
        }

        .form-input:invalid:not(:placeholder-shown) {
          border-color: #ef4444;
          background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%);
        }

        .input-wrapper.has-value.focused .input-icon {
          color: #10b981;
        }

        /* Dark mode support */
        @media (prefers-color-scheme: dark) {
          .delivery-form-card {
            background: #0f172a;
            border-color: #334155;
          }
          
          .header-content h3 {
            color: #f1f5f9;
          }
          
          .header-content p {
            color: #94a3b8;
          }
          
          .input-label {
            color: #cbd5e1;
          }
          
          .form-input {
            background: #1e293b;
            border-color: #475569;
            color: #f1f5f9;
          }
          
          .form-input:focus {
            background: #1e1b4b;
            border-color: #6366f1;
          }
          
          .form-input::placeholder {
            color: #64748b;
          }
          
          .security-note {
            background: linear-gradient(135deg, #064e3b 0%, #065f46 100%);
            color: #6ee7b7;
            border-color: #047857;
          }
        }

        /* High contrast mode */
        @media (prefers-contrast: high) {
          .delivery-form-card {
            border-width: 2px;
          }
          
          .form-input {
            border-width: 2px;
          }
          
          .input-wrapper.focused .form-input {
            border-width: 3px;
          }
        }

        /* Reduced motion */
        @media (prefers-reduced-motion: reduce) {
          * {
            animation: none !important;
            transition: none !important;
          }
          
          .delivery-form-card:hover {
            transform: none;
          }
          
          .input-wrapper.focused {
            transform: none;
          }
        }

        /* Print styles */
        @media print {
          .delivery-form-card {
            box-shadow: none;
            border: 2px solid #000;
            background: white !important;
          }
          
          .form-input {
            border: 1px solid #000;
            background: white !important;
          }
          
          .security-note {
            background: #f5f5f5 !important;
            color: #000 !important;
          }
        }

        /* Focus improvements for accessibility */
        .form-input:focus {
          outline: none;
        }

        .input-wrapper:focus-within {
          z-index: 10;
        }

        /* Better touch targets for mobile */
        @media (max-width: 768px) {
          .form-input {
            min-height: 3.5rem;
            touch-action: manipulation;
          }
          
          .textarea-input {
            min-height: 140px;
            touch-action: manipulation;
          }
        }

        /* Improved spacing for very wide screens */
        @media (min-width: 1440px) {
          .delivery-form-card {
            max-width: 800px;
            margin: 0 auto;
          }
        }
      `}</style>
    </div>
  );
};

export default DeliveryForm;