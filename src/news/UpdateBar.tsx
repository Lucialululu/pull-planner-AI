import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useRoster } from '../roster/store'
import { ago, useNow } from './time'

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0')}`

/** Starts looking for news, shows how far it is, and leads to the results. */
export function UpdateBar() {
  const { job, review, updated } = useRoster()
  const { startUpdate, cancelUpdate } = useRoster.getState()
  const now = useNow()
  if (job.state === 'running') return <Running step={job.step} started={job.started} onCancel={() => void cancelUpdate()} />
  return (
    <div className="update">
      {job.state === 'failed' ? <p role="alert">{job.message}</p> : <p className="quiet">{updated ? `Last checked ${ago(updated, now)}.` : 'Claude has not looked for news yet.'}</p>}
      {review ? <Link to="/update" className="box-button cut lead">{review.changes.length === 1 ? 'Review 1 change' : `Review ${review.changes.length} changes`}</Link>
        : <button type="button" className="box-button cut lead" onClick={() => void startUpdate()}>{job.state === 'failed' ? 'Try again' : 'Update data'}</button>}
    </div>
  )
}

function Running({ step, started, onCancel }: { step: string; started: string; onCancel: () => void }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return (
    <div className="update" data-running="true">
      <p role="status"><span className="step">{step}</span><span className="quiet">{clock(Math.max(0, now - Date.parse(started)))}, usually a few minutes. You can keep using the app.</span></p>
      <button type="button" className="box-button cut" onClick={onCancel}>Cancel</button>
    </div>
  )
}

/** In the navigation, so it can be seen from everywhere. */
export function JobNote() {
  const { job, review } = useRoster()
  if (job.state === 'running') return <Link to="/update" className="job">Looking for news</Link>
  if (job.state === 'failed') return <Link to="/update" className="job">Update failed</Link>
  if (review) return <Link to="/update" className="job">{review.changes.length} to review</Link>
  return null
}
