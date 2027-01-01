import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import './forgotpassword.css';

// Dedicated landing page for the Supabase password-recovery email link
// (ForgotPassword sends redirectTo = origin + /reset-password).
// Supabase must allow that URL: Authentication -> URL Configuration ->
// Redirect URLs: https://padhaixpress.in/reset-password and
// https://www.padhaixpress.in/reset-password.
//
// States: checking (waiting for the recovery session) -> ready (form)
// | invalid (expired/used/bad link, with request-new-link path)
// | success (password changed, then sign in again).
function ResetPassword() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [status, setStatus] = useState(null); // {type, text}
  const [isSubmitting, setIsSubmitting] = useState(false);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    // Remove recovery tokens/errors from the address bar so they are not
    // kept in browser history or shared by copying the URL.
    const scrubUrl = () => {
      if (window.location.hash || window.location.search) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    };
    const markReady = () => {
      readyRef.current = true;
      scrubUrl();
      if (!cancelled) setPhase((p) => (p === 'success' ? p : 'ready'));
    };

    // Expired/used links come back with error params in hash or query.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const query = new URLSearchParams(window.location.search);
    if (hash.get('error') || query.get('error')) {
      scrubUrl();
      setPhase('invalid');
      return undefined;
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (session && event === 'SIGNED_IN')) markReady();
    });

    (async () => {
      // PKCE flow: ?code=... must be exchanged for a session first.
      const code = query.get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) markReady();
      }
      // Implicit flow: supabase-js parses the #access_token hash itself;
      // getSession() resolves once that recovery session exists. A
      // session here (recovery, or already signed in) can set a password.
      const { data: { session } } = await supabase.auth.getSession();
      if (session) markReady();
    })();

    // Give the recovery event/hash parsing a moment; if no session
    // shows up, the link is expired, already used, or not a reset link.
    const timer = setTimeout(() => {
      if (!cancelled && !readyRef.current) {
        scrubUrl();
        setPhase((p) => (p === 'checking' ? 'invalid' : p));
      }
    }, 6000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      listener?.subscription?.unsubscribe?.();
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (password.length < 8) {
      setStatus({ type: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }
    if (password !== confirm) {
      setStatus({ type: 'error', text: 'The two passwords do not match. Please check again.' });
      return;
    }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        const expired = /session|token|expired|invalid/i.test(error.message || '');
        if (expired) setPhase('invalid');
        setStatus({
          type: 'error',
          text: expired
            ? 'This reset link has expired. Please request a new link.'
            : (error.message || 'The password could not be changed. Please try again.'),
        });
        return;
      }
      setPhase('success');
      // End the recovery session so the user signs in fresh with the
      // new password (proves it works, leaves no stray session).
      await supabase.auth.signOut().catch(() => {});
      setTimeout(() => navigate('/signin'), 1800);
    } catch {
      setStatus({ type: 'error', text: 'This looks like a network problem. Please check your connection and try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="forgot-password-container">
      <div className="forgot-password-form">
        <span className="forgot-logo-badge" aria-hidden="true">PX</span>
        <h2>Reset Password</h2>

        {phase === 'checking' && <p role="status">Checking your reset link…</p>}

        {phase === 'invalid' && (
          <>
            <p className="forgot-status forgot-status-error" role="alert">
              This reset link has expired or has already been used.
              Please request a new link and try again.
            </p>
            <Link className="reset-primary-link" to="/forgot-password">Request a New Reset Link</Link>
            <p className="forgot-back-link">
              Remembered your password? <Link to="/signin">Sign In</Link>
            </p>
          </>
        )}

        {phase === 'success' && (
          <p className="forgot-status forgot-status-success" role="status">
            Password changed! Now sign in with your new password —
            taking you to the Sign In page…
          </p>
        )}

        {phase === 'ready' && (
          <form onSubmit={handleSubmit} noValidate={false}>
            <p>Set your new password (at least 8 characters).</p>
            <label htmlFor="reset-password" className="forgot-label">New Password</label>
            <input
              type={show ? 'text' : 'password'}
              id="reset-password"
              name="password"
              autoComplete="new-password"
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
            <label htmlFor="reset-confirm" className="forgot-label">Confirm New Password</label>
            <input
              type={show ? 'text' : 'password'}
              id="reset-confirm"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={8}
              required
            />
            <button
              type="button"
              className="reset-show-toggle"
              onClick={() => setShow((v) => !v)}
              aria-pressed={show}
            >
              {show ? 'Hide password' : 'Show password'}
            </button>
            <button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Changing…' : 'Change Password'}
            </button>
            {status && (
              <p
                className={`forgot-status forgot-status-${status.type}`}
                role={status.type === 'error' ? 'alert' : 'status'}
              >
                {status.text}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;
