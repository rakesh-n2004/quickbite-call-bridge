import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bike,
  CheckCircle2,
  ExternalLink,
  LogOut,
  MapPin,
  PhoneCall,
  PhoneIncoming,
  Power,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react'
import { WebRTCCallModal } from '../components/WebRTCCallModal'
import {
  clearStoredToken,
  getStoredToken,
  qbFetch,
  type QBProfileResponse,
} from '../lib/qbApi'
import {
  getWsBaseUrl,
  orderStatusLabel,
  type IncomingCallAlert,
  type QBOrderData,
} from '../lib/qbOrdersApi'

interface PartnerStats {
  is_online: boolean
  total_completed: number
  total_earnings_inr: number
  active_count: number
}

const nextActionMap: Record<
  string,
  { next: QBOrderData['status']; label: string } | undefined
> = {
  partner_assigned: { next: 'reached_restaurant', label: 'Confirm Pickup Ready' },
  reached_restaurant: { next: 'picked_up', label: 'Mark Order Picked Up' },
  picked_up: { next: 'on_the_way', label: 'Start Delivery (Out for Delivery)' },
  on_the_way: { next: 'reached_customer', label: 'Reached Customer Area' },
  reached_customer: { next: 'delivered', label: 'Mark Delivered (Expire Call IDs)' },
}

export function DeliveryAppPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<QBProfileResponse | null>(null)
  const [availableOrders, setAvailableOrders] = useState<QBOrderData[]>([])
  const [myOrders, setMyOrders] = useState<QBOrderData[]>([])
  const [stats, setStats] = useState<PartnerStats>({
    is_online: false,
    total_completed: 0,
    total_earnings_inr: 0,
    active_count: 0,
  })
  const [tab, setTab] = useState<'requests' | 'active' | 'history'>('requests')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [incomingAlert, setIncomingAlert] = useState<IncomingCallAlert | null>(null)
  const [activeCall, setActiveCall] = useState<{
    sessionCode: string
    peerName: string
    peerLang: string
    mode: 'outgoing' | 'incoming'
    customerConsent: boolean
    deliveryConsent: boolean
  } | null>(null)

  async function refreshAll() {
    try {
      const [avail, mine] = await Promise.all([
        qbFetch<{ orders: QBOrderData[]; is_online: boolean }>(
          '/api/v1/partner/orders/available'
        ),
        qbFetch<{ orders: QBOrderData[]; stats: PartnerStats }>(
          '/api/v1/partner/orders/my'
        ),
      ])
      setAvailableOrders(avail.orders)
      setMyOrders(mine.orders)
      setStats(mine.stats)
    } catch {
      // ignore transient polling errors
    }
  }

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      navigate('/')
      return
    }

    async function init() {
      setLoading(true)
      try {
        const prof = await qbFetch<QBProfileResponse>('/api/v1/profile/me')
        if (prof.user.role !== 'delivery_partner') {
          navigate('/customer-app')
          return
        }
        setProfile(prof)
        await refreshAll()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load partner account.')
      } finally {
        setLoading(false)
      }
    }

    init()

    const ws = new WebSocket(`${getWsBaseUrl()}/ws/inbox?token=${encodeURIComponent(token)}`)
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as IncomingCallAlert & { type: string }
        if (msg.type === 'call.incoming') {
          setIncomingAlert(msg)
        } else if (msg.type === 'call.ended' || msg.type === 'call.rejected') {
          setIncomingAlert(null)
        }
      } catch {
        // ignore malformed packets
      }
    }

    const poll = window.setInterval(refreshAll, 4000)
    return () => {
      ws.close()
      window.clearInterval(poll)
    }
  }, [navigate])

  async function handleToggleOnline() {
    setError(null)
    try {
      const updated = await qbFetch<{ is_online: boolean }>(
        '/api/v1/partner/availability',
        {
          method: 'PATCH',
          body: JSON.stringify({ is_online: !stats.is_online }),
        }
      )
      setStats((prev) => ({ ...prev, is_online: updated.is_online }))
      await refreshAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability.')
    }
  }

  async function handleAcceptOrder(orderId: string) {
    setBusyId(orderId)
    setError(null)
    try {
      await qbFetch(`/api/v1/partner/orders/${orderId}/accept`, {
        method: 'POST',
      })
      await refreshAll()
      setTab('active')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not accept order.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleAdvanceStatus(order: QBOrderData) {
    const action = nextActionMap[order.status]
    if (!action) return
    setBusyId(order.id)
    setError(null)
    try {
      await qbFetch(`/api/v1/partner/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: action.next }),
      })
      await refreshAll()
      if (action.next === 'delivered') {
        setTab('history')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.')
    } finally {
      setBusyId(null)
    }
  }

  function startCall(order: QBOrderData) {
    if (!order.customer || !order.comm_session) return
    setActiveCall({
      sessionCode: order.comm_session.session_code,
      peerName: order.customer.name,
      peerLang: order.customer.preferred_language,
      mode: 'outgoing',
      customerConsent: order.comm_session.customer_consent,
      deliveryConsent: order.comm_session.delivery_consent,
    })
  }

  function handleLogout() {
    clearStoredToken()
    navigate('/')
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading Partner App...
      </div>
    )
  }

  const activeDeliveries = myOrders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  )
  const completedDeliveries = myOrders.filter((o) => o.status === 'delivered')

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto min-h-screen w-full max-w-md bg-slate-950 pb-10 sm:max-w-lg sm:border-x sm:border-slate-800">
        <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                {profile?.user.full_name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase() ?? 'DP'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">
                  {profile?.user.full_name}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {profile?.partner_profile?.vehicle_type}
                  {profile?.partner_profile?.vehicle_number
                    ? ` · ${profile.partner_profile.vehicle_number}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleToggleOnline}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  stats.is_online
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {stats.is_online ? 'ONLINE' : 'OFFLINE'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="space-y-4 p-4">
          {error && (
            <p className="rounded-xl border border-rose-800 bg-rose-950/70 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="text-[11px] text-slate-400">Active</p>
              <p className="mt-1 text-xl font-bold text-white">{stats.active_count}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="text-[11px] text-slate-400">Completed</p>
              <p className="mt-1 text-xl font-bold text-emerald-400">{stats.total_completed}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-3">
              <p className="flex items-center gap-1 text-[11px] text-slate-400">
                <Wallet className="h-3 w-3" />
                Earnings
              </p>
              <p className="mt-1 text-xl font-bold text-white">₹{stats.total_earnings_inr.toFixed(0)}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-blue-900 bg-blue-950/50 px-3 py-2 text-[11px] text-blue-200">
            <ShieldCheck className="h-4 w-4 shrink-0 text-blue-400" />
            Private calling enabled — customer phone numbers are never exposed.
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('requests')}
              className={`rounded-lg py-2 ${tab === 'requests' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Requests ({availableOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`rounded-lg py-2 ${tab === 'active' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              Active ({activeDeliveries.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`rounded-lg py-2 ${tab === 'history' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              History ({completedDeliveries.length})
            </button>
          </div>

          {tab === 'requests' && (
            <div className="space-y-3">
              {!stats.is_online ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center">
                  <Power className="mx-auto h-7 w-7 text-slate-500" />
                  <p className="mt-2 text-sm font-semibold">You are offline</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Tap <strong>ONLINE</strong> above to receive delivery requests from QuickBite customers.
                  </p>
                </div>
              ) : availableOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center">
                  <Bike className="mx-auto h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-sm font-semibold">No new requests</p>
                  <p className="mt-1 text-xs text-slate-400">Live orders placed by customers appear here automatically.</p>
                </div>
              ) : (
                availableOrders.map((order) => (
                  <div key={order.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-emerald-400">{order.order_code}</p>
                        <p className="text-sm font-bold text-white">{order.restaurant?.name}</p>
                        <p className="text-xs text-slate-400">{order.restaurant?.area} → {order.delivery_address}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-400">₹{order.delivery_payout_inr}</p>
                        <p className="text-[11px] text-slate-400">{order.distance_km} km</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleAcceptOrder(order.id)}
                      className="mt-3 w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
                    >
                      {busyId === order.id ? 'Accepting...' : 'Accept Order & Generate Private IDs'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'active' && (
            <div className="space-y-3">
              {activeDeliveries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center text-xs text-slate-400">
                  No active deliveries right now.
                </div>
              ) : (
                activeDeliveries.map((order) => {
                  const action = nextActionMap[order.status]
                  const comm = order.comm_session
                  const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                    `${order.restaurant?.name ?? ''}, ${order.restaurant?.area ?? ''}, Bengaluru`
                  )}&destination=${encodeURIComponent(order.delivery_address)}`

                  return (
                    <div key={order.id} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                        <div>
                          <p className="font-mono text-xs font-bold text-white">{order.order_code}</p>
                          <p className="text-[11px] text-slate-400">{order.restaurant?.name} · Earn ₹{order.delivery_payout_inr}</p>
                        </div>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400">
                          {orderStatusLabel(order.status)}
                        </span>
                      </div>

                      <div className="space-y-3 p-4">
                        <div className="flex items-start gap-2.5 text-xs">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
                          <div>
                            <p className="font-semibold text-white">Drop: {order.customer?.name}</p>
                            <p className="text-slate-400">{order.delivery_address}</p>
                            {order.delivery_note && (
                              <p className="mt-1 rounded bg-slate-950 px-2 py-1 text-[11px] text-amber-300">Note: {order.delivery_note}</p>
                            )}
                          </div>
                        </div>

                        {comm && (
                          <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Session</span>
                              <span>{comm.session_code}</span>
                            </div>
                            <div className="mt-1 flex justify-between">
                              <span className="text-slate-500">Masked IDs</span>
                              <span>{comm.delivery_comm_id} ↔ {comm.customer_comm_id}</span>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={!comm || comm.status !== 'active'}
                            onClick={() => startCall(order)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:bg-slate-800 disabled:text-slate-500"
                          >
                            <PhoneCall className="h-4 w-4" />
                            CALL CUSTOMER
                          </button>
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                          >
                            Navigate
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>

                        {action && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleAdvanceStatus(order)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {busyId === order.id ? 'Updating...' : action.label}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-3">
              {completedDeliveries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900 p-8 text-center text-xs text-slate-400">
                  No completed deliveries yet.
                </div>
              ) : (
                completedDeliveries.map((order) => (
                  <div key={order.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-mono font-bold text-white">{order.order_code}</p>
                        <p className="text-slate-400">{order.restaurant?.name}</p>
                      </div>
                      <span className="font-bold text-emerald-400">+₹{order.delivery_payout_inr}</span>
                    </div>
                    {order.comm_session?.ai_summaries?.[0] && (
                      <div className="mt-2 rounded-lg bg-slate-950 p-2 text-[11px] text-slate-300">
                        <p className="flex items-center gap-1 font-semibold text-emerald-400">
                          <Sparkles className="h-3 w-3" />
                          AI Summary
                        </p>
                        <p className="mt-0.5">{order.comm_session.ai_summaries[0].summary_text}</p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {incomingAlert && !activeCall && (
          <div className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl border border-emerald-700 bg-emerald-950 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-emerald-300">Incoming Customer Call</p>
                <p className="text-sm font-bold">{incomingAlert.from_name}</p>
                <p className="font-mono text-[10px] text-emerald-400">
                  {incomingAlert.from_comm_id} · {incomingAlert.session_code}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const alert = incomingAlert
                    setIncomingAlert(null)
                    setActiveCall({
                      sessionCode: alert.session_code,
                      peerName: alert.from_name,
                      peerLang: alert.from_lang,
                      mode: 'incoming',
                      customerConsent: false,
                      deliveryConsent: false,
                    })
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500 text-white hover:bg-emerald-400"
                >
                  <PhoneIncoming className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingAlert(null)}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {activeCall && (
          <WebRTCCallModal
            sessionCode={activeCall.sessionCode}
            peerName={activeCall.peerName}
            peerLang={activeCall.peerLang}
            myLang={profile?.user.preferred_language ?? 'kn'}
            mode={activeCall.mode}
            initialCustomerConsent={activeCall.customerConsent}
            initialDeliveryConsent={activeCall.deliveryConsent}
            myRole="delivery_partner"
            onClose={() => {
              setActiveCall(null)
              refreshAll()
            }}
            onSummarySaved={refreshAll}
          />
        )}
      </div>
    </div>
  )
}