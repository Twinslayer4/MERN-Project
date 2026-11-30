import { apiFetch } from './api'

export interface InterviewInput {
  company: string
  role: string
  type: string
  date: string
  time: string
  notes?: string
  applicationId?: string
}

export interface Interview extends InterviewInput {
  _id: string
}

export const interviewTimestamp = (event: Interview) => new Date(`${event.date}T${event.time}:00`).getTime()

export async function listInterviews(userId: string) {
  const result = await apiFetch<Interview[]>(`/api/users/${encodeURIComponent(userId)}/interviews`)
  if (!result.ok) throw new Error(result.error)
  return result.data
}

export async function saveInterview(userId: string, body: InterviewInput, id?: string) {
  const result = await apiFetch<Interview>(id ? `/api/interviews/${encodeURIComponent(id)}`
    : `/api/users/${encodeURIComponent(userId)}/interviews`, { method: id ? 'PATCH' : 'POST', body })
  if (!result.ok) throw new Error(result.error)
  return result.data
}

export async function deleteInterview(id: string) {
  const result = await apiFetch(`/api/interviews/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!result.ok) throw new Error(result.error)
}
