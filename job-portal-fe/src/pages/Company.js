import React, { useState, useEffect } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { logout, updateDetails } from '../redux/userSlice.js'
import { Building, MapPin, Edit2, Save, X, Briefcase, Users, LogOut } from 'lucide-react'
import axiosInstance from '../utils/axiosInstance.js'
import '../design/style.css'

export default function Company() {
  const user = useSelector((state) => state.user)
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const companies = user.companies?.length ? user.companies : [
    { companyName: user.companyName || '', location: user.location || '' }
  ]
  const [draftCompanies, setDraftCompanies] = useState(null)
  const editing = draftCompanies !== null
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    axiosInstance.get('/users/profile', { signal: controller.signal })
      .then(({ data }) => {
        const details = data.userDetails
        dispatch(updateDetails(details))
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Failed to load your profile.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [user.user_email, dispatch])

  const handleEdit = () => {
    setDraftCompanies(companies)
    setError('')
    setSuccess('')
  }

  const handleCancel = () => {
    setDraftCompanies(null)
    setError('')
    setSuccess('')
  }

  const changeCompany = (index, field, value) => {
    setDraftCompanies(entries => entries.map((entry, i) =>
      i === index ? { ...entry, [field]: value } : entry
    ))
  }

  const handleSave = async () => {
    if (saving) return
    const updatedCompanies = draftCompanies.map(entry => ({
      companyName: entry.companyName.trim(),
      location: entry.location.trim()
    }))
    if (updatedCompanies.some(entry => !entry.companyName || !entry.location)) {
      setError('Enter a company name and location for each entry.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const res = await axiosInstance.put(
        '/users/update',
        {
          name: user.name,
          age: user.age,
          role: user.role,
          companies: updatedCompanies,
          companyName: updatedCompanies[0].companyName,
          location: updatedCompanies[0].location,
        }
      )

      if (res.data.success) {
        dispatch(updateDetails(res.data.userDetails))

        setSuccess('Data Saved Successfully !')
        setDraftCompanies(null)
      } else {
        setError(res.data.message || 'Failed to update company details')
      }
    } catch (err) {
      console.error('Error updating company details:', err)
      setError('Failed to update company details')
    } finally {
      setSaving(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    dispatch(logout())
    navigate('/signin')
  }

  if (loading) {
    return (
      <div className="profile-loading">
        <div className="loading-spinner"></div>
        <p>Loading company profile...</p>
      </div>
    )
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <div className="profile-avatar">
          <Building size={48} />
        </div>
        <div className="profile-info">
          <h1 className="profile-name">{user.name || 'Company User'}</h1>
          <p className="profile-role">Company Account</p>
          <div className="profile-stats">
            <div className="stat-item">
              <Briefcase size={20} />
              <span>Active Jobs</span>
            </div>
            <div className="stat-item">
              <Users size={20} />
              <span>Network</span>
            </div>
          </div>
        </div>
        <div className="profile-actions">
          {!editing ? (
            <button className="btn-edit" onClick={handleEdit}>
              <Edit2 size={16} />
              Edit Profile
            </button>
          ) : (
            <div className="edit-actions">
              <button className="btn-save" onClick={handleSave} disabled={saving}>
                <Save size={16} />
                Save
              </button>
              <button className="btn-cancel" onClick={handleCancel} disabled={saving}>
                <X size={16} />
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="profile-content">
        <div className="profile-card">
          <div className="card-header">
            <h2>Company Information</h2>
          </div>
          <div className="card-body">
            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {(draftCompanies ?? companies).map((entry, index) => (
              <div key={index} className="info-grid" role="group" aria-label={`Company ${index + 1}`}>
                <div className="info-item">
                  <label className="info-label" htmlFor={`company-name-${index}`}>
                    <Building size={18} />
                    Company Name
                  </label>
                  {editing ? (
                    <input
                      id={`company-name-${index}`}
                      value={entry.companyName}
                      onChange={e => changeCompany(index, 'companyName', e.target.value)}
                      className="info-input"
                      placeholder="Enter company name"
                      disabled={saving}
                    />
                  ) : <p className="info-value">{entry.companyName || 'Not specified'}</p>}
                </div>
                <div className="info-item">
                  <label className="info-label" htmlFor={`company-location-${index}`}>
                    <MapPin size={18} />
                    Location
                  </label>
                  {editing ? (
                    <input
                      id={`company-location-${index}`}
                      value={entry.location}
                      onChange={e => changeCompany(index, 'location', e.target.value)}
                      className="info-input"
                      placeholder="Enter location"
                      disabled={saving}
                    />
                  ) : <p className="info-value">{entry.location || 'Not specified'}</p>}
                </div>
              </div>
            ))}
            {editing && (
              <button
                type="button"
                className="btn-edit"
                disabled={saving}
                onClick={() => setDraftCompanies(entries => [...entries, { companyName: '', location: '' }])}
              >
                Add Company
              </button>
            )}

            <div className="info-grid">
              <div className="info-item">
                <label className="info-label">Email</label>
                <p className="info-value">{user.user_email}</p>
              </div>

              <div className="info-item">
                <label className="info-label">Age</label>
                <p className="info-value">{user.age || 'Not specified'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button className="logout-btn" onClick={handleLogout}>
        <LogOut size={16} />
        Sign Out
      </button>
    </div>
  )
} 
