import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { isCancel } from 'axios';
import PostedAge from '../components/PostedAge.js';
import api from '../utils/axiosInstance.js';
import { useSelector } from 'react-redux';
import { useSelectedJob } from '../components/useSelectedJob.js';
import { WorkspaceIdentity, useWorkspaceMotion } from '../components/Workspace.js';

const statusLabels = {
	pending: 'Pending',
	reviewing: 'Under review',
	accepted: 'Accepted',
	accept: 'Accepted',
	rejected: 'Rejected',
	reject: 'Rejected',
	withdrawn: 'Withdrawn',
};

function statusLabel(status) {
	return statusLabels[status] || 'Status unavailable';
}

function JobSummary({ job, compact }) {
	return (
		<div className="fl-summary">
			<div className="fl-job-kicker"><span className="fl-label">Job title</span><PostedAge postedAt={job.postedAt} /></div>
			<h3>{job.title}</h3>
			<dl className="fl-job-meta">
				<div><dt>Company name</dt><dd>{job.companyName}</dd></div>
				<div><dt>Job location</dt><dd>{job.location}{job.remote_work ? ' Â· Remote available' : ''}</dd></div>
        {job.job_type && <div><dt>Job type</dt><dd>{job.job_type}</dd></div>}
        {job.experience_level && <div><dt>Experience</dt><dd>{job.experience_level}</dd></div>}
        {job.salary_range && <div><dt>Salary</dt><dd>{job.salary_range}</dd></div>}
			</dl>
			{compact ? (
				<details className="fl-description-toggle">
					<summary>Job description</summary>
					<p className="fl-description">{job.description}</p>
				</details>
			) : <p className="fl-description">{job.description}</p>}
		</div>
	);
}

export default function FreelancerPage({ selectedJobId }) {
	const user = useSelector(state => state.user);
	const [jobs, setJobs] = useState([]);
	const [requestedPage, setRequestedPage] = useState(selectedJobId ? null : 1);
	const [pagination, setPagination] = useState({
		currentPage: 1,
		totalPages: 1,
		limit: 10,
	});
	const [applyingJobIds, setApplyingJobIds] = useState([]);
	const [applications, setApplications] = useState([]);
	const [applicationsState, setApplicationsState] = useState('loading');
	const [refreshCount, setRefreshCount] = useState(0);
	const [view, setView] = useState('available');
	const [compact, setCompact] = useState(false);
	const [statusFilter, setStatusFilter] = useState('All statuses');
	const [jobsState, setJobsState] = useState('loading');
	const [jobsRetry, setJobsRetry] = useState(0);
	const root = useWorkspaceMotion();
	const jobRef = useSelectedJob();
	const applied = view === 'applied';
	const withdrawDialog = useRef(null);
	const [selectedJob, setSelectedJob] = useState(null);
	const [withdrawing, setWithdrawing] = useState(false);
	const [successMessage, setSuccessMessage] = useState('');
	const [errorMessage, setErrorMessage] = useState('');

	const email = user.user_email;
	const { currentPage, limit } = pagination;

	useEffect(() => {
		const controller = new AbortController();
		setJobsState('loading');
		const params = requestedPage === null ? { jobId: selectedJobId, limit } : { page: requestedPage, limit };
		api.get('/jobs', { params, signal: controller.signal })
			.then(({ data }) => {
				setJobs(data.jobs);
				setJobsState('ready');
				setPagination(prev => ({ ...prev, currentPage: data.currentPage, totalPages: data.totalPages }));
			})
			.catch(err => {
				if (!isCancel(err)) setJobsState('error');
			});
		return () => controller.abort();
	}, [requestedPage, selectedJobId, limit, jobsRetry]);

	useEffect(() => {
		if (!email) return;
		const controller = new AbortController();
		setApplicationsState('loading');
		api.get('/jobs/applications/me', { signal: controller.signal })
			.then(({ data }) => {
				setApplications(data.applications);
				setApplicationsState('ready');
			})
			.catch(err => {
				if (!isCancel(err)) setApplicationsState('error');
			});
		return () => controller.abort();
	}, [email, refreshCount]);

	const refreshApplications = () => setRefreshCount(count => count + 1);
	const applicationsByJob = new Map(applications.map(app => [app.job_id, app]));

	const handleApply = async job => {
		if (!email || applicationsByJob.has(job.id) || applyingJobIds.includes(job.id)) return;
		setApplyingJobIds(prev => [...prev, job.id]);
		setSuccessMessage('');
		setErrorMessage('');
		try {
			await api.post(`/jobs/apply`, { job_id: job.id });
			setApplications(prev => [{ ...job, job_id: job.id, status: 'pending' }, ...prev.filter(app => app.job_id !== job.id)]);
		} catch (err) {
			setErrorMessage(err.response?.data?.message || 'Could not submit your application. Please try again.');
		} finally {
			setApplyingJobIds(prev => prev.filter(id => id !== job.id));
			refreshApplications();
		}
	};

	const openWithdrawal = job => {
		setSelectedJob(job);
		setErrorMessage('');
		setSuccessMessage('');
		withdrawDialog.current.showModal();
	};

	const handleWithdraw = async () => {
		if (!selectedJob || withdrawing) return;
		const jobId = selectedJob.job_id;
		setWithdrawing(true);
		setErrorMessage('');
		try {
			await api.delete(`/jobs/withdraw`, { data: { job_id: jobId } });
			setApplications(prev => prev.filter(app => app.job_id !== jobId));
			setSuccessMessage(`Application withdrawn for ${selectedJob.title}.`);
		} catch (err) {
			setErrorMessage(err.response?.data?.message || 'Could not withdraw your application. Please try again.');
		} finally {
			setWithdrawing(false);
			withdrawDialog.current?.close();
			refreshApplications();
		}
	};

	const handlePageChange = newPage => {
		if (newPage >= 1 && newPage <= pagination.totalPages) {
			setRequestedPage(newPage);
		}
	};

	const applicationsError = (
		<div className="alert alert-error" role="alert">
			Could not load your applications. <button className="button secondary" onClick={refreshApplications}>Retry</button>
		</div>
	);

	const applicationActions = application => (
		<div className="fl-applied-actions">
			{application.applicationId && <Link to={'/messages?application=' + application.applicationId}>Message employer</Link>}
      <span className={`status-badge status-${application.status}`}>
				Application {statusLabel(application.status)}
			</span>
			{application.status === 'pending' && (
				<button type="button" className="button danger withdraw-action" onClick={() => openWithdrawal(application)}>
					Withdraw Application
				</button>
			)}
		</div>
	);

	const visibleJobs = applied
		? applications.filter(app => statusFilter === 'All statuses' || statusLabel(app.status) === statusFilter)
		: jobs;
	const listState = applied ? applicationsState : jobsState;
	const selectView = next => {
		setView(next);
		setErrorMessage('');
		setSuccessMessage('');
		if (next === 'applied') refreshApplications();
	};

	const feedback = (
		<>
			{errorMessage && <div className="alert alert-error" role="alert">{errorMessage}</div>}
			{successMessage && <div className="alert alert-success" role="status">{successMessage}</div>}
		</>
	);

	return (
		<div ref={root} className="fl-workspace freelancer-dashboard">
			<WorkspaceIdentity user={user}>
				<dl className="fl-stats">
					<div><dt>Skills on profile</dt><dd>{user.skillsList?.length || 0}</dd></div>
					<div><dt>Applications</dt><dd>{applicationsState === 'ready' ? applications.length : '-'}</dd></div>
				</dl>
			</WorkspaceIdentity>
			<section className="fl-main" aria-labelledby="jobs-heading" data-enter>
				<header className="fl-header">
					<h1 id="jobs-heading">Freelance jobs</h1><Link to="/saved">Saved jobs</Link>
					<div className="fl-switcher" role="group" aria-label="Job lists">
						<button aria-pressed={!applied} onClick={() => selectView('available')}>Available Opportunities</button>
						<button aria-pressed={applied} onClick={() => selectView('applied')}>Applied Jobs</button>
					</div>
				</header>
				<div className="fl-toolbar">
					<h2>{applied ? 'Your applications' : 'Available opportunities'}</h2>
					<div className="fl-controls">
						{applied && (
							<select aria-label="Filter applications by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
								{['All statuses', ...new Set(Object.values(statusLabels))].map(status => <option key={status}>{status}</option>)}
							</select>
						)}
						<div className="feed-options" role="group" aria-label="Job card layout">
							<button type="button" aria-pressed={!compact} onClick={() => setCompact(false)}>Detailed</button>
							<button type="button" aria-pressed={compact} onClick={() => setCompact(true)}>Compact</button>
						</div>
					</div>
				</div>
				{feedback}
				{!applied && requestedPage === null && jobsState === 'ready' && !jobs.some(job => String(job.id) === selectedJobId) &&
					<p className="fl-empty" role="status">This posting is no longer available.</p>}
				{!applied && applicationsState === 'error' && applicationsError}
				{listState === 'loading' ? <p className="fl-empty" role="status">Loading {applied ? 'applications' : 'opportunities'}…</p>
					: listState === 'error' ? (applied ? applicationsError : (
						<div className="fl-empty" role="alert">Could not load opportunities. <button className="fl-link" onClick={() => setJobsRetry(n => n + 1)}>Retry</button></div>
					)) : visibleJobs.length === 0 ? (
						<p className="fl-empty">{applied ? (applications.length ? 'No applications match this status.' : "You haven't applied to any jobs yet.") : 'No opportunities available on this page.'}</p>
					) : (
						<div className="fl-feed" key={view + currentPage}>
							{visibleJobs.map(job => {
								const id = applied ? job.job_id : job.id;
								const application = applied ? job : applicationsByJob.get(id);
								return (
									<article className={compact ? "fl-job fl-job-compact" : "fl-job"} key={id} tabIndex={-1} ref={!applied && String(id) === selectedJobId ? jobRef : null} aria-label={job.title}>
										<JobSummary job={job} compact={compact} />
                    {!applied && <button className="fl-link" onClick={async () => {
                      try { await api.post('/jobs/' + id + '/save'); setErrorMessage(''); setSuccessMessage('Saved ' + job.title + '.'); }
                      catch { setErrorMessage('Could not save this job.'); }
                    }}>Save job</button>}
										<div className="fl-job-footer">
											{application ? applicationActions(application) : (
												<button className="fl-button" onClick={() => handleApply(job)} disabled={applicationsState !== 'ready' || applyingJobIds.includes(id)}>
													{applyingJobIds.includes(id) ? 'Applying…' : 'Apply Now'}
												</button>
											)}
										</div>
									</article>
								);
							})}
						</div>
					)}
				{!applied && pagination.totalPages > 1 && (
					<nav className="fl-pager" aria-label="Job pages">
						<button className="fl-button quiet" disabled={currentPage === 1} onClick={() => handlePageChange(currentPage - 1)}>Previous</button>
						<span>Page {currentPage} of {pagination.totalPages}</span>
						<button className="fl-button quiet" disabled={currentPage === pagination.totalPages} onClick={() => handlePageChange(currentPage + 1)}>Next</button>
					</nav>
				)}
			</section>
			<dialog
				ref={withdrawDialog}
				data-lenis-prevent
				className="withdraw-dialog"
				aria-labelledby="withdraw-title"
				aria-describedby="withdraw-description"
				onCancel={event => { if (withdrawing) event.preventDefault(); }}
			>
				<h2 id="withdraw-title" className="card-title">Withdraw application?</h2>
				<p id="withdraw-description">Withdraw your application for <strong>{selectedJob?.title}</strong>?</p>
				<div className="button-row">
					<button type="button" className="button secondary" autoFocus disabled={withdrawing} onClick={() => withdrawDialog.current.close()}>
						Cancel
					</button>
					<button type="button" className="button danger withdraw-action" disabled={withdrawing} onClick={handleWithdraw}>
						{withdrawing ? 'Withdrawing…' : 'Yes, Withdraw'}
					</button>
				</div>
			</dialog>
		</div>
	);
}
