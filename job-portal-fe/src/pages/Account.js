import { Link } from 'react-router-dom';
import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import api from '../utils/axiosInstance.js';
import { logout } from '../redux/userSlice.js';

export default function Account() {
  const dispatch = useDispatch();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function remove(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.delete('/users/account', { data: { password }, withCredentials: true });
      dispatch(logout());
    } catch (failure) {
      setError(failure.response?.data?.message || 'Could not delete your account.');
      setBusy(false);
    }
  }
  return <section className="fl-panel"><h1>Account settings</h1><Link to='/people/me'>View and edit public profile</Link>
    <details><summary>Delete account</summary><p>Permanently delete your profile, postings, applications and messages.</p>
      <form onSubmit={remove}><label>Current password <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button type="submit" disabled={busy}>Permanently delete my account</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </details></section>;
}
