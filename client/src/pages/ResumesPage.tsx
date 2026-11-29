import { useEffect, useState } from 'react'
import { apiFetch, apiFetchBlob } from '../utils/api'
import { getSession } from '../utils/session'
import '../styles/resumes.css'

interface ResumeFile {
  _id: string
  userID: string
  originalName: string
  size: number
  uploadedAt: string
}

function ResumesPage() {
  const userId = getSession()?.user._id

  const [resumes, setResumes] = useState<ResumeFile[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const loadResumes = async () => {
      if (!userId) {
        setLoading(false)
        return
      }

      try {
        const result = await apiFetch<ResumeFile[]>(
          `/api/users/${userId}/resumes`
        )

        if (!result.ok) {
          setError(result.error ?? 'Failed to load resumes')
          return
        }

        setResumes(result.data)
      } catch {
        setError('Could not connect to the server')
      } finally {
        setLoading(false)
      }
    }

    loadResumes()
  }, [userId])

  const handleResumeUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0]

    event.target.value = ''
    setError('')

    if (!file || !userId || uploading) {
      return
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Only PDF files are allowed')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Resume cannot exceed 5 MB')
      return
    }

    if (resumes.length >= 5) {
      setError('You can upload a maximum of 5 resumes')
      return
    }

    const formData = new FormData()
    formData.append('resume', file)

    setUploading(true)

    try {
      const result = await apiFetch<ResumeFile>(
        `/api/users/${userId}/resumes`,
        {
          method: 'POST',
          body: formData,
        }
      )

      if (!result.ok) {
        setError(result.error ?? 'Failed to upload resume')
        return
      }

      setResumes((current) => [
        result.data,
        ...current,
      ])
    } catch {
      setError('Could not connect to the server')
    } finally {
      setUploading(false)
    }
  }

    const handleRemoveResume = async (resumeId: string) => {
    if (!window.confirm('Delete this resume?')) {
      return
    }

    setError('')

    try {
      const result = await apiFetch(
        `/api/resumes/${resumeId}`,
        {
          method: 'DELETE',
        }
      )

      if (!result.ok) {
        setError(result.error ?? 'Failed to delete resume')
        return
      }

      setResumes((current) =>
        current.filter(
          (resume) => resume._id !== resumeId
        )
      )
    } catch {
      setError('Could not connect to the server')
    }
  }

  const handleViewResume = async (resumeId: string) => {
    setError('')

    const preview = window.open('', '_blank')

    if (!preview) {
      setError('Please allow pop-ups to view your resume')
      return
    }

    preview.opener = null

    try {
      const blob = await apiFetchBlob(
        `/api/resumes/${resumeId}/file`
      )

      const url = URL.createObjectURL(blob)

      preview.location.href = url

      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (err) {
      preview.close()

      setError(
        err instanceof Error
          ? err.message
          : 'Failed to view resume'
      )
    }
  }

  const handleDownloadResume = async (
    resume: ResumeFile
  ) => {
    setError('')

    try {
      const blob = await apiFetchBlob(
        `/api/resumes/${resume._id}/file`
      )

      const url = URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = resume.originalName

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to download resume'
      )
    }
  }

  return (
    <div className="resumes-page">

      <header className="resumes-header">
        <div>
          <p className="resumes-eyebrow">
            Documents
          </p>

          <h1>Resumes</h1>

          <p className="resumes-subtitle">
            Manage the resumes you use across your job
            search.
          </p>
        </div>
      </header>

      {error && (
        <p className="resume-error" role="alert">
          {error}
        </p>
      )}

      <section className="resumes-summary">

        <div>
          <span>Total resumes</span>
          <strong>{resumes.length}</strong>
        </div>

        <div>
          <span>Used in applications</span>
          <strong>—</strong>
        </div>

        <div>
          <span>Best performing</span>
          <strong>—</strong>
        </div>

      </section>

      <section className="resumes-section">

        <div className="resumes-section-heading">
          <div>
            <p className="resumes-eyebrow">
              Your documents
            </p>

            <h2>Resume library</h2>
          </div>

          <div className="resume-library-controls">
            <span>{resumes.length} / 5 resumes</span>

            {!loading && resumes.length > 0 && resumes.length < 5 && (
              <label className="resumes-empty-upload">
                {uploading ? 'Uploading...' : '+ Upload resume'}

                <input
                  type="file"
                  accept=".pdf"
                  hidden
                  disabled={uploading}
                  onChange={handleResumeUpload}
                />
              </label>
            )}
          </div>
        </div>

        {loading ? (
          <div className="resumes-empty">
            <p>Loading resumes...</p>
          </div>
        ) : resumes.length === 0 ? (
          <div className="resumes-empty">

            <div className="resumes-empty-icon">
              ↑
            </div>

            <h3>No resumes uploaded yet</h3>

            <p>
              Upload a resume to start building your
              document library.
            </p>

            <label className="resumes-empty-upload">
              {uploading ? 'Uploading...' : 'Upload your first resume'}

              <input
                type="file"
                accept=".pdf"
                hidden
                disabled={uploading}
                onChange={handleResumeUpload}
              />
            </label>

            <span>
              PDF only · Maximum 5 MB
            </span>

          </div>
        ) : (
          <div className="resume-library">

            {resumes.map((resume) => (
              <article
                className="resume-library-card"
                key={resume._id}
              >

                <div className="resume-card-icon">
                  DOC
                </div>

                <div className="resume-card-content">

                  <div className="resume-card-heading">
                    <div>
                      <h3>
                        {resume.originalName}
                      </h3>

                      <p>
                        {(
                          resume.size / 1024
                        ).toFixed(0)}{' '}
                        KB
                      </p>
                    </div>

                    <span className="resume-ready-badge">
                      Ready
                    </span>
                  </div>

                  <div className="resume-card-metadata">
                    <div>
                      <span>Applications</span>
                      <strong>—</strong>
                    </div>

                    <div>
                      <span>Interview rate</span>
                      <strong>—</strong>
                    </div>

                    <div>
                      <span>Last used</span>
                      <strong>—</strong>
                    </div>
                  </div>

                  <div className="resume-card-actions">

                    <button
                      type="button"
                      onClick={() => handleViewResume(resume._id)}
                    >
                      View
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadResume(resume)}
                    >
                      Download
                    </button>

                    <button
                      type="button"
                      className="resume-remove-button"
                      onClick={() => handleRemoveResume(resume._id)}
                    >
                      Remove
                    </button>

                  </div>

                </div>

              </article>
            ))}

          </div>
        )}

      </section>

      <section className="resume-insights-panel">

        <div>
          <p className="resumes-eyebrow">
            Coming later
          </p>

          <h2>Resume performance</h2>

          <p>
            Once resumes are connected to applications,
            Nextstep can show which resume versions
            generate the strongest interview results.
          </p>
        </div>

        <div className="resume-insight-preview">

          <div>
            <span>Applications</span>
            <strong>—</strong>
          </div>

          <div>
            <span>Interviews</span>
            <strong>—</strong>
          </div>

          <div>
            <span>Interview rate</span>
            <strong>—</strong>
          </div>

        </div>

      </section>

    </div>
  )
}

export default ResumesPage