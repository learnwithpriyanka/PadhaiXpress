import React, { useState, useContext, useEffect } from "react";
import axios from "axios";
import "./SignIn.css";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { supabase } from '../../supabaseClient';
import { 
  Mail, 
  LockKeyhole, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  ShieldCheck, 
  Lock, 
  Zap, 
  CheckCircle2
} from "lucide-react";

function SignIn() {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();
  const { login } = useContext(AuthContext);
  const location = useLocation();

  const getDashboardPath = (role) => {
    if (role === 'admin') {
      return '/admin-dashboard';
    }

    if (role === 'printer') {
      return '/printer-dashboard';
    }

    if (role === 'delivery') {
      return '/delivery-dash';
    }

    return location.state?.from || '/';
  };

  const syncGoogleProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return false;
    }

    const { data: existingProfile, error: existingError } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (existingError) {
      console.error('Failed to load existing profile:', existingError.message);
      return false;
    }

    const profile = {
      id: user.id,
      email: user.email,
      name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Google User',
      university_id: user.user_metadata?.university_id || '',
      address: null,
      role: existingProfile?.role || 'customer'
    };

    const { error: upsertError } = await supabase
      .from('users')
      .upsert([profile], { onConflict: 'id' });

    if (upsertError) {
      console.error('Failed to sync Google profile:', upsertError.message);
      return false;
    }

    return true;
  };

  useEffect(() => {
    const handleExistingSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session?.user) {
        return;
      }

      const profileSynced = await syncGoogleProfile();
      localStorage.setItem('token', session.access_token);
      login(session.access_token);

      let role = 'customer';
      if (profileSynced) {
        const { data: userData, error: roleError } = await supabase
          .from('users')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle();

        if (roleError) {
          console.warn('Error fetching role for user', session.user.id, roleError.message);
        }

        role = userData?.role || role;
      }

      const savedRedirect = localStorage.getItem('google_oauth_redirect');
      const destination = savedRedirect || getDashboardPath(role);
      if (savedRedirect) {
        localStorage.removeItem('google_oauth_redirect');
      }
      navigate(destination, { replace: true });
    };

    handleExistingSession();
  }, [login, location.state?.from, navigate]);

  const handleGoogleSignIn = async () => {
    try {
      const redirectTarget = location.state?.from || '/';
      localStorage.setItem('google_oauth_redirect', redirectTarget);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/signin`
        }
      });

      if (error) {
        setMessage('Google sign-in failed: ' + error.message);
      }
    } catch (err) {
      setMessage('Google sign-in failed. Please try again.');
    }
  };

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData((prevData) => ({ ...prevData, [id]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });
      if (error) {
        setMessage(error.message);
      } else {
        localStorage.setItem("token", data.session.access_token);
        login(data.session.access_token);
        setMessage("Login successful!");

        const userId = data.user.id;

        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('role')
          .eq('id', userId)
          .maybeSingle();

        if (userError) {
          console.warn('Error fetching user role after password signin', userError.message);
        }

        navigate(getDashboardPath(userData?.role), { replace: true });
      }
    } catch (err) {
      setMessage("An error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="signin-root">
      <div className="signin-split-container">
        {/* LEFT SIDE HERO (58% Width - Exact Same Pixel-Perfect Image as Signup) */}
        <div className="signin-hero-left">
          <img 
            src="/media/image/kl_hero_section.jpg" 
            alt="KL University Official Workbooks & Campus Printing" 
            className="exact-hero-image"
          />
        </div>

        {/* RIGHT SIDE AUTHENTICATION CARD (42% Width - 60px Inputs & Buttons) */}
        <div className="signin-form-right">
          <div className="auth-card glass-panel">
            {/* Logo Badge */}
            <div className="auth-header-logo">
              <Link to="/" className="brand-logo-chip">
                <span className="logo-badge-icon">PX</span>
                <span className="logo-text">PadhaiXpress</span>
              </Link>
              <p className="auth-welcome-sub">Welcome back to your learning journey</p>
            </div>

            {/* Form Title */}
            <div className="auth-title-box">
              <h2>Welcome Back 👋</h2>
              <p>Sign in to continue accessing your workbooks and orders.</p>
            </div>

            {/* Main Sign In Form */}
            <form className="signin-form" onSubmit={handleSubmit}>
              {/* Email Input */}
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <div className="input-with-icon">
                  <Mail size={22} className="input-icon-left" />
                  <input
                    type="email"
                    id="email"
                    placeholder="enter your email"
                    className="form-input"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <div className="input-with-icon">
                  <LockKeyhole size={22} className="input-icon-left" />
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    placeholder="enter your password"
                    className="form-input"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex="-1"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="form-options-row">
                <label className="remember-checkbox-lbl">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>

                <Link to="/forgot-password" className="forgot-password-link">
                  Forgot password?
                </Link>
              </div>

              {/* Toast Message */}
              {message && (
                <div className={`auth-message-toast ${message.toLowerCase().includes("successful") ? "success" : "error"}`}>
                  <span>{message}</span>
                </div>
              )}

              {/* Primary 60px CTA Button */}
              <button 
                type="submit" 
                className="form-submit-button"
                disabled={isSubmitting}
              >
                <span>{isSubmitting ? "Signing in..." : "Sign In"}</span>
                <ArrowRight size={22} />
              </button>

              {/* Social Divider */}
              <div className="social-divider">
                <span>OR</span>
              </div>

              {/* Social Buttons */}
              <div className="social-buttons-grid">
                <button type="button" className="social-btn" onClick={handleGoogleSignIn} title="Sign in with Google">
                  <svg className="social-icon" viewBox="0 0 24 24" width="22" height="22">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                  </svg>
                  <span>Google</span>
                </button>

                <button type="button" className="social-btn" disabled title="GitHub login placeholder">
                  <svg className="social-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
                  </svg>
                  <span>GitHub</span>
                </button>
              </div>

              {/* Sign Up Link */}
              <div className="signup-link-box">
                <p>
                  Don't have an account?{" "}
                  <Link to="/signup" className="signup-highlight">
                    Create Account
                  </Link>
                </p>
              </div>
            </form>

            {/* 3-Column Trust Footer */}
            <div className="auth-3col-trust-footer">
              <div className="trust-col-item">
                <Lock size={18} className="t-icon gold" />
                <div>
                  <strong>Secure Login</strong>
                  <span>Your data is protected</span>
                </div>
              </div>

              <div className="trust-col-item">
                <ShieldCheck size={18} className="t-icon green" />
                <div>
                  <strong>Encrypted Data</strong>
                  <span>256-bit encryption</span>
                </div>
              </div>

              <div className="trust-col-item">
                <Zap size={18} className="t-icon orange" />
                <div>
                  <strong>Fast Access</strong>
                  <span>Instant & reliable</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SignIn;