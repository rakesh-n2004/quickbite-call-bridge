import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  PhoneCall,
  PhoneOff,
  Sparkles,
} from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import { formatDuration, statusTone } from '../lib/format'
import type {
  CommunicationSessionItem,
  EnvironmentMode,
  OrganizationItem,
} from '../types'

interface OverviewPageProps {
  organization: OrganizationItem | null
  sessions: CommunicationSessionItem[]
  environment: EnvironmentMode
}

export function OverviewPage({
  organization,
  sessions,
  environment,
}: OverviewPageProps) {
  const orgSessions = organization
    ? sessions.filter((s) => s.organizationId === organization.id)
    : []

  const activeCount = orgSessions.filter(
    (s) => s.status === 'active' || s.status === 'ringing'
  ).length
  const completedCount = orgSessions.filter(
    (s) => s.status === 'completed'
  ).length
  const failedCount = orgSessions.filter(
    (s) => s.status === 'failed' || s.status === 'rejected'
  ).length
  const totalDurationSec = orgSessions.reduce((acc, s) => acc + s.durationSec, 0)
  const totalCostInr = orgSessions.reduce((acc, s) => acc + s.estimatedCostInr, 0)
  const aiCount = orgSessions.filter(
    (s) => s.transcriptionEnabled || s.translationEnabled
  ).length
  const finishedCount = completedCount + failedCount
  const successRate =
    finishedCount > 0 ? `${Math.round((completedCount / finishedCount) * 100)}%` : '—'

  const kpis = [
    {
      label: 'Total Sessions',
      value: String(orgSessions.length),
      sub: 'No active data source yet',
      icon: Activity,
    },
    {
      label: 'Active Calls',
      value: String(activeCount),
      sub: 'Live WebRTC channels',
      icon: PhoneCall,
    },
    {
      label: 'Completed Calls',
      value: String(completedCount),
      sub: 'Ended normally',
      icon: CheckCircle2,
    },
    {
      label: 'Failed / Rejected',
      value: String(failedCount),
      sub: 'Connection or decline',
      icon: PhoneOff,
    },
    {
      label: 'Call Success Rate',
      value: successRate,
      sub: 'Completed vs failed',
      icon: CheckCircle2,
    },
    {
      label: 'Total Duration',
      value: formatDuration(totalDurationSec),
      sub: 'Combined talk time',
      icon: Clock,
    },
    {
      label: 'AI Processed',
      value: String(aiCount),
      sub: 'Consent-enabled only',
      icon: Sparkles,
    },
    {
      label: 'Estimated Cost',
      value: `₹${totalCostInr.toFixed(2)}`,
      sub: 'Usage-based total',
      icon: IndianRupee,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Overview"
        description={
          organization
            ? `Communication summary for ${organization.name} (${environment} environment).`
            : `Communication summary (${environment} environment). Connect an organization to view live metrics.`
        }
        actions={
          <>
            {organization && (
              <StatusBadge
                label={organization.verificationStatus}
                tone={
                  organization.verificationStatus === 'verified'
                    ? 'success'
                    : 'warning'
                }
              />
            )}
            <Link
              to="/simulator"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              Open Call Simulator
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                {kpi.value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </div>
          )
        })}
      </div>

      {/* Recent Communication Activity */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Communication Activity
            </h2>
            <p className="text-xs text-slate-500">
              Personal mobile numbers are masked for both participants
            </p>
          </div>
          <Link
            to="/sessions"
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            View all sessions →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Session / Order</th>
                <th className="px-4 py-2.5">Customer (Masked)</th>
                <th className="px-4 py-2.5">Delivery Partner</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Duration</th>
                <th className="px-4 py-2.5 text-right">Est. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orgSessions.map((session) => (
                <tr key={session.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-medium text-slate-900">
                      {session.sessionCode}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {session.orderCode}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-medium text-slate-900">
                      {session.customerName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {session.customerCommId} · {session.customerPhoneMasked}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-xs font-medium text-slate-900">
                      {session.deliveryName}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {session.deliveryCommId} · {session.deliveryPhoneMasked}
                    </p>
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
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                    ₹{session.estimatedCostInr.toFixed(2)}
                  </td>
                </tr>
              ))}
              {orgSessions.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-xs text-slate-500"
                  >
                    No communication sessions yet. Sessions will appear here once
                    created through the Call Bridge API.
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