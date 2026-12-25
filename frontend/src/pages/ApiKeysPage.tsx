import { useState, type FormEvent } from 'react'
import { KeyRound, Shield } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import type { ApiKeyItem, EnvironmentMode } from '../types'

interface ApiKeysPageProps {
  environment: EnvironmentMode
}

export function ApiKeysPage({ environment }: ApiKeysPageProps) {
  const [keys] = useState<ApiKeyItem[]>([])
  const [keyName, setKeyName] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)

  const filtered = keys.filter((k) => k.environment === environment)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (keyName.trim().length < 3) {
      setFeedback('Enter a descriptive key name (at least 3 characters).')
      return
    }
    setFeedback(
      `Key creation for "${keyName.trim()}" (${environment}) will execute once connected to the backend API key endpoint.`
    )
    setKeyName('')
  }

  return (
    <div>
      <PageHeader
        title="API Keys"
        description={`Manage ${environment} credentials for server-to-server integration.`}
        actions={
          <StatusBadge
            label={environment === 'live' ? 'Live Mode' : 'Sandbox Mode'}
            tone={environment === 'live' ? 'success' : 'neutral'}
          />
        }
      />

      <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Generate New API Key ({environment})
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="e.g. Order Backend Service"
            className="flex-1 rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
          >
            Create Key
          </button>
        </form>

        {feedback && (
          <p className="mt-2.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {feedback}
          </p>
        )}

        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
          <Shield className="h-3.5 w-3.5" />
          Raw API keys are shown only once at creation time and stored hashed in PostgreSQL.
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Name</th>
                <th className="px-4 py-2.5">Key Prefix</th>
                <th className="px-4 py-2.5">Environment</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Last Used</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 text-xs font-medium text-slate-900">
                    {item.name}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {item.prefix}
                  </td>
                  <td className="px-4 py-3 text-xs capitalize text-slate-600">
                    {item.environment}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={item.status}
                      tone={item.status === 'active' ? 'success' : 'danger'}
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.lastUsed}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-rose-600">
                    Revoke
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-xs text-slate-500"
                  >
                    No {environment} API keys yet. Connect the backend API key service to generate and revoke real keys.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}