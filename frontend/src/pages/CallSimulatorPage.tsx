import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'

interface LocalEvent {
  id: string
  time: string
  level: 'info' | 'warning' | 'error'
  message: string
}

const languageOptions = [
  { code: 'en', label: 'English (en)' },
  { code: 'hi', label: 'Hindi (hi)' },
  { code: 'kn', label: 'Kannada (kn)' },
  { code: 'ta', label: 'Tamil (ta)' },
  { code: 'te', label: 'Telugu (te)' },
  { code: 'mr', label: 'Marathi (mr)' },
  { code: 'bn', label: 'Bengali (bn)' },
  { code: 'ml', label: 'Malayalam (ml)' },
]

export function CallSimulatorPage() {
  // Session binding fields (empty — no demo data)
  const [sessionCode, setSessionCode] = useState('')
  const [orderCode, setOrderCode] = useState('')
  const [deliveryCommId, setDeliveryCommId] = useState('')
  const [customerCommId, setCustomerCommId] = useState('')
  const [deliveryLang, setDeliveryLang] = useState('en')
  const [customerLang, setCustomerLang] = useState('en')

  // Privacy & consent controls (all OFF by default)
  const [customerConsent, setCustomerConsent] = useState(false)
  const [deliveryConsent, setDeliveryConsent] = useState(false)
  const [recordingEnabled, setRecordingEnabled] = useState(false)
  const [transcriptionEnabled, setTranscriptionEnabled] = useState(false)
  const [translationEnabled, setTranslationEnabled] = useState(false)

  // Real local microphone diagnostics
  const [micStatus, setMicStatus] = useState<'idle' | 'granted' | 'denied'>('idle')
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState('')
  const streamRef = useRef<MediaStream | null>(null)

  // Local event log (only real actions)
  const [events, setEvents] = useState<LocalEvent[]>([])

  function pushEvent(level: LocalEvent['level'], message: string) {
    const now = new Date().toLocaleTimeString()
    setEvents((prev) => [
      { id: `${Date.now()}-${Math.random()}`, time: now, level, message },
      ...prev,
    ])
  }

  function stopMicStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    return () => stopMicStream()
  }, [])

  function handleConsentToggle(party: 'customer' | 'delivery', checked: boolean) {
    const nextCustomer = party === 'customer' ? checked : customerConsent
    const nextDelivery = party === 'delivery' ? checked : deliveryConsent

    if (party === 'customer') setCustomerConsent(checked)
    else setDeliveryConsent(checked)

    // Immediately disable recording/transcription if either consent is revoked
    if (!(nextCustomer && nextDelivery)) {
      if (recordingEnabled || transcriptionEnabled) {
        setRecordingEnabled(false)
        setTranscriptionEnabled(false)
        pushEvent(
          'warning',
          'Recording and transcription turned off because both participant consents are required.'
        )
      }
    }
  }

  async function handleCheckMicrophone() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicStatus('denied')
      pushEvent(
        'error',
        'Browser mediaDevices API is unavailable. Use localhost or HTTPS.'
      )
      return
    }

    try {
      stopMicStream()
      const constraints: MediaStreamConstraints = {
        audio: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
      }
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      streamRef.current = stream
      setMicStatus('granted')

      const devices = await navigator.mediaDevices.enumerateDevices()
      const inputs = devices.filter((d) => d.kind === 'audioinput')
      setAudioDevices(inputs)
      if (!selectedDeviceId && inputs[0]?.deviceId) {
        setSelectedDeviceId(inputs[0].deviceId)
      }

      pushEvent(
        'info',
        `Microphone access granted (${inputs.length} input device${inputs.length === 1 ? '' : 's'} detected).`
      )
    } catch (err) {
      setMicStatus('denied')
      const message =
        err instanceof Error ? err.message : 'Microphone permission denied.'
      pushEvent('error', `Microphone check failed: ${message}`)
    }
  }

  function handleReleaseMicrophone() {
    stopMicStream()
    setMicStatus('idle')
    pushEvent('info', 'Microphone stream released.')
  }

  function handleInitiateCheck() {
    if (
      !sessionCode.trim() ||
      !orderCode.trim() ||
      !deliveryCommId.trim() ||
      !customerCommId.trim()
    ) {
      pushEvent(
        'error',
        'Enter Session ID, Order ID, Delivery ID, and Customer ID before initiating a call.'
      )
      return
    }

    pushEvent(
      'warning',
      `Signaling server (/ws/signaling/${sessionCode.trim()}) is not connected yet. Connect the backend WebRTC signaling engine to start real audio.`
    )
  }

  const bothConsented = customerConsent && deliveryConsent

  return (
    <div>
      <PageHeader
        title="Live Call Simulator"
        description="WebRTC-ready Delivery Partner ↔ Customer calling workspace with privacy controls and real microphone check."
        actions={
          <StatusBadge label="Signaling not connected" tone="warning" />
        }
      />

      {/* Session Binding Card */}
      <div className="mb-5 rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Session & Identity Binding
            </h2>
            <p className="text-xs text-slate-500">
              Temporary IDs created by POST /api/v1/sessions/create. Raw mobile numbers are never shown here.
            </p>
          </div>
          <StatusBadge label="IDs only — no phone numbers" tone="info" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Session ID
            </label>
            <input
              type="text"
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value)}
              placeholder="SES-XXXXXXXX"
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Order ID
            </label>
            <input
              type="text"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="ORD-XXXXXXXX"
              className="w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Audio Input Device
            </label>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              disabled={audioDevices.length === 0}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-blue-500 focus:outline-none"
            >
              {audioDevices.length === 0 ? (
                <option value="">Run microphone check to list devices</option>
              ) : (
                audioDevices.map((device, idx) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Microphone ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Side-by-side Participants */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Delivery Partner Panel */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Delivery Partner
                </h3>
                <p className="text-xs text-slate-500">Caller endpoint</p>
              </div>
            </div>
            <StatusBadge label="Idle" tone="neutral" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Delivery Comm ID
              </label>
              <input
                type="text"
                value={deliveryCommId}
                onChange={(e) => setDeliveryCommId(e.target.value)}
                placeholder="DLV-XXXXXXXX"
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Preferred Language
              </label>
              <select
                value={deliveryLang}
                onChange={(e) => setDeliveryLang(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {languageOptions.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleInitiateCheck}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Initiate Call
            </button>
            <button
              type="button"
              onClick={
                micStatus === 'granted'
                  ? handleReleaseMicrophone
                  : handleCheckMicrophone
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {micStatus === 'granted' ? (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  Release Mic
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" />
                  Test Microphone
                </>
              )}
            </button>
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-400"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              End Call
            </button>
          </div>
        </div>

        {/* Customer Panel */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                <User className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Customer
                </h3>
                <p className="text-xs text-slate-500">Receiver endpoint</p>
              </div>
            </div>
            <StatusBadge label="Waiting" tone="neutral" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Customer Comm ID
              </label>
              <input
                type="text"
                value={customerCommId}
                onChange={(e) => setCustomerCommId(e.target.value)}
                placeholder="CUS-XXXXXXXX"
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Preferred Language
              </label>
              <select
                value={customerLang}
                onChange={(e) => setCustomerLang(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {languageOptions.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-400"
            >
              <PhoneIncoming className="h-3.5 w-3.5" />
              Accept
            </button>
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-400"
            >
              <PhoneOff className="h-3.5 w-3.5" />
              Reject
            </button>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-500">
            Accept and Reject activate when an incoming call event arrives over WebSocket signaling.
          </p>
        </div>
      </div>

      {/* Privacy & Consent Controls */}
      <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Privacy & Explicit Consent (Off by Default)
            </h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
              <span className="text-slate-700">Customer consent granted</span>
              <input
                type="checkbox"
                checked={customerConsent}
                onChange={(e) =>
                  handleConsentToggle('customer', e.target.checked)
                }
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
              <span className="text-slate-700">
                Delivery partner consent granted
              </span>
              <input
                type="checkbox"
                checked={deliveryConsent}
                onChange={(e) =>
                  handleConsentToggle('delivery', e.target.checked)
                }
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label
              className={`flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 ${
                !bothConsented ? 'opacity-50' : ''
              }`}
            >
              <span className="text-slate-700">Enable call recording</span>
              <input
                type="checkbox"
                disabled={!bothConsented}
                checked={recordingEnabled}
                onChange={(e) => setRecordingEnabled(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label
              className={`flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 ${
                !bothConsented ? 'opacity-50' : ''
              }`}
            >
              <span className="text-slate-700">
                Enable speech-to-text transcription
              </span>
              <input
                type="checkbox"
                disabled={!bothConsented}
                checked={transcriptionEnabled}
                onChange={(e) => setTranscriptionEnabled(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
            <label className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
              <span className="text-slate-700">
                Real-time translation ({deliveryLang.toUpperCase()} ↔{' '}
                {customerLang.toUpperCase()})
              </span>
              <input
                type="checkbox"
                checked={translationEnabled}
                onChange={(e) => setTranslationEnabled(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>
        </div>

        {/* AI Transcript Panel */}
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">
                Live Transcript & Translation
              </h2>
            </div>
            <StatusBadge
              label={transcriptionEnabled ? 'Ready (awaiting backend)' : 'Off'}
              tone={transcriptionEnabled ? 'info' : 'neutral'}
            />
          </div>

          <div className="flex h-48 items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500">
            {transcriptionEnabled
              ? 'Waiting for live WebSocket audio & AI transcription service.'
              : 'Transcription is disabled by default. Both participant consents and the backend AI service are required.'}
          </div>
        </div>
      </div>

      {/* Real Event Log */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Signaling & Device Event Log
          </h2>
          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setEvents([])}
              className="text-xs font-medium text-slate-500 hover:text-slate-700"
            >
              Clear
            </button>
          )}
        </div>
        {events.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500">
            No events yet. Run a microphone check or click Initiate Call to see real status messages.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 text-xs">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="flex items-start gap-3 px-4 py-2.5"
              >
                <span className="shrink-0 font-mono text-slate-400">
                  {ev.time}
                </span>
                <span
                  className={
                    ev.level === 'error'
                      ? 'text-rose-700'
                      : ev.level === 'warning'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                  }
                >
                  {ev.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}