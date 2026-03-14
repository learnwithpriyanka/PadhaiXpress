import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { supabase } from '../supabaseClient';

// Simple auth guard: allows access if a user session exists or a token is present
// Redirects unauthenticated users to /signin and preserves the intended destination
const ProtectedRoute = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(null); // null = loading
  const location = useLocation();

  useEffect(() => {
    let isMounted = true;
    const checkAuth = async () => {
      try {
        // 1) Check Supabase session
        const { data: { user } } = await supabase.auth.getUser();
        if (isMounted && user) {
          setIsAuthenticated(true);
          return;
        }
        // 2) Fallback to token in storage (supports refresh scenarios)
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        if (isMounted) setIsAuthenticated(!!token);
      } catch (_e) {
        if (isMounted) setIsAuthenticated(false);
      }
    };
    checkAuth();
    return () => { isMounted = false; };
  }, []);

  if (isAuthenticated === null) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/signin" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
};

export default ProtectedRoute;