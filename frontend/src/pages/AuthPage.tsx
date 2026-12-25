import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import type { OrganizationItem } from '../types'

const API_BASE = 'http://localhost:8000'

interface BackendOrg {
  id: string
  name: string
  slug: string
  verification_status: 'verified' | 'pending' | 'rejected'
}

interface BackendAuthResponse {
  access_token: string
  user: {
    id: string
    full_name: string
    email: string
    role: string
  }
  organization: BackendOrg
}

interface AuthPageProps {
  currentOrg: OrganizationItem | null
  currentUserEmail: string | null
  onAuthenticated: (token: string, email: string, org: OrganizationItem) => void
  onLogout: () => void
}

export function AuthPage({
  currentOrg,
  currentUserEmail,
  onAuthenticated,
  onLogout,
}: AuthPageProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [companyName, setCompanyName] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      const endpoint =
        mode === 'register'
          ? `${API_BASE}/api/v1/organizations/register`
          : `${API_BASE}/api/v1/auth/login`

      const body =
        mode === 'register'
          ? {
              company_name: companyName.trim(),
              full_name: fullName.trim(),
              email: email.trim(),
              password,
            }
          : {
              email: email.trim(),
              password,
            }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        const detail =
          data && typeof data.detail === 'string'
            ? data.detail
            : `Request failed (HTTP ${res.status}). Check your inputs and make sure the backend is running.`
        throw new Error(detail)
      }

      const auth = data as BackendAuthResponse
      const orgItem: OrganizationItem = {
        id: auth.organization.id,
        name: auth.organization.name,
        slug: auth.organization.slug,
        plan: 'Starter',
        verificationStatus: auth.organization.verification_status,
        monthlySessions: 0,
        sessionLimit: 0,
      }

      onAuthenticated(auth.access_token, auth.user.email, orgItem)
      setSuccess(
        mode === 'register'
          ? `Registered ${orgItem.name} in PostgreSQL!`
          : `Signed in to ${orgItem.name}!`
      )
      setTimeout(() => navigate('/'), 600)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach backend at http://localhost:8000.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title="Sign in & Registration"
        description="Connects directly to your real Phase 1 FastAPI backend & PostgreSQL 19."
      />

      {currentOrg && currentUserEmail && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <div>
            <p className="text-xs font-semibold text-emerald-900">
              Signed in to {currentOrg.name}
            </p>
            <p className="text-xs text-emerald-700">{currentUserEmail}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="mb-4 flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
              setSuccess(null)
            }}
            className={`flex-1 rounded py-1.5 font-medium transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
              setSuccess(null)
            }}
            className={`flex-1 rounded py-1.5 font-medium transition ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Register Company
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Company Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Your company name"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Owner full name"
                  className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Work Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'register' ? 'Minimum 8 characters' : 'Your password'
              }
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            {loading
              ? 'Connecting...'
              : mode === 'register'
                ? 'Create Business Account'
                : 'Sign In'}
          </button>
        </form>

        {error && (
          <p className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}

        {success && (
          <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {success}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          <span>API target</span>
          <StatusBadge label={API_BASE} tone="neutral" />
        </div>
      </div>
    </div>
  )
}