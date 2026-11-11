import React, { useEffect, useRef, useState } from 'react';
import { Briefcase, Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import PostedAge from './PostedAge.js';
import api from '../utils/axiosInstance.js';
import '../design/jobs-dropdown.css';

export default function JobsDropdown({ user }) {
  const [open, setOpen] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState('loading');
  const [retry, setRetry] = useState(0);
  const container = useRef(null);
  const trigger = useRef(null);
  const company = user.role === 'company';
  const label = company ? 'Hiring' : 'Jobs';
  const Icon = company ? Building2 : Briefcase;
  const ready = user.detailsCompleted && !!user.role;

  useEffect(() => {
    if (!open) return;
    const closeOutside = event => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const escape = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !ready || company) return;
    const controller = new AbortController();
    api.get('/jobs', {
      params: { limit: 5 }, signal: controller.signal
    }).then(({ data }) => {
      setJobs(data.jobs.slice(0, 5));
      setStatus('ready');
    }).catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [open, company, ready, retry]);

  return (
    <div className="nav-jobs" ref={container}>
      <button className="nav-item nav-jobs-trigger" type="button" aria-label={label} aria-expanded={open}
        aria-controls={open ? 'navbar-jobs-panel' : undefined} ref={trigger}
        onClick={() => { setStatus('loading'); setOpen(!open); }}>
        <Icon size={20} aria-hidden="true" /><span>{label}</span>
      </button>
      {open && (
        <section id="navbar-jobs-panel" aria-label={label + " dropdown"} className="nav-jobs-panel" data-lenis-prevent>
          {!ready ? <Link className="nav-jobs-all" to="/details">Complete your profile to continue</Link> : company ? (
            <ul>
              <li><Link to="/companypage"><strong>Manage postings</strong><small>View, edit, or publish a job</small></Link></li>
              <li><Link to="/applicationpage"><strong>Review applications</strong><small>View applicants across your postings</small></Link></li>
            </ul>
          ) : <>
            {status === 'loading' ? <p role="status">Loading jobs…</p> : status === 'error' ? (
              <p role="alert">Could not load jobs. <button type="button" onClick={() => { setStatus('loading'); setRetry(n => n + 1); }}>Retry</button></p>
            ) : jobs.length ? (
              <ul>{jobs.map(job => (
                <li key={job.id}><Link className="nav-posting" to={'/freelancerpage?job=' + job.id}>
                  <div><strong>{job.title}</strong><small>{[job.companyName, job.location].filter(Boolean).join(' · ')}</small></div>
                  <PostedAge postedAt={job.postedAt} />
                </Link></li>
              ))}</ul>
            ) : <p>No jobs are available yet.</p>}
            <Link className="nav-jobs-all" to="/freelancerpage">View all jobs</Link>
          </>}
        </section>
      )}
    </div>
  );
}
