import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../utils/api'
import '../styles/resumeRecommendations.css'

interface ResumeFile {
  _id: string
  originalName: string
}

interface Recommendations {
  summary: string
  matchedSkills: string[]
  missingSkills: string[]
  resumeSuggestions?: string[] // Older saved results may only contain portfolio projects.
}

function Skills({ title, skills, kind, empty }: {
  title: string
  skills: string[]
  kind: 'matched' | 'missing'
  empty: string
}) {
  return <section className="resume-feedback-card">
    <h3>{title}</h3>
    {skills.length ? <ul className={`resume-feedback-skills ${kind}`}>
      {skills.map((skill, i) => <li key={i}>{skill}</li>)}
    </ul> : <p>{empty}</p>}
  </section>
}

export default function ResumeRecommendations({ userId, applicationId, descriptionSaved }: {
  userId: string
  applicationId: string
  descriptionSaved: boolean
}) {
  const [resumes, setResumes] = useState<ResumeFile[] | null>(null)
  const [resumeId, setResumeId] = useState('')
  const [result, setResult] = useState<Recommendations | null>(null)
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [resumeError, setResumeError] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pending = useRef(false)

  useEffect(() => {
    let current = true
    apiFetch<ResumeFile[]>(`/api/users/${encodeURIComponent(userId)}/resumes`).then(response => {
      if (!response.ok || !Array.isArray(response.data)) throw new Error(response.error || 'Could not load resumes.')
      if (current) setResumes(response.data)
    }).catch((err: unknown) => {
      if (current) setResumeError(err instanceof Error ? err.message : 'Could not load resumes.')
    })
    return () => { current = false }
  }, [userId, attempt])

  useEffect(() => {
    if (!resumeId) return
    let current = true
    const route = `/api/recommendations/${encodeURIComponent(resumeId)}?applicationId=${encodeURIComponent(applicationId)}`
    apiFetch<{ recommendations: Recommendations }>(route).then(response => {
      if (!response.ok && response.status !== 404) throw new Error(response.error || 'Could not load saved feedback.')
      if (current) setResult(response.ok ? response.data.recommendations : null)
    }).catch((err: unknown) => {
      if (current) setError(err instanceof Error ? err.message : 'Could not load saved feedback.')
    }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [applicationId, resumeId])

  async function generate() {
    if (!resumeId || !descriptionSaved || loading || pending.current) return
    pending.current = true
    setGenerating(true)
    setError('')
    try {
      const response = await apiFetch<{ recommendations: Recommendations }>('/api/recommendations/analyze', {
        method: 'POST', body: { resumeId, applicationId },
      })
      if (!response.ok) throw new Error(response.error || 'Could not generate feedback.')
      setResult(response.data.recommendations)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate feedback.')
    } finally {
      pending.current = false
      setGenerating(false)
    }
  }

  const suggestions = result?.resumeSuggestions ?? []

  return <section className="details-section details-tab-section resume-feedback">
    <div className="details-tab-heading"><div>
      <p className="details-eyebrow">Resume Analysis</p>
      <h2>Tailored Resume Feedback</h2>
      <p>Compare a saved resume with this application’s job description.</p>
    </div></div>
    {!descriptionSaved && <p className="resume-feedback-notice">Save a job description in the Job Description tab before generating feedback.</p>}
    {resumeError && <p className="resume-feedback-error" role="alert">{resumeError}</p>}
    {resumes === null && !resumeError && <p role="status">Loading resumes…</p>}
    {resumes === null && resumeError && <button className="resume-feedback-button" type="button" onClick={() => { setResumeError(''); setAttempt(value => value + 1) }}>Retry Loading Resumes</button>}
    {resumes?.length === 0 && <div className="resume-feedback-notice">
      <p>Upload a PDF resume before requesting feedback.</p>
      <Link to="/resumes">Open Resumes</Link>
    </div>}
    {Boolean(resumes?.length) && <div className="resume-feedback-form">
      <label htmlFor="recommendations-resume">Select a Resume</label>
      <select id="recommendations-resume" value={resumeId} disabled={generating} onChange={event => {
        setResult(null)
        setError('')
        setLoading(Boolean(event.target.value))
        setResumeId(event.target.value)
      }}>
        <option value="">Choose a resume</option>
        {resumes?.map(resume => <option key={resume._id} value={resume._id}>{resume.originalName}</option>)}
      </select>
      <p className="resume-feedback-hint">Generating feedback sends the extracted resume text and saved job description to Google Gemini. Only submit information you are comfortable sharing. Feedback is AI-generated; verify suggestions before using them.</p>
      <button className="resume-feedback-button" type="button" onClick={generate} disabled={!resumeId || !descriptionSaved || loading || generating}>
        {generating ? 'Generating Feedback…' : result ? 'Regenerate Feedback' : 'Generate Feedback'}
      </button>
    </div>}
    {error && <p className="resume-feedback-error" role="alert">{error}</p>}
    {loading && <p role="status" className="resume-feedback-notice">Loading saved feedback…</p>}
    {generating && <p role="status" className="resume-feedback-notice">Analyzing your resume against the saved job description. This may take a moment.</p>}
    {resumeId && !loading && !generating && !result && !error && <p className="resume-feedback-hint">No saved feedback for this resume and application yet.</p>}
    {result && <div className="resume-feedback-results" aria-label="Resume feedback results">
      <div className="resume-feedback-results-heading">
        <h3>Saved Feedback</h3>
        <p>Regenerate after changing the job description to refresh the analysis.</p>
      </div>
      <section className="resume-feedback-card">
        <h3>Resume Summary</h3>
        <p>{result.summary}</p>
      </section>
      <div className="resume-feedback-grid">
        <Skills title="Matched Skills" skills={result.matchedSkills ?? []} kind="matched" empty="No matching skills were identified." />
        <Skills title="Skills Not Evidenced" skills={result.missingSkills ?? []} kind="missing" empty="No additional skill gaps were identified." />
      </div>
      <section className="resume-feedback-card">
        <h3>Resume Improvement Suggestions</h3>
        {suggestions.length ? <ol className="resume-feedback-suggestions">
          {suggestions.map((suggestion, i) => <li key={i}>{suggestion}</li>)}
        </ol> : <p>This saved analysis predates tailored resume suggestions. Select Regenerate Feedback for an updated analysis.</p>}
      </section>
    </div>}
  </section>
}
