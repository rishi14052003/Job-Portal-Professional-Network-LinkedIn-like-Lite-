import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { loginSuccess, resetUser } from '../redux/userSlice.js';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { persistor } from '../redux/store.js';
import AuthLayout, { AuthField } from '../components/AuthLayout.jsx';

import { BASE_URL } from '../utils/config.js';

export default function Signin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [errorFields, setErrorFields] = useState({ email: false, password: false });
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

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!ready || submitting) return;

    setError('');
    setErrorFields({ email: false, password: false });

    if (!email || !password) {
      setError('Enter email and password');
      setErrorFields({ email: !email, password: !password });
      return;
    }
    if (!validateEmail(email)) {
      setError('Wrong Email Entered');
      setErrorFields({ email: true });
      return;
    }
    if (!validatePassword(password)) {
      setError('Password Format Incorrect');
      setErrorFields({ password: true });
      return;
    }

    setSubmitting(true);
    try {
      localStorage.clear();
      sessionStorage.clear();
      await persistor.purge();
      dispatch(resetUser());

      const res = await axios.post(`${BASE_URL}/api/users/login`, {
        user_email: email,
        password,
      }, { withCredentials: true });

      const data = res.data;
      const details = data.userDetails || {};

      const userData = {
        user_email: data.user_email,
        token: data.token,
        loggedIn: true,
        role: details.role || '',
        name: details.name || '',
        age: details.age || '',
        companyName: details.companyName || '',
        location: details.location || '',
        company_id: details.company_id || null,
        companies: details.companies || [],
        skillsList: details.skillsList || [],
        experience: details.experience || '',
        appliedJobs: details.appliedJobs || [],
        detailsCompleted: details.detailsCompleted || false,
      };

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(userData));
      dispatch(loginSuccess({ ...data, userDetails: userData }));


      // Get the intended destination from location state or default based on user role
      const from = location.state?.from?.pathname;
      if (from && from !== '/signin' && from !== '/register') {
        navigate(from, { replace: true });
      } else if (!userData.detailsCompleted) {
        navigate('/details', { replace: true });
      } else if (userData.role === 'company') {
        navigate('/companypage', { replace: true });
      } else if (userData.role === 'freelancer') {
        navigate('/freelancerpage', { replace: true });
      } else {
        navigate('/details', { replace: true });
      }
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) setError('User not registered');
      else if (status === 401) setError('Password incorrect');
      else if (status === 503) setError('Sign-in is temporarily unavailable. Please try again later.');
      else setError('Cannot reach the sign-in service. Please try again.');
      setErrorFields({ email: status === 404, password: status === 401 });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your Workaholic account.">
      <form onSubmit={handleLogin}>
        <AuthField id="signin-email" label="Email address" type="email" autoComplete="username"
          value={email} onChange={e => setEmail(e.target.value)} invalid={errorFields.email} />
        <AuthField id="signin-password" label="Password" type="password" autoComplete="current-password"
          value={password} onChange={e => setPassword(e.target.value)} invalid={errorFields.password} />
        <p className="auth-switch"><Link to="/forgot-password">Forgot password?</Link></p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" disabled={!ready || submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="auth-switch">New to Workaholic? <Link to="/register">Create an account</Link></p>
      </form>
    </AuthLayout>
  );
}
