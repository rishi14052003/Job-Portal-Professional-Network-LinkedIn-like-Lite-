import React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useResource } from '../utils/network.js'
export default function MemberSearch() {
  const [params, setParams] = useSearchParams()
  const term = params.get('q') || '',
    scope = params.get('scope') || '',
    page = Number(params.get('page') || 1)
  const query = new URLSearchParams(params)
  query.delete('scope')
  const { data, error } = useResource(
    term.trim().length >= 2 ? '/search' + (scope ? '/' + scope : '') + '?' + query : null
  )
  function change(key, value) {
    const next = new URLSearchParams(params)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  return (
    <section className="social">
      <h1>Search</h1>
      <form
        key={term + '-' + scope}
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget),
            next = new URLSearchParams()
          for (const [k, v] of form) if (v) next.set(k, v)
          if (scope) next.set('scope', scope)
          setParams(next)
        }}
      >
        <label>
          Search people and jobs
          <input name="q" required minLength={2} maxLength={160} defaultValue={term} />
        </label>
        {scope === 'jobs' && (
          <div className="social-fields">
            <label>
              Location
              <input name="location" defaultValue={params.get('location') || ''} />
            </label>
            {[
              ['job_type', 'Job type', ['full-time', 'part-time', 'contract', 'freelance', 'internship']],
              ['experience_level', 'Experience', ['entry', 'mid', 'senior', 'executive']]
            ].map(([key, label, values]) => (
              <label key={key}>
                {label}
                <select name={key} defaultValue={params.get(key) || ''}>
                  <option value="">All</option>
                  {values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Remote work
              <select name="remote" defaultValue={params.get('remote') || ''}>
                <option value="">All</option>
                <option value="1">Remote</option>
                <option value="0">On site</option>
              </select>
            </label>
          </div>
        )}
        <button>Search</button>
      </form>
      <div className="social-actions">
        {[
          ['', 'All'],
          ['users', 'People'],
          ['jobs', 'Jobs']
        ].map(([key, label]) => (
          <button key={key} aria-pressed={key === scope} onClick={() => change('scope', key)}>
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {data?.users && (
        <section>
          <h2>People</h2>
          {data.users.map((u) => (
            <article key={u.userId}>
              <Link to={'/people/' + u.userId}>{u.name}</Link>
              <p>{[u.headline, u.location].filter(Boolean).join(' · ')}</p>
              <small>
                {u.connectionCount} connections
                {u.connectionStatus !== 'none' ? ' · ' + u.connectionStatus : ''}
              </small>
            </article>
          ))}
          {!data.users.length && <p>No matching members.</p>}
        </section>
      )}
      {data?.jobs && (
        <section>
          <h2>Jobs</h2>
          {data.jobs.map((j) => (
            <article key={j.id}>
              <h3>{j.title}</h3>
              <Link to={'/people/' + j.company_id}>{j.companyName || 'Company profile'}</Link>
              <p>
                {j.location} · {j.job_type}
              </p>
              <p>{j.description}</p>
            </article>
          ))}
          {!data.jobs.length && <p>No matching jobs.</p>}
        </section>
      )}
      {scope && page > 1 && <button onClick={() => change('page', String(page - 1))}>Previous page</button>}
      {scope && data?.[scope]?.length === 20 && (
        <button onClick={() => change('page', String(page + 1))}>Next page</button>
      )}
    </section>
  )
}
