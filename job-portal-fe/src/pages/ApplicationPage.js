import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../utils/axiosInstance.js';
import { WorkspaceIdentity, useWorkspaceMotion } from '../components/Workspace.js';
import '../design/company.css';

function needsReview(application) {
  return ['pending', 'reviewing'].includes(application.status);
}

export default function ApplicationPage({ jobId }) {
  const user = useSelector(state => state.user);
  const root = useWorkspaceMotion();
  const dialog = useRef(null);
  const [rows, setRows] = useState([]);
  const [state, setState] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [pendingOnly, setPendingOnly] = useState(false);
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
    try {
      const { application, action } = decision;
      const { data } = await api.put(`/jobs/applications/${application.applicationId}/respond`, { action });
      setNotice(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this application. Please try again.');
    } finally {
      setBusy(false);
      dialog.current?.close();
      setRevision(n => n + 1);
    }
  }

  const visible = pendingOnly ? rows.filter(needsReview) : rows;
  const ready = state === 'ready';
  return (
    <div ref={root} className="fl-workspace co-workspace">
      <WorkspaceIdentity user={user}>
        <dl className="fl-stats">
          <div><dt>{scoped ? 'Applications for this job' : 'Applications received'}</dt><dd>{ready ? rows.length : '—'}</dd></div>
          <div><dt>Awaiting decision</dt><dd>{ready ? rows.filter(needsReview).length : '—'}</dd></div>
        </dl>
      </WorkspaceIdentity>
      <section className="fl-main" data-enter aria-labelledby="applications-heading">
        <header className="co-header">
          <h1 id="applications-heading">View applications</h1>
          <Link className="fl-button co-route-link" to="/companypage">Hiring dashboard</Link>
        </header>
        <div className="fl-toolbar">
          <h2>{scoped ? rows[0]?.jobTitle || 'Applications for this posting' : 'All job postings'}</h2>
          {ready && <div className="feed-options" role="group" aria-label="Filter applications">
            <button aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>All applications</button>
            <button aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>Needs review</button>
          </div>}
        </div>
        {scoped && <Link className="fl-link" to="/applicationpage">View applications for all postings</Link>}
        {error && <p role="alert" className="alert alert-error">{error}</p>}
        {notice && <p role="status" className="alert alert-success">{notice}</p>}
        {state === 'loading' ? <p className="fl-empty" role="status">Loading applications…</p>
          : state === 'missing' ? <p className="fl-empty">This posting is unavailable.</p>
          : state === 'error' ? <p className="fl-empty" role="alert">Could not load applications. <button className="fl-link" onClick={() => setRevision(n => n + 1)}>Retry</button></p>
          : !visible.length ? <p className="fl-empty">{pendingOnly ? 'No applications are awaiting a decision.' : 'No applications received yet.'}</p>
          : <ul className="fl-feed co-review-list">{visible.map(app => (
            <li key={app.applicationId} className="fl-job">
              <h3>{app.name || app.user_email}</h3>
              <dl className="fl-job-meta">
                <div><dt>Job title</dt><dd>{app.jobTitle}</dd></div>
                {app.name && <div><dt>Email</dt><dd>{app.user_email}</dd></div>}
              </dl>
              <div className="fl-job-footer co-job-actions">
                <span className={`status-badge status-${app.status}`}>{app.status}</span>
                {needsReview(app) && <div className="fl-controls">
                  <button className="fl-button quiet" onClick={() => ask(app, 'accept')}>Accept</button>
                  <button className="fl-link danger" onClick={() => ask(app, 'reject')}>Reject</button>
                </div>}
              </div>
            </li>
          ))}</ul>}
      </section>
      <dialog ref={dialog} className="withdraw-dialog co-dialog" data-lenis-prevent aria-labelledby="review-heading" onCancel={e => { if (busy) e.preventDefault(); }}>
        <h2 id="review-heading">{decision?.action === 'accept' ? 'Accept application?' : 'Reject application?'}</h2>
        <p>{decision?.application.name || decision?.application.user_email} · <strong>{decision?.application.jobTitle}</strong></p>
        <div className="fl-controls">
          <button className="fl-button quiet" autoFocus disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
          <button className={decision?.action === 'reject' ? 'fl-button co-danger' : 'fl-button'} disabled={busy} onClick={respond}>{busy ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>
    </div>
  );
}
