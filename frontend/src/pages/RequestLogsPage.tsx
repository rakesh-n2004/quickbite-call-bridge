import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import type { ApiLogItem, EnvironmentMode } from '../types'

interface RequestLogsPageProps {
  environment: EnvironmentMode
}

export function RequestLogsPage({ environment }: RequestLogsPageProps) {
  const [logs] = useState<ApiLogItem[]>([])
  const [query, setQuery] = useState('')
  const [methodFilter, setMethodFilter] = useState<'ALL' | 'GET' | 'POST' | 'DELETE'>('ALL')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return logs.filter((item) => {
      if (item.environment !== environment) return false
      if (methodFilter !== 'ALL' && item.method !== methodFilter) return false
      if (!q) return true
      return (
        item.path.toLowerCase().includes(q) ||
        item.requestId.toLowerCase().includes(q)
      )
    })
  }, [logs, environment, query, methodFilter])

  return (
    <div>
      <PageHeader
        title="Request Logs"
        description={`API request, response status, and latency logs (${environment} environment).`}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search path or request ID..."
            className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-1.5">
          {(['ALL', 'GET', 'POST', 'DELETE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                methodFilter === m
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Path</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Latency</th>
                <th className="px-4 py-2.5 text-right">Request ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {item.timestamp}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={item.method} tone="info" />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900">
                    {item.path}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={String(item.statusCode)}
                      tone={item.statusCode < 400 ? 'success' : 'danger'}
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {item.latencyMs} ms
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                    {item.requestId}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-xs text-slate-500"
                  >
                    No API request logs yet. Real logs will appear here once backend logging is connected.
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