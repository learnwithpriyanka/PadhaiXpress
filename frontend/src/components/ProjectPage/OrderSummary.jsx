import React from 'react';
import Card from '../UI/Card';
import Button from '../UI/Button';
import './OrderSummary.css';

const OrderSummary = ({
  files,
  subtotal,
  tax,
  deliveryAfterCoupon,
  discount,
  total,
  processingCharge,
  formatINR,
  calcFileCost,
  couponInput,
  setCouponInput,
  handleApplyCoupon,
  quickApply,
  topBadges,
  couponStatus
}) => {
  return (
    <div className="order-summary-section">
      <Card variant="elevated" padding="large" className="order-summary-card">
        <div className="summary-header">
          <h3>Order Summary</h3>
        </div>

        <div className="summary-content">
          <div className="summary-row">
            <span>Total items:</span>
            <span>{files.length}</span>
          </div>

          {files.length > 0 && (
            <div className="files-breakdown">
              {files.map((file) => (
                <div key={file.id} className="summary-file-row">
                  <div className="file-details">
                    <div className="file-name">{file.name}</div>
                    <div className="file-specs">
                      {file.pages} pages • {file.printType === 'single' ? 'Single' : 'Double'} • {file.bindingType}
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
              <span>Processing</span>
              <span>{formatINR(processingCharge)}</span>
            </div>
            <div className="summary-row">
              <span>Delivery</span>
              {deliveryAfterCoupon === 0 ? (
                <span className="free-delivery">Free</span>
              ) : (
                <span className="delivery-charge">{formatINR(deliveryAfterCoupon)}</span>
              )}
            </div>
            {discount > 0 && (
              <div className="summary-row savings">
                <span>Coupon Savings</span>
                <span>-{formatINR(discount)}</span>
              </div>
            )}
          </div>

          <div className="summary-divider" />
          
          <div className="summary-row total">
            <span>Total</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>

        <div className="coupon-section">
          <label className="coupon-label">Apply Coupon</label>
          <div className="coupon-input-row">
            <input
              className="coupon-input"
              type="text"
              placeholder="Enter coupon code"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
            />
            <Button 
              variant="outline" 
              size="medium" 
              onClick={() => handleApplyCoupon()}
              className="apply-btn"
            >
              Apply
            </Button>
          </div>
          
          {topBadges.length > 0 && (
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
          )}
          
          {couponStatus.type !== 'idle' && (
            <div className={`coupon-status ${couponStatus.type}`}>
              {couponStatus.message}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

export default OrderSummary;