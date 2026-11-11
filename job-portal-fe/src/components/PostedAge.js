import React from 'react';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function PostedAge({ postedAt }) {
  if (postedAt == null) return null;
  const posted = new Date(Number(postedAt));
  if (!Number.isFinite(posted.getTime())) return null;
  const hours = Math.max(0, Math.floor((Date.now() - posted.getTime()) / 3600000));
  return (
    <span className="job-posted">
      <span className="job-posted-label">Date posted</span>
      <time dateTime={posted.toISOString()}>{dateFormat.format(posted)} · {hours}h ago</time>
    </span>
  );
}
