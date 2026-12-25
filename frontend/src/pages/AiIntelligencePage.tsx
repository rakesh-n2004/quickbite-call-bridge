import { useState, type FormEvent } from 'react'
import { ShieldAlert, Sparkles } from 'lucide-react'
import { PageHeader, StatusBadge } from '../components/PageHeader'

export function AiIntelligencePage() {
  // All AI features start OFF by default (privacy-first)
  const [sttEnabled, setSttEnabled] = useState(false)
  const [translationEnabled, setTranslationEnabled] = useState(false)
  const [summaryEnabled, setSummaryEnabled] = useState(false)
  const [intentEnabled, setIntentEnabled] = useState(false)
  const [anomalyEnabled, setAnomalyEnabled] = useState(false)
  const [voiceAssistEnabled, setVoiceAssistEnabled] = useState(false)

  // Explainable rule threshold
  const [maxCallsPerOrder, setMaxCallsPerOrder] = useState('5')
  const [windowMinutes, setWindowMinutes] = useState('10')
  const [savedNote, setSavedNote] = useState<string | null>(null)

  function handleSave(e: FormEvent) {
    e.preventDefault()
    setSavedNote(
      'AI configuration updated locally. Connect the backend organization settings endpoint to persist these rules.'
    )
  }

  const features = [
    {
      label: 'Speech-to-Text (Whisper)',
      desc: 'Converts consented conversations into multilingual text.',
      checked: sttEnabled,
      toggle: setSttEnabled,
    },
    {
      label: 'Real-Time Language Translation',
      desc: 'Translates between customer and delivery partner languages (e.g., Kannada ↔ Hindi).',
      checked: translationEnabled,
      toggle: setTranslationEnabled,
    },
    {
      label: 'AI Call Summarization',
      desc: 'Generates concise summaries, instructions, problems, and follow-up actions.',
      checked: summaryEnabled,
      toggle: setSummaryEnabled,
    },
    {
      label: 'Conversation Intelligence',
      desc: 'Detects delivery intents like gate handoff, unavailability, or address issues.',
      checked: intentEnabled,
      toggle: setIntentEnabled,
    },
    {
      label: 'Explainable Anomaly Detection',
      desc: 'Flags repeated calls and unusual API patterns using transparent rules.',
      checked: anomalyEnabled,
      toggle: setAnomalyEnabled,
    },
    {
      label: 'Optional AI Voice Assistance',
      desc: 'Assists with basic delivery prompts without replacing human calls.',
      checked: voiceAssistEnabled,
      toggle: setVoiceAssistEnabled,
    },
  ]

  return (
    <div>
      <PageHeader
        title="AI Intelligence"
        description="Per-organization AI module controls. Disabled by default until enabled with consent."
        actions={<StatusBadge label="Privacy-first defaults" tone="info" />}
      />

      <form onSubmit={handleSave} className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
            <Sparkles className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Configurable AI Capabilities
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {features.map((feat) => (
              <label
                key={feat.label}
                className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {feat.label}
                  </p>
                  <p className="text-xs text-slate-500">{feat.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={feat.checked}
                  onChange={(e) => feat.toggle(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-blue-600"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">
              Explainable Anomaly Rules
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Max repeated calls per order
              </label>
              <input
                type="number"
                min={2}
                max={50}
                value={maxCallsPerOrder}
                onChange={(e) => setMaxCallsPerOrder(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Time window (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={windowMinutes}
                onChange={(e) => setWindowMinutes(e.target.value)}
                className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="submit"
              className="rounded-md bg-blue-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              Save AI Rules
            </button>
          </div>

          {savedNote && (
            <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {savedNote}
            </p>
          )}
        </div>
      </form>

      <div className="mt-5 rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Transcripts & Anomaly Flags
          </h2>
        </div>
        <div className="px-4 py-12 text-center text-xs text-slate-500">
          No transcripts or anomaly alerts yet.
        </div>
      </div>
    </div>
  )
}