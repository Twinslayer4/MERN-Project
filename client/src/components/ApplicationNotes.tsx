import { useState } from 'react'
import { apiFetch } from '../utils/api'
import '../styles/applicationManagement.css'

interface ApplicationNotesProps {
  applicationId: string
  notes: string
  onSaved: (notes: string) => void
}

const MAX_NOTES_LENGTH = 2000

function ApplicationNotes({ applicationId, notes, onSaved }: ApplicationNotesProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const startEditing = () => {
    setDraft(notes)
    setError('')
    setSaved(false)
    setEditing(true)
  }

  const cancelEditing = () => {
    setDraft(notes)
    setError('')
    setEditing(false)
  }

  const saveNotes = async () => {
    if (saving || draft.length > MAX_NOTES_LENGTH) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const result = await apiFetch<{ notes: string }>(
        `/api/applications/${encodeURIComponent(applicationId)}`,
        { method: 'PATCH', body: { notes: draft.trim() } }
      )
      if (!result.ok) {
        setError(result.error ?? 'Could not save application notes.')
        return
      }
      if (typeof result.data?.notes !== 'string') {
        setError('The server did not return saved notes. Refresh to check the result.')
        return
      }
      onSaved(result.data.notes)
      setEditing(false)
      setSaved(true)
    } catch {
      setError('Could not save notes. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="details-section application-management-notes">
      <div className="application-management-notes-heading">
        <div>
          <p className="details-eyebrow">Notes</p>
          <h2>Application notes</h2>
        </div>
        {!editing && (
          <button type="button" className="application-management-secondary" onClick={startEditing}>
            Edit notes
          </button>
        )}
      </div>
      {editing ? (
        <>
          <label className="application-management-notes-label" htmlFor="application-notes">Your notes</label>
          <textarea
            id="application-notes"
            className="application-management-notes-input"
            value={draft}
            onChange={(event) => { setDraft(event.target.value); setError('') }}
            maxLength={MAX_NOTES_LENGTH}
            disabled={saving}
            placeholder="Add follow-ups, recruiter information or anything you want to remember..."
            rows={6}
          />
          <div className="application-management-notes-actions">
            <span className="application-management-character-count">{draft.length} / {MAX_NOTES_LENGTH}</span>
            <button type="button" className="application-management-secondary" onClick={cancelEditing} disabled={saving}>Cancel</button>
            <button type="button" className="application-management-primary" onClick={saveNotes} disabled={saving || draft.trim() === notes || draft.length > MAX_NOTES_LENGTH}>
              {saving ? 'Saving...' : 'Save notes'}
            </button>
          </div>
        </>
      ) : (
        <div className="details-placeholder application-management-notes-text">
          {notes || 'No notes have been added yet.'}
        </div>
      )}
      {error && <p className="application-management-notes-error" role="alert">{error}</p>}
      {saved && <p className="application-management-notes-success" role="status">Notes saved successfully.</p>}
    </section>
  )
}

export default ApplicationNotes
