import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSession } from '../utils/session'
import { apiFetch } from '../utils/api'
import { interviewTimestamp, listInterviews, type Interview } from '../utils/interviews'
import { useClock } from '../utils/useClock'
import '../styles/overview.css'

interface ApiApplication {
  _id: string
  userID: string
  jobTitle: string
  company: string
  status: string
  dateApplied: string
  notes: string
}

function DashboardPage() {
  const session = getSession()
  const userId = session?.user._id
  const now = useClock()
  const [applications, setApplications] = useState<ApiApplication[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [interviews, setInterviews] = useState<Interview[] | null>(null)
  const [interviewError, setInterviewError] = useState('')

  useEffect(() => {
    if (!userId) return
    let current = true
    listInterviews(userId).then(items => {
      if (current) setInterviews(items)
    }).catch((error: Error) => {
      if (current) setInterviewError(error.message)
    })
    return () => { current = false }
  }, [userId])

  const upcoming = interviews?.filter(event => interviewTimestamp(event) >= now).slice(0, 3) ?? []

  useEffect(() => {
    let cancelled = false
    const loadApplications = async () => {
      if (!userId) return
      setLoading(true)
      setError('')
      try {
        const result = await apiFetch<ApiApplication[]>(
          `/api/users/${userId}/applications`
        )
        if (cancelled) return
        if (!result.ok) {
          setError(result.error ?? 'Failed to load applications')
          return
        }
        setApplications(result.data)
      } catch {
        if (!cancelled) setError('Could not connect to the server')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadApplications()
    return () => { cancelled = true }
  }, [userId, refresh])

  const ready = !loading && !error
  const appliedApplications = applications.filter(
    application => application.status === 'applied'
  ).length

  const totalApplications = applications.length

  const interviewingApplications = applications.filter(
    (application) =>
      application.status === 'interviewing'
  ).length

  const offers = applications.filter(
    (application) =>
      application.status === 'offer'
  ).length

  const activeApplications = applications.filter(
    (application) =>
      application.status !== 'rejected'
  )

  const getNextStep = (
    application: ApiApplication
  ) => {
    switch (application.status) {
      case 'interviewing':
        return 'Prepare for your next interview'

      case 'offer':
        return 'Review your offer and next steps'

      case 'applied':
        return 'Check application progress'

      case 'rejected':
        return 'Review notes and move forward'

      default:
        return 'Review application'
    }
  }

  return (
    <div className="overview-page">

      <header className="overview-header">
        <div>
          <p className="overview-eyebrow">
            Overview
          </p>

          <h1>
            Good to see you,{' '}
            {session?.user.firstName}.
          </h1>

          <p className="overview-subtitle">
            Here’s what’s happening with your job search.
          </p>
        </div>

        <Link className="overview-primary-button" to="/applications?add=1">
          + Add application
        </Link>
      </header>

      {loading && <p role="status" className="overview-load-message">Loading applications…</p>}
      {error && (
        <div className="overview-load-message" role="alert">
          {error}{' '}
          <button type="button" className="overview-text-link" onClick={() => setRefresh(value => value + 1)}>Try again</button>
        </div>
      )}
      <section className="overview-summary" aria-label="Application totals" aria-busy={loading}>
        <div className="summary-item">
          <span>Applications</span>
          <strong>{ready ? totalApplications : '—'}</strong>
        </div>

        <div className="summary-item">
          <span>Interviewing</span>
          <strong>{ready ? interviewingApplications : '—'}</strong>
        </div>

        <div className="summary-item">
          <span>Offers</span>
          <strong>{ready ? offers : '—'}</strong>
        </div>
      </section>

      <section className="overview-section">
        <div className="overview-section-heading">
          <div>
            <p className="overview-eyebrow">
              Focus
            </p>

            <h2>Your next steps</h2>
          </div>

          <span className="section-count">
            {ready ? `${activeApplications.length} active` : '—'}
          </span>
        </div>

        <div className="next-step-list">
          {!ready ? null : activeApplications.length === 0 ? (
            <div className="overview-empty">
              <h3>No active applications yet.</h3>

              <p>
                Add an application to start building
                your job search workspace.
              </p>
            </div>
          ) : (
            activeApplications
              .slice(0, 4)
              .map((application) => (
                <Link
                  className="next-step-item"
                  key={application._id}
                  to={`/applications/${application._id}`}
                >
                  <div className="next-step-company">
                    {application.company
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="next-step-content">
                    <div className="next-step-title-row">
                      <div>
                        <h3>{application.company}</h3>

                        <p>
                          {application.jobTitle}
                        </p>
                      </div>

                      <span
                        className={`next-step-status status-${application.status}`}
                      >
                        {application.status}
                      </span>
                    </div>

                    <div className="next-step-action">
                      <span>
                        {getNextStep(application)}
                      </span>

                      <span aria-hidden="true">→</span>
                    </div>
                  </div>
                </Link>
              ))
          )}
        </div>
      </section>

      <section className="overview-grid">

        <div className="overview-panel">
          <div className="overview-section-heading">
            <div>
              <p className="overview-eyebrow">
                Pipeline
              </p>

              <h2>Current application stages</h2>
            </div>
          </div>

          <div className="pipeline-row">
            <div>
              <strong>{ready ? appliedApplications : '—'}</strong>
              <span>Applied</span>
            </div>

            <span className="pipeline-arrow">→</span>

            <div>
              <strong>
                {ready ? interviewingApplications : '—'}
              </strong>
              <span>Interviewing</span>
            </div>

            <span className="pipeline-arrow">→</span>

            <div>
              <strong>{ready ? offers : '—'}</strong>
              <span>Offers</span>
            </div>
          </div>
        </div>

        <div className="overview-panel">
          <div className="overview-section-heading">
            <div>
              <h2>Upcoming interviews</h2>
            </div>
          </div>

          <div className="overview-placeholder">
            {interviewError ? <p role="alert">{interviewError}</p> : interviews === null ? <p>Loading interviews…</p> : (
              upcoming.length ? upcoming.map(event => <p key={event._id}>
                <strong>{event.company} · {event.role}</strong><br />
                {new Date(interviewTimestamp(event)).toLocaleString()}
              </p>) : <p>No upcoming interviews.</p>
            )}
            <Link className="overview-text-link" to="/calendar">View calendar <span aria-hidden="true">↗</span></Link>
          </div>
        </div>

      </section>

    </div>
  )
}

export default DashboardPage
