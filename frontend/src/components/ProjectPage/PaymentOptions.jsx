import React from 'react';
import Card from '../UI/Card';
import './PaymentOptions.css';

const PaymentOptions = ({ paymentMethod, handlePaymentMethodChange, total, formatINR }) => {
  return (
    <div className="payment-options-section">
      <div className="payment-methods">
        <Card 
          variant={paymentMethod === 'cod' ? 'outlined' : 'default'} 
          padding="medium"
          className={`payment-option ${paymentMethod === 'cod' ? 'selected' : ''}`}
          onClick={() => handlePaymentMethodChange({ target: { value: 'cod' } })}
        >
          <label className="payment-content">
            <input 
              type="radio" 
              name="payment" 
              value="cod" 
              checked={paymentMethod === 'cod'} 
              onChange={handlePaymentMethodChange}
              className="payment-radio"
            />
            <div className="payment-info">
              <div className="payment-icon">💰</div>
              <div className="payment-details">
                <span className="payment-title">Cash on Delivery</span>
                <span className="payment-description">Pay when you receive your order</span>
              </div>
            </div>
          </label>
        </Card>

        <Card 
          variant={paymentMethod === 'online' ? 'outlined' : 'default'} 
          padding="medium"
          className={`payment-option ${paymentMethod === 'online' ? 'selected' : ''}`}
          onClick={() => handlePaymentMethodChange({ target: { value: 'online' } })}
        >
          <label className="payment-content">
            <input 
              type="radio" 
              name="payment" 
              value="online" 
              checked={paymentMethod === 'online'} 
              onChange={handlePaymentMethodChange}
              className="payment-radio"
            />
            <div className="payment-info">
              <div className="payment-icon">💳</div>
              <div className="payment-details">
                <span className="payment-title">Online Payment</span>
                <span className="payment-description">Pay securely with card/UPI/wallet</span>
              </div>
            </div>
          </label>
        </Card>
      </div>

      <div className="final-total">
        <span className="total-label">Payable Amount:</span>
        <span className="total-amount">{formatINR(total)}</span>
      </div>
    </div>
  );
};

export default PaymentOptions;