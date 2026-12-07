import React, { useState } from 'react';
import { signOut } from '../utils/axiosInstance.js';
import { Search, Users, MessageSquare, Bell, Home, User } from 'lucide-react';
import { useSelector } from 'react-redux';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import '../design/style.css';
import JobsDropdown from './JobsDropdown.js';
import '../design/interactions.css';

export default function Navbar() {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();

  const handleNavigation = (path) => {
    navigate(path);
  };

  const [logoutError, setLogoutError] = useState('');
  const handleLogout = async () => {
    try { await signOut(); }
    catch { setLogoutError('Could not sign out. Please retry.'); }
  };

  if (!user.loggedIn) {
    return null;
  }

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-left">
          <div className="navbar-brand" onClick={() => handleNavigation('/')}>
            <span className="brand-text">Workaholic</span>
          </div>
          <div className="navbar-search">
            <Search className="search-icon" size={20} />
            <input
              type="text"
              placeholder="Search for jobs, companies or people"
              className="search-input"
            />
          </div>
        </div>

        <div className="navbar-center">
          <NavLink
            to={user.role === 'company' ? '/companypage' : '/freelancerpage'}
            className="nav-item"
            aria-label="Home"
          >
            <Home size={20} />
            <span>Home</span>
          </NavLink>
          <div className="nav-item">
            <Users size={20} />
            <span>My Network</span>
          </div>
          <JobsDropdown key={location.key} user={user} />
          <NavLink to="/messages" className="nav-item">
            <MessageSquare size={20} />
            <span>Messaging</span>
          </NavLink>
          <NavLink to="/notifications" className="nav-item">
            <Bell size={20} />
            <span>Notifications</span>
          </NavLink>
          <NavLink
            to={user.detailsCompleted ? (user.role === 'company' ? '/company' : '/freelancer') : '/details'}
            className="nav-item"
            aria-label="Profile"
          >
            <User size={20} />
            <span>Profile</span>
          </NavLink>
        </div>

        <div className="navbar-right">
          <NavLink to="/account">Account</NavLink>
          {logoutError && <span role="alert">{logoutError}</span>}
          <button className="navbar-logout-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </div>
    </nav>
  );
}
