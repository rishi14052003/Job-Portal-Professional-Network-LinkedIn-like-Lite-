import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../utils/axiosInstance.js'
import { useResource, useAction } from '../utils/network.js'

function Thread({ thread, changed }) {
  const [draft, setDraft] = useState(''),
    [older, setOlder] = useState([]),
    [cursor, setCursor] = useState(null)
  const { data, error, reload } = useResource('/messages/conversations/' + thread)
  const action = useAction()
  useEffect(() => {
    const timer = setInterval(reload, 15000)
    return () => clearInterval(timer)
  }, [thread])
  const last = data?.messages.at(-1)?.id
  useEffect(() => {
    if (!last) return
    api
      .put('/messages/conversations/' + thread + '/read', { through: last })
      .then(() => {
        changed()
        window.dispatchEvent(new Event('network-change'))
      })
      .catch(() => {})
  }, [thread, last])
  const next = older.length ? cursor : data?.nextCursor
  const messages = [...new Map([...older, ...(data?.messages || [])].map((m) => [m.id, m])).values()]
  return (
    <section>
      <h2>Conversation</h2>
      {next && (
        <button
          disabled={action.busy}
          onClick={() =>
            action.run(async () => {
              const { data: page } = await api.get('/messages/conversations/' + thread, {
                params: { before: next }
              })
              setOlder((prev) => [...page.messages, ...prev])
              setCursor(page.nextCursor)
            })
          }
        >
          Earlier messages
        </button>
      )}
      {messages.map((m) => (
        <article key={m.id}>
          <Link to={'/people/' + m.sender_id}>{m.name}</Link>
          <p>{m.content}</p>
        </article>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          action.run(async () => {
            await api.post('/messages/conversations/' + thread, { content: draft })
            setDraft('')
            reload()
            changed()
          })
        }}
      >
        <label>
          Message
          <textarea required maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} />
        </label>
        <button disabled={!draft.trim() || action.busy}>Send</button>
      </form>
      {(error || action.error) && <p role="alert">{error || action.error}</p>}
    </section>
  )
}
export default function Conversations() {
  const [params, setParams] = useSearchParams(),
    thread = params.get('thread')
  const { data, error, reload } = useResource('/messages/conversations')
  return (
    <section className="social">
      <h1>Messages</h1>
      <div className="thread-layout">
        <aside>
          {data?.conversations.map((c) => (
            <button
              key={c.id}
              aria-pressed={String(c.id) === thread}
              onClick={() => setParams({ thread: String(c.id) })}
            >
              <strong>{c.name}</strong>
              {c.unread > 0 && <small>{c.unread} unread</small>}
              <span>{c.preview}</span>
            </button>
          ))}
          {data?.conversations.length === 0 && <p>Open a connection’s profile to start a conversation.</p>}
          {error && <p role="alert">{error}</p>}
        </aside>
        {thread && <Thread key={thread} thread={thread} changed={reload} />}
      </div>
    </section>
  )
}
