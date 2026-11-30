import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../utils/api'
import { interviewTimestamp, listInterviews, type Interview } from '../utils/interviews'
import { getSession } from '../utils/session'
import { useClock } from '../utils/useClock'
import '../styles/alerts.css'

interface Notification {
  _id: string
  type: 'interview' | 'job' | 'follow-up'
  title: string
  description: string
  read: boolean
  createdAt?: string
}

interface JobAlert {
  _id: string
  role: string
  location: string
  frequency: string
  active?: boolean
}

interface MatchedJob {
  _id: string
  title: string
  company: string
  location: string
  sourceUrl: string
  salaryRange?: string
  workArrangement?: string
}

const frequencies = [['instant', 'Instant'], ['daily', 'Daily'], ['weekly', 'Weekly']]

const sevenDays = 7 * 24 * 60 * 60 * 1000

function dateLabel(timestamp: number) {
  return new Date(timestamp).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

function postingUrl(value: string) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch { return null }
}

function errorMessage(err: unknown) {
  return err instanceof Error && err.message ? err.message : 'Could not update alerts. Please try again.'
}

async function request<T>(route: string, options?: Parameters<typeof apiFetch>[1]) {
  const result = await apiFetch<T>(route, options)
  if (!result.ok) throw new Error(result.error || 'Request failed. Please try again.')
  return result.data
}

async function loadAlerts() {
  const [notifications, alerts, { matchedJobs }] = await Promise.all([
    request<Notification[]>('/api/alerts'),
    request<JobAlert[]>('/api/alerts/jobs'),
    request<{ matchedJobs: MatchedJob[] }>('/api/job-matching'),
  ])
  return { notifications, alerts, matchedJobs }
}

export default function AlertsPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAlerts>> | null>(null)
  const [role, setRole] = useState('')
  const [location, setLocation] = useState('')
  const [frequency, setFrequency] = useState('instant')
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const userId = getSession()?.user._id
  const now = useClock()
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [interviewsLoading, setInterviewsLoading] = useState(true)
  const [interviewError, setInterviewError] = useState('')
  const [interviewAttempt, setInterviewAttempt] = useState(0)

  useEffect(() => {
    if (!userId) return
    let current = true
    listInterviews(userId).then(items => {
      if (current) setInterviews(items)
    }).catch(err => {
      if (current) setInterviewError(errorMessage(err))
    }).finally(() => {
      if (current) setInterviewsLoading(false)
    })
    return () => { current = false }
  }, [userId, interviewAttempt])

  const upcoming = interviews.filter(event => {
    const timestamp = interviewTimestamp(event)
    return timestamp >= now && timestamp <= now + sevenDays
  }).sort((a, b) => interviewTimestamp(a) - interviewTimestamp(b))

  useEffect(() => {
    let current = true
    loadAlerts().then(result => { if (current) setData(result) })
      .catch(err => { if (current) setError(errorMessage(err)) })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [attempt])

  async function run(action: string, operation: () => Promise<void>) {
    if (pending.current) return
    pending.current = true
    setBusy(action)
    setError('')
    setNotice('')
    try { await operation() }
    catch (err) { setError(errorMessage(err)) }
    finally { pending.current = false; setBusy('') }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!role.trim() || !location.trim()) return
    void run('save', async () => {
      const job = await request<JobAlert>('/api/alerts/jobs', {
        method: 'POST', body: { role: role.trim(), location: location.trim(), frequency },
      })
      setData(current => current && { ...current, alerts: [job, ...current.alerts] })
      setRole('')
      setLocation('')
      setNotice('Job alert saved.')
    })
  }

  function remove(job: JobAlert) {
    if (!window.confirm('Delete this job alert?')) return
    void run('delete', async () => {
      await request('/api/alerts/jobs/' + encodeURIComponent(job._id), { method: 'DELETE' })
      setData(current => current && { ...current, alerts: current.alerts.filter(item => item._id !== job._id) })
      setNotice('Job alert deleted.')
    })
  }

  function removeMatch(job: MatchedJob) {
    if (!window.confirm('Remove this matched job? It may appear again in a future search.')) return
    void run('remove-match', async () => {
      await request('/api/job-matching/' + encodeURIComponent(job._id), { method: 'DELETE' })
      setData(current => current && { ...current, matchedJobs: current.matchedJobs.filter(item => item._id !== job._id) })
      setNotice('Matched job removed.')
    })
  }

  function markRead(item: Notification) {
    void run('read', async () => {
      const updated = await request<Notification>('/api/alerts/' + encodeURIComponent(item._id) + '/read', { method: 'PATCH' })
      setData(current => current && {
        ...current, notifications: current.notifications.map(note => note._id === updated._id ? updated : note),
      })
    })
  }

  function search() {
    void run('search', async () => {
      const result = await request<{ totalNewMatches: number }>('/api/job-matching/search')
      setData(await loadAlerts())
      const count = result.totalNewMatches
      setNotice(count ? count + (count === 1 ? ' new match.' : ' new matches.') : 'No new job matches.')
    })
  }

  const disabled = Boolean(busy) || loading
  const refresh = () => {
    setError(''); setNotice(''); setLoading(true); setAttempt(value => value + 1)
    setInterviewError(''); setInterviewsLoading(true); setInterviewAttempt(value => value + 1)
  }
  const activeAlerts = data?.alerts.filter(item => item.active !== false) ?? []
  return (
    <div className="alerts-page">
      <header className="alerts-header">
        <div>
          <p className="alerts-eyebrow">Stay informed</p>
          <h1>Alerts</h1>
          <p className="alerts-subtitle">Keep up with interviews and discover new job opportunities.</p>
        </div>
        <button className="alert-action" type="button" disabled={disabled} onClick={refresh}>Refresh Alerts</button>
      </header>
      {loading && <p className="alerts-message" role="status">Loading alerts…</p>}
      {error && <div className="alerts-message alerts-error" role="alert">{error}{' '}
        <button className="alert-action" type="button" disabled={disabled} onClick={refresh}>Try Again</button>
      </div>}
      {notice && <p className="alerts-message alerts-success" role="status">{notice}</p>}
      <div className="alerts-layout">
        <section className="alerts-feed">
          <div className="alerts-section-heading">
            <div><h2>Upcoming Interviews</h2><p>Scheduled in the next seven days · local time</p></div>
            <Link className="alert-action" to="/calendar">View Calendar</Link>
          </div>
          <div className="alerts-list">
            {interviewsLoading ? <p className="alerts-empty" role="status">Loading interviews…</p>
              : interviewError ? <div className="alerts-message alerts-error" role="alert">{interviewError}{' '}
                <button className="alert-action" type="button" onClick={() => { setInterviewError(''); setInterviewsLoading(true); setInterviewAttempt(value => value + 1) }}>Try Again</button>
              </div>
              : upcoming.length === 0 ? <p className="alerts-empty">No interviews scheduled in the next seven days.</p>
              : upcoming.map(item => <article className="alert-item" key={item._id}>
                <div className="alert-icon alert-interview" aria-hidden="true">{new Date(interviewTimestamp(item)).getDate()}</div>
                <div className="alert-content"><h3>{item.company} · {item.type}</h3><p>{item.role}</p><p className="alert-date">{dateLabel(interviewTimestamp(item))}</p></div>
                <Link className="alert-action" to="/calendar">View Calendar</Link>
              </article>)}
          </div>
          {data && <>
            <div className="alerts-section-heading alerts-earlier-heading">
              <h2>Notifications</h2>
              <span className="alerts-count">{data.notifications.filter(item => !item.read).length} unread</span>
            </div>
            <div className="alerts-list">
              {!data.notifications.length && <p className="alerts-empty">No notifications yet. Check for job matches to discover opportunities.</p>}
              {data.notifications.map(item => (
                <article className={'alert-item' + (item.read ? '' : ' unread')} key={item._id}>
                  <div className={'alert-icon alert-' + item.type} aria-hidden="true">{item.type === 'job' ? '↗' : '•'}</div>
                  <div className="alert-content"><div className="alert-title-row"><h3>{item.title}</h3>{!item.read && <span className="alert-unread-dot" aria-label="Unread" role="img" />}</div><p>{item.description}</p>
                    {item.createdAt && Number.isFinite(Date.parse(item.createdAt)) && <p className="alert-date">{dateLabel(Date.parse(item.createdAt))}</p>}
                  </div>
                  <div className="alert-actions">
                    {item.type === 'interview' && <Link className="alert-action" to="/calendar">View Calendar</Link>}
                    {item.type === 'follow-up' && <Link className="alert-action" to="/applications">View Applications</Link>}
                    {!item.read && <button className="alert-action" type="button" disabled={disabled} onClick={() => markRead(item)}>Mark as Read</button>}
                  </div>
                </article>
              ))}
            </div>
            <div className="alerts-section-heading alerts-earlier-heading"><h2>Matched Jobs</h2><span className="alerts-count">{data.matchedJobs.length} saved</span></div>
            <div className="alerts-list">
              {!data.matchedJobs.length && <p className="alerts-empty">No matched jobs yet. Create a job alert and check for matches.</p>}
              {data.matchedJobs.map(job => {
                const url = postingUrl(job.sourceUrl)
                const details = [job.workArrangement, job.salaryRange].filter(value => value && value !== 'Not listed')
                return <article className="alert-item" key={job._id}>
                  <div className="alert-icon alert-job" aria-hidden="true">↗</div>
                  <div className="alert-content"><h3>{job.title}</h3><p>{job.company} · {job.location}</p>{details.length > 0 && <p>{details.join(' · ')}</p>}</div>
                  <div className="alert-actions">
                    {url && <a className="alert-action" href={url} target="_blank" rel="noopener noreferrer">View Posting ↗</a>}
                    <button className="alert-action" type="button" disabled={disabled} onClick={() => removeMatch(job)}>Remove</button>
                  </div>
                </article>
              })}
            </div>
          </>}
        </section>
        {data && <aside className="job-alert-panel">
          <div className="job-alert-heading"><h2>Create Job Alert</h2><p>Save a role and location, then check for matching jobs.</p></div>
          <form className="job-alert-form" onSubmit={save}>
            <div className="job-alert-field">
              <label htmlFor="alert-role">Role</label>
              <input id="alert-role" value={role} placeholder="Software Engineering Intern" maxLength={200} required disabled={disabled} onChange={event => setRole(event.target.value)} />
            </div>
            <div className="job-alert-field">
              <label htmlFor="alert-location">Location</label>
              <input id="alert-location" value={location} placeholder="Orlando or Remote" maxLength={200} required disabled={disabled} onChange={event => setLocation(event.target.value)} />
            </div>
            <div className="job-alert-field">
              <label htmlFor="alert-frequency">Preferred Frequency</label>
              <select id="alert-frequency" value={frequency} disabled={disabled} aria-describedby="frequency-help" onChange={event => setFrequency(event.target.value)}>
                {frequencies.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
              <p className="alerts-help" id="frequency-help">Preference only. Automatic searches and email digests are not currently enabled.</p>
            </div>
            <button type="submit" className="job-alert-save-button" disabled={disabled || !role.trim() || !location.trim()}>
              {busy === 'save' ? 'Saving…' : 'Save Alert'}
            </button>
          </form>
          <div className="saved-job-alerts">
            <h2>Saved Job Alerts</h2>
            {!data.alerts.length && <p className="alerts-empty">No saved job alerts.</p>}
            {data.alerts.map(item => <div className="saved-job-alert" key={item._id}>
              <strong>{item.role}</strong>
              <span>{item.location} · {frequencies.find(([id]) => id === item.frequency)?.[1] ?? item.frequency}{item.active === false ? ' · Inactive' : ''}</span>
              <button className="alert-action" type="button" disabled={disabled} onClick={() => remove(item)}>Delete Alert</button>
            </div>)}
            <button type="button" className="job-alert-save-button" disabled={disabled || !activeAlerts.length} onClick={search}>
              {busy === 'search' ? 'Checking…' : 'Check for Job Matches'}
            </button>
            <p className="alerts-help">New matches appear here and create in-app notifications. Removing a match does not permanently block it from future searches.</p>
          </div>
        </aside>}
      </div>
    </div>
  )
}
