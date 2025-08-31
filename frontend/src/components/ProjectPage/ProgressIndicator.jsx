import React from 'react';
import './ProgressIndicator.css';

const ProgressIndicator = ({ currentStep, totalSteps, stepTitles, onStepClick }) => {
  const progressPercentage = ((currentStep - 1) / (totalSteps - 1)) * 100;

  return (
    <div className="progress-indicator">
      <div className="steps-nav">
        {Array.from({ length: totalSteps }, (_, index) => {
          const step = index + 1;
          const isActive = currentStep === step;
          const isCompleted = currentStep > step;
          const isClickable = currentStep > step && onStepClick;

          return (
            <div key={step} className="step-item">
              <div
                className={`step-circle ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${isClickable ? 'clickable' : ''}`}
                onClick={() => isClickable && onStepClick(step)}
              >
                {isCompleted ? '✓' : step}
              </div>
              <span className={`step-title ${isActive || isCompleted ? 'active' : ''}`}>
                {stepTitles[step - 1]}
              </span>
            </div>
          );
        })}
      </div>
      <div className="progress-track">
        <div 
          className="progress-bar" 
          style={{ width: `${progressPercentage}%` }}
        />
      </div>
    </div>
  );
};

export default ProgressIndicator;