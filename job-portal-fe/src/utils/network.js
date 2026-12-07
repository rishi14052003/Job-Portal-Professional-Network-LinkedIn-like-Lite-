import { useEffect, useState } from 'react'
import api from './axiosInstance.js'

export function errorMessage(error) {
  return error.response?.data?.message || error.message || 'Request failed.'
}
export function useResource(url) {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({})
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    api
      .get(url, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setState({ url, data })
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ url, error: errorMessage(e) })
      })
    return () => controller.abort()
  }, [url, revision])
  return { ...(state.url === url ? state : {}), reload: () => setRevision((n) => n + 1) }
}
export function useAction() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
      window.dispatchEvent(new Event('network-change'))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return { error, busy, run }
}
export async function stageImage(file, ticketPath) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 5 * 1024 * 1024 ||
    !file.size
  )
    throw Error('Choose a JPEG, PNG or WebP image up to 5 MB.')
  const { data } = await api.post(ticketPath, { contentType: file.type, size: file.size })
  const response = await fetch(data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file
  })
  if (!response.ok) throw Error('Image upload failed. Please try again.')
  return data.key
}
