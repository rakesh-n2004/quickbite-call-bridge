import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { formatDuration } from '../lib/format'
import type { CommunicationSessionItem, OrganizationItem } from '../types'

interface AnalyticsPageProps {
  organization: OrganizationItem | null
  sessions: CommunicationSessionItem[]
}

export function AnalyticsPage({ organization, sessions }: AnalyticsPageProps) {
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d')

  const scoped = organization
    ? sessions.filter((s) => s.organizationId === organization.id)
    : []

  const totalCalls = scoped.length
  const successfulCalls = scoped.filter((s) => s.status === 'completed').length
  const failedCalls = scoped.filter(
    (s) => s.status === 'failed' || s.status === 'rejected'
  ).length
  const totalSec = scoped.reduce((sum, s) => sum + s.durationSec, 0)
  const avgSec = successfulCalls > 0 ? Math.round(totalSec / successfulCalls) : 0
  const totalCost = scoped.reduce((sum, s) => sum + s.estimatedCostInr, 0)
  const avgCost = totalCalls > 0 ? totalCost / totalCalls : 0
  const aiUsed = scoped.filter(
    (s) => s.transcriptionEnabled || s.translationEnabled
  ).length

  // Language distribution computed strictly from real records
  const langCounts = new Map<string, number>()
  scoped.forEach((s) => {
    langCounts.set(s.customerLang, (langCounts.get(s.customerLang) ?? 0) + 1)
    langCounts.set(s.deliveryLang, (langCounts.get(s.deliveryLang) ?? 0) + 1)
  })
  const languageRows = Array.from(langCounts.entries()).sort((a, b) => b[1] - a[1])

  const metrics = [
    { label: 'Total Calls', value: String(totalCalls) },
    { label: 'Successful Calls', value: String(successfulCalls) },
    { label: 'Failed / Rejected', value: String(failedCalls) },
    { label: 'Avg Call Duration', value: formatDuration(avgSec) },
    { label: 'Total Talk Time', value: formatDuration(totalSec) },
    { label: 'AI Processing Usage', value: String(aiUsed) },
    { label: 'Est. Cost / Session', value: `₹${avgCost.toFixed(2)}` },
    { label: 'Total Est. Cost', value: `₹${totalCost.toFixed(2)}` },
  ]

  return (
    <div>
      <PageHeader
        title="Analytics"
        description={
          organization
            ? `Tabular communication metrics for ${organization.name} (no graphs).`
            : 'Tabular communication metrics (no graphs).'
        }
        actions={
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded px-2.5 py-1 font-medium transition ${
                  range === r
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Last {r}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <p className="text-xs font-medium text-slate-500">{m.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              {m.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Language Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Participant language preferences ({range})
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Language</th>
                <th className="px-4 py-2.5 text-right font-medium">
                  Participants
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {languageRows.map(([lang, count]) => (
                <tr key={lang}>
                  <td className="px-4 py-2.5 font-mono uppercase text-slate-800">
                    {lang}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                    {count}
                  </td>
                </tr>
              ))}
              {languageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={2}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No language data yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Peak Communication Hours
            </h2>
            <p className="text-xs text-slate-500">
              Populated from GET /api/v1/analytics/overview ({range})
            </p>
          </div>
          <div className="px-4 py-10 text-center text-xs text-slate-500">
            No call volume data recorded yet.
          </div>
        </div>
      </div>
    </div>
  )
}