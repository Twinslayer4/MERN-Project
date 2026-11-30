import { useState } from 'react'
import '../styles/calendar.css'

interface CalendarEvent {
  id: number
  company: string
  role: string
  type: string
  date: string
  time: string
}

function CalendarPage() {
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
  })

  const [events, setEvents] =
    useState<CalendarEvent[]>([])

  const [editingInterviewId, setEditingInterviewId] =
    useState<number | null>(null)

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

  const today = new Date()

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
    })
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

  const handleEditInterview = (event: CalendarEvent) => {
    setEditingInterviewId(event.id)

    setNewInterview({
      company: event.company,
      role: event.role,
      type: event.type,
      date: event.date,
      time: event.time,
    })

    setShowScheduleForm(true)
  }

  const handleCloseScheduleForm = () => {
    setEditingInterviewId(null)

    setNewInterview({
      company: '',
      role: '',
      type: 'Technical interview',
      date: '',
      time: '',
    })

    setShowScheduleForm(false)
  }

  const handleDeleteInterview = () => {
    if (editingInterviewId === null) {
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this interview?'
    )

    if (!confirmed) {
      return
    }

    setEvents((current) =>
      current.filter(
        (event) => event.id !== editingInterviewId
      )
    )

    handleCloseScheduleForm()
  }
  
  const handleScheduleInterview = () => {
    if (
      !newInterview.company.trim() ||
      !newInterview.role.trim() ||
      !newInterview.date ||
      !newInterview.time
    ) {
      return
    }

    const interview: CalendarEvent = {
      id: editingInterviewId ?? Date.now(),
      company: newInterview.company.trim(),
      role: newInterview.role.trim(),
      type: newInterview.type,
      date: newInterview.date,
      time: newInterview.time,
    }

    if (editingInterviewId !== null) {
      setEvents((current) =>
        current.map((event) =>
          event.id === editingInterviewId
            ? interview
            : event
        )
      )
    } else {
      setEvents((current) => [
        ...current,
        interview,
      ])
    }

    const interviewDate = new Date(
      `${interview.date}T12:00:00`
    )

    setCurrentMonth(
      new Date(
        interviewDate.getFullYear(),
        interviewDate.getMonth(),
        1
      )
    )

    handleCloseScheduleForm()
  }
  
  const getInterviewTimestamp = (
    event: CalendarEvent
  ) => {
    return new Date(
      `${event.date}T${event.time}:00`
    ).getTime()
  }

  const upcomingInterviews = events
    .filter((event) =>
      getInterviewTimestamp(event) >= Date.now()
    )
    .sort((a, b) =>
      getInterviewTimestamp(a) -
      getInterviewTimestamp(b)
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
          >
            + Schedule interview
          </button>
        )}

      </header>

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

          <div className="calendar-schedule-grid">

            <div>
              <label htmlFor="calendar-company">
                Company
              </label>

              <input
                id="calendar-company"
                type="text"
                placeholder="Microsoft"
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

          </div>

          <div className="calendar-schedule-actions">

            {editingInterviewId !== null && (
              <button
                type="button"
                className="calendar-delete-button"
                onClick={handleDeleteInterview}
              >
                Delete interview
              </button>
            )}

            <div className="calendar-form-buttons">
              <button
                type="button"
                className="calendar-cancel-button"
                onClick={handleCloseScheduleForm}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleScheduleInterview}
                disabled={
                  !newInterview.company.trim() ||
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
                        key={event.id}
                        onClick={() => handleEditInterview(event)}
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

            {upcomingInterviews.length === 0 && (
              <div className="calendar-empty-state">
                <h3>No upcoming interviews</h3>

                <p>
                  Schedule an interview to keep track
                  of your upcoming opportunities.
                </p>
              </div>
            )}

            {upcomingInterviews.map((event) => (
              <button
                type="button"
                className="upcoming-interview-card"
                key={event.id}
                onClick={() => handleEditInterview(event)}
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

            <h3>Temporary schedule</h3>

            <p>
              Scheduled interviews are currently temporary.
              They will not be retained after refreshing
              or leaving this page.
            </p>
          </div>

        </aside>

      </div>

    </div>
  )
}

export default CalendarPage