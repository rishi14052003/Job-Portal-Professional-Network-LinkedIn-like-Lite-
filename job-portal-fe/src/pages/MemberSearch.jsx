import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useResource } from '../utils/network.js'
function SearchInput({ term, scope }) {
  const [draft, setDraft] = useState(term)
  const [prefix, setPrefix] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setPrefix(draft.trim()), 200)
    return () => clearTimeout(timer)
  }, [draft])
  const url =
    prefix && prefix === draft.trim()
      ? '/search/suggestions?' + new URLSearchParams({ q: prefix, type: scope || 'all' })
      : null
  const { data } = useResource(url)
  const suggestions = data?.suggestions
  const values = suggestions
    ? [...new Set([...suggestions.users.map((u) => u.name), ...suggestions.jobs.map((j) => j.title)])]
    : []
  return (
    <>
      <input
        name="q"
        required
        minLength={2}
        maxLength={100}
        list="search-suggestions"
        autoComplete="off"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <datalist id="search-suggestions">
        {values.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
    </>
  )
}

export default function MemberSearch() {
  const [params, setParams] = useSearchParams()
  const term = params.get('q') || '',
    scope = ['users', 'jobs'].includes(params.get('scope')) ? params.get('scope') : '',
    page = Number(params.get('page') || 1)
  const query = new URLSearchParams(params)
  query.delete('scope')
  const { data, error } = useResource(
    term.trim().length >= 2 ? '/search' + (scope ? '/' + scope : '') + '?' + query : null
  )
  const users = scope ? data?.users : data?.users.results
  const jobs = scope ? data?.jobs : data?.jobs.results
  function change(key, value) {
    const next = new URLSearchParams(params)
    if (key === 'scope') {
      for (const filter of ['location', 'role', 'remote', 'experience_level', 'job_type']) next.delete(filter)
    }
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
          <SearchInput term={term} scope={scope} />
        </label>
        {scope && (
          <label>
            Location
            <input name="location" defaultValue={params.get('location') || ''} />
          </label>
        )}
        {scope === 'users' && (
          <label>
            Role
            <select name="role" defaultValue={params.get('role') || ''}>
              <option value="">All</option>
              <option value="freelancer">Freelancer</option>
              <option value="company">Company</option>
            </select>
          </label>
        )}
        {scope === 'jobs' && (
          <div className="social-fields">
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
      {users && (
        <section>
          <h2>People</h2>
          {users.map((u) => (
            <article key={u.userId}>
              <Link to={'/people/' + u.userId}>{u.name}</Link>
              <p>{[u.headline, u.location].filter(Boolean).join(' · ')}</p>
              <small>
                {u.connectionCount} connections
                {u.connectionStatus ? ' · ' + u.connectionStatus : ''}
              </small>
            </article>
          ))}
          {!scope && data.users.total > users.length && (
            <button onClick={() => change('scope', 'users')}>See all {data.users.total} people</button>
          )}
          {!users.length && <p>No matching members.</p>}
        </section>
      )}
      {jobs && (
        <section>
          <h2>Jobs</h2>
          {jobs.map((j) => (
            <article key={j.id}>
              <h3>{j.title}</h3>
              <Link to={'/people/' + j.company_id}>{j.companyName || 'Company profile'}</Link>
              <p>
                {j.location} · {j.job_type}
              </p>
              <p>{j.description}</p>
            </article>
          ))}
          {!scope && data.jobs.total > jobs.length && (
            <button onClick={() => change('scope', 'jobs')}>See all {data.jobs.total} jobs</button>
          )}
          {!jobs.length && <p>No matching jobs.</p>}
        </section>
      )}
      {scope && page > 1 && <button onClick={() => change('page', String(page - 1))}>Previous page</button>}
      {scope && page < data?.totalPages && (
        <button onClick={() => change('page', String(page + 1))}>Next page</button>
      )}
    </section>
  )
}
