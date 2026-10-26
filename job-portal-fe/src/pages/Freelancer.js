import React, { useEffect, useRef, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { updateDetails } from '../redux/userSlice.js';
import api from '../utils/axiosInstance.js';
import FreelancerSkillFields from '../components/FreelancerSkillFields.js';
import { MAX_EXPERIENCE_YEARS } from '../components/ExperienceInput.js';
import { FreelancerIdentity, useFreelancerMotion } from '../components/FreelancerWorkspace.js';

export default function Freelancer() {
  const user = useSelector(state => state.user);
  const dispatch = useDispatch();
  const [profileState, setProfileState] = useState('loading');
  const [retry, setRetry] = useState(0);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [skill, setSkill] = useState('');
  const [experience, setExperience] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const addButton = useRef(null);
  const trigger = useRef(null);
  const root = useFreelancerMotion(profileState === 'ready');
  const skills = user.skillsList || [];

  useEffect(() => {
    const controller = new AbortController();
    setProfileState('loading');
    api.get('/users/profile', { signal: controller.signal })
      .then(({ data }) => {
        dispatch(updateDetails(data.userDetails));
        setProfileState('ready');
      })
      .catch(() => { if (!controller.signal.aborted) setProfileState('error'); });
    return () => controller.abort();
  }, [user.user_email, dispatch, retry]);

  useEffect(() => {
    if (editing !== null || removing !== null || saving || !trigger.current) return;
    const button = trigger.current;
    trigger.current = null;
    if (button.isConnected && !button.disabled) button.focus();
    else addButton.current?.focus();
  }, [editing, removing, saving]);

  function startEdit(index, button) {
    trigger.current = button;
    setEditing(index);
    setSkill(skills[index]?.skills || '');
    setExperience(String(skills[index]?.experience ?? ''));
    setRemoving(null);
    setError('');
    setSuccess('');
  }

  function closeEditor() {
    setEditing(null);
    setRemoving(null);
    setError('');
  }

  async function persist(updatedSkills, message) {
    if (saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.put('/users/update', {
        name: user.name, age: user.age, role: user.role, skillsList: updatedSkills
      });
      if (!data.success) throw new Error(data.message || 'Could not save your skills.');
      dispatch(updateDetails(data.userDetails));
      closeEditor();
      setSuccess(message);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not save your skills.');
    } finally {
      setSaving(false);
    }
  }

  function saveSkill(event) {
    event.preventDefault();
    const years = Number(experience);
    if (years > MAX_EXPERIENCE_YEARS) return;
    if (!skill.trim() || !experience.trim() || !Number.isFinite(years) || years < 0) {
      setError('Enter a skill and a valid number of years.');
      return;
    }
    const entry = { skills: skill.trim(), experience: years };
    const next = editing === 'new' ? [...skills, entry] : skills.map((item, i) => i === editing ? entry : item);
    persist(next, 'Data Saved Successfully !');
  }

  const editor = (
    <form className="fl-editor" onSubmit={saveSkill}>
      <fieldset disabled={saving}>
        <legend>{editing === 'new' ? 'Add a skill' : 'Edit skill'}</legend>
        <FreelancerSkillFields skill={skill} experience={experience} onSkillChange={setSkill} onExperienceChange={setExperience} focusSkill />
        <div className="fl-controls">
          <button className="fl-button" type="submit">{saving ? 'Saving…' : 'Save skill'}</button>
          <button className="fl-button quiet" type="button" onClick={closeEditor}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );

  return (
    <div className="fl-workspace" ref={root}>
      <FreelancerIdentity user={user}>
        <dl className="fl-stats"><div><dt>Skills on profile</dt><dd>{skills.length}</dd></div></dl>
      </FreelancerIdentity>
      <div className="fl-main fl-profile" data-enter>
        <header className="fl-header"><h1>Freelancer profile</h1></header>
        {profileState === 'loading' ? <p className="fl-empty" role="status">Loading profile…</p>
          : profileState === 'error' ? (
            <div className="fl-empty" role="alert">Could not load your profile. <button className="fl-link" onClick={() => setRetry(n => n + 1)}>Retry</button></div>
          ) : (
          <>
            <section className="fl-panel" aria-labelledby="skills-heading">
              <div className="fl-panel-heading">
                <h2 id="skills-heading">Skills &amp; experience</h2>
                <button ref={addButton} className="fl-button" disabled={editing !== null || removing !== null || saving} onClick={e => startEdit('new', e.currentTarget)}>Add skill</button>
              </div>
              {error && <p className="alert alert-error" role="alert">{error}</p>}
              {success && <p className="alert alert-success" role="status">{success}</p>}
              {editing === 'new' && editor}
              {!skills.length && editing === null && <p className="fl-muted">Add your first skill and the years you’ve spent using it.</p>}
              <ul className="fl-skills">
                {skills.map((entry, index) => (
                  <li key={index}>
                    {editing === index ? editor : (
                      <div className="fl-skill-row">
                        <div><h3>{entry.skills}</h3><p>{entry.experience} {Number(entry.experience) === 1 ? 'year' : 'years'} of experience</p></div>
                        {removing === index ? (
                          <div className="fl-controls" role="group" aria-label={`Confirm removal of ${entry.skills}`}>
                            <span>Remove this skill?</span>
                            <button className="fl-link danger" disabled={saving} onClick={() => persist(skills.filter((_, i) => i !== index), 'Skill removed.')}>{saving ? 'Removing…' : 'Yes, remove'}</button>
                            <button className="fl-link" disabled={saving} onClick={() => setRemoving(null)}>Cancel</button>
                          </div>
                        ) : (
                          <div className="fl-controls">
                            <button className="fl-link" aria-label={`Edit ${entry.skills}`} disabled={editing !== null || removing !== null || saving} onClick={e => startEdit(index, e.currentTarget)}>Edit</button>
                            <button className="fl-link danger" aria-label={`Remove ${entry.skills}`} disabled={editing !== null || removing !== null || saving} onClick={e => { trigger.current = e.currentTarget; setRemoving(index); setError(''); setSuccess(''); }}>Remove</button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
            <section className="fl-panel" aria-labelledby="personal-heading">
              <h2 id="personal-heading">Personal information</h2>
              <dl className="fl-job-meta"><div><dt>Email</dt><dd>{user.user_email}</dd></div><div><dt>Age</dt><dd>{user.age ?? 'Not specified'}</dd></div></dl>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
