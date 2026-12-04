import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../utils/axiosInstance.js'
import { stageImage, useAction, useResource } from '../utils/network.js'

function Comments({ postId, changed }) {
  const url = '/posts/' + postId + '/comments'
  const [page, setPage] = useState(1)
  const { data, error, reload } = useResource(url + '?page=' + page)
  const [reply, setReply] = useState(null)
  const action = useAction()
  function renderComment(c) {
    return (
      <article key={c.id} className={c.parent_comment_id ? 'reply' : ''}>
        {c.author.profilePhotoUrl && (
          <img className="member-photo small" alt="" src={c.author.profilePhotoUrl} />
        )}
        <Link to={'/people/' + c.author.id}>{c.author.name}</Link>
        <p>{c.content}</p>
        {!c.parent_comment_id && <button onClick={() => setReply(c)}>Reply</button>}
        {c.canDelete && (
          <button
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await api.delete(url + '/' + c.id)
                if (reply?.id === c.id) setReply(null)
                if (page > 1 && !c.parent_comment_id && data.comments.length === 1) setPage(page - 1)
                else reload()
                changed()
              })
            }
          >
            Delete comment
          </button>
        )}
        {c.replies?.map(renderComment)}
      </article>
    )
  }
  function changePage(next) {
    setReply(null)
    setPage(next)
  }
  return (
    <section>
      <h3>Comments</h3>
      {data?.comments.map(renderComment)}
      {page > 1 && <button onClick={() => changePage(page - 1)}>Previous comments</button>}
      {data?.hasMore && <button onClick={() => changePage(page + 1)}>Next comments</button>}
      {reply && (
        <p>
          Reply to {reply.authorName} <button onClick={() => setReply(null)}>Cancel reply</button>
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const form = e.currentTarget
          action.run(async () => {
            await api.post(url, { content: form.elements.content.value, parent_comment_id: reply?.id })
            form.reset()
            setReply(null)
            reload()
            changed()
          })
        }}
      >
        <label>
          Comment
          <textarea name="content" required maxLength={500} />
        </label>
        <button disabled={action.busy}>Add comment</button>
      </form>
      {(error || action.error) && <p role="alert">{error || action.error}</p>}
    </section>
  )
}
function Editor({ post, save, cancel }) {
  const { busy, error, run } = useAction()
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const form = e.currentTarget,
          fields = new FormData(form)
        run(async () => {
          const body = { content: fields.get('content') }
          if (!post) body.visibility = fields.get('visibility')
          if (fields.get('image')?.size)
            body.imageKey = await stageImage(fields.get('image'), '/posts/image/upload-url')
          if (post) await api.put('/posts/' + post.id, body)
          else await api.post('/posts', body)
          form.reset()
          save()
        })
      }}
    >
      <label>
        {post ? 'Edit post' : 'Share a post'}
        <textarea name="content" required maxLength={3000} defaultValue={post?.content} />
      </label>
      {!post && (
        <label>
          Audience
          <select name="visibility" defaultValue={post?.visibility || 'connections'}>
            <option value="connections">Connections</option>
            <option value="public">Public</option>
          </select>
        </label>
      )}
      {!post && (
        <label>
          Image
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp" />
        </label>
      )}
      <button disabled={busy}>{post ? 'Save changes' : 'Publish'}</button>{' '}
      {cancel && (
        <button type="button" onClick={cancel}>
          Cancel
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
function Post({ post, changed }) {
  const [editing, setEditing] = useState(false),
    [expanded, setExpanded] = useState(false)
  const { run, busy, error } = useAction()
  const url = '/posts/' + post.id
  function toggle(path, active) {
    run(async () => {
      if (active) await api.delete(url + '/' + path)
      else await api.post(url + '/' + path)
      changed()
    })
  }
  return (
    <article className="social-card">
      {post.authorPhoto && <img className="member-photo small" alt="" src={post.authorPhoto} />}
      <Link to={'/people/' + post.user_id}>{post.authorName}</Link>
      <small>{post.authorHeadline}</small>
      {editing ? (
        <Editor
          post={post}
          save={() => {
            setEditing(false)
            changed()
          }}
          cancel={() => setEditing(false)}
        />
      ) : (
        <p>{post.content}</p>
      )}
      {post.image_url && <img className="post-image" alt="Post attachment" src={post.image_url} />}
      <div className="social-actions">
        <button
          disabled={busy || (post.isOwner && !post.isLiked)}
          aria-pressed={!!post.isLiked}
          onClick={() => toggle('like', post.isLiked)}
        >
          {post.isLiked ? 'Unlike' : 'Like'} ({post.like_count})
        </button>
        <button onClick={() => setExpanded(!expanded)}>Comments ({post.comment_count})</button>
        <button
          disabled={busy || (post.isOwner && !post.isReposted)}
          aria-pressed={!!post.isReposted}
          onClick={() => toggle('repost', post.isReposted)}
        >
          {post.isReposted ? 'Undo repost' : 'Repost'} ({post.repost_count})
        </button>
        {post.isOwner && (
          <>
            <button onClick={() => setEditing(!editing)}>Edit</button>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api.delete(url)
                  changed()
                })
              }
            >
              Delete post
            </button>
          </>
        )}
      </div>
      {expanded && <Comments postId={post.id} changed={changed} />}
      {error && <p role="alert">{error}</p>}
    </article>
  )
}
export default function Feed({ userId }) {
  const url = userId ? '/posts/user/' + userId : '/posts/feed'
  const [cursors, setCursors] = useState([null]),
    [revision, setRevision] = useState(0)
  const [data, setData] = useState(null),
    [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    setError('')
    Promise.all(cursors.map((cursor) => api.get(url, { params: { cursor }, signal: controller.signal })))
      .then((results) => {
        if (!controller.signal.aborted)
          setData({
            posts: [...new Map(results.flatMap((r) => r.data.posts).map((p) => [p.id, p])).values()],
            next: results.at(-1).data.nextCursor
          })
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.response?.data?.message || 'Could not load posts.')
      })
    return () => controller.abort()
  }, [url, cursors, revision])
  const changed = () => setRevision((n) => n + 1)
  return (
    <section className={userId ? '' : 'social'}>
      {userId ? (
        <h2>Posts</h2>
      ) : (
        <>
          <h1>Feed</h1>
          <Editor
            save={() => {
              setCursors([null])
              changed()
            }}
          />
        </>
      )}
      {error && (
        <p role="alert">
          {error} <button onClick={changed}>Retry</button>
        </p>
      )}
      {data?.posts.map((p) => (
        <Post key={p.id} post={p} changed={changed} />
      ))}
      {data && !data.posts.length && <p>No posts yet.</p>}
      {data?.next && (
        <button onClick={() => setCursors((c) => (c.includes(data.next) ? c : [...c, data.next]))}>
          Older posts
        </button>
      )}
    </section>
  )
}
