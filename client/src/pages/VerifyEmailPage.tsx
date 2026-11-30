import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AccountRecoveryLayout from '../components/AccountRecoveryLayout'
import { emailVerificationEnabled, verificationUnavailable, verifyEmail, recoveryError } from '../utils/accountRecovery'

function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [verified, setVerified] = useState(false)

  // Require an explicit click so mail-link scanners and React StrictMode
  // cannot consume a single-use token merely by opening the page.
  const handleVerify = async () => {
    if (!token || loading || verified || !emailVerificationEnabled) return
    setError('')
    setLoading(true)
    try {
      await verifyEmail(token)
      setVerified(true)
    } catch (error) {
      setError(recoveryError(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AccountRecoveryLayout title={verified ? 'Email verified!' : 'Confirm your email.'}
      description={verified ? 'Your email address has been verified. You can now return to login.' : 'Confirm your email address to finish verifying your Nextstep account.'}>
      {!emailVerificationEnabled && <p className="recovery-notice" role="status">{verificationUnavailable}</p>}
      {verified ? (
        <p className="recovery-message" role="status">Email verification completed successfully.</p>
      ) : (
        <div className="auth-form">
          {!token && <p className="recovery-error" role="alert">This verification link is missing its token.</p>}
          {error && <p className="recovery-error" role="alert">{error}</p>}
          <button type="button" className="auth-submit" onClick={handleVerify} disabled={!token || loading || !emailVerificationEnabled}>{loading ? 'Verifying...' : 'Verify email'}</button>
          <Link className="recovery-secondary-link" to="/check-email">Request a new verification link</Link>
        </div>
      )}
    </AccountRecoveryLayout>
  )
}

export default VerifyEmailPage
