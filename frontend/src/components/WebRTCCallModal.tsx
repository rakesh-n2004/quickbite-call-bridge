import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  MicOff,
  PhoneIncoming,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { qbFetch } from '../lib/qbApi'
import {
  getWsBaseUrl,
  type CallTokenResponse,
  type IceConfigResponse,
} from '../lib/qbOrdersApi'

interface CaptionLine {
  id: string
  speaker: string
  text: string
  translated?: string
}

interface WebRTCCallModalProps {
  sessionCode: string
  peerName: string
  peerLang: string
  myLang: string
  mode: 'outgoing' | 'incoming'
  initialCustomerConsent: boolean
  initialDeliveryConsent: boolean
  myRole: 'customer' | 'delivery_partner'
  onClose: () => void
  onSummarySaved?: () => void
}

export function WebRTCCallModal({
  sessionCode,
  peerName,
  peerLang,
  myLang,
  mode,
  initialCustomerConsent,
  initialDeliveryConsent,
  myRole,
  onClose,
  onSummarySaved,
}: WebRTCCallModalProps) {
  const [callState, setCallState] = useState<
    'preparing' | 'ringing' | 'incoming' | 'connecting' | 'connected' | 'ended'
  >(mode === 'incoming' ? 'incoming' : 'preparing')
  const [statusNote, setStatusNote] = useState('Connecting signaling channel...')
  const [muted, setMuted] = useState(false)
  const [elapsedSec, setElapsedSec] = useState(0)
  const [error, setError] = useState<string | null>(null)

  // Consent & AI state
  const [myConsent, setMyConsent] = useState(
    myRole === 'customer' ? initialCustomerConsent : initialDeliveryConsent
  )
  const [peerConsent, setPeerConsent] = useState(
    myRole === 'customer' ? initialDeliveryConsent : initialCustomerConsent
  )
  const [captionInput, setCaptionInput] = useState('')
  const [captions, setCaptions] = useState<CaptionLine[]>([])
  const [summaryMsg, setSummaryMsg] = useState<string | null>(null)
  const [turnConfigured, setTurnConfigured] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null)
  const iceConfigRef = useRef<RTCIceServer[]>([
    { urls: 'stun:stun.l.google.com:19302' },
  ])
  const tokenRef = useRef<CallTokenResponse | null>(null)
  const elapsedRef = useRef(0)

  function formatTimer(sec: number): string {
    const m = String(Math.floor(sec / 60)).padStart(2, '0')
    const s = String(sec % 60).padStart(2, '0')
    return `${m}:${s}`
  }

  function cleanupMediaAndSockets() {
    if (pcRef.current) {
      pcRef.current.close()
      pcRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop())
      localStreamRef.current = null
    }
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
  }

  async function ensureMicrophone(): Promise<MediaStream | null> {
    if (localStreamRef.current) return localStreamRef.current
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(
        'Microphone blocked. On mobile phones, browsers require HTTPS (or localhost) for WebRTC audio.'
      )
      return null
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      localStreamRef.current = stream
      return stream
    } catch {
      setError('Microphone permission denied. Please allow microphone access.')
      return null
    }
  }

  async function createPeerConnection(): Promise<RTCPeerConnection> {
    const pc = new RTCPeerConnection({ iceServers: iceConfigRef.current })
    pcRef.current = pc

    const stream = await ensureMicrophone()
    if (stream) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream))
    }

    pc.ontrack = (event) => {
      if (remoteAudioRef.current && event.streams[0]) {
        remoteAudioRef.current.srcObject = event.streams[0]
        remoteAudioRef.current.play().catch(() => undefined)
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'webrtc.ice_candidate',
            candidate: event.candidate,
          })
        )
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState('connected')
        setStatusNote('Encrypted WebRTC audio connected')
      } else if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'disconnected'
      ) {
        setStatusNote(`Connection ${pc.connectionState}. Check network or TURN server.`)
      }
    }

    return pc
  }

  useEffect(() => {
    let active = true

    async function setup() {
      try {
        const [tok, ice] = await Promise.all([
          qbFetch<CallTokenResponse>(`/api/v1/comm/sessions/${sessionCode}/token`),
          qbFetch<IceConfigResponse>('/api/v1/comm/ice-config'),
        ])
        if (!active) return
        tokenRef.current = tok
        iceConfigRef.current = ice.ice_servers
        setTurnConfigured(ice.turn_configured)

        const ws = new WebSocket(
          `${getWsBaseUrl()}/ws/signaling/${sessionCode}?token=${encodeURIComponent(tok.call_token)}`
        )
        wsRef.current = ws

        ws.onopen = () => {
          if (!active) return
          if (mode === 'outgoing') {
            ws.send(JSON.stringify({ type: 'call.initiate' }))
            setCallState('ringing')
            setStatusNote(`Calling ${peerName} (${tok.peer_comm_id})...`)
          } else {
            setCallState('incoming')
            setStatusNote(`Incoming private call from ${peerName}`)
          }
        }

        ws.onmessage = async (event) => {
          const msg = JSON.parse(event.data) as {
            type: string
            sdp?: RTCSessionDescriptionInit
            candidate?: RTCIceCandidateInit
            text?: string
            translated?: string
            from_name?: string
          }

          if (msg.type === 'call.accepted') {
            setCallState('connecting')
            setStatusNote('Call accepted. Establishing WebRTC audio...')
            const pc = await createPeerConnection()
            const offer = await pc.createOffer()
            await pc.setLocalDescription(offer)
            ws.send(JSON.stringify({ type: 'webrtc.offer', sdp: offer }))
          } else if (msg.type === 'webrtc.offer' && msg.sdp) {
            setCallState('connecting')
            const pc = await createPeerConnection()
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp))
            const answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            ws.send(JSON.stringify({ type: 'webrtc.answer', sdp: answer }))
          } else if (msg.type === 'webrtc.answer' && msg.sdp && pcRef.current) {
            await pcRef.current.setRemoteDescription(
              new RTCSessionDescription(msg.sdp)
            )
          } else if (
            msg.type === 'webrtc.ice_candidate' &&
            msg.candidate &&
            pcRef.current
          ) {
            await pcRef.current
              .addIceCandidate(new RTCIceCandidate(msg.candidate))
              .catch(() => undefined)
          } else if (msg.type === 'call.rejected') {
            setCallState('ended')
            setStatusNote('Call declined by recipient.')
            cleanupMediaAndSockets()
          } else if (msg.type === 'call.ended') {
            setCallState('ended')
            setStatusNote('Call ended.')
            cleanupMediaAndSockets()
          } else if (msg.type === 'ai.caption' && msg.text) {
            setCaptions((prev) => [
              ...prev,
              {
                id: `${Date.now()}-${Math.random()}`,
                speaker: msg.from_name ?? peerName,
                text: msg.text ?? '',
                translated: msg.translated,
              },
            ])
          }
        }

        ws.onerror = () => {
          if (active) setError('WebSocket signaling error. Check backend connection.')
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to initialize call.'
          )
        }
      }
    }

    setup()

    return () => {
      active = false
      cleanupMediaAndSockets()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionCode])

  useEffect(() => {
    if (callState !== 'connected') return
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        elapsedRef.current = prev + 1
        return prev + 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [callState])

  async function handleAcceptIncoming() {
    const stream = await ensureMicrophone()
    if (!stream) return
    setCallState('connecting')
    setStatusNote('Accepting call & connecting audio...')
    wsRef.current?.send(JSON.stringify({ type: 'call.accept' }))
  }

  function handleRejectIncoming() {
    wsRef.current?.send(JSON.stringify({ type: 'call.reject' }))
    setCallState('ended')
    cleanupMediaAndSockets()
    onClose()
  }

  function handleEndCall() {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'call.end', duration_sec: elapsedRef.current })
      )
    }
    setCallState('ended')
    setStatusNote('Call ended.')
    cleanupMediaAndSockets()
  }

  function handleToggleMute() {
    const next = !muted
    setMuted(next)
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next
    })
  }

  async function handleConsentToggle(checked: boolean) {
    setMyConsent(checked)
    try {
      const updated = await qbFetch<{
        customer_consent: boolean
        delivery_consent: boolean
      }>(`/api/v1/comm/sessions/${sessionCode}/consent`, {
        method: 'PATCH',
        body: JSON.stringify({
          consent_granted: checked,
          transcription_enabled: checked,
        }),
      })
      setPeerConsent(
        myRole === 'customer'
          ? updated.delivery_consent
          : updated.customer_consent
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Consent update failed.')
    }
  }

  async function handleSendTranslatedNote() {
    const text = captionInput.trim()
    if (!text) return
    setCaptionInput('')

    try {
      const translated = await qbFetch<{
        translated_text: string
        provider_mode: string
      }>('/api/v1/ai/translate', {
        method: 'POST',
        body: JSON.stringify({
          text,
          source_lang: myLang,
          target_lang: peerLang,
        }),
      })
      wsRef.current?.send(
        JSON.stringify({
          type: 'ai.caption',
          text,
          translated: translated.translated_text,
        })
      )
      setCaptions((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random()}`,
          speaker: 'You',
          text,
          translated: translated.translated_text,
        },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.')
    }
  }

  async function handleGenerateSummary() {
    if (captions.length === 0) return
    try {
      const res = await qbFetch<{ summary_text: string; provider_mode: string }>(
        '/api/v1/ai/summarize',
        {
          method: 'POST',
          body: JSON.stringify({
            session_code: sessionCode,
            transcript_lines: captions.map((c) => `${c.speaker}: ${c.text}`),
          }),
        }
      )
      setSummaryMsg(`${res.summary_text} (${res.provider_mode})`)
      onSummarySaved?.()
    } catch (err) {
      setSummaryMsg(
        err instanceof Error
          ? err.message
          : 'Both participants must consent before saving summary.'
      )
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <audio ref={remoteAudioRef} autoPlay playsInline />
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Top Call Header */}
        <div className="bg-emerald-950 px-5 py-6 text-center text-white">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-3 py-1 text-[11px] font-medium text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Private Internet Call · Number Hidden
          </div>
          <h2 className="text-xl font-bold">{peerName}</h2>
          <p className="mt-1 font-mono text-xs text-emerald-300">{sessionCode}</p>
          <p className="mt-2 text-xs text-emerald-100">{statusNote}</p>
          {callState === 'connected' && (
            <p className="mt-2 font-mono text-2xl font-bold text-white">
              {formatTimer(elapsedSec)}
            </p>
          )}
          <p className="mt-1 text-[10px] text-emerald-400">
            ICE: Google STUN{turnConfigured ? ' + TURN' : ' (add TURN env for strict mobile data networks)'}
          </p>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {/* Call Controls */}
          <div className="flex items-center justify-center gap-4">
            {callState === 'incoming' ? (
              <>
                <button
                  type="button"
                  onClick={handleAcceptIncoming}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md hover:bg-emerald-700"
                  aria-label="Accept call"
                >
                  <PhoneIncoming className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={handleRejectIncoming}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700"
                  aria-label="Reject call"
                >
                  <PhoneOff className="h-6 w-6" />
                </button>
              </>
            ) : callState === 'ended' ? (
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
                    muted
                      ? 'border-amber-300 bg-amber-100 text-amber-800'
                      : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleEndCall}
                  className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-md hover:bg-rose-700"
                  aria-label="End call"
                >
                  <PhoneOff className="h-6 w-6" />
                </button>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500">
                  <Volume2 className="h-5 w-5" />
                </div>
              </>
            )}
          </div>

          {/* Consent & AI Translation Assist */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                AI Translation ({myLang.toUpperCase()} ↔ {peerLang.toUpperCase()})
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={myConsent}
                  onChange={(e) => handleConsentToggle(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-600"
                />
                Consent
              </label>
            </div>
            <p className="mt-1 text-[10px] text-slate-500">
              Recording/summary stays off unless both parties consent (Peer:{' '}
              {peerConsent ? 'consented' : 'not yet'}).
            </p>

            {captions.length > 0 && (
              <div className="mt-2 max-h-24 space-y-1 overflow-y-auto rounded-lg bg-white p-2 text-[11px]">
                {captions.map((c) => (
                  <div key={c.id}>
                    <span className="font-semibold text-slate-800">{c.speaker}:</span>{' '}
                    <span className="text-slate-700">{c.text}</span>
                    {c.translated && c.translated !== c.text && (
                      <p className="pl-2 text-emerald-700">→ {c.translated}</p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={captionInput}
                onChange={(e) => setCaptionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendTranslatedNote()
                }}
                placeholder="Send translated caption..."
                className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSendTranslatedNote}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Send
              </button>
            </div>

            {captions.length > 0 && (
              <button
                type="button"
                onClick={handleGenerateSummary}
                className="mt-2 w-full rounded-lg border border-emerald-300 bg-white py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
              >
                Save AI Call Summary & Instructions
              </button>
            )}
            {summaryMsg && (
              <p className="mt-1.5 text-[11px] text-slate-600">{summaryMsg}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}