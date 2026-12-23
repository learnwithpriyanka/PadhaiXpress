import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import './forgotpassword.css';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', text }
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setStatus({ type: 'error', text: error.message || 'Reset link bhejne me dikkat aayi. Dobara try karo.' });
      } else {
        setStatus({
          type: 'success',
          text: 'Agar is email par account hai, to password reset link bhej diya gaya hai. Apna inbox (aur spam folder) check karo.',
        });
      }
    } catch (err) {
      setStatus({ type: 'error', text: 'Network dikkat lag rahi hai. Connection check karke dobara try karo.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="forgot-password-container">
      <form onSubmit={handleSubmit} className="forgot-password-form">
        <span className="forgot-logo-badge" aria-hidden="true">PX</span>
        <h2>Forgot Password</h2>
        <p>Apna registered email daalo — hum password reset link bhejenge.</p>
        <label htmlFor="forgot-email" className="forgot-label">Email Address</label>
        <input
          type="email"
          id="forgot-email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Bhej raha hai…' : 'Send Reset Link'}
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
          Password yaad aa gaya? <Link to="/signin">Sign In</Link>
        </p>
      </form>
    </div>
  );
}

export default ForgotPassword;
