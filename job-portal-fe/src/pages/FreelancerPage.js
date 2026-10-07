import React, { useEffect, useRef, useState } from 'react';
import { isCancel } from 'axios';
import api from '../utils/axiosInstance.js';
import { useSelector } from 'react-redux';
import '../design/style.css';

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

function JobSummary({ job }) {
	return (
		<div className="job-content job-summary">
			<h3 className="job-title"><span className="job-title-label">Job title</span>{job.title}</h3>
			<p><strong>Company name:</strong> {job.companyName}</p>
			<p><strong>Job location:</strong> {job.location}</p>
			<p className="job-description">{job.description}</p>
		</div>
	);
}

export default function FreelancerPage() {
	const user = useSelector(state => state.user);
	const [jobs, setJobs] = useState([]);
	const [pagination, setPagination] = useState({
		currentPage: 1,
		totalPages: 1,
		totalJobs: 0,
		limit: 10,
	});
	const [applyingJobIds, setApplyingJobIds] = useState([]);
	const [applications, setApplications] = useState([]);
	const [applicationsState, setApplicationsState] = useState('loading');
	const [refreshCount, setRefreshCount] = useState(0);
	const [showAppliedOverlay, setShowAppliedOverlay] = useState(false);
	const withdrawDialog = useRef(null);
	const [selectedJob, setSelectedJob] = useState(null);
	const [withdrawing, setWithdrawing] = useState(false);
	const [successMessage, setSuccessMessage] = useState('');
	const [errorMessage, setErrorMessage] = useState('');

	const email = user.user_email;
	const { currentPage, limit } = pagination;

	useEffect(() => {
		const controller = new AbortController();
		api.get(`/jobs`, { params: { page: currentPage, limit }, signal: controller.signal })
			.then(({ data }) => {
				setJobs(data.jobs);
				setPagination(prev => ({ ...prev, totalPages: data.totalPages, totalJobs: data.totalJobs }));
			})
			.catch(err => {
				if (!isCancel(err)) setErrorMessage('Could not load job listings.');
			});
		return () => controller.abort();
	}, [currentPage, limit]);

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
			setPagination(prev => ({ ...prev, currentPage: newPage }));
		}
	};

	const applicationsError = (
		<div className="alert alert-error" role="alert">
			Could not load your applications. <button className="button secondary" onClick={refreshApplications}>Retry</button>
		</div>
	);

	const applicationActions = application => (
		<div className="application-actions">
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

	const feedback = (
		<>
			{errorMessage && <div className="alert alert-error" role="alert">{errorMessage}</div>}
			{successMessage && <div className="alert alert-success" role="status">{successMessage}</div>}
		</>
	);

	return (
		<div className="page-layout freelancer-dashboard">
			{applicationsState === 'error' && !showAppliedOverlay && applicationsError}
			{!showAppliedOverlay && feedback}

			<div className="job-container">
				<div className="card">
					<div className="card-header opportunities-header">
						<h1 className="card-title">Available Opportunities</h1>
						<span className="job-count">{pagination.totalJobs} total jobs</span>
						<button className="profile-button" onClick={() => { setShowAppliedOverlay(true); refreshApplications(); }}>
							Applied Jobs
						</button>
					</div>
					<div className="card-content">
						{jobs.length === 0 && pagination.currentPage === 1 ? (
							<div className="empty-state">
								<p className="no-jobs">No opportunities available at the moment.</p>
								<p className="muted">Check back later for new job postings!</p>
							</div>
						) : jobs.length === 0 && pagination.currentPage > 1 ? (
							<div className="empty-state">
								<p className="no-jobs">No jobs found on this page.</p>
							</div>
						) : (
							<div className="job-grid">
								{jobs.map(job => {
									const application = applicationsByJob.get(job.id);
									return (
										<div key={job.id} className="job-card-item">
											<JobSummary job={job} />
											<div className="job-actions">
												{application ? applicationActions(application) : (
													<button
														onClick={() => handleApply(job)}
														className="button primary"
														disabled={applicationsState !== 'ready' || applyingJobIds.includes(job.id)}
													>
														{applyingJobIds.includes(job.id) ? 'Applying...' : 'Apply Now'}
													</button>
												)}
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>
				</div>

				{pagination.totalPages > 1 && (
					<div className="pagination-controls">
						<button
							onClick={() => handlePageChange(pagination.currentPage - 1)}
							disabled={pagination.currentPage === 1}
							className="pagination-button"
						>
							Previous
						</button>
						<span>Page {pagination.currentPage} of {pagination.totalPages}</span>
						<button
							onClick={() => handlePageChange(pagination.currentPage + 1)}
							disabled={pagination.currentPage === pagination.totalPages}
							className="pagination-button"
						>
							Next
						</button>
					</div>
				)}
			</div>

			{showAppliedOverlay && (
				<div className="overlay">
					<div className="overlay-content">
						<button className="close-overlay" aria-label="Close applied jobs" onClick={() => setShowAppliedOverlay(false)}>×</button>
						<h2 className="card-title">Your Applied Jobs</h2>
						{feedback}
						{applicationsState === 'loading' ? (
							<p role="status">Loading applications…</p>
						) : applicationsState === 'error' ? applicationsError : applications.length === 0 ? (
							<div className="empty-state">
								<p>You haven't applied to any jobs yet.</p>
								<p className="muted">Start exploring opportunities above!</p>
							</div>
						) : (
							<div className="job-grid">
								{applications.map(app => (
									<div key={app.job_id} className="job-card-item">
										<JobSummary job={app} />
										{applicationActions(app)}
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			)}

			<dialog
				ref={withdrawDialog}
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
