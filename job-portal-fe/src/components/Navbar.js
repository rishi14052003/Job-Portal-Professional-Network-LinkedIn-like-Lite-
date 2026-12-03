import api from '../utils/axiosInstance.js';
import React, { useEffect, useState } from 'react';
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

  const [counts,setCounts]=useState([0,0]);
  useEffect(()=>{
    if (!user.loggedIn) return;
    const controller=new AbortController();
    const refresh=()=>Promise.all(['/messages/unread-count','/notifications/unread-count'].map(url=>api.get(url,{signal:controller.signal})))
      .then(results=>{if(!controller.signal.aborted)setCounts([results[0].data.unread, results[1].data.count]);}).catch(()=>{});
    refresh();
    const timer=setInterval(refresh,30000);
    window.addEventListener('network-change',refresh);
    return ()=>{controller.abort();clearInterval(timer);window.removeEventListener('network-change',refresh);};
  },[location.pathname,user.loggedIn,user.user_email]);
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
          <form className="navbar-search" role="search" onSubmit={e=>{e.preventDefault();navigate('/search?q='+encodeURIComponent(e.currentTarget.elements.q.value.trim()));}}>
            <Search className="search-icon" size={20} />
            <input
              type="text"
              name="q" minLength={2} maxLength={100} required aria-label="Search for jobs, companies or people"
              placeholder="Search for jobs, companies or people"
              className="search-input"
            />
          </form>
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
          <NavLink to="/feed" className="nav-item">Feed</NavLink>
          <NavLink to="/network" className="nav-item">
            <Users size={20} />
            <span>My Network</span>
          </NavLink>
          <JobsDropdown key={location.key} user={user} />
          <NavLink to="/messages" className="nav-item">
            <MessageSquare size={20} />
            <span>Messaging{counts[0]>0 && ' ('+counts[0]+')'}</span>
          </NavLink>
          <NavLink to="/notifications" className="nav-item">
            <Bell size={20} />
            <span>Notifications{counts[1]>0 && ' ('+counts[1]+')'}</span>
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
