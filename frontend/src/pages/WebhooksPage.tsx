import { useState, type FormEvent } from 'react'
import { Webhook } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'

const availableEvents = [
  'session.created',
  'session.expired',
  'call.initiated',
  'call.accepted',
  'call.rejected',
  'call.ended',
  'ai.summary.ready',
  'anomaly.detected',
]

export function WebhooksPage() {
  const [url, setUrl] = useState('')
  const [selectedEvents, setSelectedEvents] = useState<string[]>([
    'session.created',
    'call.ended',
  ])
  const [message, setMessage] = useState<string | null>(null)

  function toggleEvent(eventName: string) {
    setSelectedEvents((prev) =>
      prev.includes(eventName)
        ? prev.filter((item) => item !== eventName)
        : [...prev, eventName]
    )
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    if (!url.trim().startsWith('https://')) {
      setMessage('Webhook endpoint URL must start with https://')
      return
    }
    if (selectedEvents.length === 0) {
      setMessage('Select at least one webhook event to subscribe to.')
      return
    }
    setMessage(
      'Validation passed. Connect POST /api/v1/webhooks/configure on the backend to save this endpoint and issue an HMAC signing secret.'
    )
  }

  return (
    <div>
      <PageHeader
        title="Webhooks"
        description="Receive signed real-time event notifications from Call Bridge."
        actions={<StatusBadge label="HMAC-SHA256" tone="info" />}
      />

      <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center gap-2">
          <Webhook className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Configure Webhook Endpoint
          </h2>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Endpoint URL (HTTPS required)
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-company.com/webhooks/call-bridge"
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">
              Subscribed Events
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {availableEvents.map((ev) => (
                <label
                  key={ev}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedEvents.includes(ev)}
                    onChange={() => toggleEvent(ev)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span className="font-mono text-slate-700">{ev}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
          >
            Save Endpoint
          </button>
        </form>

        {message && (
          <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {message}
          </p>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Registered Endpoints
          </h2>
          <p className="text-xs text-slate-500">
            Every webhook delivery includes the{' '}
            <code className="font-mono text-slate-700">
              X-CallBridge-Signature
            </code>{' '}
            header for verification.
          </p>
        </div>
        <div className="px-4 py-12 text-center text-xs text-slate-500">
          No webhook endpoints configured yet.
        </div>
      </div>
    </div>
  )
}