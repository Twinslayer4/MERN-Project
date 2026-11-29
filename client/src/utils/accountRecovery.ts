import { buildPath } from './buildPath'

// Enable only after the backend team confirms these API contracts.
export const emailVerificationEnabled = false
export const passwordRecoveryEnabled = false

export const verificationUnavailable = 'Email verification is not available yet.'
export const recoveryUnavailable = 'Password recovery is not available yet.'

// Public endpoints: do not attach a signed-in user's bearer token.
async function post(route: string, body: Record<string, string>) {
  const response = await fetch(buildPath(route), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  })

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Too many requests. Please try again later.')
    }
    if (response.status >= 500 || response.status === 404 || response.status === 405) {
      throw new Error('The account service is currently unavailable. Please try again later.')
    }
    throw new Error('The request could not be completed. Check your details or request a new link.')
  }
}

export async function requestPasswordReset(email: string) {
  if (!passwordRecoveryEnabled) throw new Error(recoveryUnavailable)
  await post('/api/auth/forgot-password', { email })
}

export async function resetPassword(token: string, password: string) {
  if (!passwordRecoveryEnabled) throw new Error(recoveryUnavailable)
  await post('/api/auth/reset-password', { token, password })
}

export async function resendVerification(email: string) {
  if (!emailVerificationEnabled) throw new Error(verificationUnavailable)
  await post('/api/auth/resend-verification', { email })
}

export async function verifyEmail(token: string) {
  if (!emailVerificationEnabled) throw new Error(verificationUnavailable)
  await post('/api/auth/verify-email', { token })
}

export function recoveryError(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError)
    ? error.message
    : 'Unable to connect to the server. Please try again.'
}
