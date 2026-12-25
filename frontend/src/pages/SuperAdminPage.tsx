import { useState } from 'react'
import {
  Building2,
  Database,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'

interface HealthResponse {
  status: string
  database: string
  redis: string
}

const API_BASE = 'http://localhost:8000'

export function SuperAdminPage() {
  const [checking, setChecking] = useState(false)
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [healthError, setHealthError] = useState<string | null>(null)

  async function checkBackendHealth() {
    setChecking(true)
    setHealthError(null)
    try {
      const res = await fetch(`${API_BASE}/health`)
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      const data = (await res.json()) as HealthResponse
      setHealth(data)
    } catch {
      setHealth(null)
      setHealthError(
        'Backend unreachable at http://localhost:8000/health. Start Uvicorn in the backend folder to check live status.'
      )
    } finally {
      setChecking(false)
    }
  }

  const infraRows = [
    {
      name: 'FastAPI Server',
      status: health ? 'reachable' : 'not checked',
      tone: health ? 'success' : 'neutral',
      icon: Server,
    },
    {
      name: 'PostgreSQL 19 Database',
      status: health ? health.database : 'not checked',
      tone:
        health?.database === 'connected'
          ? 'success'
          : health
            ? 'danger'
            : 'neutral',
      icon: Database,
    },
    {
      name: 'Redis (Memurai)',
      status: health ? health.redis : 'not checked',
      tone:
        health?.redis === 'connected'
          ? 'success'
          : health
            ? 'danger'
            : 'neutral',
      icon: Server,
    },
    {
      name: 'WebSocket Signaling / TURN',
      status: 'not built yet',
      tone: 'neutral',
      icon: ShieldCheck,
    },
  ] as const

  return (
    <div>
      <PageHeader
        title="Platform Super Admin"
        description="Approve businesses, monitor real infrastructure health, manage plans, and review anomaly alerts."
        actions={
          <button
            type="button"
            onClick={checkBackendHealth}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Check Live Health'}
          </button>
        }
      />

      {healthError && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          {healthError}
        </div>
      )}

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Registered Businesses</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">0</p>
          <p className="mt-1 text-xs text-slate-500">Awaiting admin API</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Pending Approvals</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">0</p>
          <p className="mt-1 text-xs text-slate-500">KYC / business review</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active Sessions</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">0</p>
          <p className="mt-1 text-xs text-slate-500">Platform-wide</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Platform Revenue</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">₹0.00</p>
          <p className="mt-1 text-xs text-slate-500">Billing module pending</p>
        </div>
      </div>

      {/* Infrastructure Health Table */}
      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Infrastructure Health (Live Check)
          </h2>
          <p className="text-xs text-slate-500">
            Click &ldquo;Check Live Health&rdquo; to query GET {API_BASE}/health
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {infraRows.map((row) => {
            const Icon = row.icon
            return (
              <div
                key={row.name}
                className="flex items-center justify-between px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-medium text-slate-900">
                    {row.name}
                  </span>
                </div>
                <StatusBadge label={row.status} tone={row.tone} />
              </div>
            )
          })}
        </div>
      </div>

      {/* Business Approval Queue */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <Building2 className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Business Registration Approvals
            </h2>
          </div>
          <div className="px-4 py-10 text-center text-xs text-slate-500">
            No pending business registrations loaded yet.
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <ShieldAlert className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Suspicious Usage & Support Requests
            </h2>
          </div>
          <div className="px-4 py-10 text-center text-xs text-slate-500">
            No anomaly alerts or support requests yet.
          </div>
        </div>
      </div>

      {/* Subscription Plans */}
      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Subscription Plans
          </h2>
          <p className="text-xs text-slate-500">
            Configure commercial plans once the backend billing module is added.
          </p>
        </div>
        <div className="px-4 py-10 text-center text-xs text-slate-500">
          No subscription plans configured yet.
        </div>
      </div>
    </div>
  )
}