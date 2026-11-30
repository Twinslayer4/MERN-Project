import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import '../styles/auth.css'
import '../styles/accountRecovery.css'

interface AccountRecoveryLayoutProps {
  title: string
  description: string
  children: ReactNode
}

function AccountRecoveryLayout({ title, description, children }: AccountRecoveryLayoutProps) {
  return (
    <main className="auth-page recovery-page">
      <div className="auth-card">
        <header className="auth-header">
          <Link to="/" className="auth-brand">
            <span className="auth-logo">n↗</span>
            <span className="auth-brand-name">nextstep</span>
          </Link>
          <p className="auth-tagline">A little clarity for your career</p>
        </header>
        <section className="auth-content">
          <div className="auth-form-container recovery-content">
            <p className="auth-eyebrow">Account security</p>
            <h1 className="auth-title">{title}</h1>
            <p className="auth-description">{description}</p>
            {children}
            <p className="recovery-back">
              <Link to="/login">← Back to login</Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}

export default AccountRecoveryLayout
