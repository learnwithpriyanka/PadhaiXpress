import React from 'react';
import Button from '../UI/Button';
import './StepNavigation.css';

const StepNavigation = ({ 
  currentStep, 
  totalSteps, 
  onPrevStep, 
  onNextStep, 
  onSubmit, 
  isSubmitting,
  canProceed = true 
}) => {
  const isFirstStep = currentStep === 1;
  const isLastStep = currentStep === totalSteps;

  return (
    <div className="step-navigation">
      {!isFirstStep && (
        <Button 
          variant="secondary" 
          size="large" 
          onClick={onPrevStep}
          className="nav-btn prev-btn"
        >
          ← Back
        </Button>
      )}
      
      <div className="nav-spacer" />
      
      {isLastStep ? (
        <Button 
          variant="primary" 
          size="large" 
          onClick={onSubmit}
          disabled={isSubmitting || !canProceed}
          className="nav-btn submit-btn"
        >
          {isSubmitting ? 'Processing...' : 'Place Order'}
        </Button>
      ) : (
        <Button 
          variant="primary" 
          size="large" 
          onClick={onNextStep}
          disabled={!canProceed}
          className="nav-btn next-btn"
        >
          Continue →
        </Button>
      )}
    </div>
  );
};

export default StepNavigation;