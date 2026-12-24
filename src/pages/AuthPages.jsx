import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../utils/apiClient';
import { BUSINESS_CONFIG } from '../config/businessConfig';
import { 
  Sparkles, 
  Eye, 
  EyeOff, 
  Lock, 
  Mail, 
  User, 
  Phone, 
  ShieldCheck, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Smartphone, 
  RotateCcw, 
  Send, 
  Briefcase, 
  UserPlus,
  FileText,
  UploadCloud,
  ChevronRight,
  LogIn
} from 'lucide-react';

/**
 * ============================================================================
 * SHARED FORGOT PASSWORD (EMAIL OTP RESET) PANEL
 * ============================================================================
 */
function ForgotPasswordOtpPanel({
  initialEmail = '',
  accentColor = '#4f46e5',
  onBack,
  onSuccess
}) {
  const [resetEmail, setResetEmail] = useState(() => (initialEmail.includes('@') ? initialEmail : ''));
  const [otpCode, setOtpCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [panelError, setPanelError] = useState('');
  const [panelInfo, setPanelInfo] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleSendResetOtp = async () => {
    setPanelError('');
    setPanelInfo('');
    const clean = resetEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setPanelError('Please enter your registered email address.');
      return;
    }
    setSending(true);
    try {
      const res = await apiRequest('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: clean, purpose: 'password_reset', userName: clean.split('@')[0] })
      });
      setOtpSent(true);
      setOtpCode('');
      setChallengeToken(res.challengeToken || '');
      setCooldown(res.cooldownSeconds || 60);
      setPanelInfo(res.message || `6-digit reset OTP sent to ${clean}. Check your inbox (expires in 5 minutes).`);
    } catch (err) {
      if (err?.retryAfterSeconds && cooldown === 0) {
        setCooldown(Math.min(60, err.retryAfterSeconds));
      }
      setPanelError(err.message || 'Unable to send reset OTP.');
    } finally {
      setSending(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setPanelError('');
    setPanelInfo('');
    const clean = resetEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setPanelError('Please enter your registered email address.');
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setPanelError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    if (newPassword.length < 6) {
      setPanelError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPanelError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const verifyRes = await apiRequest('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: clean,
          otp: otpCode.trim(),
          purpose: 'password_reset',
          challengeToken
        })
      });
      const resetRes = await apiRequest('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: clean,
          verificationToken: verifyRes.verificationToken,
          newPassword
        })
      });
      onSuccess(clean, resetRes.message || 'Password updated! Sign in with your new password.');
    } catch (err) {
      setPanelError(err.message || 'Failed to verify OTP or reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleResetSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ color: '#fff', fontSize: '0.96rem' }}>Reset Password via Email OTP</strong>
        <button
          type="button"
          onClick={onBack}
          style={{ background: 'none', border: 'none', color: '#93c5fd', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
        >
          ← Back to Sign In
        </button>
      </div>

      {panelError && (
        <div style={{ padding: '0.75rem 0.9rem', backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '10px', color: '#fca5a5', fontSize: '0.82rem' }}>
          {panelError}
        </div>
      )}
      {panelInfo && (
        <div style={{ padding: '0.75rem 0.9rem', backgroundColor: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: '10px', color: '#6ee7b7', fontSize: '0.82rem' }}>
          {panelInfo}
        </div>
      )}

      <div>
        <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
          Registered Email Address *
        </label>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            className="form-control"
            style={{ flex: 1, fontSize: '0.88rem' }}
          />
          <button
            type="button"
            disabled={sending || cooldown > 0}
            onClick={handleSendResetOtp}
            className="btn btn-primary"
            style={{ whiteSpace: 'nowrap', backgroundColor: accentColor, borderColor: accentColor, fontSize: '0.8rem', fontWeight: 700, padding: '0.55rem 0.9rem', borderRadius: '10px' }}
          >
            {sending ? 'Sending...' : cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
          </button>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
          6-Digit Email OTP *
        </label>
        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          required
          placeholder="Enter 6-digit OTP"
          value={otpCode}
          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="form-control"
          style={{ fontSize: '1.05rem', letterSpacing: '0.25em', textAlign: 'center', fontWeight: 700 }}
        />
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
          New Password (min 6 characters) *
        </label>
        <div style={{ position: 'relative' }}>
          <input
            type={showNewPass ? 'text' : 'password'}
            required
            minLength={6}
            placeholder="Create new password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="form-control"
            style={{ paddingRight: '2.5rem', fontSize: '0.88rem' }}
          />
          <button
            type="button"
            onClick={() => setShowNewPass((v) => !v)}
            style={{ position: 'absolute', right: '0.85rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
          >
            {showNewPass ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
          Confirm New Password *
        </label>
        <input
          type={showNewPass ? 'text' : 'password'}
          required
          minLength={6}
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="form-control"
          style={{ fontSize: '0.88rem' }}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-primary"
        style={{ width: '100%', padding: '0.85rem', fontSize: '0.92rem', fontWeight: 800, backgroundColor: accentColor, borderColor: accentColor, borderRadius: '12px' }}
      >
        {submitting ? 'Verifying OTP & Saving...' : 'Verify OTP & Reset Password'}
      </button>
    </form>
  );
}

/**
 * ============================================================================
 * 1. CLIENT AUTH PORTAL (CUSTOMER LOGIN & REGISTRATION)
 * ============================================================================
 * Dedicated, clean, uncluttered registration and sign-in for clients.
 */
export function ClientAuthPage({ defaultMode = 'login' }) {
  const { 
    login, 
    loginWithPhoneOtp, 
    sendOtpSms, 
    verifyOtpCode,
    validatePhoneNumber, 
    validateEmail,
    registerUser,
    routeParams,
    routeAccessNotice,
    navigateTo 
  } = useApp();

  // Mode: 'login' | 'register'
  const [mode, setMode] = useState(() => {
    if (routeParams?.mode === 'register') return 'register';
    if (routeParams?.mode === 'login') return 'login';
    return defaultMode;
  });

  useEffect(() => {
    if (routeParams?.mode) {
      setMode(routeParams.mode);
    }
  }, [routeParams]);

  // Sign In States
  const [loginMethod, setLoginMethod] = useState('otp'); // 'otp' | 'password'
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [isLoginSending, setIsLoginSending] = useState(false);
  const [isLoginSubmitting, setIsLoginSubmitting] = useState(false);
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [loginExpiresIn, setLoginExpiresIn] = useState(0);

  // Registration States
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [company, setCompany] = useState('');
  const [regOtp, setRegOtp] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [isRegSending, setIsRegSending] = useState(false);
  const [isRegVerifying, setIsRegVerifying] = useState(false);
  const [isRegSubmitting, setIsRegSubmitting] = useState(false);
  const [regCooldown, setRegCooldown] = useState(0);
  const [regExpiresIn, setRegExpiresIn] = useState(0);
  const [regVerifiedToken, setRegVerifiedToken] = useState('');
  const [verifiedEmailSnapshot, setVerifiedEmailSnapshot] = useState('');

  // Common Feedback
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [isUnregisteredError, setIsUnregisteredError] = useState(false);

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  // Cooldown & Expiration Timers
  useEffect(() => {
    if (loginCooldown <= 0) return;
    const t = setInterval(() => setLoginCooldown(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [loginCooldown]);

  useEffect(() => {
    if (loginExpiresIn <= 0) return;
    const t = setInterval(() => setLoginExpiresIn(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [loginExpiresIn]);

  useEffect(() => {
    if (regCooldown <= 0) return;
    const t = setInterval(() => setRegCooldown(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [regCooldown]);

  useEffect(() => {
    if (regExpiresIn <= 0) return;
    const t = setInterval(() => setRegExpiresIn(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [regExpiresIn]);

  // --------------------------------------------------------------------------
  // CLIENT SIGN IN HANDLERS
  // --------------------------------------------------------------------------
  const handleSendLoginOtp = async () => {
    setError('');
    setSuccessNotice('');
    setIsUnregisteredError(false);

    const input = loginIdentifier.trim();
    const emailVal = validateEmail(input);
    if (!emailVal.isValid) {
      setError(emailVal.error || 'Please enter your registered Gmail / email address to receive an OTP.');
      return;
    }

    setIsLoginSending(true);
    try {
      const res = await sendOtpSms({
        email: emailVal.sanitizedEmail,
        userName: 'Client',
        purpose: 'login'
      });
      setIsLoginSending(false);

      if (res.success) {
        setLoginOtpSent(true);
        setLoginOtp('');
        setLoginCooldown(res.cooldownSeconds || 60);
        setLoginExpiresIn(res.expiresInSeconds || 300);
        setSuccessNotice(res.message || `Verification code sent to ${emailVal.sanitizedEmail}. Check your inbox (expires in 5 minutes).`);
      } else {
        if (res.retryAfterSeconds && loginCooldown === 0) {
          setLoginCooldown(Math.min(60, res.retryAfterSeconds));
        }
        setError(res.error || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      setIsLoginSending(false);
      setError(err.message || 'Network error dispatching OTP.');
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setIsUnregisteredError(false);

    const input = loginIdentifier.trim();
    if (!input) {
      setError('Please enter your registered email address.');
      return;
    }

    setIsLoginSubmitting(true);
    try {
      if (loginMethod === 'otp') {
        const emailVal = validateEmail(input);
        if (!emailVal.isValid) {
          setError(emailVal.error);
          return;
        }
        if (!/^\d{6}$/.test(loginOtp.trim())) {
          setError('Please enter the 6-digit verification code sent to your email.');
          return;
        }
        const res = await loginWithPhoneOtp(emailVal.sanitizedEmail, loginOtp.trim());
        if (res.success) {
          setSuccessNotice('✓ Verified successfully! Redirecting to workspace...');
        } else {
          setError(res.error || 'Invalid or expired verification code.');
          if (res.isUnregistered) {
            setIsUnregisteredError(true);
          }
        }
      } else {
        if (!loginPassword) {
          setError('Please enter your account password.');
          return;
        }
        const res = await login(input, loginPassword, 'customer');
        if (res.success) {
          setSuccessNotice('✓ Signed in successfully! Redirecting...');
        } else {
          if (res.requiresOtp) {
            setLoginMethod('otp');
          }
          setError(res.error || 'Incorrect credentials.');
          if (res.isUnregistered) {
            setIsUnregisteredError(true);
          }
        }
      }
    } finally {
      setIsLoginSubmitting(false);
    }
  };

  // --------------------------------------------------------------------------
  // CLIENT REGISTRATION HANDLERS
  // --------------------------------------------------------------------------
  const handleSendRegOtp = async () => {
    setError('');
    setSuccessNotice('');

    if (!name.trim()) {
      setError('Please enter your full legal name first.');
      return;
    }
    const cleanRegName = name.trim();
    if (/[^a-zA-Z\s.'-]/.test(cleanRegName) || cleanRegName.length < 2) {
      setError('Please provide your Full Legal Name (letters only, minimum 2 characters).');
      return;
    }

    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error);
      return;
    }

    const phoneVal = validatePhoneNumber(phone.trim());
    if (!phoneVal.isValid) {
      setError(phoneVal.error);
      return;
    }

    setIsRegSending(true);
    try {
      const res = await sendOtpSms({
        email: emailVal.sanitizedEmail,
        userName: name.trim(),
        purpose: 'register'
      });
      setIsRegSending(false);

      if (res.success) {
        setRegOtpSent(true);
        setRegOtp('');
        setRegVerifiedToken('');
        setVerifiedEmailSnapshot('');
        setRegCooldown(res.cooldownSeconds || 60);
        setRegExpiresIn(res.expiresInSeconds || 300);
        setSuccessNotice(res.message || `✓ Verification code requested for ${emailVal.sanitizedEmail}. Check your inbox (expires in 5 minutes).`);
      } else {
        if (res.retryAfterSeconds && regCooldown === 0) {
          setRegCooldown(Math.min(60, res.retryAfterSeconds));
        }
        setError(res.error || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      setIsRegSending(false);
      setError(err.message || 'Error dispatching verification code.');
    }
  };

  const handleVerifyRegOtp = async () => {
    setError('');
    setSuccessNotice('');
    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error);
      return;
    }
    if (!/^\d{6}$/.test(regOtp.trim())) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsRegVerifying(true);
    try {
      const res = await verifyOtpCode({
        email: emailVal.sanitizedEmail,
        code: regOtp.trim(),
        purpose: 'register'
      });
      if (res.success && res.verificationToken) {
        setRegVerifiedToken(res.verificationToken);
        setVerifiedEmailSnapshot(emailVal.sanitizedEmail);
        setRegExpiresIn(0);
        setSuccessNotice(`✓ Email ${emailVal.sanitizedEmail} verified! Complete your registration below.`);
      } else {
        setError(res.error || 'Invalid or expired verification code.');
      }
    } finally {
      setIsRegVerifying(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');

    if (!name.trim()) {
      setError('Please enter your full legal name.');
      return;
    }
    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error);
      return;
    }
    if (!phone.trim()) {
      setError('Please provide your mobile phone number.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    const activeVerifiedToken =
      regVerifiedToken && verifiedEmailSnapshot === emailVal.sanitizedEmail ? regVerifiedToken : '';

    if (!activeVerifiedToken && !/^\d{6}$/.test(regOtp.trim())) {
      setError('Please enter and verify the 6-digit verification code sent to your email.');
      return;
    }

    setIsRegSubmitting(true);
    try {
      const res = await registerUser({
        name: name.trim(),
        email: emailVal.sanitizedEmail,
        phone: phone.trim(),
        company: company.trim() || 'Individual',
        password,
        otp: activeVerifiedToken ? null : regOtp.trim(),
        verificationToken: activeVerifiedToken || null,
        role: 'customer'
      });

      if (res.success) {
        setSuccessNotice('✓ Account created and verified! Entering your workspace...');
      } else {
        setError(res.error || 'Registration failed. Please check your details.');
      }
    } finally {
      setIsRegSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '85vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '3rem 1.5rem 6rem 1.5rem',
      backgroundColor: '#070a12'
    }}>
      <div style={{
        maxWidth: '520px',
        width: '100%',
        backgroundColor: '#0c111e',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '24px',
        padding: '2.5rem',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px rgba(99, 102, 241, 0.12)',
        position: 'relative'
      }}>
        {/* Brand / Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.85rem',
            borderRadius: '9999px',
            backgroundColor: 'rgba(99, 102, 241, 0.15)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            color: '#a5b4fc',
            fontSize: '0.75rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '0.85rem'
          }}>
            <Sparkles size={13} color="#818cf8" />
            <span>KAVRON Client Digital Flagship</span>
          </div>

          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#fff', margin: '0 0 0.4rem 0' }}>
            {mode === 'login' ? 'Client Sign In' : 'Client Registration'}
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0, lineHeight: 1.5 }}>
            {mode === 'login' 
              ? 'Access your project workspace, live demos, and verified billing.' 
              : 'Create your client account once with verified mobile to access anytime.'}
          </p>
        </div>

        {/* Clean Mode Switcher Pill */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.4rem',
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          padding: '0.35rem',
          borderRadius: '14px',
          marginBottom: '1.75rem',
          border: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setIsUnregisteredError(false); }}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: mode === 'login' ? '#4f46e5' : 'transparent',
              color: mode === 'login' ? '#fff' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              transition: 'all 0.2s ease'
            }}
          >
            <LogIn size={15} /> Sign In
          </button>

          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); setIsUnregisteredError(false); }}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: mode === 'register' ? '#4f46e5' : 'transparent',
              color: mode === 'register' ? '#fff' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              transition: 'all 0.2s ease'
            }}
          >
            <UserPlus size={15} /> Create Account
          </button>
        </div>

        {/* Alerts & Feedback */}
        {error && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: '12px',
            color: '#fca5a5',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem'
          }}>
            <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <div>{error}</div>
              {isUnregisteredError && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setIsUnregisteredError(false);
                    if (loginIdentifier.includes('@')) {
                      setEmail(loginIdentifier);
                    } else if (loginIdentifier.replace(/[^0-9]/g, '').length >= 10) {
                      setPhone(loginIdentifier);
                    }
                  }}
                  style={{
                    marginTop: '0.5rem',
                    backgroundColor: '#4f46e5',
                    color: '#fff',
                    border: 'none',
                    padding: '0.35rem 0.8rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem'
                  }}
                >
                  <UserPlus size={12} /> Register this account now &rarr;
                </button>
              )}
            </div>
          </div>
        )}

        {routeAccessNotice && !error && !successNotice && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '12px',
            color: '#fcd34d',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <AlertCircle size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>{routeAccessNotice}</span>
          </div>
        )}

        {successNotice && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            borderRadius: '12px',
            color: '#6ee7b7',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <CheckCircle2 size={16} color="#10b981" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* ============================================================
            TAB 1: CLIENT SIGN IN FORM
           ============================================================ */}
        {mode === 'login' && showForgotPassword && (
          <ForgotPasswordOtpPanel
            initialEmail={loginIdentifier}
            accentColor="#4f46e5"
            onBack={() => { setShowForgotPassword(false); setError(''); }}
            onSuccess={(emailUsed, msg) => {
              setShowForgotPassword(false);
              setLoginMethod('password');
              setLoginIdentifier(emailUsed);
              setLoginPassword('');
              setError('');
              setSuccessNotice(msg);
            }}
          />
        )}

        {mode === 'login' && !showForgotPassword && (
          <form onSubmit={handleLoginSubmit}>
            {/* Method Picker */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
              <button
                type="button"
                onClick={() => setLoginMethod('otp')}
                style={{
                  flex: 1,
                  padding: '0.5rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  backgroundColor: loginMethod === 'otp' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  border: loginMethod === 'otp' ? '1px solid #6366f1' : '1px solid rgba(255, 255, 255, 0.08)',
                  color: loginMethod === 'otp' ? '#fff' : '#94a3b8',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem'
                }}
              >
                <Smartphone size={13} /> Real-Time OTP (SMS & Email)
              </button>

              <button
                type="button"
                onClick={() => setLoginMethod('password')}
                style={{
                  flex: 1,
                  padding: '0.5rem',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  backgroundColor: loginMethod === 'password' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                  border: loginMethod === 'password' ? '1px solid #6366f1' : '1px solid rgba(255, 255, 255, 0.08)',
                  color: loginMethod === 'password' ? '#fff' : '#94a3b8',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem'
                }}
              >
                <Lock size={13} /> Account Password
              </button>
            </div>

            {/* Mobile / Email Input */}
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem' }}>
                {loginMethod === 'otp' ? 'Registered Gmail / Email Address *' : 'Registered Email, Mobile Number, or Username *'}
              </label>
              <div style={{ position: 'relative' }}>
                {loginMethod === 'otp' ? (
                  <Mail size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                ) : (
                  <Phone size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                )}
                <input
                  type={loginMethod === 'otp' ? 'email' : 'text'}
                  required
                  placeholder={loginMethod === 'otp' ? 'you@gmail.com' : '+91 98490 12345 or client@example.com'}
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                />
              </div>
            </div>

            {/* OTP Input & Dispatcher */}
            {loginMethod === 'otp' && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <label style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>
                    6-Digit Verification Code *
                  </label>
                  <button
                    type="button"
                    disabled={isLoginSending || loginCooldown > 0}
                    onClick={handleSendLoginOtp}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: loginCooldown > 0 ? '#64748b' : '#818cf8',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      cursor: isLoginSending || loginCooldown > 0 ? 'default' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.25rem'
                    }}
                  >
                    {isLoginSending ? 'Sending Verification Code...' : loginCooldown > 0 ? `Resend Code (${loginCooldown}s)` : loginOtpSent ? 'Resend Code' : 'Send Verification Code'}
                  </button>
                </div>

                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="Enter 6-digit OTP code"
                  value={loginOtp}
                  onChange={(e) => setLoginOtp(e.target.value.replace(/[^0-9]/g, ''))}
                  className="form-control"
                  style={{
                    letterSpacing: '0.25em',
                    fontSize: '1.25rem',
                    textAlign: 'center',
                    fontWeight: 800,
                    color: '#38bdf8'
                  }}
                />

                {loginOtpSent && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.45rem', fontSize: '0.72rem', color: loginExpiresIn > 0 ? '#94a3b8' : '#fca5a5' }}>
                    <span>
                      {loginExpiresIn > 0
                        ? `Code expires in ${formatTimer(loginExpiresIn)} (single-use)`
                        : 'Verification code expired. Please request a new code.'}
                    </span>
                    <span>Max 5 attempts</span>
                  </div>
                )}
              </div>
            )}

            {/* Password Input */}
            {loginMethod === 'password' && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>
                    Account Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => { setShowForgotPassword(true); setError(''); setSuccessNotice(''); }}
                    style={{ background: 'none', border: 'none', color: '#818cf8', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Forgot Password? Reset via OTP
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="form-control"
                    style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem', fontSize: '0.88rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    style={{
                      position: 'absolute',
                      right: '0.85rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      cursor: 'pointer'
                    }}
                  >
                    {showLoginPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoginSubmitting}
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.85rem',
                fontSize: '0.92rem',
                fontWeight: 800,
                backgroundColor: '#4f46e5',
                borderColor: '#4f46e5',
                borderRadius: '12px'
              }}
            >
              <LogIn size={16} />{' '}
              {isLoginSubmitting
                ? (loginMethod === 'otp' ? 'Verifying Code...' : 'Signing In...')
                : (loginMethod === 'otp' ? 'Verify & Sign In' : 'Sign In to Workspace')}
            </button>
          </form>
        )}

        {/* ============================================================
            TAB 2: CLIENT REGISTRATION FORM
           ============================================================ */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Full Legal Name */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Full Legal Name *
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="form-control"
                    style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                  />
                </div>
              </div>

              {/* Mobile Phone */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Mobile Phone Number (Physical SIM) *
                </label>
                <div style={{ position: 'relative' }}>
                  <Phone size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="tel"
                    required
                    placeholder="+91 98490 12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="form-control"
                    style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                  />
                </div>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: '0.25rem', display: 'block' }}>
                  ⚡ Real SIM call: You will receive our multilingual AI welcome call once registered.
                </span>
              </div>

              {/* Email Address */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Email Address *
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="email"
                    required
                    placeholder="e.g. rahul@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="form-control"
                    style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Create Account Password *
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-control"
                    style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem', fontSize: '0.88rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '0.85rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      cursor: 'pointer'
                    }}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* 6-Digit Email OTP Verification */}
              <div style={{
                padding: '1rem',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                border: regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                  ? '1px solid rgba(16, 185, 129, 0.5)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>
                    6-Digit Email Verification Code *
                  </span>
                  <button
                    type="button"
                    disabled={isRegSending || regCooldown > 0}
                    onClick={handleSendRegOtp}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: regCooldown > 0 ? '#64748b' : '#38bdf8',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: isRegSending || regCooldown > 0 ? 'default' : 'pointer'
                    }}
                  >
                    {isRegSending ? 'Sending...' : regCooldown > 0 ? `Resend Code (${regCooldown}s)` : regOtpSent ? 'Resend Code' : 'Send Verification Code'}
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required={!(regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase())}
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={regOtp}
                    onChange={(e) => {
                      setRegOtp(e.target.value.replace(/[^0-9]/g, ''));
                      if (regVerifiedToken) {
                        setRegVerifiedToken('');
                        setVerifiedEmailSnapshot('');
                      }
                    }}
                    className="form-control"
                    style={{
                      flex: 1,
                      letterSpacing: '0.22em',
                      fontSize: '1.1rem',
                      textAlign: 'center',
                      fontWeight: 800,
                      color: '#38bdf8'
                    }}
                  />
                  <button
                    type="button"
                    disabled={isRegVerifying || regOtp.trim().length !== 6}
                    onClick={handleVerifyRegOtp}
                    className="btn btn-secondary"
                    style={{
                      padding: '0.68rem 1rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      borderRadius: '10px',
                      whiteSpace: 'nowrap',
                      backgroundColor: regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                        ? 'rgba(16, 185, 129, 0.2)'
                        : 'rgba(37, 99, 235, 0.25)',
                      borderColor: regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                        ? '#10b981'
                        : '#2563eb',
                      color: '#fff'
                    }}
                  >
                    {isRegVerifying
                      ? 'Verifying...'
                      : regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                        ? '✓ Verified'
                        : 'Verify'}
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem', fontSize: '0.72rem', color: '#94a3b8', flexWrap: 'wrap', gap: '0.35rem' }}>
                  <span>
                    {regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                      ? '✓ Gmail / email ownership verified.'
                      : 'Code is delivered directly to your email inbox.'}
                  </span>
                  {regOtpSent && regExpiresIn > 0 && !(regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()) && (
                    <span style={{ color: '#22d3ee', fontWeight: 600 }}>
                      Expires in {formatTimer(regExpiresIn)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={isRegSubmitting}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '0.85rem',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  backgroundColor: '#10b981',
                  borderColor: '#10b981',
                  borderRadius: '12px',
                  marginTop: '0.5rem'
                }}
              >
                <CheckCircle2 size={16} /> {isRegSubmitting ? 'Verifying & Creating Account...' : 'Complete Registration & Enter Workspace'}
              </button>
            </div>
          </form>
        )}

        {mode === 'login' && (
          <div style={{
            marginTop: '2rem',
            paddingTop: '1.75rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            textAlign: 'center'
          }}>
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: '0 0 0.65rem' }}>
              Are you a KAVRON staff member or support operator?
            </p>
            <button
              type="button"
              onClick={() => navigateTo('worker-auth', { portal: 'worker', mode: 'login' })}
              style={{
                padding: 0,
                border: 'none',
                background: 'none',
                color: '#38bdf8',
                fontSize: '0.9rem',
                fontWeight: 700,
                textDecoration: 'underline',
                cursor: 'pointer'
              }}
            >
              Go to Staff &amp; Worker Portal <ArrowRight size={14} style={{ verticalAlign: 'middle' }} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ============================================================================
 * 2. WORKER & STAFF AUTH PORTAL (STAFF LOGIN & REGISTRATION)
 * ============================================================================
 * Dedicated, clean registration and sign-in for staff and support workers.
 */
export function WorkerAuthPage({ defaultMode = 'login' }) {
  const { 
    login, 
    sendOtpSms, 
    verifyOtpCode,
    validatePhoneNumber, 
    validateEmail,
    registerUser,
    routeParams,
    routeAccessNotice,
    navigateTo 
  } = useApp();

  const [mode, setMode] = useState(() => {
    if (routeParams?.mode === 'register') return 'register';
    if (routeParams?.mode === 'login') return 'login';
    return defaultMode;
  });

  useEffect(() => {
    if (routeParams?.mode === 'register' || routeParams?.mode === 'login') {
      setMode(routeParams.mode);
    }
  }, [routeParams?.mode]);

  // Sign In States
  const [workerIdentifier, setWorkerIdentifier] = useState('');
  const [workerPassword, setWorkerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showWorkerForgotPassword, setShowWorkerForgotPassword] = useState(false);

  // Application / Registration States
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [department, setDepartment] = useState('Customer Live Chat Support');
  const [specialization, setSpecialization] = useState('Live Chat Resolution & Client Support');
  const [designation, setDesignation] = useState('Software Engineer');
  const [qualification, setQualification] = useState('B.Tech / B.E. / MCA');
  const [employeeIdInput, setEmployeeIdInput] = useState('');
  const [technicalSkills, setTechnicalSkills] = useState('JavaScript, React, Python, SQL');
  const [experience, setExperience] = useState('1 - 2 Years');
  const [resumeName, setResumeName] = useState('');
  const [resumeData, setResumeData] = useState('');
  const [password, setPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regOtp, setRegOtp] = useState('');
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [isRegSending, setIsRegSending] = useState(false);
  const [isRegVerifying, setIsRegVerifying] = useState(false);
  const [isRegSubmitting, setIsRegSubmitting] = useState(false);
  const [regCooldown, setRegCooldown] = useState(0);
  const [regExpiresIn, setRegExpiresIn] = useState(0);
  const [regChallengeToken, setRegChallengeToken] = useState('');
  const [regVerifiedToken, setRegVerifiedToken] = useState('');
  const [verifiedEmailSnapshot, setVerifiedEmailSnapshot] = useState('');

  // Feedback
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [isPendingNotice, setIsPendingNotice] = useState(false);

  useEffect(() => {
    if (regCooldown <= 0) return;
    const t = setInterval(() => setRegCooldown(prev => prev - 1), 1000);
    return () => clearInterval(t);
  }, [regCooldown]);

  useEffect(() => {
    if (regExpiresIn <= 0) return;
    const t = setInterval(() => setRegExpiresIn(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [regExpiresIn]);

  const handleResumeUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('Resume file exceeds 10 MB limit.');
      return;
    }
    setResumeName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      setResumeData(event.target.result);
      setSuccessNotice(`✓ Document "${file.name}" uploaded successfully.`);
      setTimeout(() => setSuccessNotice(''), 3000);
    };
    reader.readAsDataURL(file);
  };

  const handleSendWorkerOtp = async () => {
    setError('');
    setSuccessNotice('');

    if (!name.trim()) {
      setError('Please provide your full legal name first.');
      return;
    }
    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error || 'Please provide a valid work email address.');
      return;
    }

    setIsRegSending(true);
    try {
      const res = await sendOtpSms({
        email: emailVal.sanitizedEmail,
        userName: name.trim(),
        purpose: 'register'
      });
      setIsRegSending(false);
      if (res.success) {
        setRegOtpSent(true);
        setRegOtp('');
        setRegChallengeToken(res.challengeToken || '');
        setRegVerifiedToken('');
        setVerifiedEmailSnapshot('');
        setRegCooldown(res.cooldownSeconds || 60);
        setRegExpiresIn(res.expiresInSeconds || 300);
        setSuccessNotice(res.message || `✓ Verification code sent to ${emailVal.sanitizedEmail}. Check your inbox (expires in 5 minutes).`);
      } else {
        if (res.retryAfterSeconds && regCooldown === 0) {
          setRegCooldown(Math.min(60, res.retryAfterSeconds));
        }
        setError(res.error || 'Failed to dispatch verification code.');
      }
    } catch (err) {
      setIsRegSending(false);
      setError(err.message || 'Error dispatching verification code.');
    }
  };

  const handleVerifyWorkerOtp = async () => {
    setError('');
    setSuccessNotice('');
    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error || 'Please provide a valid work email address.');
      return;
    }
    if (!/^\d{6}$/.test(regOtp.trim())) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsRegVerifying(true);
    try {
      const res = await verifyOtpCode({
        email: emailVal.sanitizedEmail,
        code: regOtp.trim(),
        purpose: 'register',
        challengeToken: regChallengeToken
      });
      if (res.success && res.verificationToken) {
        setRegVerifiedToken(res.verificationToken);
        setVerifiedEmailSnapshot(emailVal.sanitizedEmail);
        setRegExpiresIn(0);
        setSuccessNotice(`✓ Email ${emailVal.sanitizedEmail} verified! Click Submit Staff Application below.`);
      } else {
        setError(res.error || 'Invalid or expired verification code.');
      }
    } finally {
      setIsRegVerifying(false);
    }
  };

  const handleWorkerLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setIsPendingNotice(false);

    const input = workerIdentifier.trim();
    if (!input) {
      setError('Please enter your assigned Worker ID or registered work email.');
      return;
    }
    if (!workerPassword) {
      setError('Please enter your account password.');
      return;
    }

    const res = await login(input, workerPassword, 'worker');
    if (res.success) {
      setSuccessNotice('✓ Staff verified! Opening Support Desk...');
    } else {
      setError(res.error || 'Sign in failed.');
      if (res.error?.includes('pending approval')) {
        setIsPendingNotice(true);
      }
    }
  };

  const handleWorkerRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessNotice('');

    if (!name.trim()) {
      setError('Please enter your full legal name.');
      return;
    }
    if (!email.trim()) {
      setError('Please provide your work email.');
      return;
    }
    if (!phone.trim()) {
      setError('Please provide your primary mobile number.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    const emailVal = validateEmail(email.trim());
    if (!emailVal.isValid) {
      setError(emailVal.error || 'Please provide a valid work email address.');
      return;
    }

    const activeVerifiedToken =
      regVerifiedToken && verifiedEmailSnapshot === emailVal.sanitizedEmail ? regVerifiedToken : '';

    if (!activeVerifiedToken && !/^\d{6}$/.test(regOtp.trim())) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setIsRegSubmitting(true);
    try {
      const res = await registerUser({
        name: name.trim(),
        email: emailVal.sanitizedEmail,
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || phone.trim(),
        company: 'KAVRON Support Staff',
        password,
        otp: activeVerifiedToken ? null : regOtp.trim(),
        verificationToken: activeVerifiedToken || null,
        challengeToken: regChallengeToken,
        role: 'worker',
        workerDepartment: department,
        workerSpecialization: designation || specialization,
        designation: designation.trim() || department,
        qualification: qualification.trim(),
        employeeId: employeeIdInput.trim().toUpperCase(),
        skills: technicalSkills.trim(),
        experience,
        resumeName,
        resumeData
      });

      if (res.success) {
        setSuccessNotice(res.message || 'Application submitted successfully to Founder Karthik C.');
        setIsPendingNotice(true);
      } else {
        setError(res.error || 'Application failed to submit.');
      }
    } finally {
      setIsRegSubmitting(false);
    }
  };

  return (
    <div style={{
      minHeight: '85vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '3rem 1.5rem 6rem 1.5rem',
      backgroundColor: '#070a12'
    }}>
      <div style={{
        maxWidth: '560px',
        width: '100%',
        backgroundColor: '#0c111e',
        border: '1px solid rgba(56, 189, 248, 0.2)',
        borderRadius: '24px',
        padding: '2.5rem',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.7), 0 0 35px rgba(56, 189, 248, 0.1)',
        position: 'relative'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.3rem 0.85rem',
            borderRadius: '9999px',
            backgroundColor: 'rgba(56, 189, 248, 0.12)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            color: '#38bdf8',
            fontSize: '0.75rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            marginBottom: '0.85rem'
          }}>
            <Briefcase size={13} color="#38bdf8" />
            <span>Staff Operations Concierge</span>
          </div>

          <h1 style={{ fontSize: '1.85rem', fontWeight: 800, color: '#fff', margin: '0 0 0.4rem 0' }}>
            {mode === 'login' ? 'Employee Login' : 'Staff Registration'}
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0, lineHeight: 1.5 }}>
            {mode === 'login' 
              ? 'Authorized staff sign in with assigned Worker ID or work email.' 
              : 'Apply to join KAVRON live chat support, frontend development, or operations.'}
          </p>
        </div>

        {/* Mode Switcher Pill */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.4rem',
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          padding: '0.35rem',
          borderRadius: '14px',
          marginBottom: '1.75rem',
          border: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setIsPendingNotice(false); }}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: mode === 'login' ? '#0284c7' : 'transparent',
              color: mode === 'login' ? '#fff' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <LogIn size={15} /> Employee Login
          </button>

          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); setIsPendingNotice(false); }}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              border: 'none',
              backgroundColor: mode === 'register' ? '#0284c7' : 'transparent',
              color: mode === 'register' ? '#fff' : '#94a3b8',
              fontWeight: 700,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <UserPlus size={15} /> Staff Registration
          </button>
        </div>

        {/* Feedback */}
        {error && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            borderRadius: '12px',
            color: '#fca5a5',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem'
          }}>
            <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{error}</span>
          </div>
        )}

        {routeAccessNotice && !error && !successNotice && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '12px',
            color: '#fcd34d',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <AlertCircle size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>{routeAccessNotice}</span>
          </div>
        )}

        {successNotice && (
          <div style={{
            padding: '0.85rem 1rem',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            borderRadius: '12px',
            color: '#6ee7b7',
            fontSize: '0.82rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <CheckCircle2 size={16} color="#10b981" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* ============================================================
            TAB 1: WORKER SIGN IN
           ============================================================ */}
        {mode === 'login' && showWorkerForgotPassword && (
          <ForgotPasswordOtpPanel
            initialEmail={workerIdentifier}
            accentColor="#0284c7"
            onBack={() => { setShowWorkerForgotPassword(false); setError(''); }}
            onSuccess={(emailUsed, msg) => {
              setShowWorkerForgotPassword(false);
              setWorkerIdentifier(emailUsed);
              setWorkerPassword('');
              setError('');
              setSuccessNotice(msg);
            }}
          />
        )}

        {mode === 'login' && !showWorkerForgotPassword && (
          <form onSubmit={handleWorkerLogin}>
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem' }}>
                Assigned Worker ID or Work Email *
              </label>
              <div style={{ position: 'relative' }}>
                <Briefcase size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  required
                  placeholder="e.g. KAV-WRK-101 or staff@company.com"
                  value={workerIdentifier}
                  onChange={(e) => setWorkerIdentifier(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem', fontSize: '0.88rem' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>
                  Password / Passkey *
                </label>
                <button
                  type="button"
                  onClick={() => { setShowWorkerForgotPassword(true); setError(''); setSuccessNotice(''); }}
                  style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Forgot Password? Reset via OTP
                </button>
              </div>
              <div style={{ position: 'relative' }}>
                <Lock size={15} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  value={workerPassword}
                  onChange={(e) => setWorkerPassword(e.target.value)}
                  className="form-control"
                  style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem', fontSize: '0.88rem' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#64748b',
                    cursor: 'pointer'
                  }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{
                width: '100%',
                padding: '0.85rem',
                fontSize: '0.92rem',
                fontWeight: 800,
                backgroundColor: '#0284c7',
                borderColor: '#0284c7',
                borderRadius: '12px'
              }}
            >
              <LogIn size={16} /> Sign In to Staff Concierge Desk
            </button>
          </form>
        )}

        {/* ============================================================
            TAB 2: WORKER REGISTRATION / APPLICATION
           ============================================================ */}
        {mode === 'register' && (
          <form onSubmit={handleWorkerRegister}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Full Legal Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Anand Varma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="form-control"
                  style={{ fontSize: '0.88rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98490 12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.88rem' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    WhatsApp Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+91 98490 12345"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.88rem' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Work / Personal Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="anand@gmail.com"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (verifiedEmailSnapshot && next.trim().toLowerCase() !== verifiedEmailSnapshot) {
                      setRegVerifiedToken('');
                      setVerifiedEmailSnapshot('');
                    }
                  }}
                  className="form-control"
                  style={{ fontSize: '0.88rem' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Department *
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.85rem' }}
                  >
                    <option value="Customer Live Chat Support">Customer Live Chat Support</option>
                    <option value="Project Supervisor & Delivery">Project Supervisor & Delivery</option>
                    <option value="Frontend & Full-Stack Developer">Frontend Developer</option>
                    <option value="UI/UX & Creative Designer">UI/UX Designer</option>
                    <option value="Technical Operations Desk">Tech Operations</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Experience Level *
                  </label>
                  <select
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.85rem' }}
                  >
                    <option value="Fresher (0 Years)">Fresher (0 Years)</option>
                    <option value="1 - 2 Years">1 - 2 Years</option>
                    <option value="3 - 5 Years">3 - 5 Years</option>
                    <option value="5+ Years">5+ Years</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Designation / Role *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Full-Stack Developer"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.86rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Employee ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={employeeIdInput}
                    onChange={(e) => setEmployeeIdInput(e.target.value.toUpperCase())}
                    className="form-control"
                    style={{ fontSize: '0.86rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Educational Qualification *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. B.Tech CSE / B.Sc IT"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.86rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                    Technical Skills *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="C, Python, Java, React, SQL"
                    value={technicalSkills}
                    onChange={(e) => setTechnicalSkills(e.target.value)}
                    className="form-control"
                    style={{ fontSize: '0.86rem' }}
                  />
                </div>
              </div>

              {/* Resume Upload */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Resume / CV Document (PDF / DOC)
                </label>
                <div style={{
                  border: '1px dashed rgba(56, 189, 248, 0.4)',
                  borderRadius: '10px',
                  padding: '0.85rem',
                  textAlign: 'center',
                  backgroundColor: 'rgba(56, 189, 248, 0.04)'
                }}>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleResumeUpload}
                    style={{ display: 'none' }}
                    id="worker_resume_file"
                  />
                  <label htmlFor="worker_resume_file" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#38bdf8', fontSize: '0.82rem', fontWeight: 700 }}>
                    <UploadCloud size={16} /> {resumeName ? `Attached: ${resumeName}` : 'Choose PDF / DOC file'}
                  </label>
                </div>
              </div>

              {/* Password */}
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.35rem' }}>
                  Account Password *
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="form-control"
                    style={{ paddingRight: '2.5rem', fontSize: '0.88rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    style={{
                      position: 'absolute',
                      right: '0.85rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      cursor: 'pointer'
                    }}
                  >
                    {showRegPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {/* OTP */}
              <div style={{
                padding: '1rem',
                backgroundColor: regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                  ? 'rgba(16, 185, 129, 0.08)'
                  : 'rgba(255, 255, 255, 0.02)',
                border: regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()
                  ? '1px solid rgba(16, 185, 129, 0.35)'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>
                    Work Email 6-Digit OTP Verification *
                    {regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase() && (
                      <span style={{ marginLeft: '0.45rem', color: '#10b981', fontWeight: 700 }}>✓ Verified</span>
                    )}
                    {!regVerifiedToken && regExpiresIn > 0 && (
                      <span style={{ marginLeft: '0.45rem', color: '#fbbf24', fontSize: '0.72rem' }}>
                        ({Math.floor(regExpiresIn / 60)}:{String(regExpiresIn % 60).padStart(2, '0')})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={isRegSending || regCooldown > 0}
                    onClick={handleSendWorkerOtp}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: regCooldown > 0 ? '#64748b' : '#38bdf8',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: regCooldown > 0 ? 'default' : 'pointer'
                    }}
                  >
                    {isRegSending ? 'Sending...' : regCooldown > 0 ? `Resend in ${regCooldown}s` : regOtpSent ? 'Resend OTP' : 'Send 6-Digit OTP'}
                  </button>
                </div>

                {!(regVerifiedToken && verifiedEmailSnapshot === email.trim().toLowerCase()) ? (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="Enter 6-digit OTP sent to your email"
                      value={regOtp}
                      onChange={(e) => setRegOtp(e.target.value.replace(/[^0-9]/g, ''))}
                      className="form-control"
                      style={{
                        flex: 1,
                        letterSpacing: '0.25em',
                        fontSize: '1.15rem',
                        textAlign: 'center',
                        fontWeight: 800,
                        color: '#38bdf8',
                        colorScheme: 'dark'
                      }}
                    />
                    <button
                      type="button"
                      disabled={isRegVerifying || regOtp.trim().length !== 6}
                      onClick={handleVerifyWorkerOtp}
                      style={{
                        padding: '0 0.95rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(56, 189, 248, 0.45)',
                        backgroundColor: regOtp.trim().length === 6 ? '#0284c7' : 'rgba(56, 189, 248, 0.12)',
                        color: regOtp.trim().length === 6 ? '#fff' : '#94a3b8',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        cursor: regOtp.trim().length === 6 && !isRegVerifying ? 'pointer' : 'not-allowed',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {isRegVerifying ? 'Checking...' : 'Validate OTP'}
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: '#6ee7b7', fontWeight: 600 }}>
                    Email ownership verified for {verifiedEmailSnapshot}. Ready to submit application.
                  </div>
                )}
                <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '0.35rem' }}>
                  Code is delivered to <strong>{email.trim() || 'your Work Email'}</strong> (valid 5 min — check Inbox or Spam).
                </div>
              </div>

              <button
                type="submit"
                disabled={isRegSubmitting}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  padding: '0.85rem',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  backgroundColor: '#0284c7',
                  borderColor: '#0284c7',
                  borderRadius: '12px',
                  marginTop: '0.5rem',
                  opacity: isRegSubmitting ? 0.75 : 1
                }}
              >
                <CheckCircle2 size={16} /> {isRegSubmitting ? 'Submitting Application...' : 'Submit Staff Application (24h Review)'}
              </button>
            </div>
          </form>
        )}

        {/* Cross Portal Link */}
        {/* Separate Employee Portal Footer */}
        <div style={{
          marginTop: '2rem',
          paddingTop: '1.25rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          textAlign: 'center'
        }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            KAVRON Common Employee Registration • Direct &amp; Training Portals
          </span>
        </div>
      </div>
    </div>
  );
}

// Default export compatibility aliases
export function LoginPage() {
  return <ClientAuthPage defaultMode="login" />;
}

export function RegisterPage() {
  return <ClientAuthPage defaultMode="register" />;
}
