import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../utils/axiosInstance.js';

const lists = {
  saved: { heading: 'Saved jobs', endpoint: '/jobs/saved', key: 'jobs' },
  notifications: { heading: 'Notifications', endpoint: '/notifications', key: 'notifications' }
};

export default function Activity({ kind }) {
  const { heading, endpoint, key } = lists[kind];
  const email = useSelector(state => state.user.user_email);
  const [items, setItems] = useState([]);
  const [before, setBefore] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setLoading(true);
    const params = kind === 'notifications' ? { page } : before ? { before } : {};
    api.get(endpoint, { params, signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (kind === 'notifications') {
          setItems(data.notifications);
          setTotalPages(data.totalPages);
          if (page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages));
        } else {
          setItems(previous => before ? [...previous, ...data[key]] : data[key]);
          setNextCursor(data[key].length === 50 ? data[key].at(-1).id : null);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load this list.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [endpoint, key, before, revision, email, kind, page]);

  async function change(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (failure) { setError(failure.response?.data?.message || 'Could not save your change.'); }
    finally { setBusy(false); }
  }

  return <section className="fl-panel"><h1>{heading}</h1>
    {kind === 'notifications' && <button disabled={busy} onClick={()=>change(async()=>{
      await api.put('/notifications/read-all');setItems(rows=>rows.map(row=>({...row,isRead:true})));window.dispatchEvent(new Event('network-change'));
    })}>Mark all as read</button>}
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
        {!item.isRead && <button disabled={busy} onClick={() => change(async () => {
          await api.put('/notifications/' + item.id + '/read');
          window.dispatchEvent(new Event('network-change'));
          setItems(previous => previous.map(row => row.id === item.id ? { ...row, isRead: true } : row));
        })}>Mark as read</button>}
        <button disabled={busy || loading} onClick={() => change(async () => {
          await api.delete('/notifications/' + item.id);
          setRevision(n => n + 1);
          window.dispatchEvent(new Event('network-change'));
        })}>Delete notification</button></>}
    </li>)}</ul>
    {loading && <p role="status">Loading…</p>}
    {kind === 'notifications' && totalPages > 1 && <nav aria-label="Notification pages">
      <button disabled={page <= 1 || loading || busy} onClick={() => setPage(p => p - 1)}>Previous</button>
      <span> Page {page} of {totalPages} </span>
      <button disabled={page >= totalPages || loading || busy} onClick={() => setPage(p => p + 1)}>Next</button>
    </nav>}
    {kind === 'saved' && nextCursor && !loading && <button onClick={() => setBefore(nextCursor)}>Load more</button>}
  </section>;
}
