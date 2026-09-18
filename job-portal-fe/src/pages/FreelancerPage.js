import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { User, Briefcase } from 'lucide-react';
import '../design/style.css';

const BASE_URL = import.meta.env.VITE_APP_BASE_URL;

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

export default function FreelancerPage() {
	const navigate = useNavigate();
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
	const [withdrawConfirm, setWithdrawConfirm] = useState(null);
	const [errorMessage, setErrorMessage] = useState('');

	const email = user.user_email;
	const { currentPage, limit } = pagination;

	useEffect(() => {
		const controller = new AbortController();
		axios.get(`${BASE_URL}/api/jobs`, { params: { page: currentPage, limit }, signal: controller.signal })
			.then(({ data }) => {
				setJobs(data.jobs);
				setPagination(prev => ({ ...prev, totalPages: data.totalPages, totalJobs: data.totalJobs }));
			})
			.catch(err => {
				if (!axios.isCancel(err)) setErrorMessage('Could not load job listings.');
			});
		return () => controller.abort();
	}, [currentPage, limit]);

	useEffect(() => {
		if (!email) return;
		const controller = new AbortController();
		setApplicationsState('loading');
		axios.get(`${BASE_URL}/api/jobs/freelancer/${encodeURIComponent(email)}/applications`, { signal: controller.signal })
			.then(({ data }) => {
				setApplications(data.applications);
				setApplicationsState('ready');
			})
			.catch(err => {
				if (!axios.isCancel(err)) setApplicationsState('error');
			});
		return () => controller.abort();
	}, [email, refreshCount]);

	const refreshApplications = () => setRefreshCount(count => count + 1);
	const applicationsByJob = new Map(applications.map(app => [app.job_id, app]));
	const handleProfileClick = () => navigate('/freelancer');

	const handleApply = async job => {
		if (!email || applicationsByJob.has(job.id) || applyingJobIds.includes(job.id)) return;
		setApplyingJobIds(prev => [...prev, job.id]);
		setErrorMessage('');
		try {
			await axios.post(`${BASE_URL}/api/jobs/apply`, { user_email: email, job_id: job.id });
			setApplications(prev => [{ ...job, job_id: job.id, status: 'pending' }, ...prev.filter(app => app.job_id !== job.id)]);
		} catch (err) {
			setErrorMessage(err.response?.data?.message || 'Could not submit your application. Please try again.');
		} finally {
			setApplyingJobIds(prev => prev.filter(id => id !== job.id));
			refreshApplications();
		}
	};

	const handleWithdraw = async jobId => {
		setErrorMessage('');
		try {
			await axios.delete(`${BASE_URL}/api/jobs/withdraw`, { data: { user_email: email, job_id: jobId } });
			setApplications(prev => prev.filter(app => app.job_id !== jobId));
		} catch (err) {
			setErrorMessage(err.response?.data?.message || 'Could not withdraw your application. Please try again.');
		} finally {
			setWithdrawConfirm(null);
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

	return (
		<div className="page-layout">
			<div className="freelancer-header">
				<div className="header-content">
					<div className="welcome-section">
						<h1 className="welcome-text">Welcome back, {user.name || 'Freelancer'}!</h1>
						<p className="page-subtitle">Discover exciting opportunities and grow your career</p>
					</div>
					<div className="header-controls">
						<button className="profile-button" onClick={handleProfileClick}>
							<User size={16} />
							Profile
						</button>
						<button className="profile-button" onClick={() => { setShowAppliedOverlay(true); refreshApplications(); }}>
							<Briefcase size={16} />
							Applied Jobs
						</button>
					</div>
				</div>
			</div>

			{applicationsState === 'error' && !showAppliedOverlay && applicationsError}
			{errorMessage && <div className="alert alert-error">{errorMessage}</div>}

			<div className="job-container">
				<div className="card">
					<div className="card-header">
						<h2 className="card-title">Available Opportunities</h2>
						<span className="job-count">{pagination.totalJobs} total jobs</span>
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
									const applicationStatus = application?.status;
									return (
										<div key={job.id} className="job-card-item">
											<div className="job-content">
												<h3 className="job-title">{job.title}</h3>
												<p className="job-location">📍 {job.location}</p>
												<p className="job-company">🏢 {job.companyName}</p>
												<p className="job-description">{job.description}</p>
											</div>
											<div className="job-actions">
												{application ? (
													<>
														{applicationStatus === 'pending' && (
															<button 
																className="button danger" 
																onClick={() => setWithdrawConfirm(job.id)}
															>
																Withdraw Application
															</button>
														)}
														<button className={`status-button status-${applicationStatus}`} disabled>
															Application {statusLabel(applicationStatus)}
														</button>
													</>
												) : (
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
						<button className="close-overlay" onClick={() => setShowAppliedOverlay(false)}>×</button>
						<h2 className="card-title">Your Applied Jobs</h2>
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
										<div className="job-content">
											<h3 className="job-title">{app.title}</h3>
											<p className="job-location">📍 {app.location}</p>
											<p className="job-company">🏢 {app.companyName}</p>
											<p className="job-description">{app.description}</p>
											<div className="application-status">
												Status: <span className={`status-badge status-${app.status}`}>{statusLabel(app.status)}</span>
											</div>
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			)}

			{withdrawConfirm && (
				<div className="overlay">
					<div className="overlay-content">
						<h3 className="card-title">Confirm Withdrawal</h3>
						<p>Are you sure you want to withdraw your application for this position?</p>
						<div className="button-row">
							<button className="button danger" onClick={() => handleWithdraw(withdrawConfirm)}>
								Yes, Withdraw
							</button>
							<button className="button secondary" onClick={() => setWithdrawConfirm(null)}>
								Cancel
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
