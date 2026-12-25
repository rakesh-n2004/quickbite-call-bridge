import { useState, type FormEvent } from 'react'
import { Building2, Lock, Users } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'
import type { OrganizationItem } from '../types'

interface SettingsPageProps {
  organization: OrganizationItem | null
}

export function SettingsPage({ organization }: SettingsPageProps) {
  const [companyName, setCompanyName] = useState(organization?.name ?? '')
  const [contactEmail, setContactEmail] = useState('')
  const [sessionExpiryMin, setSessionExpiryMin] = useState('60')
  const [retentionDays, setRetentionDays] = useState('30')
  const [rateLimitPerMin, setRateLimitPerMin] = useState('120')
  const [feedback, setFeedback] = useState<string | null>(null)

  function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!companyName.trim()) {
      setFeedback('Company name is required.')
      return
    }
    setFeedback(
      'Settings validated locally. Connect the backend organization update endpoint to save permanently.'
    )
  }

  return (
    <div>
      <PageHeader
        title="Company Settings"
        description="Organization profile, verification status, data retention, security limits, and team access."
        actions={
          <StatusBadge
            label={organization?.verificationStatus ?? 'Not loaded'}
            tone={
              organization?.verificationStatus === 'verified'
                ? 'success'
                : 'neutral'
            }
          />
        }
      />

      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Company Profile
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Company Name
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Enter organization name"
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Contact Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="ops@yourcompany.com"
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <Lock className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Security, Expiry & Retention Policies
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Default Session Expiry (min)
              </label>
              <input
                type="number"
                min={5}
                max={10080}
                value={sessionExpiryMin}
                onChange={(e) => setSessionExpiryMin(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Transcript Retention (days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                API Rate Limit (req / min)
              </label>
              <input
                type="number"
                min={10}
                max={10000}
                value={rateLimitPerMin}
                onChange={(e) => setRateLimitPerMin(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              Save Settings
            </button>
          </div>

          {feedback && (
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {feedback}
            </p>
          )}
        </div>
      </form>

      <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <Users className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">Team Members</h2>
        </div>
        <div className="px-4 py-12 text-center text-xs text-slate-500">
          No team members loaded yet. Connect authentication to manage organization roles.
        </div>
      </div>
    </div>
  )
}