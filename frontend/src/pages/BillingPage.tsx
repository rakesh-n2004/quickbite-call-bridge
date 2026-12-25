import { CreditCard } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import type { OrganizationItem } from '../types'

interface BillingPageProps {
  organization: OrganizationItem | null
}

export function BillingPage({ organization }: BillingPageProps) {
  const used = organization?.monthlySessions ?? 0
  const limit = organization?.sessionLimit ?? 0
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0

  return (
    <div>
      <PageHeader
        title="Billing & Usage"
        description="Subscription plan, monthly session limits, usage-based pricing configuration, and invoices."
        actions={
          <StatusBadge
            label={organization ? `${organization.plan} Plan` : 'No plan loaded'}
            tone={organization ? 'info' : 'neutral'}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Current Billing Period Usage
            </h2>
          </div>

          <div className="mt-4 flex items-baseline justify-between text-xs text-slate-600">
            <span>
              Sessions used:{' '}
              <strong className="font-mono text-slate-900">{used}</strong>
            </span>
            <span>
              Monthly limit:{' '}
              <strong className="font-mono text-slate-900">
                {limit > 0 ? limit.toLocaleString('en-IN') : 'Not configured'}
              </strong>
            </span>
          </div>

          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className="mt-2 text-[11px] text-slate-500">
            Usage counters update automatically from real PostgreSQL session records once connected.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Configurable Pricing Model
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Rates are configurable per subscription plan on the backend.
          </p>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Session fee</span>
              <span className="font-mono text-slate-700">Plan-defined</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Voice minute rate</span>
              <span className="font-mono text-slate-700">Plan-defined</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">AI processing add-on</span>
              <span className="font-mono text-slate-700">Opt-in only</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Invoices</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Invoice ID</th>
                <th className="px-4 py-2.5 font-medium">Billing Period</th>
                <th className="px-4 py-2.5 font-medium">Amount</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Download</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-12 text-center text-slate-500"
                >
                  No invoices generated yet.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}