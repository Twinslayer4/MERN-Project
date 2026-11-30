import { useEffect, useRef, useState } from 'react'
import { deleteInterview, interviewTimestamp, listInterviews, saveInterview, type Interview } from '../utils/interviews'
import { getSession } from '../utils/session'
import { useClock } from '../utils/useClock'
import '../styles/calendar.css'

function CalendarPage() {
  const userId = getSession()?.user._id
  const now = useClock()
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date()

    return new Date(
      today.getFullYear(),
      today.getMonth(),
      1
    )
  })

  const [showScheduleForm, setShowScheduleForm] = useState(false)

  const [newInterview, setNewInterview] = useState({
    company: '',
    role: '',
    type: 'Technical interview',
    date: '',
    time: '',
    notes: '',
  })

  const [events, setEvents] =
    useState<Interview[]>([])

  const [editingInterviewId, setEditingInterviewId] =
    useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pending = useRef(false)

  useEffect(() => {
    if (!userId) return
    let current = true
    listInterviews(userId).then(items => {
      if (current) setEvents(items)
    }).catch((error: Error) => {
      if (current) setLoadError(error.message)
    }).finally(() => {
      if (current) setLoading(false)
    })
    return () => { current = false }
  }, [userId, attempt])

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()

  const firstDayOfMonth = new Date(
    year, month, 1
  ).getDay()

  const daysInMonth = new Date(
    year, month + 1, 0
  ).getDate()

  const totalCells =
    Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7

  const days = Array.from(
    { length: totalCells },
    (_, index) => {
      const day = index - firstDayOfMonth + 1

      return day >= 1 && day <= daysInMonth
        ? day
        : null
    }
  )

  const monthLabel = currentMonth.toLocaleDateString(
    'en-US',
    {
      month: 'long',
      year: 'numeric',
    }
  )

  const today = new Date(now)

  const isToday = (day: number) => {
    return (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    )
  }

  const getEventsForDay = (day: number) => {
    return events.filter((event) => {
      const eventDate = new Date(
        `${event.date}T12:00:00`
      )

      return (
        eventDate.getDate() === day &&
        eventDate.getMonth() === month &&
        eventDate.getFullYear() === year
      )
    }).sort((a, b) => interviewTimestamp(a) - interviewTimestamp(b))
  }

  const handlePreviousMonth = () => {
    setCurrentMonth((current) =>
      new Date(
        current.getFullYear(),
        current.getMonth() - 1,
        1
      )
    )
  }

  const handleNextMonth = () => {
    setCurrentMonth((current) =>
      new Date(
        current.getFullYear(),
        current.getMonth() + 1,
        1
      )
    )
  }

  const handleToday = () => {
    const today = new Date()

    setCurrentMonth(
      new Date(
        today.getFullYear(),
        today.getMonth(),
        1
      )
    )
  }

  const formatInterviewTime = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number)

    const date = new Date()
    date.setHours(hours, minutes, 0, 0)

    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const handleEditInterview = (event: Interview) => {
    if (pending.current || loading || loadError) return
    setEditingInterviewId(event._id)
    setActionError('')

    setNewInterview({
      company: event.company,
      role: event.role,
      type: event.type,
      date: event.date,
      time: event.time,
      notes: event.notes ?? '',
    })

    setShowScheduleForm(true)
  }

  const handleCloseScheduleForm = () => {
    setEditingInterviewId(null)
    setActionError('')

    setNewInterview({
      company: '',
      role: '',
      type: 'Technical interview',
      date: '',
      time: '',
      notes: '',
    })

    setShowScheduleForm(false)
  }

  const submit = async (operation: () => Promise<void>) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setActionError('')
    try {
      await operation()
      handleCloseScheduleForm()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not save your change.')
    } finally {
      setBusy(false)
      pending.current = false
    }
  }

  const handleDeleteInterview = () => {
    if (!editingInterviewId || pending.current || !window.confirm('Delete this interview?')) return
    void submit(async () => {
      await deleteInterview(editingInterviewId)
      setEvents(current => current.filter(event => event._id !== editingInterviewId))
    })
  }

  const handleScheduleInterview = () => {
    if (!userId || !newInterview.company.trim() || !newInterview.role.trim() || !newInterview.date || !newInterview.time) return
    void submit(async () => {
      const interview = await saveInterview(userId, newInterview, editingInterviewId ?? undefined)
      setEvents(current => [...current.filter(event => event._id !== interview._id), interview])
      const date = new Date(`${interview.date}T12:00:00`)
      setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1))
    })
  }

  const upcomingInterviews = events
    .filter((event) =>
      interviewTimestamp(event) >= now
    )
    .sort((a, b) =>
      interviewTimestamp(a) -
      interviewTimestamp(b)
    )

  return (
    <div className="calendar-page">

      <header className="calendar-header">
        <div>
          <p className="calendar-eyebrow">
            Schedule
          </p>

          <h1>Calendar</h1>

          <p className="calendar-subtitle">
            Keep track of interviews and important dates.
          </p>
        </div>

        {!showScheduleForm && (
          <button
            type="button"
            className="calendar-add-button"
            onClick={() => setShowScheduleForm(true)}
            disabled={loading || Boolean(loadError)}
          >
            + Schedule interview
          </button>
        )}

      </header>

      {loading && <p role="status">Loading interviews…</p>}
      {loadError && <p role="alert">{loadError}{' '}
        <button type="button" onClick={() => { setLoadError(''); setLoading(true); setAttempt(value => value + 1) }}>Retry</button>
      </p>}

      {showScheduleForm && (
        <section className="calendar-schedule-panel">

          <div className="calendar-schedule-heading">
            <div>
              <p className="calendar-eyebrow">
                {editingInterviewId !== null
                  ? 'Manage interview'
                  : 'New interview'}
              </p>

              <h2>
                {editingInterviewId !== null
                  ? 'Edit interview'
                  : 'Schedule interview'}
              </h2>
            </div>
          </div>

          <fieldset className="calendar-schedule-grid" disabled={busy} style={{ border: 0, padding: 0, marginInline: 0 }}>

            <div>
              <label htmlFor="calendar-company">
                Company
              </label>

              <input
                id="calendar-company"
                type="text"
                placeholder="Microsoft"
                maxLength={200}
                value={newInterview.company}
                onChange={(event) =>
                  setNewInterview({
                    ...newInterview,
                    company: event.target.value,
                  })
                }
              />
            </div>

            <div>
              <label htmlFor="calendar-role">
                Role
              </label>

              <input
                id="calendar-role"
                type="text"
                placeholder="Software Engineering Intern"
                maxLength={200}
                value={newInterview.role}
                onChange={(event) =>
                  setNewInterview({
                    ...newInterview,
                    role: event.target.value,
                  })
                }
              />
            </div>

            <div>
              <label htmlFor="calendar-type">
                Interview type
              </label>

              <select
                id="calendar-type"
                value={newInterview.type}
                onChange={(event) =>
                  setNewInterview({
                    ...newInterview,
                    type: event.target.value,
                  })
                }
              >
                <option>Recruiter screen</option>
                <option>Technical interview</option>
                <option>Behavioral interview</option>
                <option>On-site interview</option>
                <option>Final interview</option>
              </select>
            </div>

            <div>
              <label htmlFor="calendar-date">
                Date
              </label>

              <input
                id="calendar-date"
                type="date"
                value={newInterview.date}
                onChange={(event) =>
                  setNewInterview({
                    ...newInterview,
                    date: event.target.value,
                  })
                }
              />
            </div>

            <div>
              <label htmlFor="calendar-time">
                Time
              </label>

              <input
                id="calendar-time"
                type="time"
                value={newInterview.time}
                onChange={(event) =>
                  setNewInterview({
                    ...newInterview,
                    time: event.target.value,
                  })
                }
              />
            </div>

            <div>
              <label htmlFor="calendar-notes">Interview notes</label>
              <textarea id="calendar-notes" value={newInterview.notes} maxLength={2000}
                onChange={event => setNewInterview({ ...newInterview, notes: event.target.value })} />
            </div>
          </fieldset>

          <p className="calendar-time-note">Dates and times are shown in your local time.</p>
          {actionError && <p role="alert">{actionError}</p>}

          <div className="calendar-schedule-actions">

            {editingInterviewId !== null && (
              <button
                type="button"
                className="calendar-delete-button"
                onClick={handleDeleteInterview}
                disabled={busy}
              >
                Delete interview
              </button>
            )}

            <div className="calendar-form-buttons">
              <button
                type="button"
                className="calendar-cancel-button"
                onClick={handleCloseScheduleForm}
                disabled={busy}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleScheduleInterview}
                disabled={
                  busy || !newInterview.company.trim() ||
                  !newInterview.role.trim() ||
                  !newInterview.date ||
                  !newInterview.time
                }
              >
                {editingInterviewId !== null
                  ? 'Save changes'
                  : 'Add to calendar'}
              </button>
            </div>

          </div>

        </section>
      )}

      <div className="calendar-layout">

        <section className="calendar-main">

          <div className="calendar-toolbar">
            <div>
              <button
                type="button"
                aria-label="Previous month"
                onClick={handlePreviousMonth}
              >
                ←
              </button>

              <button
                type="button"
                aria-label="Next month"
                onClick={handleNextMonth}
              >
                →
              </button>
            </div>

            <h2>{monthLabel}</h2>

            <button
              type="button"
              onClick={handleToday}
            >
              Today
            </button>
          </div>

          <div className="calendar-weekdays">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          <div className="calendar-grid">

            {days.map((day, index) => {
              if (day === null) {
                return (
                  <div
                    className="calendar-day calendar-day-empty"
                    key={`empty-${index}`}
                  />
                )
              }

              const dayEvents = getEventsForDay(day)

              return (
                <div
                  className={`calendar-day ${
                    isToday(day) ? 'calendar-day-today' : ''
                  }`}
                  key={day}
                >
                  <span className="calendar-day-number">
                    {day}
                  </span>

                  <div className="calendar-day-events">
                    {dayEvents.map((event) => (
                      <button
                        type="button"
                        className="calendar-event"
                        key={event._id}
                        onClick={() => handleEditInterview(event)}
                        disabled={busy || loading || Boolean(loadError)}
                      >
                        <strong>
                          {event.company}
                        </strong>

                        <span>
                          {formatInterviewTime(event.time)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}

          </div>

        </section>

        <aside className="calendar-sidebar">

          <div className="calendar-side-heading">
            <p className="calendar-eyebrow">
              Coming up
            </p>

            <h2>Upcoming interviews</h2>
          </div>

          <div className="upcoming-interview-list">

            {loading && <p role="status">Loading upcoming interviews…</p>}
            {!loading && loadError && <p>Upcoming interviews could not be loaded. Use Retry above.</p>}
            {!loading && !loadError && upcomingInterviews.length === 0 && (
              <div className="calendar-empty-state">
                <h3>No upcoming interviews</h3>

                <p>
                  Schedule an interview to keep track
                  of your upcoming opportunities.
                </p>
              </div>
            )}

            {!loading && !loadError && upcomingInterviews.map((event) => (
              <button
                type="button"
                className="upcoming-interview-card"
                key={event._id}
                onClick={() => handleEditInterview(event)}
                disabled={busy}
                aria-label={`Edit interview with ${event.company}`}
              >
                <span className="upcoming-date">
                  <strong>
                    {new Date(
                      `${event.date}T12:00:00`
                    ).getDate()}
                  </strong>

                  <span>
                    {new Date(
                      `${event.date}T12:00:00`
                    ).toLocaleDateString('en-US', {
                      month: 'short',
                    })}
                  </span>
                </span>

                <span className="upcoming-content">
                  <span className="upcoming-type">
                    {event.type}
                  </span>

                  <strong className="upcoming-company">
                    {event.company}
                  </strong>

                  <span className="upcoming-role">
                    {event.role}
                  </span>

                  <span className="upcoming-time">
                    {formatInterviewTime(event.time)}
                  </span>
                </span>

                <span
                  className="upcoming-edit-icon"
                  aria-hidden="true"
                >
                  ✎
                </span>

              </button>
            ))}

          </div>

          <div className="calendar-integration-note">
            <p className="calendar-eyebrow">
              Calendar storage
            </p>

            <h3>Your saved schedule</h3>

            <p>
              Interviews saved successfully are stored in your account
              and remain available when you return to the calendar.
              Dates and times use your local time.
            </p>
          </div>

        </aside>

      </div>

    </div>
  )
}

export default CalendarPage
