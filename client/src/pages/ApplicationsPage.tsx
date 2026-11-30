import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getSession } from '../utils/session'
import { apiFetch } from '../utils/api'
import { normalizeJobDescription } from '../utils/jobDescription'
import '../styles/applications.css'
import '../styles/applicationManagement.css'

interface Application {
  id: string
  company: string
  role: string
  status: string
  dateApplied: string
}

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

interface ImportedJob {
  jobTitle: string
  company: string
  description: string
  location?: string
}

type SortOrder = 'newest' | 'oldest' | 'company-asc' | 'company-desc' | 'status'
const STATUS_ORDER = ['applied', 'interviewing', 'offer', 'rejected']

function ApplicationsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const userId = getSession()?.user._id

  const [company, setCompany] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('applied')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const [jobUrl, setJobUrl] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importedJob, setImportedJob] = useState<ImportedJob | null>(null)
  const [savingApplication, setSavingApplication] = useState(false)
  const showAddForm = searchParams.get('add') === '1'
  const setShowAddForm = (open: boolean) => {
    const next = new URLSearchParams(searchParams)
    if (open) next.set('add', '1')
    else next.delete('add')
    setSearchParams(next, { replace: true })
  }

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editCompany, setEditCompany] = useState('')
  const [editRole, setEditRole] = useState('')

  const [applications, setApplications] = useState<Application[]>([])

  useEffect(() => {
    const loadApplications = async () => {
      if (!userId) {
        return
      }

      const result = await apiFetch<ApiApplication[]>(
        `/api/users/${userId}/applications`
      )

      if (!result.ok) {
        console.error(
          'Failed to load applications:',
          result.error
        )
        return
      }

      const loadedApplications: Application[] =
        result.data.map((application) => ({
          id: application._id,
          company: application.company,
          role: application.jobTitle,
          status: application.status,
          dateApplied: application.dateApplied,
        }))

      setApplications(loadedApplications)
    }

    loadApplications()
  }, [userId])

  const handleImportJob = async () => {
    setImportError('')
    setImportedJob(null)
    const url = jobUrl.trim()
    if (!url || importing || savingApplication) return

    try {
      const parsedUrl = new URL(url)
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        setImportError('Please enter a valid job posting URL')
        return
      }
    } catch {
      setImportError('Please enter a valid job posting URL')
      return
    }

    setImporting(true)
    try {
      const result = await apiFetch<ImportedJob>('/api/lookup/job', {
        method: 'POST',
        body: { url },
      })
      if (!result.ok) {
        setImportError(result.error ?? 'Failed to import job posting')
        return
      }
      if (result.data.company) setCompany(result.data.company)
      if (result.data.jobTitle) setRole(result.data.jobTitle)
      setImportedJob({ ...result.data, description: normalizeJobDescription(result.data.description ?? '') })
    } catch {
      setImportError('Could not import the job posting')
    } finally {
      setImporting(false)
    }
  }

  const handleAddApplication = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()
    if (!userId || importing || savingApplication) return
    setImportError('')
    setSavingApplication(true)

    try {
      const result = await apiFetch<ApiApplication>(
        `/api/users/${userId}/applications`,
        {
          method: 'POST',
          body: {
            company: company.trim(),
            jobTitle: role.trim(),
            status,
            jobUrl: jobUrl.trim(),
            jobDescription: importedJob?.description ?? '',
            location: importedJob?.location ?? '',
          },
        }
      )
      if (!result.ok) {
        setImportError(result.error ?? 'Failed to save application')
        return
      }
      const savedApplication: Application = {
        id: result.data._id,
        company: result.data.company,
        role: result.data.jobTitle,
        status: result.data.status,
        dateApplied: result.data.dateApplied,
      }
      setApplications((current) => [savedApplication, ...current])
      setCompany('')
      setRole('')
      setStatus('applied')
      setJobUrl('')
      setImportedJob(null)
      setShowAddForm(false)
    } catch {
      setImportError('Could not save the application. Please try again.')
    } finally {
      setSavingApplication(false)
    }
  }

  const handleStatusChange = async (
  applicationId: string,
  newStatus: string
  ) => {
    const result = await apiFetch<ApiApplication>(
      `/api/applications/${applicationId}`,
      {
        method: 'PATCH',
        body: {
          status: newStatus,
        },
      }
    )

    if (!result.ok) {
      console.error(
        'Failed to update application status:',
        result.error
      )
      return
    }

    setApplications((currentApplications) =>
      currentApplications.map((application) =>
        application.id === applicationId
          ? {
              ...application,
              status: result.data.status,
            }
          : application
      )
    )
  }

  const handleStartEdit = (application: Application) => {
    setEditingId(application.id)
    setEditCompany(application.company)
    setEditRole(application.role)
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditCompany('')
    setEditRole('')
  }

  const handleSaveEdit = async (applicationId: string) => {
    if (!editCompany.trim() || !editRole.trim()) {
      return
    }

    const result = await apiFetch<ApiApplication>(
      `/api/applications/${applicationId}`,
      {
        method: 'PATCH',
        body: {
          company: editCompany,
          jobTitle: editRole,
        },
      }
    )
  

    if(!result.ok) {
      console.error('Failed to edit application', result.error)
      return
    }

    setApplications((currentApplications) => 
      currentApplications.map((application) => 
        application.id === applicationId 
          ? {
            ...application,
            company: result.data.company,
            role: result.data.jobTitle,
            }
          : application
        )
      )

    handleCancelEdit()
  }

  const handleDeleteApplication = async (applicationId: string) => {
    const result = await apiFetch(
      `/api/applications/${applicationId}`,
      {
        method: 'DELETE',
      }
    )

    if (!result.ok) {
      console.error(
        'Failed to delete application:',
        result.error
      )
      return
    }

    setApplications((currentApplications) =>
      currentApplications.filter(
        (application) => application.id !== applicationId
      )
    )
  }

  const filteredApplications = applications.filter(
    (application) => {
      const matchesStatus =
        filter === 'all' ||
        application.status === filter

      const searchTerm = search.trim().toLowerCase()

      const matchesSearch =
        application.company
          .toLowerCase()
          .includes(searchTerm) ||
        application.role
          .toLowerCase()
          .includes(searchTerm)

      return matchesStatus && matchesSearch
    }
  ).sort((a, b) => {
    const dateDifference = new Date(b.dateApplied).getTime() -
      new Date(a.dateApplied).getTime()

    switch (sortOrder) {
      case 'oldest':
        return -dateDifference
      case 'company-asc':
        return a.company.localeCompare(b.company, 'en', { sensitivity: 'base' }) || dateDifference
      case 'company-desc':
        return b.company.localeCompare(a.company, 'en', { sensitivity: 'base' }) || dateDifference
      case 'status':
        return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || dateDifference
      default:
        return dateDifference
    }
  })

  const interviewingApplications = applications.filter(
    (application) => application.status === 'interviewing'
  ).length

  const offerApplications = applications.filter(
    (application) => application.status === 'offer'
  ).length

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }

  return (
    <div className="applications-page">

      <header className="applications-header">
        <div>
          <p className="applications-eyebrow">
            Job search
          </p>

          <h1>Applications</h1>

          <p className="applications-subtitle">
            Track every opportunity in one place.
          </p>
        </div>

        <button
          type="button"
          className="applications-add-button"
          disabled={importing || savingApplication}
          aria-expanded={showAddForm}
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {showAddForm ? 'Close' : '+ Add application'}
        </button>
      </header>

      {showAddForm && (
        <section className="add-application-panel">
          <div className="add-panel-heading">
            <div>
              <p className="applications-eyebrow">
                New opportunity
              </p>

              <h2>Add an application</h2>
            </div>
          </div>

          <div className="job-import-section">
            <div className="applications-field">
              <label htmlFor="job-url">Job posting URL (optional)</label>
              <div className="job-import-row">
                <input
                  id="job-url"
                  type="url"
                  placeholder="Paste a link to a job posting..."
                  value={jobUrl}
                  disabled={importing || savingApplication}
                  onChange={(event) => {
                    setJobUrl(event.target.value)
                    setImportedJob(null)
                    setImportError('')
                  }}
                />
                <button
                  type="button"
                  className="job-import-button"
                  onClick={handleImportJob}
                  disabled={importing || savingApplication || !jobUrl.trim()}
                >
                  {importing ? 'Importing...' : 'Import'}
                </button>
              </div>
              <p className="job-import-hint">
                Import job information automatically or enter your application details manually below.
              </p>
            </div>
            {importError && <p className="job-import-error" role="alert">{importError}</p>}
            {importedJob && (
              <div className="job-import-preview">
                <p className="job-import-success">Job information retrieved. Review the details before saving.</p>
                <p className="job-import-location">Location: {importedJob.location || 'Not available from importer'}</p>
                <h3>Job description preview</h3>
                <div className="job-import-description">{importedJob.description || 'No job description could be retrieved.'}</div>
                <p className="job-import-hint">The imported job description and location will be saved with this application when available.</p>
              </div>
            )}
          </div>

          <form
            className="applications-form"
            onSubmit={handleAddApplication}
          >
            <div className="applications-field">
              <label htmlFor="company">
                Company
              </label>

              <input
                id="company"
                type="text"
                placeholder="e.g. Microsoft"
                value={company}
                onChange={(event) =>
                  setCompany(event.target.value)
                }
                required
              />
            </div>

            <div className="applications-field">
              <label htmlFor="role">
                Job title
              </label>

              <input
                id="role"
                type="text"
                placeholder="e.g. Software Engineer Intern"
                value={role}
                onChange={(event) =>
                  setRole(event.target.value)
                }
                required
              />
            </div>

            <div className="applications-field">
              <label htmlFor="status">
                Status
              </label>

              <select
                id="status"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value)
                }
              >
                <option value="applied">
                  Applied
                </option>

                <option value="interviewing">
                  Interviewing
                </option>

                <option value="offer">
                  Offer
                </option>

                <option value="rejected">
                  Rejected
                </option>
              </select>
            </div>

            <button
              type="submit"
              className="applications-save-button"
              disabled={importing || savingApplication}
            >
              {savingApplication ? 'Saving...' : 'Save application'}
            </button>
          </form>
        </section>
      )}

      <section className="applications-status-tabs">
        <button
          type="button"
          className={filter === 'all' ? 'active' : ''}
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
        >
          All
          <span>{applications.length}</span>
        </button>

        <button
          type="button"
          className={filter === 'applied' ? 'active' : ''}
          aria-pressed={filter === 'applied'}
          onClick={() => setFilter('applied')}
        >
          Applied
          <span>
            {
              applications.filter(
                (application) =>
                  application.status === 'applied'
              ).length
            }
          </span>
        </button>

        <button
          type="button"
          className={
            filter === 'interviewing' ? 'active' : ''
          }
          aria-pressed={filter === 'interviewing'}
          onClick={() => setFilter('interviewing')}
        >
          Interviewing
          <span>{interviewingApplications}</span>
        </button>

        <button
          type="button"
          className={filter === 'offer' ? 'active' : ''}
          aria-pressed={filter === 'offer'}
          onClick={() => setFilter('offer')}
        >
          Offers
          <span>{offerApplications}</span>
        </button>

        <button
          type="button"
          className={filter === 'rejected' ? 'active' : ''}
          aria-pressed={filter === 'rejected'}
          onClick={() => setFilter('rejected')}
        >
          Rejected
          <span>{applications.filter((application) => application.status === 'rejected').length}</span>
        </button>
      </section>

      <div className="applications-toolbar">
        <div className="applications-search">
          <span>⌕</span>

          <input
            type="search"
            aria-label="Search applications by company or job title"
            placeholder="Search company or role..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </div>

        <div className="application-management-list-controls">
          <div className="application-management-sort">
            <label htmlFor="application-sort">Sort by</label>
            <select
              id="application-sort"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="company-asc">Company (A–Z)</option>
              <option value="company-desc">Company (Z–A)</option>
              <option value="status">Status</option>
            </select>
          </div>
          <span className="applications-result-count" aria-live="polite">
            {filteredApplications.length}{' '}
            {filteredApplications.length === 1 ? 'application' : 'applications'}
          </span>
          {(search || filter !== 'all' || sortOrder !== 'newest') && (
            <button type="button" className="application-management-clear" onClick={() => {
              setSearch('')
              setFilter('all')
              setSortOrder('newest')
            }}>Reset</button>
          )}
        </div>
      </div>

      <section className="applications-list">

        <div className="applications-list-header">
          <span>Company</span>
          <span>Role</span>
          <span>Status</span>
          <span>Applied</span>
          <span>Actions</span>
        </div>

        {filteredApplications.length === 0 ? (
          <div className="applications-empty">
            <h3>No applications found.</h3>

            <p>
              Try another filter or add a new opportunity.
            </p>
          </div>
        ) : (
          filteredApplications.map((application) => (
            <div
              className="application-row"
              key={application.id}
            >
              <div className="application-company">
                <div className="company-avatar">
                  {application.company
                    .charAt(0)
                    .toUpperCase()}
                </div>

                {editingId === application.id ? (
                  <input
                    aria-label="Edit company"
                    value={editCompany}
                    onChange={(event) =>
                      setEditCompany(event.target.value)
                    }
                  />
                ) : (
                  <button
                    type="button"
                    className="application-company-link"
                    onClick={() =>
                      navigate(`/applications/${application.id}`)
                    }
                  >
                    {application.company}
                  </button>
                )}
              </div>

              <div className="application-role">
                {editingId === application.id ? (
                  <input
                    aria-label="Edit job title"
                    value={editRole}
                    onChange={(event) =>
                      setEditRole(event.target.value)
                    }
                  />
                ) : (
                  application.role
                )}
              </div>

              <div>
                <select
                  className={`application-status status-${application.status}`}
                  aria-label={`Status for ${application.company} ${application.role}`}
                  value={application.status}
                  onChange={(event) =>
                    handleStatusChange(
                      application.id,
                      event.target.value
                    )
                  }
                >
                  <option value="applied">
                    Applied
                  </option>

                  <option value="interviewing">
                    Interviewing
                  </option>

                  <option value="offer">
                    Offer
                  </option>

                  <option value="rejected">
                    Rejected
                  </option>
                </select>
              </div>

              <div className="application-date">
                {formatDate(application.dateApplied)}
              </div>

              <div className="application-actions">
                {editingId === application.id ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveEdit(application.id)
                      }
                    >
                      Save
                    </button>

                    <button
                      type="button"
                      onClick={handleCancelEdit}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        handleStartEdit(application)
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="delete-button"
                      onClick={() =>
                        handleDeleteApplication(
                          application.id
                        )
                      }
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}

      </section>

    </div>
  )
}

export default ApplicationsPage
