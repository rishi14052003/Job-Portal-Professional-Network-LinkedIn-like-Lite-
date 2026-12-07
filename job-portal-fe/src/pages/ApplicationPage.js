import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowLeft, BriefcaseBusiness, Check, ChevronRight, Inbox, Mail, Search, X
} from 'lucide-react';
import api from '../utils/axiosInstance.js';
import { useWorkspaceMotion } from '../components/Workspace.js';
import '../design/application-inbox.css';

const filters = [
  ['all', 'All applications'], ['review', 'Needs review'], ['accepted', 'Accepted'], ['rejected', 'Rejected']
];

function needsReview(app) {
  return ['pending', 'reviewing'].includes(app.status);
}

function matchesStatus(app, filter) {
  if (filter === 'all') return true;
  return filter === 'review' ? needsReview(app) : app.status === filter;
}

function Avatar({ app }) {
  const name = app.name?.trim() || app.user_email;
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <span aria-hidden="true" className={`inbox-avatar tone-${app.applicationId % 3}`}>{initials}</span>;
}

function Status({ status }) {
  const labels = { pending: 'Pending', reviewing: 'Under review', accepted: 'Accepted', rejected: 'Rejected' };
  return <span className={`inbox-status is-${status}`}>{labels[status] || status}</span>;
}

function readSkills(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  return Array.isArray(value) ? value.filter(item => item?.skills || item?.skill) : [];
}

export default function ApplicationPage({ jobId }) {
  const user = useSelector(state => state.user);
  const root = useWorkspaceMotion();
  const dialog = useRef(null);
  const details = useRef(null);
  const heading = useRef(null);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const scoped = jobId !== null;

  useEffect(() => {
    if (scoped && !/^[1-9]\d*$/.test(jobId)) {
      setState('missing');
      return;
    }
    const controller = new AbortController();
    setState('loading');
    api.get(scoped ? `/jobs/${jobId}/applications` : '/jobs/applications/received', { signal: controller.signal })
      .then(({ data }) => { setRows(data); setState('ready'); })
      .catch(err => {
        if (!controller.signal.aborted) setState(scoped && err.response?.status === 404 ? 'missing' : 'error');
      });
    return () => controller.abort();
  }, [jobId, scoped, revision, user.user_email]);

  function ask(application, action) {
    setDecision({ application, action });
    setNotice('');
    setError('');
    dialog.current.showModal();
  }

  async function respond() {
    if (!decision || busy) return;
    setBusy(true);
    const { application, action } = decision;
    try {
      const { data } = await api.put(`/jobs/applications/${application.applicationId}/respond`, { action });
      setRows(current => current.map(app => app.applicationId === application.applicationId ? { ...app, status: data.status } : app));
      setNotice(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this application. Please try again.');
      setRevision(n => n + 1);
    } finally {
      setBusy(false);
      dialog.current?.close();
      requestAnimationFrame(() => (details.current || heading.current)?.focus({ preventScroll: true }));
    }
  }

  const term = query.trim().toLowerCase();
  const visible = rows.filter(app => matchesStatus(app, filter) &&
    [app.name, app.user_email, app.jobTitle].some(value => value?.toLowerCase().includes(term)));
  const selected = visible.find(app => app.applicationId === selectedId) || visible[0];
  const skills = readSkills(selected?.skills);
  function selectApplication(app) {
    setSelectedId(app.applicationId);
    if (window.matchMedia('(max-width: 700px)').matches) {
      requestAnimationFrame(() => details.current?.focus());
    }
  }

  return (
    <div className="application-inbox" ref={root}>
      <div className="inbox-shell">
        <header className="inbox-head" data-enter>
          <div className="inbox-crumbs">
            <Link to="/companypage"><ArrowLeft size={15} />Hiring dashboard</Link>
            {scoped && <><ChevronRight size={14} /><Link to="/applicationpage">All postings</Link></>}
          </div>
          <div className="inbox-title">
            <span className="inbox-mark" aria-hidden="true"><Inbox size={26} /></span>
            <div><h1 ref={heading} tabIndex={-1}>Application inbox</h1>
              <p>{scoped ? rows[0]?.jobTitle || 'Applications for this posting' : user.companyName || 'All job postings'}</p>
            </div>
          </div>
        </header>
        {error && <p className="inbox-feedback failure" role="alert">{error}</p>}
        {notice && <p className="inbox-feedback" role="status"><Check size={16} />{notice}</p>}
        {state !== 'ready' ? (
          <div className="inbox-empty" role={state === 'error' ? 'alert' : 'status'}>
            {state === 'loading' ? 'Loading applications…' : state === 'missing' ? 'This posting is unavailable.' : 'Could not load applications.'}
            {state === 'error' && <button className="inbox-link" onClick={() => setRevision(n => n + 1)}>Retry</button>}
          </div>
        ) : (
          <section className="inbox-board" aria-label="Application review">
            <div className="inbox-tools">
              <div className="inbox-filters" role="group" aria-label="Filter applications">
                {filters.map(([id, label]) => (
                  <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}
                    <span aria-hidden="true">{rows.filter(app => matchesStatus(app, id)).length}</span>
                  </button>
                ))}
              </div>
              <label className="inbox-search"><Search size={16} aria-hidden="true" />
                <input type="search" aria-label="Search applications" placeholder="Search applications" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
            </div>
            {!selected ? (
              <div className="inbox-empty" role="status"><Inbox size={28} />
                <p>{!rows.length ? 'No applications received yet.' : term ? 'No matching applications.' : filter === 'review' ? 'No applications are awaiting a decision.' : 'No applications with this status.'}</p>
                {!!rows.length && <button className="inbox-link" onClick={() => { setQuery(''); setFilter('all'); }}>Show all applications</button>}
              </div>
            ) : (
              <div className="inbox-split">
                <section className="inbox-queue" aria-label="Applicants">
                  <h2>Applicants <span>{visible.length}</span></h2>
                  <ul data-lenis-prevent>{visible.map(app => (
                    <li key={app.applicationId}><button aria-label={`Review ${app.name || app.user_email}`}
                      aria-pressed={selected.applicationId === app.applicationId} aria-describedby={`posting-${app.applicationId}`}
                      onClick={() => selectApplication(app)}>
                      <Avatar app={app} />
                      <span className="inbox-row-copy"><strong>{app.name || app.user_email}</strong>
                        <span id={`posting-${app.applicationId}`}>{app.jobTitle}</span><Status status={app.status} />
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button></li>
                  ))}</ul>
                </section>
                <section className="inbox-detail" ref={details} tabIndex={-1} aria-label="Application details">
                  <div className="inbox-person"><Avatar app={selected} /><Status status={selected.status} /></div>
                  <h2>{selected.name || selected.user_email}</h2>
                  <div className="inbox-facts">
                    <div><BriefcaseBusiness size={17} /><div><span>Applied for</span><strong>{selected.jobTitle}</strong></div></div>
                    <div><Mail size={17} /><div><span>Email</span><a href={`mailto:${selected.user_email}`}>{selected.user_email}</a></div></div>
                  </div>
                  <Link to={'/messages?application=' + selected.applicationId}>Message applicant</Link>
                  <h3>Skills &amp; experience</h3>
                  {skills.length ? <ul className="inbox-skills">{skills.map((skill, i) => <li key={i}>
                    {skill.skills || skill.skill}{skill.experience != null && skill.experience !== '' && <span> · {skill.experience} {Number(skill.experience) === 1 ? 'yr' : 'yrs'}</span>}
                  </li>)}</ul> : <p className="inbox-muted">No skills listed.</p>}
                  {needsReview(selected) && <div className="inbox-actions">
                    <button className="inbox-action accept" onClick={() => ask(selected, 'accept')}><Check size={17} />Accept</button>
                    <button className="inbox-action reject" onClick={() => ask(selected, 'reject')}><X size={17} />Reject</button>
                  </div>}
                </section>
              </div>
            )}
          </section>
        )}
      </div>
      <dialog ref={dialog} className="inbox-dialog" data-lenis-prevent aria-labelledby="review-heading" onCancel={e => { if (busy) e.preventDefault(); }}>
        <h2 id="review-heading">{decision?.action === 'accept' ? 'Accept application?' : 'Reject application?'}</h2>
        <p>{decision?.application.name || decision?.application.user_email} · {decision?.application.jobTitle}</p>
        <div className="inbox-actions">
          <button className="inbox-action" autoFocus disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
          <button className={`inbox-action ${decision?.action === 'reject' ? 'reject' : 'accept'}`} disabled={busy} onClick={respond}>{busy ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>
    </div>
  );
}
