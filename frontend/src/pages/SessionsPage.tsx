import { useMemo, useState } from 'react'
import { Download, Search, ShieldAlert, Sparkles, X } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import { formatDuration, statusTone } from '../lib/format'
import type {
  CallStatus,
  CommunicationSessionItem,
  OrganizationItem,
} from '../types'

interface SessionsPageProps {
  organization: OrganizationItem | null
  sessions: CommunicationSessionItem[]
}

const statusOptions: Array<'all' | CallStatus> = [
  'all',
  'completed',
  'active',
  'ringing',
  'failed',
  'rejected',
  'expired',
]

export function SessionsPage({ organization, sessions }: SessionsPageProps) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | CallStatus>('all')
  const [selected, setSelected] = useState<CommunicationSessionItem | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sessions.filter((s) => {
      if (organization && s.organizationId !== organization.id) return false
      if (statusFilter !== 'all' && s.status !== statusFilter) return false
      if (!q) return true
      return (
        s.sessionCode.toLowerCase().includes(q) ||
        s.orderCode.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.deliveryName.toLowerCase().includes(q) ||
        s.customerCommId.toLowerCase().includes(q) ||
        s.deliveryCommId.toLowerCase().includes(q)
      )
    })
  }, [organization, sessions, query, statusFilter])

  function handleExportCsv() {
    const headers = [
      'Session ID',
      'Order ID',
      'Customer ID',
      'Delivery ID',
      'Status',
      'Duration (s)',
      'Est Cost (INR)',
    ]
    const rows = filtered.map((s) => [
      s.sessionCode,
      s.orderCode,
      s.customerCommId,
      s.deliveryCommId,
      s.status,
      String(s.durationSec),
      s.estimatedCostInr.toFixed(2),
    ])
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `call-bridge-sessions-${organization?.slug ?? 'all'}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <PageHeader
        title="Communication Sessions"
        description={
          organization
            ? `Temporary order-linked identities and call records for ${organization.name}.`
            : 'Temporary order-linked identities and call records.'
        }
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order, session, ID, or name..."
            className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {statusOptions.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition ${
                statusFilter === st
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Session / Order</th>
                <th className="px-4 py-2.5">Participants</th>
                <th className="px-4 py-2.5">Languages</th>
                <th className="px-4 py-2.5">Privacy / AI</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((session) => (
                <tr
                  key={session.id}
                  onClick={() => setSelected(session)}
                  className="cursor-pointer transition hover:bg-slate-50"
                >
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-medium text-slate-900">
                      {session.sessionCode}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {session.orderCode} ({session.externalOrderRef})
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs text-slate-900">
                      {session.customerName}{' '}
                      <span className="text-slate-400">↔</span>{' '}
                      {session.deliveryName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {session.customerPhoneMasked} · {session.deliveryPhoneMasked}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs uppercase text-slate-600">
                    {session.deliveryLang} → {session.customerLang}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {session.anomalyFlag && (
                        <StatusBadge label="Anomaly" tone="danger" />
                      )}
                      {session.transcriptionEnabled ? (
                        <StatusBadge label="AI On" tone="info" />
                      ) : (
                        <StatusBadge label="Private" tone="neutral" />
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={session.status}
                      tone={statusTone(session.status)}
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {formatDuration(session.durationSec)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-medium text-blue-600">
                    Inspect
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-xs text-slate-500"
                  >
                    No sessions available yet. Connect the backend API to display
                    real order communication sessions here.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/25"
            onClick={() => setSelected(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {selected.sessionCode}
                </p>
                <p className="text-xs text-slate-500">
                  Order {selected.orderCode} · {selected.externalOrderRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Status</span>
                <StatusBadge
                  label={selected.status}
                  tone={statusTone(selected.status)}
                />
              </div>

              {selected.anomalyFlag && (
                <div className="flex items-start gap-2.5 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Rule-based Anomaly Alert</p>
                    <p className="mt-0.5">{selected.anomalyFlag}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2 rounded-md border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-900">
                  Temporary Identities (Numbers Masked)
                </p>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-mono text-slate-800">
                    {selected.customerCommId} ({selected.customerPhoneMasked})
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Delivery Partner</span>
                  <span className="font-mono text-slate-800">
                    {selected.deliveryCommId} ({selected.deliveryPhoneMasked})
                  </span>
                </div>
              </div>

              <div className="space-y-2 rounded-md border border-slate-200 p-3">
                <p className="text-xs font-semibold text-slate-900">
                  Privacy & Consent Controls
                </p>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Call Recording</span>
                  <span className="font-medium text-slate-800">
                    {selected.recordingEnabled ? 'Enabled (consented)' : 'Off (default)'}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Transcription</span>
                  <span className="font-medium text-slate-800">
                    {selected.transcriptionEnabled ? 'Enabled' : 'Off (default)'}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Real-time Translation</span>
                  <span className="font-medium text-slate-800">
                    {selected.translationEnabled
                      ? `${selected.deliveryLang.toUpperCase()} ↔ ${selected.customerLang.toUpperCase()}`
                      : 'Off'}
                  </span>
                </div>
              </div>

              {selected.aiSummary && (
                <div className="space-y-2 rounded-md border border-blue-200 bg-blue-50/50 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Call Summary
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {selected.aiSummary}
                  </p>
                  {selected.deliveryIntent && (
                    <p className="pt-1 text-xs font-medium text-blue-800">
                      Detected intent: {selected.deliveryIntent}
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Duration: {formatDuration(selected.durationSec)}</span>
                <span>Est. cost: ₹{selected.estimatedCostInr.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}