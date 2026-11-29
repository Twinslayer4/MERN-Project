import { buildPath } from './buildPath'
import { clearSession, getSession } from './session'

export interface ApiResult<T> {
  ok: boolean
  status: number
  data: T
  error?: string
  code?: string
}

export async function apiFetch<T>(
  route: string,
  options: {
    method?: string
    body?: unknown
  } = {}
): Promise<ApiResult<T>> {
  const session = getSession()

  const headers: Record<string, string> = {}

  const isFormData = options.body instanceof FormData

  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  if (session) {
    headers['Authorization'] = `Bearer ${session.token}`
  }

  const response = await fetch(buildPath(route), {
    method: options.method ?? 'GET',
    headers,
    body:
      options.body === undefined
        ? undefined
        : options.body instanceof FormData
          ? options.body
          : JSON.stringify(options.body),
  })

  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (response.status === 401 && session) {
    clearSession()
    window.location.href = '/login'
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
    code: !response.ok && typeof data?.code === 'string' ? data.code : undefined,
    error:
      response.ok
        ? undefined
        : data?.error ?? `Request failed (${response.status})`,
  }
}

export async function apiFetchBlob(
  route: string
): Promise<Blob> {
  const session = getSession()

  const headers: Record<string, string> = {}

  if (session) {
    headers['Authorization'] = `Bearer ${session.token}`
  }

  const response = await fetch(buildPath(route), {
    method: 'GET',
    headers,
  })

  if (response.status === 401 && session) {
    clearSession()
    window.location.href = '/login'
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null)

    throw new Error(
      data?.error ?? `Request failed (${response.status})`
    )
  }

  return response.blob()
}