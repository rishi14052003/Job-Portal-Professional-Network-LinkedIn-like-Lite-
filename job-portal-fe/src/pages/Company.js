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

  const [companyName, setCompanyName] = useState(user.companyName || user.companies?.[0]?.companyName || '')
  const [location, setLocation] = useState(user.location || user.companies?.[0]?.location || '')
  const [editing, setEditing] = useState(false)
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
        setCompanyName(details.companyName || details.companies?.[0]?.companyName || '')
        setLocation(details.location || details.companies?.[0]?.location || '')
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
    setEditing(true)
    setError('')
    setSuccess('')
  }

  const handleCancel = () => {
    setEditing(false)
    setCompanyName(user.companyName || user.companies?.[0]?.companyName || '')
    setLocation(user.location || user.companies?.[0]?.location || '')
    setError('')
    setSuccess('')
  }

  const handleSave = async () => {
    if (!companyName.trim() || !location.trim()) {
      setError('Company name and location are required')
      return
    }

    try {
      const updatedCompanies = [{ companyName: companyName.trim(), location: location.trim() }]

      const res = await axiosInstance.put(
        '/users/update',
        {
          name: user.name,
          age: user.age,
          role: user.role,
          companies: updatedCompanies,
          companyName: companyName.trim(),
          location: location.trim(),
        }
      )

      if (res.data.success) {
        dispatch(updateDetails(res.data.userDetails))

        setSuccess('Company details updated successfully!')
        setEditing(false)
      } else {
        setError(res.data.message || 'Failed to update company details')
      }
    } catch (err) {
      console.error('Error updating company details:', err)
      setError('Failed to update company details')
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
              <button className="btn-save" onClick={handleSave}>
                <Save size={16} />
                Save
              </button>
              <button className="btn-cancel" onClick={handleCancel}>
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

            <div className="info-grid">
              <div className="info-item">
                <label className="info-label">
                  <Building size={18} />
                  Company Name
                </label>
                {editing ? (
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="info-input"
                    placeholder="Enter company name"
                  />
                ) : (
                  <p className="info-value">
                    {user.companyName || user.companies?.[0]?.companyName || 'Not specified'}
                  </p>
                )}
              </div>

              <div className="info-item">
                <label className="info-label">
                  <MapPin size={18} />
                  Location
                </label>
                {editing ? (
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="info-input"
                    placeholder="Enter location"
                  />
                ) : (
                  <p className="info-value">
                    {user.location || user.companies?.[0]?.location || 'Not specified'}
                  </p>
                )}
              </div>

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
