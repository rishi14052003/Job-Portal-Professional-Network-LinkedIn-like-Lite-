import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useResource, useAction } from '../utils/network.js'
import api from '../utils/axiosInstance.js'

const tabs = {
  Connections: '',
  Invitations: '/pending',
  Sent: '/sent',
  'People you may know': '/suggestions'
}
export default function Network() {
  const [params] = useSearchParams(),
    member = params.get('member')
  const [tab, setTab] = useState('Connections')
  const { data, error, reload } = useResource(
    member ? '/users/' + encodeURIComponent(member) + '/connections' : '/connections' + tabs[tab]
  )
  const action = useAction()
  function perform(method, path) {
    action.run(async () => {
      await api[method]('/connections/' + path)
      reload()
    })
  }
  const rows = data?.connections || data?.people
  return (
    <section className="social">
      <h1>{member ? 'Member connections' : 'My network'}</h1>
      {!member && (
        <div className="social-actions">
          {Object.keys(tabs).map((label) => (
            <button aria-pressed={tab === label} key={label} onClick={() => setTab(label)}>
              {label}
            </button>
          ))}
        </div>
      )}
      {rows?.map((r) => (
        <article key={r.userId}>
          <Link to={'/people/' + r.userId}>{r.name}</Link>
          <p>{r.headline}</p>
          {r.mutualConnections && <small>{r.mutualConnections} mutual connections</small>}
          {!member && (
            <div className="social-actions">
              {tab === 'Invitations' ? (
                <>
                  <button disabled={action.busy} onClick={() => perform('put', r.id + '/accept')}>
                    Accept
                  </button>
                  <button disabled={action.busy} onClick={() => perform('put', r.id + '/reject')}>
                    Decline
                  </button>
                </>
              ) : tab === 'People you may know' ? (
                <button disabled={action.busy} onClick={() => perform('post', 'request/' + r.userId)}>
                  Connect
                </button>
              ) : (
                <button disabled={action.busy} onClick={() => perform('delete', r.id)}>
                  {tab === 'Sent' ? 'Withdraw invitation' : 'Remove connection'}
                </button>
              )}
            </div>
          )}
        </article>
      ))}
      {rows?.length === 0 && <p>No members to show.</p>}
      {(error || action.error) && <p role="alert">{error || action.error}</p>}
    </section>
  )
}
