// src/component/OrderStatusProgressBar.jsx
import React from 'react';
import './OrderStatusProgressBar.css';

const statusSteps = [
  { key: 'placed', label: 'Placed' },
  { key: 'printed', label: 'Printed' },
  { key: 'out-for-delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' }
];

const OrderStatusProgressBar = ({ status }) => {
  const currentStep = statusSteps.findIndex(step => step.key === status);

  return (
    <div className="order-status-progress-bar">
      {statusSteps.map((step, idx) => (
        <React.Fragment key={step.key}>
          <div className="progress-step-item">
            <div className={`step-circle ${idx <= currentStep ? 'active' : ''}`}>
              {idx + 1}
            </div>
            <span className={`step-label ${idx <= currentStep ? 'active' : ''}`}>
              {step.label}
            </span>
          </div>
          {idx < statusSteps.length - 1 && (
            <div className={`step-line ${idx < currentStep ? 'active' : ''}`}></div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

export default OrderStatusProgressBar;
