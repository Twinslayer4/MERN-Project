import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { apiFetch } from '../utils/api'
import { normalizeJobDescription } from '../utils/jobDescription'
import { listInterviews, saveInterview, type Interview } from '../utils/interviews'
import { getSession } from '../utils/session'
import '../styles/applicationDetails.css'
import CompanyInsights from '../components/CompanyInsights'
import ApplicationNotes from '../components/ApplicationNotes'

interface ApiApplication {
  _id: string
  userID: string
  jobTitle: string
  company: string
  status: string
  dateApplied: string
  notes: string
  jobUrl?: string
  jobDescription?: string
  location?: string
}

function ApplicationDetailsPage() {
  const { id } = useParams()
  const userId = getSession()?.user._id
  const navigate = useNavigate()

  const [application, setApplication] = useState<ApiApplication | null>(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [interviewDate, setInterviewDate] = useState('')
  const [interviewTime, setInterviewTime] = useState('')
  const [interviewType, setInterviewType] = useState('Technical interview')
  const [interviewNotes, setInterviewNotes] = useState('')
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [interviewError, setInterviewError] = useState('')
  const [interviewNotice, setInterviewNotice] = useState('')
  const [savingInterview, setSavingInterview] = useState(false)
  const interviewPending = useRef(false)
  const interviewRevision = useRef(0)
  const [jobDescription, setJobDescription] = useState('')
  const [savingDescription, setSavingDescription] = useState(false)
  const [descriptionError, setDescriptionError] = useState('')
  const [descriptionSaved, setDescriptionSaved] = useState(false)
  const [editingDetails, setEditingDetails] = useState(false)
  const [editLocation, setEditLocation] = useState('')
  const [editJobUrl, setEditJobUrl] = useState('')
  const [savingDetails, setSavingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState('')
  const [editStatus, setEditStatus] = useState('')
  const [editDateApplied, setEditDateApplied] = useState('')
  const [editCompany, setEditCompany] = useState('')
  const [editJobTitle, setEditJobTitle] = useState('')

  useEffect(() => {
    const loadApplication = async () => {
      if (!id) {
        return
      }

      const result = await apiFetch<ApiApplication>(
        `/api/applications/${id}`
      )

      if (!result.ok) {
        console.error(
          'Failed to load application:',
          result.error
        )
        return
      }

      setApplication(result.data)
      setJobDescription(normalizeJobDescription(result.data.jobDescription ?? ''))
    }

    loadApplication()
  }, [id])

  useEffect(() => {
    if (!userId || activeTab !== 'interviews') return
    let current = true
    const startedAt = interviewRevision.current
    listInterviews(userId).then(items => {
      if (current) setInterviews(existing => {
        if (startedAt === interviewRevision.current) return items
        const byId = new Map(items.map(item => [item._id, item]))
        existing.forEach(item => { if (!byId.has(item._id)) byId.set(item._id, item) })
        return [...byId.values()]
      })
    }).catch((error: Error) => { if (current) setInterviewError(error.message) })
    return () => { current = false }
  }, [userId, activeTab])

  if (!application) {
    return (
      <div className="application-details-page">
        Loading application...
      </div>
    )
  }

  const handleSaveInterview = async () => {
    if (!userId || userId !== application.userID || !interviewDate || !interviewTime || interviewPending.current) return
    interviewPending.current = true
    setSavingInterview(true)
    setInterviewError('')
    setInterviewNotice('')
    try {
      const event = await saveInterview(userId, {
        company: application.company, role: application.jobTitle, type: interviewType, date: interviewDate,
        time: interviewTime, notes: interviewNotes, applicationId: application._id,
      })
      interviewRevision.current += 1
      setInterviews(current => [...current.filter(item => item._id !== event._id), event])
      setInterviewDate('')
      setInterviewTime('')
      setInterviewNotes('')
      setInterviewNotice('Interview saved to your calendar.')
    } catch (error) {
      setInterviewError(error instanceof Error ? error.message : 'Could not save the interview.')
    } finally {
      interviewPending.current = false
      setSavingInterview(false)
    }
  }

  const formattedDate = new Date(
    application.dateApplied
  ).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })

  const formatStatus = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  const handleResumeUpload = (
    event: React.ChangeEvent<HTMLInputElement>
    ) => {
      const file = event.target.files?.[0]

      if (!file) {
          return
      }

      setResumeFile(file)
    }

  const handleRemoveResume = () => {
    setResumeFile(null)
  }

  const handleSaveJobDescription = async () => {
    if (!id || savingDescription) {
      return
    }

    setSavingDescription(true)
    setDescriptionError('')
    setDescriptionSaved(false)

    try {
      const result = await apiFetch<ApiApplication>(
        `/api/applications/${id}`,
        {
          method: 'PATCH',
          body: {
            jobDescription: normalizeJobDescription(jobDescription),
          },
        }
      )

      if (!result.ok) {
        setDescriptionError(
          result.error ?? 'Failed to save job description'
        )
        return
      }

      setApplication(result.data)
      setJobDescription(normalizeJobDescription(result.data.jobDescription ?? ''))
      setDescriptionSaved(true)

    } catch {
      setDescriptionError('Could not connect to the server')
    } finally {
      setSavingDescription(false)
    }
  }

  const handleStartEditDetails = () => {
    setEditStatus(application.status)
    setEditDateApplied(application.dateApplied.slice(0, 10))
    setEditCompany(application.company)
    setEditJobTitle(application.jobTitle)
    setEditLocation(application.location ?? '')
    setEditJobUrl(application.jobUrl ?? '')
    setDetailsError('')
    setEditingDetails(true)
  }

  const handleCancelEditDetails = () => {
    setEditingDetails(false)
    setDetailsError('')
  }

  const handleSaveDetails = async () => {
    if (!id || savingDetails) {
      return
    }

    setDetailsError('')

    if (
      !editCompany.trim() ||
      !editJobTitle.trim() ||
      !editDateApplied
    ) {
      setDetailsError(
        'Company, position and date applied are required'
      )
      return
    }

    setSavingDetails(true)

    try {
      const result = await apiFetch<ApiApplication>(
        `/api/applications/${id}`,
        {
          method: 'PATCH',
          body: {
            status: editStatus,
            dateApplied: editDateApplied,
            company: editCompany.trim(),
            jobTitle: editJobTitle.trim(),
            location: editLocation.trim(),
            jobUrl: editJobUrl.trim(),
          },
        },
      )

      if (!result.ok) {
        setDetailsError(
          result.error ?? 'Failed to save application details'
        )
        return
      }

      setApplication(result.data)
      setEditingDetails(false)

    } catch {
      setDetailsError('Could not connect to the server')
    } finally {
      setSavingDetails(false)
    }
  }

  return (
    <div className="application-details-page">

      <button
        type="button"
        className="details-back-button"
        onClick={() => navigate('/applications')}
      >
        ← Applications
      </button>

      <header className="details-header">
        <div>
          <p className="details-eyebrow">
            Application
          </p>

          <h1>{application.company}</h1>

          <p className="details-role">
            {application.jobTitle}
          </p>
        </div>

        <span
          className={`details-status status-${application.status}`}
        >
          {formatStatus(application.status)}
        </span>
      </header>

      <nav className="details-tabs" aria-label="Application detail sections">
        <button
            className={activeTab === 'overview' ? 'active' : ''}
            aria-pressed={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
        >
            Overview
        </button>

        <button
            className={activeTab === 'job-description' ? 'active' : ''}
            aria-pressed={activeTab === 'job-description'}
            onClick={() => setActiveTab('job-description')}
        >
            Job Description
        </button>

        <button
            className={activeTab === 'resume' ? 'active' : ''}
            aria-pressed={activeTab === 'resume'}
            onClick={() => setActiveTab('resume')}
        >
            Resume
        </button>

        <button
            className={activeTab === 'interviews' ? 'active' : ''}
            aria-pressed={activeTab === 'interviews'}
            onClick={() => setActiveTab('interviews')}
        >
          Interviews
        </button>

        <button
            type="button"
            className={
            activeTab === 'company-insights' ? 'active' : ''
            }
            aria-pressed={activeTab === 'company-insights'}
            onClick={() => setActiveTab('company-insights')}
        >
            Company Insights
        </button>
        </nav>

      {activeTab === 'company-insights' && (
        <CompanyInsights
          key={application.company}
          company={application.company}
        />
      )}

      {activeTab === 'overview' && (
        <section className="details-grid">

        <div className="details-main">

          <section className="details-section">
            <p className="details-eyebrow">
              Application Details
            </p>

            <div className="details-overview-heading">
              <h2>Overview</h2>

              {!editingDetails && (
                <button
                  type="button"
                  className="details-edit-button"
                  onClick={handleStartEditDetails}
                >
                  Edit Details
                </button>
              )}
            </div>

            <div className="details-info-grid">

              <div>
                <span>Status</span>

                {editingDetails ? (
                  <select
                    className="details-edit-input"
                    value={editStatus}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditStatus(event.target.value)
                    }
                  >
                    <option value="applied">Applied</option>
                    <option value="interviewing">Interviewing</option>
                    <option value="offer">Offer</option>
                    <option value="rejected">Rejected</option>
                  </select>
                ) : (
                  <strong>
                    {formatStatus(application.status)}
                  </strong>
                )}
              </div>

              <div>
                <span>Date Applied</span>

                {editingDetails ? (
                  <input
                    className="details-edit-input"
                    type="date"
                    value={editDateApplied}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditDateApplied(event.target.value)
                    }
                  />
                ) : (
                  <strong>{formattedDate}</strong>
                )}
              </div>

              <div>
                <span>Company</span>

                {editingDetails ? (
                  <input
                    className="details-edit-input"
                    type="text"
                    value={editCompany}
                    maxLength={200}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditCompany(event.target.value)
                    }
                  />
                ) : (
                  <strong>{application.company}</strong>
                )}
              </div>

              <div>
                <span>Position</span>

                {editingDetails ? (
                  <input
                    className="details-edit-input"
                    type="text"
                    value={editJobTitle}
                    maxLength={200}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditJobTitle(event.target.value)
                    }
                  />
                ) : (
                  <strong>{application.jobTitle}</strong>
                )}
              </div>

              <div>
                <span>Location</span>

                {editingDetails ? (
                  <input
                    className="details-edit-input"
                    type="text"
                    aria-label="Job location"
                    placeholder="e.g. Orlando, FL"
                    value={editLocation}
                    maxLength={500}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditLocation(event.target.value)
                    }
                  />
                ) : (
                  <strong>
                    {application.location || 'Not provided'}
                  </strong>
                )}
              </div>

              <div>
                <span>Job Posting</span>

                {editingDetails ? (
                  <input
                    className="details-edit-input"
                    type="url"
                    aria-label="Job posting URL"
                    placeholder="https://..."
                    value={editJobUrl}
                    maxLength={2048}
                    disabled={savingDetails}
                    onChange={(event) =>
                      setEditJobUrl(event.target.value)
                    }
                  />
                ) : application.jobUrl ? (
                  <a
                    className="details-job-link"
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Original Posting ↗
                  </a>
                ) : (
                  <strong>Not provided</strong>
                )}
              </div>
              {detailsError && (
                <p className="description-error" role="alert">
                  {detailsError}
                </p>
              )}

              {editingDetails && (
                <div className="details-edit-actions">
                  <button
                    type="button"
                    className="details-cancel-button"
                    onClick={handleCancelEditDetails}
                    disabled={savingDetails}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="details-save-button"
                    onClick={handleSaveDetails}
                    disabled={savingDetails}
                  >
                    {savingDetails ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              )}
            </div>
          </section>

          <ApplicationNotes
            key={application._id}
            applicationId={application._id}
            notes={application.notes ?? ''}
            onSaved={(notes) =>
              setApplication((current) =>
                current && current._id === application._id
                  ? {
                      ...current,
                      notes,
                    }
                  : current
              )
            }
          />

        </div>

        <aside className="details-sidebar">

          <section className="details-side-card">
            <p className="details-eyebrow">
              Next step
            </p>

            <h3>
              {application.status === 'interviewing'
                ? 'Prepare for your interview'
                : application.status === 'offer'
                ? 'Review your offer'
                : 'Check application progress'}
            </h3>

            <p>
              Nextstep recommendations will appear
              here as more application data is added.
            </p>
          </section>

          <section className="details-side-card">
            <p className="details-eyebrow">
              Resume
            </p>

            <h3>No Resume Attached</h3>

            <p>
              Attach the resume used for this
              application.
            </p>

            <button type="button">
              Upload Resume
            </button>
          </section>

        </aside>

      </section>
      )}

      {activeTab === 'job-description' && (
        <section className="details-section details-tab-section">
            <div className="details-tab-heading">
            <div>
                <p className="details-eyebrow">
                Position Details
                </p>

                <h2>Job Description</h2>

                <p>
                Save the job posting so Nextstep can compare
                it against your resume and suggest ways to
                stand out.
                </p>
            </div>
            </div>

            {application.jobUrl && (
              <p className="job-description-source">
                Original Source:{' '}

                <a
                  className="details-job-link"
                  href={application.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View Job Posting ↗
                </a>
              </p>
            )}

            <textarea
              className="job-description-input"
              aria-label="Job description"
              placeholder="Paste the job description here..."
              rows={16}
              maxLength={10000}
              value={jobDescription}
              disabled={savingDescription}
              onChange={(event) => {
                setJobDescription(event.target.value)
                setDescriptionSaved(false)
                setDescriptionError('')
              }}
            />

            {descriptionError && (
              <p className="description-error" role="alert">
                {descriptionError}
              </p>
            )}

            {descriptionSaved && (
              <p className="description-saved" role="status">
                Job Description saved successfully.
              </p>
            )}

            <div className="details-tab-actions">
              <button
                type="button"
                onClick={handleSaveJobDescription}
                disabled={
                  savingDescription ||
                  jobDescription === (application.jobDescription ?? '')
                }
              >
                {savingDescription
                  ? 'Saving...'
                  : 'Save job Description'}
              </button>
            </div>
        </section>
      )}

      {activeTab === 'resume' && (
        <section className="details-section details-tab-section">
            <div className="details-tab-heading">
            <div>
                <p className="details-eyebrow">
                Documents
                </p>

                <h2>Resume</h2>

                <p>
                Attach the resume you used for this application.
                Later, Nextstep can compare it with the job
                description and provide tailored suggestions.
                </p>
            </div>
            </div>

            {!resumeFile ? (
            <div className="resume-upload-area">
                <div className="resume-upload-icon">
                ↑
                </div>

                <h3>No resume attached</h3>

                <p>
                Upload the resume used for this application.
                </p>

                <label className="resume-upload-button">
                Upload Resume

                <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleResumeUpload}
                    className="visually-hidden"
                />
                </label>

                <span className="resume-file-types">
                PDF, DOC, or DOCX
                </span>
            </div>
            ) : (
            <div className="resume-file-card">
                <div className="resume-file-icon">
                PDF
                </div>

                <div className="resume-file-info">
                <strong>{resumeFile.name}</strong>

                <span>
                    {(resumeFile.size / 1024).toFixed(0)} KB
                </span>
                </div>

                <div className="resume-file-actions">
                <label>
                    Replace

                    <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleResumeUpload}
                    className="visually-hidden"
                    />
                </label>

                <button
                    type="button"
                    onClick={handleRemoveResume}
                >
                    Remove
                </button>
                </div>
            </div>
            )}

            <div className="resume-analysis-panel">
            <div>
                <p className="details-eyebrow">
                Resume analysis
                </p>

                <h3>Tailored feedback</h3>

                <p>
                Once resume analysis is connected, this section
                can show match score, missing skills, and ways to
                improve your resume for this company.
                </p>
            </div>

            <span className="coming-soon-badge">
                Coming soon
            </span>
            </div>
        </section>
        )}

        {activeTab === 'interviews' && (
            <section className="details-section details-tab-section">
                <div className="details-tab-heading">
                <div>
                    <p className="details-eyebrow">
                    Schedule
                    </p>

                    <h2>Interview</h2>

                    <p>
                    Keep interview details connected to this application.
                    Scheduled interviews appear in your calendar.
                    </p>
                </div>
                </div>

                <div className="interview-form-grid">

                <div className="interview-field">
                    <label htmlFor="interview-date">
                    Date
                    </label>

                    <input
                    id="interview-date"
                    type="date"
                    value={interviewDate}
                    onChange={(event) =>
                        setInterviewDate(event.target.value)
                    }
                    />
                </div>

                <div className="interview-field">
                    <label htmlFor="interview-time">
                    Time
                    </label>

                    <input
                    id="interview-time"
                    type="time"
                    value={interviewTime}
                    onChange={(event) =>
                        setInterviewTime(event.target.value)
                    }
                    />
                </div>

                <div className="interview-field">
                    <label htmlFor="interview-type">
                    Interview type
                    </label>

                    <select
                    id="interview-type"
                    value={interviewType}
                    onChange={(event) =>
                        setInterviewType(event.target.value)
                    }
                    >
                    <option>
                        Recruiter screen
                    </option>

                    <option>
                        Technical interview
                    </option>

                    <option>
                        Behavioral interview
                    </option>

                    <option>
                        On-site interview
                    </option>

                    <option>
                        Final interview
                    </option>
                    </select>
                </div>

                </div>

                <div className="interview-notes-field">
                <label htmlFor="interview-notes">
                    Preparation notes
                </label>

                <textarea
                    id="interview-notes"
                    rows={7}
                    maxLength={2000}
                    placeholder="Topics to review, interviewer names, links, questions to ask..."
                    value={interviewNotes}
                    onChange={(event) =>
                    setInterviewNotes(event.target.value)
                    }
                />
                </div>

                <div className="details-tab-actions">
                <button type="button" onClick={handleSaveInterview}
                  disabled={savingInterview || !interviewDate || !interviewTime || userId !== application.userID}>
                    {savingInterview ? 'Saving…' : 'Save interview'}
                </button>
                </div>

                {interviewError && <p role="alert">{interviewError}</p>}
                {interviewNotice && <p role="status">{interviewNotice}</p>}
                {interviews.filter(event => event.applicationId === application._id).map(event => (
                  <p key={event._id}>{event.type} · {event.date} · {event.time}</p>
                ))}
                <button type="button" onClick={() => navigate('/calendar')}>View calendar</button>
            </section>
        )}
    </div>
  )
}

export default ApplicationDetailsPage
