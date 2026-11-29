import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AccountRecoveryLayout from '../components/AccountRecoveryLayout'
import { passwordRecoveryEnabled, recoveryUnavailable, resetPassword, recoveryError } from '../utils/accountRecovery'

function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || !token || !passwordRecoveryEnabled) return
    setError('')
    if (password !== confirmation) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 8 || new TextEncoder().encode(password).length > 72) {
      setError('Use at least 8 characters and no more than 72 UTF-8 bytes.')
      return
    }
    setLoading(true)
    try {
      await resetPassword(token, password)
      setPassword('')
      setConfirmation('')
      setComplete(true)
    } catch (error) {
      setError(recoveryError(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AccountRecoveryLayout title={complete ? 'Password reset.' : 'Reset your password.'}
      description={complete ? 'You can now sign in with your new password.' : 'Choose and confirm a new password for your account.'}>
      {!passwordRecoveryEnabled && <p className="recovery-notice" role="status">{recoveryUnavailable}</p>}
      {complete ? (
        <p className="recovery-message" role="status">Your password has been successfully updated.</p>
      ) : !token ? (
        <div className="recovery-error" role="alert">This reset link is missing its token. <Link to="/forgot-password">Request a new link.</Link></div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="new-password">New password</label>
            <input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              minLength={8} maxLength={72} required value={password} disabled={loading}
              onChange={(event) => { setPassword(event.target.value); setError('') }} />
          </div>
          <div className="auth-field">
            <label htmlFor="confirm-password">Confirm password</label>
            <input id="confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password"
              minLength={8} maxLength={72} required value={confirmation} disabled={loading}
              onChange={(event) => { setConfirmation(event.target.value); setError('') }} />
          </div>
          <label className="recovery-checkbox"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} /> Show passwords</label>
          <p className="recovery-help">Use at least 8 characters, up to 72 UTF-8 bytes.</p>
          {error && <p className="recovery-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={loading || !passwordRecoveryEnabled}>{loading ? 'Resetting...' : 'Reset password'}</button>
          <Link className="recovery-secondary-link" to="/forgot-password">Request a new reset link</Link>
        </form>
      )}
    </AccountRecoveryLayout>
  )
}

export default ResetPasswordPage
