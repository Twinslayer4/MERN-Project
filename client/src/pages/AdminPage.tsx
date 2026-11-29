import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../utils/api'
import { getSession } from '../utils/session'
import '../styles/admin.css'

interface AdminUser {
  _id: string
  firstName: string
  lastName: string
  login: string
  email: string
  role: string
}

interface UserListResponse {
  users: AdminUser[]
  total: number
  page: number
  limit: number
}

const PAGE_SIZE = 10

function getDisplayName(user: AdminUser) {
  return `${user.firstName || ''} ${user.lastName || ''}`.trim()
    || user.login
}

function AdminPage() {
  const currentUserId = getSession()?.user._id
  const [users, setUsers] = useState<AdminUser[]>([])
  const [totalUsers, setTotalUsers] = useState<number | null>(null)
  const [totalMatches, setTotalMatches] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [success, setSuccess] = useState('')
  const [accessDenied, setAccessDenied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Load a page from the existing admin API. Ignore old responses when
  // the user changes the search/page or leaves the Admin page.
  useEffect(() => {
    let cancelled = false

    const loadUsers = async () => {
      setLoading(true)
      setError('')
      setUsers([])
      setSelectedId(null)

      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      })

      if (search) params.set('search', search)

      try {
        const result = await apiFetch<UserListResponse>(
          `/api/admin/users?${params.toString()}`
        )

        if (cancelled) return

        if (!result.ok) {
          if (result.status === 403) {
            setAccessDenied(true)
          }
          setError(result.error ?? 'Failed to load accounts')
          return
        }

        const lastPage = Math.max(1, Math.ceil(result.data.total / PAGE_SIZE))
        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setUsers(result.data.users)
        setTotalMatches(result.data.total)

        // An unfiltered request gives the actual total registered accounts.
        if (!search) {
          setTotalUsers(result.data.total)
        } else {
          setTotalUsers(null)
          try {
            const count = await apiFetch<UserListResponse>(
              '/api/admin/users?page=1&limit=1'
            )
            if (cancelled) return
            if (count.ok) {
              setTotalUsers(count.data.total)
            } else if (count.status === 403) {
              setAccessDenied(true)
            }
          } catch {
            // A missing total must not prevent the search results from loading.
          }
        }
      } catch {
        if (!cancelled) setError('Could not connect to the server.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadUsers()
    return () => { cancelled = true }
  }, [page, search, refresh])

  const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE))
  const adminsOnPage = users.filter(user => user.role === 'admin').length
  const selectedUser = users.find(user => user._id === selectedId)

  const handleSearch = () => {
    setPage(1)
    setSearch(searchInput.trim())
    setSuccess('')
    setActionError('')
  }

  const handleClearSearch = () => {
    setSearchInput('')
    setSearch('')
    setPage(1)
    setSuccess('')
    setActionError('')
  }

  // The backend also checks administrator permissions and prevents
  // changing your own role or deleting your own account.
  const handleChangeRole = async (user: AdminUser) => {
    if (busy || loading || user._id === currentUserId) return

    const role = user.role === 'admin' ? 'user' : 'admin'
    const action = role === 'admin' ? 'Promote' : 'Demote'

    if (!window.confirm(`${action} ${getDisplayName(user)} to ${role === 'admin' ? 'administrator' : 'regular user'}?`)) return

    setBusy(true)
    setSuccess('')
    setActionError('')

    try {
      const result = await apiFetch<AdminUser>(
        `/api/admin/users/${encodeURIComponent(user._id)}/role`,
        { method: 'PATCH', body: { role } }
      )

      if (!result.ok) {
        if (result.status === 403) setAccessDenied(true)
        setActionError(result.error ?? 'Failed to update account role')
        return
      }

      setUsers(current => current.map(item =>
        item._id === user._id ? { ...item, role: result.data.role } : item
      ))
      setSuccess(`Updated ${getDisplayName(user)} to ${role === 'admin' ? 'administrator' : 'regular user'}.`)
    } catch {
      setActionError('Could not connect to the server.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteUser = async (user: AdminUser) => {
    if (busy || loading || user._id === currentUserId) return

    if (!window.confirm(
      `Permanently delete ${getDisplayName(user)} (${user.login}) and their applications? This cannot be undone.`
    )) return

    setBusy(true)
    setSuccess('')
    setActionError('')

    try {
      const result = await apiFetch<{ message: string }>(
        `/api/admin/users/${encodeURIComponent(user._id)}`,
        { method: 'DELETE' }
      )

      if (!result.ok) {
        if (result.status === 403) setAccessDenied(true)
        setActionError(result.error ?? 'Failed to delete account')
        return
      }

      setUsers(current => current.filter(item => item._id !== user._id))
      setSelectedId(null)
      setSuccess(`Deleted ${getDisplayName(user)}.`)
      setLoading(true)
      if (users.length === 1 && page > 1) setPage(page - 1)
      setRefresh(current => current + 1)
    } catch {
      setActionError('Could not connect to the server.')
    } finally {
      setBusy(false)
    }
  }

  if (accessDenied) {
    return (
      <div className="admin-page">
        <section className="admin-panel">
          <h1>Admin access required</h1>
          <p>Your account does not currently have administrator permissions.</p>
          <Link to="/dashboard">Return to overview</Link>
          <p>Sign out and sign in again to refresh your account permissions.</p>
        </section>
      </div>
    )
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <p className="admin-eyebrow">Administration</p>
        <h1>User management</h1>
        <p className="admin-subtitle">
          Manage registered accounts and access permissions.
        </p>
      </header>

      <div className="admin-stats">
        <div className="admin-stat">
          <span>Total registered users</span>
          <strong>{loading || error ? '—' : totalUsers ?? '—'}</strong>
        </div>
        <div className="admin-stat">
          <span>Matching accounts</span>
          <strong>{loading || error ? '—' : totalMatches}</strong>
        </div>
        <div className="admin-stat">
          <span>Admins on this page</span>
          <strong>{loading || error ? '—' : adminsOnPage}</strong>
        </div>
      </div>

      <section className="admin-panel" aria-busy={loading}>
        <div className="admin-panel-heading">
          <div>
            <h2>Registered accounts</h2>
            <p>View account details, change roles or remove accounts.</p>
          </div>
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={loading || busy}
            onClick={() => { setSuccess(''); setActionError(''); setRefresh(value => value + 1) }}
          >
            Refresh
          </button>
        </div>

        <form className="admin-search" onSubmit={event => {
          event.preventDefault()
          handleSearch()
        }}>
          <input
            type="search"
            aria-label="Search registered accounts"
            placeholder="Search by name, username or email..."
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            disabled={busy}
          />
          <button type="submit" className="admin-button" disabled={busy}>
            Search
          </button>
          {(searchInput || search) && (
            <button
              type="button"
              className="admin-button admin-button-secondary"
              disabled={busy}
              onClick={handleClearSearch}
            >
              Clear
            </button>
          )}
        </form>

        {success && <p className="admin-success" role="status">{success}</p>}
        {actionError && <p className="admin-error" role="alert">{actionError}</p>}

        {loading ? (
          <p className="admin-empty" role="status">Loading accounts...</p>
        ) : error ? (
          <div className="admin-empty">
            <p className="admin-error" role="alert">{error}</p>
            <button
              type="button"
              className="admin-button"
              onClick={() => setRefresh(value => value + 1)}
            >
              Try again
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="admin-empty">
            <h3>No accounts found</h3>
            <p>{search ? 'Try a different search.' : 'There are no registered accounts to display.'}</p>
          </div>
        ) : (
          <>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Name / email</th>
                    <th scope="col">Username</th>
                    <th scope="col">Role</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(user => (
                    <tr key={user._id}>
                      <td>
                        <strong>{getDisplayName(user)}</strong>
                        {user._id === currentUserId && <span className="admin-you">You</span>}
                        <span className="admin-email">{user.email || 'No email provided'}</span>
                      </td>
                      <td>{user.login}</td>
                      <td>
                        <span className={`admin-role ${user.role === 'admin' ? 'admin-role-privileged' : ''}`}>
                          {user.role === 'admin' ? 'Admin' : user.role === 'user' ? 'User' : user.role}
                        </span>
                      </td>
                      <td>
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-button admin-button-secondary"
                            aria-expanded={selectedId === user._id}
                            disabled={busy}
                            onClick={() => setSelectedId(current => current === user._id ? null : user._id)}
                          >
                            {selectedId === user._id ? 'Hide' : 'View'}
                          </button>
                          {user._id !== currentUserId && (
                            <>
                              <button
                                type="button"
                                className="admin-button admin-button-secondary"
                                disabled={busy}
                                onClick={() => void handleChangeRole(user)}
                              >
                                {user.role === 'admin' ? 'Demote' : 'Promote'}
                              </button>
                              <button
                                type="button"
                                className="admin-button admin-button-danger"
                                disabled={busy}
                                onClick={() => void handleDeleteUser(user)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedUser && (
              <div className="admin-account-details">
                <div className="admin-panel-heading">
                  <h3>Account details</h3>
                  <button type="button" className="admin-button admin-button-secondary" onClick={() => setSelectedId(null)}>Close</button>
                </div>
                <dl>
                  <div><dt>Name</dt><dd>{getDisplayName(selectedUser)}</dd></div>
                  <div><dt>Username</dt><dd>{selectedUser.login}</dd></div>
                  <div><dt>Email</dt><dd>{selectedUser.email || 'Not provided'}</dd></div>
                  <div><dt>Role</dt><dd>{selectedUser.role}</dd></div>
                  <div><dt>Account ID</dt><dd>{selectedUser._id}</dd></div>
                </dl>
              </div>
            )}
          </>
        )}

        {!loading && !error && totalMatches > 0 && (
          <div className="admin-pagination">
            <p>
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalMatches)} of {totalMatches} accounts
            </p>
            <div className="admin-pagination-controls">
              <button
                type="button"
                className="admin-button admin-button-secondary"
                disabled={busy || page <= 1}
                onClick={() => setPage(value => value - 1)}
              >
                Previous
              </button>
              <span>Page {page} of {totalPages}</span>
              <button
                type="button"
                className="admin-button admin-button-secondary"
                disabled={busy || page >= totalPages}
                onClick={() => setPage(value => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminPage
