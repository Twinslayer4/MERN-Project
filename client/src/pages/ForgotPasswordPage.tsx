import { useState, type FormEvent } from 'react'
import AccountRecoveryLayout from '../components/AccountRecoveryLayout'
import { passwordRecoveryEnabled, recoveryUnavailable, requestPasswordReset, recoveryError } from '../utils/accountRecovery'

function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || !passwordRecoveryEnabled) return
    setError('')
    setLoading(true)
    try {
      await requestPasswordReset(email.trim())
      setSubmitted(true)
    } catch (error) {
      setError(recoveryError(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AccountRecoveryLayout title={submitted ? 'Check your email.' : 'Forgot password?'}
      description={submitted ? 'If an eligible account exists for that email, you will receive password reset instructions.' : 'Enter the email address associated with your account to request a password reset link.'}>
      {!passwordRecoveryEnabled && <p className="recovery-notice" role="status">{recoveryUnavailable}</p>}
      {submitted ? (
        <div className="recovery-message" role="status">
          Check your inbox and spam folder. If you need another link, <button type="button" className="recovery-text-button" onClick={() => setSubmitted(false)}>try again</button>.
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="recovery-email">Email address</label>
            <input id="recovery-email" type="email" autoComplete="email" required
              placeholder="you@example.com" value={email} disabled={loading}
              onChange={(event) => { setEmail(event.target.value); setError('') }} />
          </div>
          {error && <p className="recovery-error" role="alert">{error}</p>}
          <button type="submit" className="auth-submit" disabled={loading || !passwordRecoveryEnabled}>
            {loading ? 'Sending request...' : 'Send reset link'}
          </button>
        </form>
      )}
    </AccountRecoveryLayout>
  )
}

export default ForgotPasswordPage
