import { useState } from 'react'
import { Check, Copy, Terminal } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'

interface EndpointDoc {
  method: 'GET' | 'POST'
  path: string
  auth: string
  summary: string
  group: string
}

const endpoints: EndpointDoc[] = [
  {
    group: 'Organizations & Auth',
    method: 'POST',
    path: '/api/v1/organizations/register',
    auth: 'Public',
    summary: 'Register a new business organization and owner account.',
  },
  {
    group: 'Organizations & Auth',
    method: 'POST',
    path: '/api/v1/auth/login',
    auth: 'Public',
    summary: 'Authenticate a team member and receive a signed JWT.',
  },
  {
    group: 'Identities & Sessions',
    method: 'POST',
    path: '/api/v1/identities/generate',
    auth: 'JWT / API Key',
    summary: 'Generate a temporary CUS-... or DLV-... communication identity.',
  },
  {
    group: 'Identities & Sessions',
    method: 'POST',
    path: '/api/v1/sessions/create',
    auth: 'JWT / API Key',
    summary: 'Create an order-linked session and short-lived participant tokens.',
  },
  {
    group: 'Identities & Sessions',
    method: 'GET',
    path: '/api/v1/sessions/{session_id}',
    auth: 'JWT / API Key',
    summary: 'Retrieve session status, masked participants, and expiry.',
  },
  {
    group: 'Calling Engine',
    method: 'POST',
    path: '/api/v1/calls/initiate',
    auth: 'Call Token / API Key',
    summary: 'Verify identities and order association, then start signaling.',
  },
  {
    group: 'Calling Engine',
    method: 'POST',
    path: '/api/v1/calls/accept',
    auth: 'Call Token',
    summary: 'Accept an incoming WebRTC call request.',
  },
  {
    group: 'Calling Engine',
    method: 'POST',
    path: '/api/v1/calls/reject',
    auth: 'Call Token',
    summary: 'Decline an incoming WebRTC call request.',
  },
  {
    group: 'Calling Engine',
    method: 'POST',
    path: '/api/v1/calls/end',
    auth: 'Call Token / API Key',
    summary: 'Terminate the active call and update session records.',
  },
  {
    group: 'Analytics & Webhooks',
    method: 'GET',
    path: '/api/v1/analytics/overview',
    auth: 'JWT / API Key',
    summary: 'Fetch aggregated call metrics scoped to your organization.',
  },
  {
    group: 'Analytics & Webhooks',
    method: 'POST',
    path: '/api/v1/webhooks/configure',
    auth: 'JWT / API Key',
    summary: 'Register a webhook URL and generate an HMAC signing secret.',
  },
]

const codeExamples = {
  curl: `curl -X POST http://localhost:8000/api/v1/sessions/create \\
  -H "Authorization: Bearer <YOUR_JWT_OR_API_KEY>" \\
  -H "Idempotency-Key: <UNIQUE_REQUEST_ID>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "external_order_ref": "<YOUR_ORDER_ID>",
    "customer": {
      "external_ref": "<CUSTOMER_REF>",
      "display_name": "<CUSTOMER_NAME>",
      "preferred_language": "hi"
    },
    "delivery_partner": {
      "external_ref": "<RIDER_REF>",
      "display_name": "<RIDER_NAME>",
      "preferred_language": "kn"
    },
    "expires_in_minutes": 60,
    "recording_enabled": false,
    "transcription_enabled": false
  }'`,
  javascript: `const response = await fetch("http://localhost:8000/api/v1/sessions/create", {
  method: "POST",
  headers: {
    "Authorization": "Bearer <YOUR_JWT_OR_API_KEY>",
    "Idempotency-Key": crypto.randomUUID(),
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    external_order_ref: "<YOUR_ORDER_ID>",
    customer: { external_ref: "<CUSTOMER_REF>", display_name: "<CUSTOMER_NAME>", preferred_language: "hi" },
    delivery_partner: { external_ref: "<RIDER_REF>", display_name: "<RIDER_NAME>", preferred_language: "kn" },
    expires_in_minutes: 60,
    recording_enabled: false,
    transcription_enabled: false,
  }),
});
const data = await response.json();`,
  python: `import httpx, uuid

resp = httpx.post(
    "http://localhost:8000/api/v1/sessions/create",
    headers={
        "Authorization": "Bearer <YOUR_JWT_OR_API_KEY>",
        "Idempotency-Key": str(uuid.uuid4()),
    },
    json={
        "external_order_ref": "<YOUR_ORDER_ID>",
        "customer": {"external_ref": "<CUSTOMER_REF>", "display_name": "<CUSTOMER_NAME>", "preferred_language": "hi"},
        "delivery_partner": {"external_ref": "<RIDER_REF>", "display_name": "<RIDER_NAME>", "preferred_language": "kn"},
        "expires_in_minutes": 60,
        "recording_enabled": False,
        "transcription_enabled": False,
    },
)
print(resp.json())`,
}

export function ApiDocsPage() {
  const [lang, setLang] = useState<'curl' | 'javascript' | 'python'>('curl')
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(codeExamples[lang])
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="API Documentation"
        description="REST API reference, authentication rules, idempotency, and WebSocket signaling specification."
        actions={
          <a
            href="http://localhost:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Terminal className="h-3.5 w-3.5" />
            Open FastAPI Swagger
          </a>
        }
      />

      {/* Authentication Summary */}
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-900">Dashboard Auth</p>
          <p className="mt-1 font-mono text-[11px] text-slate-600">
            Authorization: Bearer &lt;jwt&gt;
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Short-lived JWT for organization users and admins.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-900">Server-to-Server</p>
          <p className="mt-1 font-mono text-[11px] text-slate-600">
            X-API-Key: cb_test_... | cb_live_...
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Keys are hashed at rest and shown only once on creation.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-slate-900">Idempotency</p>
          <p className="mt-1 font-mono text-[11px] text-slate-600">
            Idempotency-Key: &lt;uuid&gt;
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Prevents duplicate sessions on network retries.
          </p>
        </div>
      </div>

      {/* Quickstart Code Snippet */}
      <div className="mb-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-950 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
          <div className="flex gap-1">
            {(['curl', 'javascript', 'python'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setLang(tab)}
                className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition ${
                  lang === tab
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab === 'javascript' ? 'JavaScript' : tab === 'curl' ? 'cURL' : 'Python'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
          <code>{codeExamples[lang]}</code>
        </pre>
      </div>

      {/* Endpoint Reference Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            REST API Endpoints (v1)
          </h2>
          <p className="text-xs text-slate-500">
            WebSocket signaling endpoint:{' '}
            <code className="font-mono text-slate-700">
              ws://localhost:8000/ws/signaling/&#123;session_id&#125;?token=&lt;call_token&gt;
            </code>
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Endpoint</th>
                <th className="px-4 py-2.5">Auth</th>
                <th className="px-4 py-2.5">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {endpoints.map((ep) => (
                <tr key={`${ep.method}-${ep.path}`} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={ep.method}
                      tone={ep.method === 'POST' ? 'info' : 'success'}
                    />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-900">
                    {ep.path}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{ep.auth}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {ep.summary}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}