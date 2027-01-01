import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import './forgotpassword.css';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', text }
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0); // seconds until resend is allowed

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setStatus(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setStatus({ type: 'error', text: error.message || 'There was a problem sending the reset link. Please try again.' });
      } else {
        setCooldown(30);
        setStatus({
          type: 'success',
          text: 'If an account exists for this email, a password reset link has been sent. Please check your inbox (and spam folder).',
        });
      }
    } catch (err) {
      setStatus({ type: 'error', text: 'This looks like a network problem. Please check your connection and try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="forgot-password-container">
      <form onSubmit={handleSubmit} className="forgot-password-form">
        <span className="forgot-logo-badge" aria-hidden="true">PX</span>
        <h2>Forgot Password</h2>
        <p>Enter your registered email — we will send you a password reset link.</p>
        <label htmlFor="forgot-email" className="forgot-label">Email Address</label>
        <input
          type="email"
          id="forgot-email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit" disabled={isSubmitting || cooldown > 0}>
          {isSubmitting ? 'Sending…' : cooldown > 0 ? `Resend link in ${cooldown}s` : 'Send Reset Link'}
        </button>
        {status && (
          <p
            className={`forgot-status forgot-status-${status.type}`}
            role={status.type === 'error' ? 'alert' : 'status'}
          >
            {status.text}
          </p>
        )}
        <p className="forgot-back-link">
          Remembered your password? <Link to="/signin">Sign In</Link>
        </p>
      </form>
    </div>
  );
}

export default ForgotPassword;
