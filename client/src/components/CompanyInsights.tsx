import { useEffect, useState } from 'react'
import { apiFetch } from '../utils/api'
import '../styles/companyInsights.css'

interface CompanyInsightsProps {
  company: string
}

interface CompanyInfo {
  name?: string
  description?: string
  source?: string
}

type LookupState =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'success'; info: CompanyInfo }

function getSafeSource(source?: string) {
  if (!source) return null

  try {
    const url = new URL(source)
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.href
      : null
  } catch {
    return null
  }
}

function CompanyInsights({ company }: CompanyInsightsProps) {
  const companyName = company.trim()
  const [lookup, setLookup] = useState<LookupState>({ status: 'loading' })
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    let cancelled = false

    const loadCompany = async () => {
      try {
        const result = await apiFetch<CompanyInfo>(
          `/api/lookup/company?name=${encodeURIComponent(companyName)}`
        )

        if (cancelled) return

        if (result.status === 404) {
          setLookup({ status: 'empty' })
        } else if (!result.ok) {
          setLookup({
            status: 'error',
            message: result.error ?? 'Could not retrieve company information.',
          })
        } else if (!result.data?.description?.trim()) {
          setLookup({ status: 'empty' })
        } else {
          setLookup({ status: 'success', info: result.data })
        }
      } catch {
        if (!cancelled) {
          setLookup({
            status: 'error',
            message: 'Could not retrieve company information. Please try again.',
          })
        }
      }
    }

    if (companyName) {
      void loadCompany()
    }

    return () => {
      cancelled = true
    }
  }, [companyName, refreshCount])

  const handleRefresh = () => {
    setLookup({ status: 'loading' })
    setRefreshCount((current) => current + 1)
  }

  const source = lookup.status === 'success'
    ? getSafeSource(lookup.info.source)
    : null

  return (
    <section className="details-section details-tab-section company-insights">
      <div className="company-insights-heading">
        <div>
          <p className="details-eyebrow">Company research</p>
          <h2>About the company</h2>
          <p className="company-insights-subtitle">
            Learn more about {companyName || 'this company'} before your interview.
          </p>
        </div>

        <button
          type="button"
          className="company-insights-refresh"
          onClick={handleRefresh}
          disabled={!companyName || lookup.status === 'loading'}
        >
          {companyName && lookup.status === 'loading' ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      {!companyName ? (
        <div className="company-insights-state">
          <h3>No company specified</h3>
          <p>Add a company name in the Overview tab to retrieve information.</p>
        </div>
      ) : lookup.status === 'loading' ? (
        <div className="company-insights-state" role="status">
          <h3>Looking up {companyName}...</h3>
          <p>Retrieving company information from Wikipedia.</p>
        </div>
      ) : lookup.status === 'empty' ? (
        <div className="company-insights-state">
          <h3>No company information found</h3>
          <p>
            No matching description was returned for {companyName}.
            Check the company name in Overview or try its full official name.
          </p>
        </div>
      ) : lookup.status === 'error' ? (
        <div className="company-insights-state company-insights-error" role="alert">
          <h3>Company lookup unavailable</h3>
          <p>{lookup.message}</p>
          <p>Use Refresh to try again.</p>
        </div>
      ) : (
        <article className="company-insights-card">
          <p className="company-insights-label">Company profile</p>
          <h3>{lookup.info.name || companyName}</h3>
          <p className="company-insights-description">{lookup.info.description}</p>

          <div className="company-insights-source">
            <span>Source: Wikipedia</span>
            {source && (
              <a href={source} target="_blank" rel="noopener noreferrer">
                Read more ↗
              </a>
            )}
          </div>
          <p className="company-insights-note">
            This is an automatically retrieved summary. Confirm that the
            article matches your employer before relying on it.
          </p>
        </article>
      )}
    </section>
  )
}

export default CompanyInsights
