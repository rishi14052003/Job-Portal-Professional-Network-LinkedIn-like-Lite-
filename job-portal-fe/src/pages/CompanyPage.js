import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../utils/axiosInstance.js';
import { useSelectedJob } from '../components/useSelectedJob.js';
import { WorkspaceIdentity, useWorkspaceMotion } from '../components/Workspace.js';
import '../design/company.css';

const emptyDraft = { title: '', location: '', description: '', job_type: 'full-time', salary_range: '', experience_level: 'mid', remote_work: false };

export default function CompanyPage({ selectedJobId }) {
  const jobRef = useSelectedJob();
  const user = useSelector(state => state.user);
  const root = useWorkspaceMotion();
  const [jobs, setJobs] = useState([]);
  const [pendingOnly, setPendingOnly] = useState(false);
  const [jobsState, setJobsState] = useState('loading');
  const [revision, setRevision] = useState(0);
  const [composing, setComposing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [deleteTarget, setDeleteTarget] = useState(null);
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
    setDraft(job ? { title: job.title, location: job.location, description: job.description, job_type: job.job_type || 'full-time', salary_range: job.salary_range || '', experience_level: job.experience_level || 'mid', remote_work: !!job.remote_work } : emptyDraft);
    setEditingId(job?.id ?? null);
    setError('');
    setNotice('');
    setComposing(true);
  }

  async function saveJob(event) {
    event.preventDefault();
    if (busy) return;
    const values = { ...draft, title: draft.title.trim(), location: draft.location.trim(), description: draft.description.trim() };
    if (!values.title || !values.location || !values.description) {
      setError('Enter a job title, location and description.');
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

  function askDelete(job) {
    setDeleteTarget(job);
    setError('');
    setNotice('');
    dialog.current.showModal();
  }

  async function confirmDelete() {
    if (busy || !deleteTarget) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/jobs/${deleteTarget.id}`);
      setNotice('Job deleted successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete this posting. Please try again.');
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
          <div><dt>Job postings</dt><dd>{ready ? jobs.length : '-'}</dd></div>
          <div><dt>Applications</dt><dd>{ready ? jobs.reduce((n, j) => n + Number(j.applicantCount), 0) : '-'}</dd></div>
          <div><dt>Pending review</dt><dd>{ready ? jobs.reduce((n, j) => n + Number(j.pendingCount), 0) : '-'}</dd></div>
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
              <div className="fl-fields">
                <label>Job type<select {...field('job_type')}>{['full-time', 'part-time', 'contract', 'freelance', 'internship'].map(type => <option key={type}>{type}</option>)}</select></label>
                <label>Experience level<select {...field('experience_level')}>{['entry', 'mid', 'senior', 'executive'].map(level => <option key={level}>{level}</option>)}</select></label>
                <label>Salary range<input {...field('salary_range')} required={false} maxLength={100} /></label>
                <label><input type="checkbox" checked={draft.remote_work} onChange={e => setDraft({ ...draft, remote_work: e.target.checked })} /> Remote work available</label>
              </div>
              <label htmlFor="job-description">Job description</label>
              <textarea id="job-description" rows={5} {...field('description')} />
              <details><summary>Job posting tips</summary><p>Describe the responsibilities, required skills, experience and salary range when available.</p></details>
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
                    <Link className="fl-button quiet co-route-link" to={`/applicationpage?job=${job.id}`}>
                      View applications ({job.applicantCount})
                    </Link>
                    <div className="fl-controls">
                      <button className="fl-link" onClick={() => openEditor(job)}>Edit</button>
                      <button className="fl-link danger" onClick={() => askDelete(job)}>Delete</button>
                    </div>
                  </div>
                </article>
              ))}</div>}
          </section>
        )}
      </div>
      <dialog ref={dialog} className="withdraw-dialog co-dialog" data-lenis-prevent aria-labelledby="decision-heading" onCancel={e => { if (busy) e.preventDefault(); }}>
        <h2 id="decision-heading">Delete job posting?</h2>
        <p><strong>{deleteTarget?.title}</strong></p>
        <div className="fl-controls">
          <button className="fl-button quiet" autoFocus disabled={busy} onClick={() => dialog.current.close()}>Cancel</button>
          <button className="fl-button co-danger" disabled={busy} onClick={confirmDelete}>{busy ? 'Saving…' : 'Confirm'}</button>
        </div>
      </dialog>
    </div>
  );
}
