import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import AccountRecoveryLayout from '../components/AccountRecoveryLayout'
import { emailVerificationEnabled, verificationUnavailable, resendVerification, recoveryError } from '../utils/accountRecovery'

function CheckEmailPage() {
  const location = useLocation()
  const state = location.state as { email?: unknown } | null
  const [email, setEmail] = useState(typeof state?.email === 'string' ? state.email : '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [requested, setRequested] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || !emailVerificationEnabled) return
    setRequested(false)
    setError('')
    setLoading(true)
    try {
      await resendVerification(email.trim())
      setRequested(true)
    } catch (error) {
      setError(recoveryError(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AccountRecoveryLayout title="Verify your email." description="If you have received a verification email, open its link to confirm your account. You can also request another link below.">
      {!emailVerificationEnabled && <p className="recovery-notice" role="status">{verificationUnavailable}</p>}
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="verification-email">Email address</label>
          <input id="verification-email" type="email" autoComplete="email" required value={email} disabled={loading}
            placeholder="you@example.com" onChange={(event) => { setEmail(event.target.value); setRequested(false); setError('') }} />
        </div>
        {requested && <p className="recovery-message" role="status">If verification is needed for this account, a new link will be sent. Check your inbox and spam folder.</p>}
        {error && <p className="recovery-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={loading || !emailVerificationEnabled}>{loading ? 'Sending request...' : 'Resend verification email'}</button>
      </form>
    </AccountRecoveryLayout>
  )
}

export default CheckEmailPage
