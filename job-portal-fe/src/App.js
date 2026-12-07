import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import './design/network.css';
import Feed from './pages/SocialFeed.jsx';
import Network from './pages/Network.jsx';
import MemberSearch from './pages/MemberSearch.jsx';
import PublicProfile from './pages/PublicProfile.jsx';
import Conversations from './pages/Conversations.jsx';
import Activity from './pages/Activity.js';
import Account from './pages/Account.js';
import Register from './pages/Register.js';
import PasswordRecovery from './pages/PasswordRecovery.js';
import Signin from './pages/Signin.js';
import Details from './pages/Details.js';
import ApplicationPage from './pages/ApplicationPage.js';
import CompanyPage from './pages/CompanyPage.js';
import FreelancerPage from './pages/FreelancerPage.js';
import Company from './pages/Company.js';
import Freelancer from './pages/Freelancer.js';
import ProtectedRoute from './utils/ProtectedRoute.js';
import Navbar from './components/Navbar.js';
import { loadUserFromStorage } from './redux/userSlice.js';

function RouterApp() {
  const location = useLocation();
  const jobId = new URLSearchParams(location.search).get('job');
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      dispatch(loadUserFromStorage());
    } catch (e) {
      console.error('Error loading user:', e);
    }
    const timer = setTimeout(() => setHydrated(true), 200);
    return () => clearTimeout(timer);
  }, [dispatch]);

  if (!hydrated) return null;

  return (
    <div className="app">
      {user.loggedIn && <Navbar />}
      <main className={`main-content ${user.loggedIn ? 'with-navbar' : ''}`}>
        <Routes>
          <Route path="/" element={
            user.loggedIn ? <Navigate to={user.detailsCompleted ? (user.role === 'company' ? '/companypage' : user.role === 'freelancer' ? '/freelancerpage' : '/details') : '/details'} replace /> : <Signin />
          } />
          <Route path="/register" element={
            user.loggedIn ? <Navigate to={user.detailsCompleted ? (user.role === 'company' ? '/companypage' : user.role === 'freelancer' ? '/freelancerpage' : '/details') : '/details'} replace /> : <Register />
          } />
          <Route path="/signin" element={
            user.loggedIn ? <Navigate to={user.detailsCompleted ? (user.role === 'company' ? '/companypage' : user.role === 'freelancer' ? '/freelancerpage' : '/details') : '/details'} replace /> : <Signin />
          } />
          <Route path="/forgot-password" element={<PasswordRecovery key="forgot" />} />
          <Route path="/reset-password" element={<PasswordRecovery key="reset" reset />} />
          <Route path="/people/:userId" element={<PublicProfile key={location.pathname}/>} />
          <Route path="/feed" element={<ProtectedRoute><Feed/></ProtectedRoute>} />
          <Route path="/network" element={<ProtectedRoute><Network/></ProtectedRoute>} />
          <Route path="/search" element={<ProtectedRoute><MemberSearch/></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Conversations/></ProtectedRoute>} />
          {['notifications', 'saved'].map(kind => <Route key={kind} path={'/' + kind} element={
            <ProtectedRoute requiredRole={kind === 'saved' ? 'freelancer' : undefined}><Activity key={kind} kind={kind} /></ProtectedRoute>
          } />)}
          <Route path="/account" element={user.loggedIn ? <Account /> : <Navigate to="/signin" replace />} />
          <Route path="/details" element={<ProtectedRoute><Details /></ProtectedRoute>} />
          <Route path="/company" element={<ProtectedRoute><Company /></ProtectedRoute>} />
          <Route path="/freelancer" element={<ProtectedRoute><Freelancer /></ProtectedRoute>} />
          <Route path="/applicationpage" element={<ProtectedRoute requiredRole="company"><ApplicationPage key={jobId} jobId={jobId} /></ProtectedRoute>} />
          <Route path="/companypage" element={<ProtectedRoute><CompanyPage key={location.key} selectedJobId={jobId} /></ProtectedRoute>} />
          <Route path="/freelancerpage" element={<ProtectedRoute><FreelancerPage key={location.key} selectedJobId={jobId} /></ProtectedRoute>} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <RouterApp />
    </BrowserRouter>
  );
}
