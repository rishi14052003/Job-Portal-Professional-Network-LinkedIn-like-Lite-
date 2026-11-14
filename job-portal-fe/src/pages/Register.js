import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { registerSuccess, resetUser } from '../redux/userSlice.js';
import { Link, useNavigate } from 'react-router-dom';
import { persistor } from '../redux/store.js';
import AuthLayout, { AuthField } from '../components/AuthLayout.jsx';

import { BASE_URL } from '../utils/config.js';

export default function Register() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [user_email, setUserEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [errorFields, setErrorFields] = useState({ email: false, password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const clearPersist = async () => {
      localStorage.clear();
      sessionStorage.clear();
      await persistor.purge();
      dispatch(resetUser());
      setReady(true);
    };
    clearPersist();
  }, [dispatch]);

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validatePassword = (password) => /^(?=.*[A-Z]).{8,}$/.test(password);

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!ready || submitting) return;

    setError('');
    setErrorFields({ email: false, password: false, confirm: false });

    if (!user_email || !password || !confirmPassword) {
      setError('Please fill all fields');
      setErrorFields({ email: !user_email, password: !password, confirm: !confirmPassword });
      return;
    }
    if (!validateEmail(user_email)) {
      setError('Wrong email format');
      setErrorFields({ email: true });
      return;
    }
    if (!validatePassword(password)) {
      setError('Password format incorrect');
      setErrorFields({ password: true });
      return;
    }
    if (password !== confirmPassword) {
      setError('Password incorrect entered in both fields');
      setErrorFields({ confirm: true });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/api/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Registration failed');
        return;
      }

      localStorage.clear();
      sessionStorage.clear();
      await persistor.purge();
      dispatch(resetUser());

      const userData = {
        user_email: data.user_email,
        token: data.token,
        loggedIn: true,
        detailsCompleted: false,
        role: null,
      };

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(userData));
      dispatch(registerSuccess(userData));

      navigate('/details', { replace: true });
    } catch (err) {
      setError('Server error');
    } finally {
      setSubmitting(false);
    }
  };

  const requirements = [
    { label: '8 characters', met: password.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(password) },
    { label: 'Passwords match', met: Boolean(password) && password === confirmPassword },
  ];

  return (
    <AuthLayout variant="register" title="Create an account" subtitle="Join the Workaholic professional network.">
      <form onSubmit={handleRegister}>
        <AuthField id="register-email" label="Email address" type="email" autoComplete="email"
          value={user_email} onChange={e => setUserEmail(e.target.value)} invalid={errorFields.email} />
        <AuthField id="register-password" label="Password" type="password" autoComplete="new-password"
          aria-describedby="password-rules" value={password} onChange={e => setPassword(e.target.value)} invalid={errorFields.password} />
        <AuthField id="register-confirm" label="Confirm password" type="password" autoComplete="new-password"
          aria-describedby="password-rules" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} invalid={errorFields.confirm} />
        <ul className="auth-rules" id="password-rules" aria-label="Password requirements">
          {requirements.map(({ label, met }) => (
            <li key={label} data-met={met}>
              <span aria-hidden="true">{met ? '✓' : '○'}</span> {label}
              <span className="auth-sr"> {met ? 'met' : 'required'}</span>
            </li>
          ))}
        </ul>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" disabled={!ready || submitting}>
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">Already have an account? <Link to="/signin">Sign in</Link></p>
      </form>
    </AuthLayout>
  );
}
