import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import api from '../utils/axiosInstance.js';
import { useSelectedJob } from '../components/useSelectedJob.js';
import { WorkspaceIdentity, useWorkspaceMotion } from '../components/Workspace.js';
import '../design/company.css';

const emptyDraft = { title: '', location: '', description: '' };

function Applicants({ job, onDecision, revision }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setRows(null);
    setFailed(false);
    api.get(`/jobs/${job.id}/applications`, { signal: controller.signal })
      .then(({ data }) => setRows(data))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [job.id, revision, retry]);

  return (
    <section id={`applicants-${job.id}`} className="co-applicants" aria-label={`Applicants for ${job.title}`}>
      <h4>Applicants</h4>
      {failed ? <p role="alert">Could not load applicants. <button className="fl-link" onClick={() => setRetry(n => n + 1)}>Retry</button></p>
        : !rows ? <p role="status">Loading applicants…</p>
        : !rows.length ? <p>No applications yet.</p>
        : <ul>{rows.map(app => (
          <li key={app.applicationId}>
            <div><strong>{app.name || app.user_email}</strong>{app.name && <p>{app.user_email}</p>}</div>
            <div className="fl-controls">
              <span className={`status-badge status-${app.status}`}>{app.status}</span>
              {['pending', 'reviewing'].includes(app.status) && <>
                <button className="fl-button quiet" onClick={() => onDecision('accept', job, app)}>Accept</button>
                <button className="fl-link danger" onClick={() => onDecision('reject', job, app)}>Reject</button>
              </>}
            </div>
          </li>
        ))}</ul>}
    </section>
  );
}

export default function CompanyPage({ selectedJobId, reviewPending }) {
  const jobRef = useSelectedJob();
  const user = useSelector(state => state.user);
  const root = useWorkspaceMotion();
  const [jobs, setJobs] = useState([]);
  const [pendingOnly, setPendingOnly] = useState(reviewPending);
  const [jobsState, setJobsState] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [composing, setComposing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [expanded, setExpanded] = useState(null);
  const [decision, setDecision] = useState(null);
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const refresh = () => setRevision(n => n + 1);

  useEffect(() => {
    const controller = new AbortController();
    setJobsState('loading');
    api.get('/jobs/mine', { signal: controller.signal })
      .then(({ data }) => { setJobs(data.jobs); setJobsState('ready'); })
      .catch(() => { if (!controller.signal.aborted) setJobsState('error'); });
    return () => controller.abort();
  }, [revision, user.user_email]);

  function openEditor(job) {
    setDraft(job ? { title: job.title, location: job.location, description: job.description } : emptyDraft);
    setEditingId(job?.id ?? null);
    setError('');
    setNotice('');
    setComposing(true);
  }

  async function saveJob(event) {
    event.preventDefault();
    if (busy) return;
    const values = { title: draft.title.trim(), location: draft.location.trim(), description: draft.description.trim() };
    if (!values.title || !values.location || !values.description) {
      setError('Enter a job title, location, and description.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (editingId === null) await api.post('/jobs/create', values);
      else await api.put(`/jobs/${editingId}`, values);
      setNotice(editingId === null ? 'Job posted successfully.' : 'Job updated successfully.');
      setComposing(false);
      if (editingId === null) setPendingOnly(false);
      refresh();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save this job. Please try again.');
    } finally { setBusy(false); }
  }

  function ask(action, job, applicant) {
    setDecision({ action, job, applicant });
    setError('');
    setNotice('');
    dialog.current.showModal();
  }

  async function confirm() {
    if (busy || !decision) return;
    const { action, job, applicant } = decision;
    setBusy(true);
    setError('');
    try {
      if (action === 'delete') {
        await api.delete(`/jobs/${job.id}`);
        setExpanded(null);
        setNotice('Job deleted successfully.');
      } else {
        const { data } = await api.put(`/jobs/applications/${applicant.applicationId}/respond`, { action });
        setNotice(data.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete this action. Please try again.');
    } finally {
      setBusy(false);
      dialog.current?.close();
      refresh();
    }
  }

  const ready = jobsState === 'ready';
  const visibleJobs = pendingOnly ? jobs.filter(job => job.pendingCount > 0) : jobs;
  const field = key => ({ value: draft[key], onChange: e => setDraft({ ...draft, [key]: e.target.value }), required: true });

  return (
    <div ref={root} className="fl-workspace co-workspace">
      <WorkspaceIdentity user={user}>
        <dl className="fl-stats">
          <div><dt>Job postings</dt><dd>{ready ? jobs.length : '—'}</dd></div>
          <div><dt>Applications</dt><dd>{ready ? jobs.reduce((n, j) => n + Number(j.applicantCount), 0) : '—'}</dd></div>
          <div><dt>Pending review</dt><dd>{ready ? jobs.reduce((n, j) => n + Number(j.pendingCount), 0) : '—'}</dd></div>
        </dl>
      </WorkspaceIdentity>
      <div className="fl-main" data-enter>
        <header className="co-header">
          <h1>Hiring dashboard</h1>
          {!composing && <button className="fl-button" onClick={() => openEditor(null)}>Post a job</button>}
        </header>
        {error && <p role="alert" className="alert alert-error">{error}</p>}
        {notice && <p role="status" className="alert alert-success">{notice}</p>}
        {composing ? (
          <section className="fl-panel co-composer">
            <h2>{editingId === null ? 'New job posting' : 'Edit job posting'}</h2>
            <form onSubmit={saveJob}><fieldset disabled={busy}>
              <div className="fl-fields">
                <div><label htmlFor="job-title">Job title</label><input id="job-title" autoFocus {...field('title')} /></div>
                <div><label htmlFor="job-location">Job location</label><input id="job-location" {...field('location')} /></div>
              </div>
              <label htmlFor="job-description">Job description</label>
              <textarea id="job-description" rows={5} {...field('description')} />
              <details><summary>Job posting tips</summary><p>Describe the responsibilities, required skills, experience, and salary range when available.</p></details>
              <div className="fl-controls">
                <button className="fl-button" type="submit">{busy ? 'Saving…' : editingId === null ? 'Publish job' : 'Save changes'}</button>
                <button className="fl-button quiet" type="button" onClick={() => { setComposing(false); setError(''); }}>Cancel</button>
              </div>
            </fieldset></form>
          </section>
        ) : (
          <section aria-labelledby="postings-title">
            <div className="fl-toolbar">
              <h2 id="postings-title">Your job postings</h2>
              <div className="feed-options" role="group" aria-label="Filter postings">
                <button type="button" aria-pressed={!pendingOnly} onClick={() => setPendingOnly(false)}>All postings</button>
                <button type="button" aria-pressed={pendingOnly} onClick={() => setPendingOnly(true)}>Needs review</button>
              </div>
            </div>
            {selectedJobId && ready && !jobs.some(job => String(job.id) === selectedJobId) &&
              <p className="fl-empty" role="status">This posting is no longer available.</p>}
            {jobsState === 'error' ? <p className="fl-empty" role="alert">Could not load postings. <button className="fl-link" onClick={refresh}>Retry</button></p>
              : !ready ? <p className="fl-empty" role="status">Loading job postings…</p>
              : !jobs.length ? <p className="fl-empty">Your published jobs and their applications will appear here.</p>
              : !visibleJobs.length ? <p className="fl-empty" role="status">No postings have applications pending review.</p>
              : <div className="fl-feed">{visibleJobs.map(job => (
                <article className="fl-job" key={job.id} tabIndex={-1} ref={String(job.id) === selectedJobId ? jobRef : null} aria-label={job.title}>
                  <span className="fl-label">Job title</span><h3>{job.title}</h3>
                  <dl className="fl-job-meta"><div><dt>Company name</dt><dd>{job.companyName || user.companyName}</dd></div><div><dt>Job location</dt><dd>{job.location}</dd></div></dl>
                  <p className="fl-description">{job.description}</p>
                  <div className="fl-job-footer co-job-actions">
                    <button className="fl-button quiet" aria-expanded={expanded === job.id} aria-controls={expanded === job.id ? `applicants-${job.id}` : undefined}
                      onClick={() => setExpanded(expanded === job.id ? null : job.id)}>{expanded === job.id ? 'Hide applications' : 'View applications'} ({job.applicantCount})</button>
                    <div className="fl-controls">
                      <button className="fl-link" onClick={() => openEditor(job)}>Edit</button>
                      <button className="fl-link danger" onClick={() => ask('delete', job)}>Delete</button>
                    </div>
                  </div>
                  {expanded === job.id && <Applicants job={job} revision={revision} onDecision={ask} />}
                </article>
              ))}</div>}
          </section>
        )}
      </div>
      <dialog ref={dialog} className="withdraw-dialog co-dialog" data-lenis-prevent aria-labelledby="decision-heading" onCancel={e => { if (busy) e.preventDefault(); }}>
        <h2 id="decision-heading">{decision?.action === 'delete' ? 'Delete job posting?' : decision?.action === 'accept' ? 'Accept application?' : 'Reject application?'}</h2>
        <p>{decision?.applicant && <>{decision.applicant.name || decision.applicant.user_email} · </>}<strong>{decision?.job.title}</strong></p>
        <div className="fl-controls">
          <button className="fl-button quiet" autoFocus disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
          <button className={decision?.action === 'accept' ? 'fl-button' : 'fl-button co-danger'} disabled={busy} onClick={confirm}>{busy ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>
    </div>
  );
}
