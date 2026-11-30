import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../utils/api'

interface ResumeFile {
  _id: string
  originalName: string
}

interface Recommendations {
  summary: string
  matchedSkills: string[]
  missingSkills: string[]
  projects: { title: string; description: string; difficulty: string; features: string[] }[]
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
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pending = useRef(false)

  useEffect(() => {
    let current = true
    apiFetch<ResumeFile[]>(`/api/users/${encodeURIComponent(userId)}/resumes`).then(response => {
      if (!response.ok) throw new Error(response.error)
      if (current) setResumes(response.data)
    }).catch((err: Error) => { if (current) setError(err.message) })
    return () => { current = false }
  }, [userId, attempt])

  useEffect(() => {
    if (!resumeId) return
    let current = true
    const route = `/api/recommendations/${encodeURIComponent(resumeId)}?applicationId=${encodeURIComponent(applicationId)}`
    apiFetch<{ recommendations: Recommendations }>(route).then(response => {
      if (!response.ok && response.status !== 404) throw new Error(response.error)
      if (current) setResult(response.ok ? response.data.recommendations : null)
    }).catch((err: Error) => { if (current) setError(err.message) })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [applicationId, resumeId])

  async function generate() {
    if (!resumeId || !descriptionSaved || pending.current) return
    pending.current = true
    setGenerating(true)
    setError('')
    try {
      const response = await apiFetch<{ recommendations: Recommendations }>('/api/recommendations/analyze', {
        method: 'POST', body: { resumeId, applicationId },
      })
      if (!response.ok) throw new Error(response.error)
      setResult(response.data.recommendations)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate recommendations.')
    } finally {
      pending.current = false
      setGenerating(false)
    }
  }

  return <section className="details-section details-tab-section">
    <div className="details-tab-heading"><div>
      <h2>Resume recommendations</h2>
      <p>Compare a saved resume with this application’s job description.</p>
    </div></div>
    {!descriptionSaved && <p>Save a job description to generate recommendations.</p>}
    {error && <p role="alert">{error}</p>}
    {resumes === null && !error && <p role="status">Loading resumes…</p>}
    {resumes === null && error && <button type="button" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry loading resumes</button>}
    {resumes?.length === 0 && <Link to="/resumes">Open Resumes</Link>}
    {Boolean(resumes?.length) && <div className="details-tab-actions">
      <label htmlFor="recommendations-resume">Select a resume</label>
      <select id="recommendations-resume" value={resumeId} disabled={generating} onChange={event => {
        setResult(null)
        setError('')
        setLoading(Boolean(event.target.value))
        setResumeId(event.target.value)
      }}>
        <option value="">Choose a resume</option>
        {resumes?.map(resume => <option key={resume._id} value={resume._id}>{resume.originalName}</option>)}
      </select>
      <button type="button" onClick={generate} disabled={!resumeId || !descriptionSaved || loading || generating}>
        {generating ? 'Generating recommendations…' : 'Generate recommendations'}
      </button>
    </div>}
    {loading && <p role="status">Loading saved recommendations…</p>}
    {result && <div>
      <p>{result.summary}</p>
      {!!result.matchedSkills?.length && <p><strong>Matched skills</strong> · {result.matchedSkills.join(', ')}</p>}
      {!!result.missingSkills?.length && <p><strong>Skills to develop</strong> · {result.missingSkills.join(', ')}</p>}
      {result.projects?.map((project, index) => <article className="resume-analysis-panel" key={index}>
        <div><h3>{project.title}</h3><p>{project.description}</p><p>{project.difficulty}</p>
          <ul>{project.features?.map((feature, i) => <li key={i}>{feature}</li>)}</ul>
        </div>
      </article>)}
    </div>}
  </section>
}
