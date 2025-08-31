import React from 'react';
import Input from '../UI/Input';
import Card from '../UI/Card';
import './DeliveryForm.css';

const DeliveryForm = ({ formData, handleInputChange }) => {
  return (
    <div className="delivery-form-section">
      <Card variant="default" padding="large" className="delivery-form-card">
        <div className="form-container">
          <Input
            label="Full Name"
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleInputChange}
            placeholder="Enter your full name"
            required
          />

          <Input
            label="Phone Number"
            type="tel"
            name="phoneNumber"
            value={formData.phoneNumber}
            onChange={handleInputChange}
            placeholder="10-digit mobile number"
            required
          />

          <Input
            label="Delivery Address"
            type="textarea"
            name="address"
            value={formData.address}
            onChange={handleInputChange}
            placeholder="Enter complete address with area details"
            rows={3}
            required
          />

          <div className="form-row">
            <Input
              label="Pincode"
              type="text"
              name="pincode"
              value={formData.pincode}
              onChange={handleInputChange}
              placeholder="6-digit pincode"
              required
            />

            <Input
              label="Landmark (Optional)"
              type="text"
              name="landmark"
              value={formData.landmark}
              onChange={handleInputChange}
              placeholder="Nearby landmark"
            />
          </div>
        </div>
      </Card>
    </div>
  );
};

export default DeliveryForm;