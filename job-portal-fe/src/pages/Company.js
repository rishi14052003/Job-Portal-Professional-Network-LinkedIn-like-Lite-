import React, { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updateDetails } from '../redux/userSlice.js';
import api from '../utils/axiosInstance.js';
import CompanyFields from '../components/CompanyFields.js';
import { WorkspaceIdentity, useWorkspaceMotion } from '../components/Workspace.js';
import '../design/company.css';

const blankCompany = { companyName: '', location: '' };

export default function Company() {
  const user = useSelector(state => state.user);
  const dispatch = useDispatch();
  const companies = user.companies?.length ? user.companies :
    user.companyName || user.location ? [{ companyName: user.companyName || '', location: user.location || '' }] : [];
  const [draft, setDraft] = useState(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [profileState, setProfileState] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const editButton = useRef(null);
  const root = useWorkspaceMotion(profileState === 'ready');

  useEffect(() => {
    const controller = new AbortController();
    setProfileState('loading');
    api.get('/users/profile', { signal: controller.signal })
      .then(({ data }) => { dispatch(updateDetails(data.userDetails)); setProfileState('ready'); })
      .catch(() => { if (!controller.signal.aborted) setProfileState('error'); });
    return () => controller.abort();
  }, [user.user_email, dispatch, retry]);

  function edit(index = 0) {
    setFocusIndex(index);
    setDraft(companies.length ? companies : [blankCompany]);
    setError('');
    setSuccess('');
  }

  function change(index, key, value) {
    setDraft(previous => previous.map((row, i) => i === index ? { ...row, [key]: value } : row));
  }

  function addCompany() {
    const entries = draft ?? companies;
    setFocusIndex(entries.length);
    setDraft([...entries, blankCompany]);
    setError('');
    setSuccess('');
  }

  function finish() {
    setDraft(null);
    setError('');
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const entries = draft.map(({ companyName, location }) => ({ companyName: companyName.trim(), location: location.trim() }));
    const invalidIndex = entries.findIndex(row => !row.companyName || !row.location);
    if (invalidIndex !== -1) {
      setError(`Enter a company name and location for entry ${invalidIndex + 1}.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put('/users/update', {
        name: user.name, age: user.age, role: user.role,
        companies: entries, companyName: entries[0].companyName, location: entries[0].location
      });
      if (!data.success) throw new Error(data.message);
      dispatch(updateDetails(data.userDetails));
      finish();
      setSuccess('Data Saved Successfully !');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not save company details.');
    } finally { setSaving(false); }
  }

  return (
    <div ref={root} className="fl-workspace co-workspace">
      <WorkspaceIdentity user={user}>
        <dl className="fl-stats"><div><dt>Company experience</dt><dd>{companies.length}</dd></div></dl>
      </WorkspaceIdentity>
      <div className="fl-main fl-profile" data-enter>
        <header className="co-header"><h1>Company profile</h1></header>
        {profileState === 'loading' ? <p className="fl-empty" role="status">Loading company profile…</p>
          : profileState === 'error' ? <p className="fl-empty" role="alert">Could not load your profile. <button className="fl-link" onClick={() => setRetry(n => n + 1)}>Retry</button></p>
          : <>
            <section className="fl-panel co-companies" aria-labelledby="companies-title">
              <div className="fl-panel-heading">
                <h2 id="companies-title">Company experience</h2>
                {!draft && <button ref={editButton} className="fl-button quiet" onClick={() => edit()}>Edit profile</button>}
              </div>
              <p className="fl-muted">Your first company appears on your job postings.</p>
              {error && <p className="alert alert-error" role="alert">{error}</p>}
              {success && <p className="alert alert-success" role="status">{success}</p>}
              {draft ? (
                <form onSubmit={save}>
                  <fieldset className="co-edit-list" disabled={saving}>
                    {draft.map((row, index) => (
                      <fieldset key={index} className="co-entry">
                        <legend>{index === 0 ? 'Primary company' : `Company ${index + 1}`}</legend>
                        <CompanyFields name={row.companyName} location={row.location} focusName={index === focusIndex}
                          onNameChange={value => change(index, 'companyName', value)} onLocationChange={value => change(index, 'location', value)} />
                      </fieldset>
                    ))}
                    <button type="button" className="fl-link" onClick={addCompany}>Add company</button>
                    <div className="fl-controls">
                      <button className="fl-button">{saving ? 'Saving…' : 'Save changes'}</button>
                      <button className="fl-button quiet" type="button" onClick={finish}>Cancel</button>
                    </div>
                  </fieldset>
                </form>
              ) : (
                <>
                  <ol className="fl-skills">
                    {companies.map((row, index) => (
                      <li key={index} className="fl-skill-row">
                        <div>{index === 0 && <span className="fl-label">Primary company</span>}
                          <h3>{row.companyName || 'Name not specified'}</h3><p>{row.location || 'Location not specified'}</p>
                        </div>
                        <button className="fl-link" aria-label={`Edit ${row.companyName}`} onClick={() => edit(index)}>Edit</button>
                      </li>
                    ))}
                  </ol>
                  <button className="fl-button quiet" onClick={addCompany}>Add company</button>
                </>
              )}
            </section>
            <section className="fl-panel" aria-labelledby="contact-title">
              <h2 id="contact-title">Account details</h2>
              <dl className="fl-job-meta">
                <div><dt>Name</dt><dd>{user.name}</dd></div><div><dt>Email</dt><dd>{user.user_email}</dd></div>
                <div><dt>Age</dt><dd>{user.age ?? 'Not specified'}</dd></div>
              </dl>
            </section>
          </>}
      </div>
    </div>
  );
}
