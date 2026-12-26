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
  if (job.state === 'running' && job.kind === 'advice') return <div className="update"><p className="quiet">Claude is busy with <Link to={job.path}>advice about {job.name}</Link>.</p></div>
  const failed = job.state === 'failed' && job.kind === 'update' ? job : null
  if (job.state === 'running') return <Running step={job.step} started={job.started} onCancel={() => void cancelUpdate()} />
  return (
    <div className="update">
      {failed ? <p role="alert">{failed.message}</p> : <p className="quiet">{updated ? `Last checked ${ago(updated, now)}.` : 'Claude has not looked for news yet.'}</p>}
      {review ? <Link to="/update" className="box-button cut lead">{review.changes.length === 1 ? 'Review 1 change' : `Review ${review.changes.length} changes`}</Link>
        : <button type="button" className="box-button cut lead" onClick={() => void startUpdate()}>{failed ? 'Try again' : 'Update data'}</button>}
    </div>
  )
}

export function Running({ step, started, usual = 'usually a few minutes', onCancel }: { step: string; started: string; usual?: string; onCancel: () => void }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return (
    <div className="update" data-running="true">
      <p role="status"><span className="step">{step}</span><span className="quiet">{clock(Math.max(0, now - Date.parse(started)))}, {usual}. You can keep using the app.</span></p>
      <button type="button" className="box-button cut" onClick={onCancel}>Cancel</button>
    </div>
  )
}

/** In the navigation, so it can be seen from everywhere. */
export function JobNote() {
  const { job, review, ready } = useRoster()
  if (job.state === 'running') return <Link to={job.path} className="job">{job.kind === 'advice' ? `Weighing up ${job.name}` : 'Looking for news'}</Link>
  if (job.state === 'failed') return <Link to={job.path} className="job">{job.kind === 'advice' ? 'Advice failed' : 'Update failed'}</Link>
  if (ready) return <Link to={ready.path} className="job">Advice on {ready.name}</Link>
  if (review) return <Link to="/update" className="job">{review.changes.length} to review</Link>
  return null
}
