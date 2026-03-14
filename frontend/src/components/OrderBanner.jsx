import React, { useState, useEffect } from 'react';
import { checkOrderStatus } from '../utils/orderControl';
import { Clock, AlertTriangle } from 'lucide-react';

const OrderBanner = () => {
  const [status, setStatus] = useState({ enabled: true, settings: null, nextOpenTime: null });
  const [countdown, setCountdown] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const res = await checkOrderStatus();
      setStatus(res);
      setLoading(false);
    };
    init();

    // Refresh status every minute
    const interval = setInterval(init, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!status.enabled && status.nextOpenTime) {
      const timer = setInterval(() => {
        const now = new Date().getTime();
        const distance = status.nextOpenTime.getTime() - now;

        if (distance < 0) {
          clearInterval(timer);
          setCountdown('Refreshing...');
          window.location.reload();
          return;
        }

        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);

        setCountdown(`${hours}h ${minutes}m ${seconds}s`);
      }, 1000);

      return () => clearInterval(timer);
    }
  }, [status]);

  if (loading || status.enabled) return null;

  return (
    <div style={{
      background: '#fff7ed',
      border: '1px solid #ffedd5',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#9a3412', fontWeight: 700 }}>
        <AlertTriangle size={20} />
        <span>Ordering is temporarily paused</span>
      </div>
      
      <p style={{ color: '#c2410c', fontSize: '14px', margin: 0 }}>
        {status.settings?.pause_message || 'We are currently not accepting orders.'}
      </p>

      {status.nextOpenTime && (
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '8px', 
          background: '#ffedd5', 
          padding: '8px 12px', 
          borderRadius: '8px',
          width: 'fit-content'
        }}>
          <Clock size={16} color="#9a3412" />
          <span style={{ color: '#9a3412', fontSize: '14px', fontWeight: 600 }}>
            Orders will resume in: <span style={{ fontFamily: 'monospace', fontSize: '16px' }}>{countdown}</span>
          </span>
        </div>
      )}
    </div>
  );
};

export default OrderBanner;
