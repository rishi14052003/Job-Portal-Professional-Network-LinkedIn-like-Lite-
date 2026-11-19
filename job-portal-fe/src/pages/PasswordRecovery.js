import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import AuthLayout, { AuthField } from '../components/AuthLayout.jsx';
import PasswordRules from '../components/PasswordRules.jsx';
import { resetUser } from '../redux/userSlice.js';
import { BASE_URL } from '../utils/config.js';

export default function PasswordRecovery({ reset = false }) {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const dispatch = useDispatch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  const invalidLink = reset && (expired || !/^[a-f0-9]{64}$/.test(token || ''));

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    if (reset && (password.length < 8 || !/[A-Z]/.test(password) || password !== confirmPassword)) {
      setError('Meet the password requirements and enter the same password in both fields.');
      return;
    }
    setBusy(true);
    try {
      const endpoint = reset ? 'reset-password' : 'forgot-password';
      const response = await fetch(`${BASE_URL}/api/users/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reset ? { token, password } : { user_email: email.trim() }),
      });
      const data = await response.json();
      if (reset && response.status === 410) {
        setExpired(true);
      } else if (!response.ok) {
        setError(data.message || 'Please try again.');
      } else {
        setDone(true);
        if (reset) {
          dispatch(resetUser());
          setPassword('');
          setConfirm('');
          window.history.replaceState(window.history.state, '', window.location.pathname);
        }
      }
    } catch {
      setError('Cannot reach the recovery service. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const title = reset ? 'Set a new password' : 'Forgot password?';
  return (
    <AuthLayout variant={reset ? 'register' : 'signin'} title={title}
      subtitle={reset ? 'Choose a password for your next sign-in.' : 'Enter your account email to request a reset link.'}>
      {done ? (
        <div className="auth-recovery-result" role="status">
          <strong>{reset ? 'Password updated' : 'Check your inbox'}</strong>
          <p>{reset ? 'You can now sign in with your new password.' : 'If an account uses that email, you will receive a link that expires in 30 minutes.'}</p>
        </div>
      ) : invalidLink ? (
        <div className="auth-recovery-result" role="alert">
          <strong>This reset link is unavailable.</strong>
          <p className="auth-switch"><Link to="/forgot-password">Request a new link</Link></p>
        </div>
      ) : (
        <form onSubmit={submit}>
          {reset ? <>
            <AuthField id="reset-password" label="New password" type="password" autoComplete="new-password"
              required aria-describedby="password-rules" value={password} onChange={e => setPassword(e.target.value)} />
            <AuthField id="reset-confirm" label="Confirm password" type="password" autoComplete="new-password"
              required aria-describedby="password-rules" value={confirmPassword} onChange={e => setConfirm(e.target.value)} />
            <PasswordRules password={password} confirmPassword={confirmPassword} />
          </> : (
            <AuthField id="recovery-email" label="Email address" type="email" autoComplete="email"
              required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} />
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" disabled={busy}>
            {busy ? 'Please wait...' : reset ? 'Update password' : 'Send reset link'}
          </button>
        </form>
      )}
      <p className="auth-switch auth-back"><Link to="/signin">Back to sign in</Link></p>
    </AuthLayout>
  );
}
