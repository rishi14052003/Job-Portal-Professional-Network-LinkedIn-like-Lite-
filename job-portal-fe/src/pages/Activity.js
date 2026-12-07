import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../utils/axiosInstance.js';

const lists = {
  saved: { heading: 'Saved jobs', endpoint: '/jobs/saved', key: 'jobs' },
  notifications: { heading: 'Notifications', endpoint: '/users/notifications', key: 'notifications' },
  messages: { heading: 'Messages', endpoint: '/users/messages', key: 'messages' }
};

export default function Activity({ kind }) {
  const { heading, endpoint, key } = lists[kind];
  const email = useSelector(state => state.user.user_email);
  const [params, setParams] = useSearchParams();
  const applicationId = Number(params.get('application'));
  const [items, setItems] = useState([]);
  const [before, setBefore] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setLoading(true);
    api.get(endpoint, { params: before ? { before } : {}, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setItems(previous => before ? [...previous, ...data[key]] : data[key]);
        setNextCursor(data[key].length === 50 ? data[key][49].id : null);
      })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load this list.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, key, before, revision, email]);

  async function change(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (failure) { setError(failure.response?.data?.message || 'Could not save your change.'); }
    finally { setBusy(false); }
  }

  function send(event) {
    event.preventDefault();
    change(async () => {
      await api.post('/users/messages', { applicationId, message: draft });
      setDraft('');
      setParams({});
      setBefore(null);
      setRevision(n => n + 1);
    });
  }

  return <section className="fl-panel"><h1>{heading}</h1>
    {kind === 'messages' && applicationId > 0 && <form onSubmit={send}>
      <label>Message about application #{applicationId}<textarea required maxLength={4000} value={draft} onChange={e => setDraft(e.target.value)} /></label>
      <button disabled={busy || !draft.trim()}>Send message</button>
      <button type="button" disabled={busy} onClick={() => { setDraft(''); setParams({}); }}>Cancel</button>
    </form>}
    {error && <p role="alert">{error} <button onClick={() => { setBefore(null); setRevision(n => n + 1); }}>Reload</button></p>}
    {!items.length && !loading && !error && <p>No {heading.toLowerCase()} yet.</p>}
    <ul className="fl-feed">{items.map(item => <li className="fl-job" key={item.id}>
      {kind === 'saved' && <>
        <Link to={'/freelancerpage?job=' + item.job_id}>{item.title}</Link><p>{item.location}</p>
        <button disabled={busy} onClick={() => change(async () => {
          await api.delete('/jobs/' + item.job_id + '/save');
          setItems(previous => previous.filter(row => row.id !== item.id));
        })}>Remove saved job</button>
      </>}
      {kind === 'notifications' && <><strong>{item.title}</strong><p>{item.message}</p>
        {!item.is_read && <button disabled={busy} onClick={() => change(async () => {
          await api.put('/users/notifications/' + item.id + '/read');
          setItems(previous => previous.map(row => row.id === item.id ? { ...row, is_read: 1 } : row));
        })}>Mark as read</button>}</>}
      {kind === 'messages' && <><strong>{item.sender_email === email ? 'To ' + item.receiver_email : 'From ' + item.sender_email}</strong>
        <p>{item.message}</p>
        {item.applicationId && <Link to={'/messages?application=' + item.applicationId}>Write message</Link>}</>}
    </li>)}</ul>
    {loading && <p role="status">Loading…</p>}
    {nextCursor && !loading && <button onClick={() => setBefore(nextCursor)}>Load more</button>}
  </section>;
}
