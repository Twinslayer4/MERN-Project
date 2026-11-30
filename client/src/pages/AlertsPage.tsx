import { useEffect, useRef, useState, type FormEvent } from 'react'
import { apiFetch } from '../utils/api'
import '../styles/alerts.css'

interface Notification {
  _id: string
  type: 'interview' | 'job' | 'follow-up'
  title: string
  description: string
  read: boolean
}

interface JobAlert {
  _id: string
  role: string
  location: string
  frequency: string
}

interface MatchedJob {
  _id: string
  title: string
  company: string
  location: string
  sourceUrl: string
}

const frequencies = [['instant', 'Instant'], ['daily', 'Daily digest'], ['weekly', 'Weekly digest']]

async function request<T>(route: string, options?: Parameters<typeof apiFetch>[1]) {
  const result = await apiFetch<T>(route, options)
  if (!result.ok) throw new Error(result.error)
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

  useEffect(() => {
    let current = true
    loadAlerts().then(result => { if (current) setData(result) })
      .catch((err: Error) => { if (current) setError(err.message) })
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
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update alerts.') }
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
      const result = await request<{ searches?: { newMatches: number }[] }>('/api/job-matching/search')
      setData(await loadAlerts())
      const count = result.searches?.reduce((total, item) => total + item.newMatches, 0) ?? 0
      setNotice(count ? count + (count === 1 ? ' new match.' : ' new matches.') : 'No new job matches.')
    })
  }

  const disabled = Boolean(busy) || loading
  return (
    <div className="alerts-page">
      <header className="alerts-header">
        <div>
          <h1>Alerts</h1>
          <p className="alerts-subtitle">Keep up with application activity and new opportunities.</p>
        </div>
      </header>
      {loading && <p role="status">Loading alerts…</p>}
      {error && <p role="alert">{error}{' '}
        <button type="button" disabled={disabled}
          onClick={() => { setError(''); setLoading(true); setAttempt(value => value + 1) }}>Reload alerts</button>
      </p>}
      {notice && <p role="status">{notice}</p>}
      {data && <div className="alerts-layout">
        <section className="alerts-feed">
          <div className="alerts-section-heading">
            <h2>Notifications</h2>
            <span className="alerts-count">{data.notifications.filter(item => !item.read).length} unread</span>
          </div>
          <div className="alerts-list">
            {!data.notifications.length && <p>No notifications yet.</p>}
            {data.notifications.map(item => (
              <article className={'alert-item' + (item.read ? '' : ' unread')} key={item._id}>
                <div className={'alert-icon alert-' + item.type} aria-hidden="true">{item.type === 'job' ? '↗' : '•'}</div>
                <div className="alert-content"><h3>{item.title}</h3><p>{item.description}</p></div>
                {!item.read && <button className="alert-action" type="button" disabled={disabled} onClick={() => markRead(item)}>Mark as read</button>}
              </article>
            ))}
          </div>
          <div className="alerts-section-heading alerts-earlier-heading"><h2>Matched jobs</h2></div>
          <div className="alerts-list">
            {!data.matchedJobs.length && <p>No matched jobs yet.</p>}
            {data.matchedJobs.map(job => <article className="alert-item" key={job._id}>
              <div className="alert-content"><h3>{job.title}</h3><p>{job.company} · {job.location}</p></div>
              {/^https?:\/\//i.test(job.sourceUrl) && <a className="alert-action" href={job.sourceUrl} target="_blank" rel="noreferrer">View posting ↗</a>}
            </article>)}
          </div>
        </section>
        <aside className="job-alert-panel">
          <div className="job-alert-heading"><h2>Create job alert</h2></div>
          <form className="job-alert-form" onSubmit={save}>
            <div className="job-alert-field">
              <label htmlFor="alert-role">Role</label>
              <input id="alert-role" value={role} maxLength={200} required disabled={disabled} onChange={event => setRole(event.target.value)} />
            </div>
            <div className="job-alert-field">
              <label htmlFor="alert-location">Location</label>
              <input id="alert-location" value={location} maxLength={200} required disabled={disabled} onChange={event => setLocation(event.target.value)} />
            </div>
            <div className="job-alert-field">
              <label htmlFor="alert-frequency">Frequency</label>
              <select id="alert-frequency" value={frequency} disabled={disabled} onChange={event => setFrequency(event.target.value)}>
                {frequencies.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <button type="submit" className="job-alert-save-button" disabled={disabled || !role.trim() || !location.trim()}>
              {busy === 'save' ? 'Saving…' : 'Save alert'}
            </button>
          </form>
          <div className="saved-job-alerts">
            <h2>Active alerts</h2>
            {!data.alerts.length && <p>No saved job alerts.</p>}
            {data.alerts.map(item => <div className="saved-job-alert" key={item._id}>
              <strong>{item.role}</strong>
              <span>{item.location} · {frequencies.find(([id]) => id === item.frequency)?.[1]}</span>
              <button className="alert-action" type="button" disabled={disabled} onClick={() => remove(item)}>Delete alert</button>
            </div>)}
            <button type="button" className="job-alert-save-button" disabled={disabled || !data.alerts.length} onClick={search}>
              {busy === 'search' ? 'Checking…' : 'Check for job matches'}
            </button>
          </div>
        </aside>
      </div>}
    </div>
  )
}
