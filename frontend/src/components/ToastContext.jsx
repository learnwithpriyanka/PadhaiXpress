import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

const ToastContext = createContext();

export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const showToast = (message, duration = 2000) => {
    // Clear any pending hide so a new toast is never cut short by the
    // previous toast's timer.
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(message);
    timerRef.current = setTimeout(() => setToast(null), duration);
  };

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div role="status" aria-live="polite" style={{
          position: 'fixed',
          bottom: 30,
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#222',
          color: '#fff',
          padding: '12px 24px',
          borderRadius: 8,
          zIndex: 9999,
          fontSize: '1rem'
        }}>
          {toast}
        </div>
      )}
    </ToastContext.Provider>
  );
};
