import React, { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import api from '../utils/axiosInstance.js'
import { useResource, useAction, stageImage } from '../utils/network.js'
import Feed from './SocialFeed.jsx'

const forms = {
  experience: [
    ['company_name', 'Company', 'text', true],
    ['role', 'Role', 'text', true],
    ['start_date', 'Start date', 'date', true],
    ['end_date', 'End date', 'date'],
    ['description', 'Description', 'textarea']
  ],
  education: [
    ['institution', 'Institution', 'text', true],
    ['degree', 'Degree', 'text'],
    ['field_of_study', 'Field of study', 'text'],
    ['start_year', 'Start year', 'number'],
    ['end_year', 'End year', 'number']
  ]
}
function History({ kind, rows, owner, reload }) {
  const [draft, setDraft] = useState(null)
  const { busy, error, run } = useAction()
  function save(e) {
    e.preventDefault()
    run(async () => {
      if (draft.id) await api.put('/users/' + kind + '/' + draft.id, draft)
      else await api.post('/users/' + kind, draft)
      setDraft(null)
      reload()
    })
  }
  return (
    <section>
      <h2>{kind === 'education' ? 'Education' : 'Work experience'}</h2>
      {rows.map((row) => (
        <article key={row.id}>
          <strong>{row.role || row.institution}</strong>
          <p>{[row.company_name, row.degree, row.field_of_study].filter(Boolean).join(' · ')}</p>
          <p>
            {row.start_date || row.start_year} {row.start_date || row.start_year ? '-' : ''}{' '}
            {row.end_date || row.end_year || (kind === 'experience' ? 'Present' : '')}
          </p>
          {row.description && <p>{row.description}</p>}
          {owner && (
            <div>
              <button onClick={() => setDraft({ ...row })}>Edit</button>{' '}
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api.delete('/users/' + kind + '/' + row.id)
                    setDraft(null)
                    reload()
                  })
                }
              >
                Remove
              </button>
            </div>
          )}
        </article>
      ))}
      {owner && !draft && <button onClick={() => setDraft({})}>Add {kind}</button>}
      {draft && (
        <form onSubmit={save}>
          {forms[kind].map(([key, label, type, required]) => {
            const props = {
              required,
              value: draft[key] ?? '',
              onChange: (e) => setDraft({ ...draft, [key]: e.target.value })
            }
            return (
              <label key={key}>
                {label}
                {type === 'textarea' ? <textarea {...props} /> : <input type={type} {...props} />}
              </label>
            )
          })}
          <button disabled={busy}>Save</button>{' '}
          <button type="button" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
function ProfileIntro({ profile, reload }) {
  const [editing, setEditing] = useState(false)
  const { busy, error, run } = useAction()
  return (
    <>
      <header>
        {profile.profilePhotoUrl && <img className="member-photo" src={profile.profilePhotoUrl} alt="" />}
        <h1>{profile.name}</h1>
        <p>{profile.headline}</p>
        <p>{[profile.companyName, profile.location].filter(Boolean).join(' · ')}</p>
        {Boolean(profile.openToWork) && <p>Open to work</p>}
        <p>
          {profile.profileViews} profile views · {profile.connectionCount} connections
        </p>
        {profile.about && <p>{profile.about}</p>}
        {profile.isOwner && (
          <>
            <Link to={'/people/' + profile.userId}>Public profile link</Link>{' '}
            <button onClick={() => setEditing(!editing)}>Edit profile</button>
          </>
        )}
      </header>
      {editing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const values = new FormData(e.currentTarget)
            run(async () => {
              await api.put('/users/profile', {
                headline: values.get('headline'),
                about: values.get('about'),
                open_to_work: values.has('open')
              })
              const file = values.get('photo')
              if (file?.size)
                await api.put('/users/photo', { key: await stageImage(file, '/users/photo/upload-url') })
              setEditing(false)
              reload()
            })
          }}
        >
          <label>
            Headline
            <input name="headline" maxLength={220} defaultValue={profile.headline} />
          </label>
          <label>
            About
            <textarea name="about" maxLength={2600} defaultValue={profile.about} />
          </label>
          <label>
            <input type="checkbox" name="open" defaultChecked={!!profile.openToWork} /> Open to work
          </label>
          <label>
            Profile photo
            <input type="file" name="photo" accept="image/png,image/jpeg,image/webp" />
          </label>
          <button disabled={busy}>Save profile</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
function Connect({ userId }) {
  const status = useResource('/connections/status/' + userId)
  const { busy, error, run } = useAction()
  const navigate = useNavigate()
  if (!status.data) return <p role="status">{status.error}</p>
  return (
    <div>
      {status.data.status === 'accepted' ? (
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              const { data } = await api.post('/messages/conversations', { userId })
              navigate('/messages?thread=' + data.conversationId)
            })
          }
        >
          Message
        </button>
      ) : status.data.status === 'pending' ? (
        <Link to="/network">Pending connection</Link>
      ) : (
        <button
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api.post('/connections/request/' + userId)
              status.reload()
            })
          }
        >
          Connect
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
export default function PublicProfile() {
  const { userId } = useParams()
  const signed = useSelector((s) => s.user.loggedIn)
  const profile = useResource('/users/profile/' + userId)
  const { run, busy, error } = useAction()
  const p = profile.data
  if (!p)
    return (
      <p className="social" role="status">
        {profile.error || 'Loading profile…'}
      </p>
    )
  return (
    <section className="social" key={p.userId}>
      <ProfileIntro profile={p} reload={profile.reload} />
      {signed && !p.isOwner && <Connect userId={p.userId} />}
      {signed && <Link to={'/network?member=' + p.userId}>View connections</Link>}
      <section>
        <h2>Skills</h2>
        {p.skills.map((s) => (
          <div key={s.skill}>
            {s.skill} · {s.count} endorsements{' '}
            {signed && !p.isOwner && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const url = '/users/' + p.userId + '/endorse'
                    if (s.endorsed) await api.delete(url, { data: { skill: s.skill } })
                    else await api.post(url, { skill: s.skill })
                    profile.reload()
                  })
                }
              >
                {s.endorsed ? 'Remove endorsement' : 'Endorse'}
              </button>
            )}
          </div>
        ))}
      </section>
      {error && <p role="alert">{error}</p>}
      <History kind="experience" rows={p.workExperience} owner={p.isOwner} reload={profile.reload} />
      <History kind="education" rows={p.education} owner={p.isOwner} reload={profile.reload} />
      {signed && <Feed userId={p.userId} />}
    </section>
  )
}
