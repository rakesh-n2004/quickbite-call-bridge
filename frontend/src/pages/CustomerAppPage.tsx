import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  Mic,
  Minus,
  PhoneCall,
  PhoneIncoming,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  User,
  X,
  Zap,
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
  type MenuItemData,
  type QBOrderData,
  type RestaurantSummary,
} from '../lib/qbOrdersApi'
import { CustomerCheckoutView } from './CustomerCheckoutView'
import { CustomerProfileView } from './CustomerProfileView'
import { CustomerTrackingView } from './CustomerTrackingView'

const categoryTabs = [
  { key: 'All', label: 'All', imageUrl: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&h=200&fit=crop&auto=format&q=80' },
  { key: 'Veg', label: 'Fresh Veg', imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=200&h=200&fit=crop&auto=format&q=80' },
  { key: 'South', label: 'South', imageUrl: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=200&h=200&fit=crop&auto=format&q=80' },
  { key: 'North', label: 'Biryani', imageUrl: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=200&h=200&fit=crop&auto=format&q=80' },
  { key: 'Pizza', label: 'Pizza', imageUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&h=200&fit=crop&auto=format&q=80' },
  { key: 'Asian', label: 'Asian', imageUrl: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=200&h=200&fit=crop&auto=format&q=80' },
] as const

interface CartEntry {
  restaurantId: string
  restaurantName: string
  item: MenuItemData
  qty: number
}

export function CustomerAppPage() {
  const navigate = useNavigate()
  const [profile, setProfile] = useState<QBProfileResponse | null>(null)
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([])
  const [orders, setOrders] = useState<QBOrderData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'home' | 'restaurants' | 'orders' | 'profile'>('home')
  const [selectedCategory, setSelectedCategory] = useState<string>('All')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null)

  const [activeRestaurant, setActiveRestaurant] = useState<RestaurantSummary | null>(null)
  const [activeMenu, setActiveMenu] = useState<MenuItemData[]>([])
  const [menuLoading, setMenuLoading] = useState(false)

  const [cart, setCart] = useState<Record<string, CartEntry>>({})
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [selectedAddress, setSelectedAddress] = useState('')
  const [deliveryNote, setDeliveryNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'simulated_upi' | 'simulated_card' | 'cod'>('simulated_upi')
  const [placingOrder, setPlacingOrder] = useState(false)

  const [incomingAlert, setIncomingAlert] = useState<IncomingCallAlert | null>(null)
  const [activeCall, setActiveCall] = useState<{
    sessionCode: string
    peerName: string
    peerLang: string
    mode: 'outgoing' | 'incoming'
    customerConsent: boolean
    deliveryConsent: boolean
  } | null>(null)

  async function refreshOrders() {
    try {
      const data = await qbFetch<{ orders: QBOrderData[] }>('/api/v1/orders/my')
      setOrders(data.orders)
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

    async function loadInitial() {
      setLoading(true)
      try {
        const [prof, restRes, ordRes] = await Promise.all([
          qbFetch<QBProfileResponse>('/api/v1/profile/me'),
          qbFetch<{ restaurants: RestaurantSummary[] }>('/api/v1/restaurants'),
          qbFetch<{ orders: QBOrderData[] }>('/api/v1/orders/my'),
        ])
        if (prof.user.role !== 'customer') {
          navigate('/delivery-app')
          return
        }
        setProfile(prof)
        setRestaurants(restRes.restaurants)
        setOrders(ordRes.orders)
        const defAddr = prof.addresses[0]
        if (defAddr) {
          setSelectedAddress([defAddr.address_line, defAddr.landmark, defAddr.city].filter(Boolean).join(', '))
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load QuickBite account.')
      } finally {
        setLoading(false)
      }
    }

    loadInitial()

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

    const poll = window.setInterval(refreshOrders, 5000)
    return () => {
      ws.close()
      window.clearInterval(poll)
    }
  }, [navigate])

  async function openRestaurant(rest: RestaurantSummary) {
    setActiveRestaurant(rest)
    setMenuLoading(true)
    try {
      const data = await qbFetch<{ menu: MenuItemData[] }>(`/api/v1/restaurants/${rest.id}`)
      setActiveMenu(data.menu)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load menu.')
    } finally {
      setMenuLoading(false)
    }
  }

  function addItemToCart(rest: { id: string; name: string }, item: MenuItemData, delta: number) {
    setCart((prev) => {
      const existingValues = Object.values(prev)
      const base = existingValues.length > 0 && existingValues[0].restaurantId !== rest.id ? {} : prev
      const current = base[item.id]?.qty ?? 0
      const next = Math.max(0, current + delta)
      if (next === 0) {
        const copy = { ...base }
        delete copy[item.id]
        return copy
      }
      return { ...base, [item.id]: { restaurantId: rest.id, restaurantName: rest.name, item, qty: next } }
    })
  }

  function toggleFavorite(id: string) {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]))
  }

  function startCallForOrder(order: QBOrderData) {
    if (!order.delivery_partner || !order.comm_session) return
    setActiveCall({
      sessionCode: order.comm_session.session_code,
      peerName: order.delivery_partner.name,
      peerLang: order.delivery_partner.preferred_language,
      mode: 'outgoing',
      customerConsent: order.comm_session.customer_consent,
      deliveryConsent: order.comm_session.delivery_consent,
    })
  }

  const cartLines = Object.values(cart)
  const cartCount = cartLines.reduce((sum, l) => sum + l.qty, 0)
  const itemTotal = cartLines.reduce((sum, l) => sum + l.item.price_inr * l.qty, 0)
  const tax = Math.round(itemTotal * 0.05 * 100) / 100
  const deliveryFee = itemTotal > 0 ? 29 : 0
  const grandTotal = itemTotal + tax + deliveryFee

  const filteredRestaurants = useMemo(() => {
    const q = search.trim().toLowerCase()
    return restaurants.filter((r) => {
      if (selectedCategory === 'Veg' && !r.is_veg_only) return false
      if (selectedCategory === 'South' && !r.cuisine.toLowerCase().includes('south')) return false
      if (selectedCategory === 'North' && !r.cuisine.toLowerCase().includes('biryani') && !r.cuisine.toLowerCase().includes('north')) return false
      if (selectedCategory === 'Pizza' && !r.cuisine.toLowerCase().includes('pizza')) return false
      if (selectedCategory === 'Asian' && !r.cuisine.toLowerCase().includes('chinese')) return false
      if (!q) return true
      return (
        r.name.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.recommended_items.some((i) => i.name.toLowerCase().includes(q))
      )
    })
  }, [restaurants, selectedCategory, search])

  const topPickCards = useMemo(
    () => filteredRestaurants.flatMap((r) => r.recommended_items.map((item) => ({ rest: r, item }))),
    [filteredRestaurants]
  )

  async function handlePlaceOrder() {
    if (cartLines.length === 0) return
    if (selectedAddress.trim().length < 5) {
      setError('Please enter a delivery address.')
      return
    }
    setPlacingOrder(true)
    setError(null)
    try {
      const res = await qbFetch<{ order: QBOrderData }>('/api/v1/orders', {
        method: 'POST',
        body: JSON.stringify({
          restaurant_id: cartLines[0].restaurantId,
          items: cartLines.map((l) => ({ menu_item_id: l.item.id, quantity: l.qty })),
          delivery_address: selectedAddress.trim(),
          delivery_note: deliveryNote.trim(),
          payment_method: paymentMethod,
        }),
      })
      setCart({})
      setDeliveryNote('')
      setCheckoutOpen(false)
      setActiveRestaurant(null)
      await refreshOrders()
      setActiveTab('orders')
      setTrackedOrderId(res.order.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order failed.')
    } finally {
      setPlacingOrder(false)
    }
  }

  function handleLogout() {
    clearStoredToken()
    navigate('/')
  }

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-500">Loading QuickBite...</div>
  }

  const trackedOrder = trackedOrderId ? orders.find((o) => o.id === trackedOrderId) ?? null : null

  if (trackedOrder) {
    return (
      <div className="min-h-screen bg-[#f8fafc]">
        <div className="mx-auto min-h-screen w-full max-w-md bg-white shadow-sm sm:max-w-lg sm:border-x sm:border-slate-200">
          <CustomerTrackingView
            order={trackedOrder}
            onBack={() => setTrackedOrderId(null)}
            onStartCall={startCallForOrder}
          />
          {activeCall && (
            <WebRTCCallModal
              sessionCode={activeCall.sessionCode}
              peerName={activeCall.peerName}
              peerLang={activeCall.peerLang}
              myLang={profile?.user.preferred_language ?? 'en'}
              mode={activeCall.mode}
              initialCustomerConsent={activeCall.customerConsent}
              initialDeliveryConsent={activeCall.deliveryConsent}
              myRole="customer"
              onClose={() => { setActiveCall(null); refreshOrders() }}
              onSummarySaved={refreshOrders}
            />
          )}
        </div>
      </div>
    )
  }

  if (checkoutOpen) {
    return (
      <div className="min-h-screen bg-[#f8fafc]">
        <div className="mx-auto min-h-screen w-full max-w-md bg-white shadow-sm sm:max-w-lg sm:border-x sm:border-slate-200">
          <CustomerCheckoutView
            cartLines={cartLines}
            savedAddresses={profile?.addresses ?? []}
            selectedAddress={selectedAddress}
            onAddressChange={setSelectedAddress}
            deliveryNote={deliveryNote}
            onDeliveryNoteChange={setDeliveryNote}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            itemTotal={itemTotal}
            tax={tax}
            deliveryFee={deliveryFee}
            grandTotal={grandTotal}
            placingOrder={placingOrder}
            error={error}
            onBack={() => setCheckoutOpen(false)}
            onUpdateQty={addItemToCart}
            onPlaceOrder={handlePlaceOrder}
          />
        </div>
      </div>
    )
  }

  if (activeTab === 'profile' && profile) {
    return (
      <div className="min-h-screen bg-[#f8fafc]">
        <div className="mx-auto min-h-screen w-full max-w-md bg-white shadow-sm sm:max-w-lg sm:border-x sm:border-slate-200">
          <CustomerProfileView
            profile={profile}
            favoritesCount={favorites.length}
            onBack={() => setActiveTab('home')}
            onOpenOrders={() => setActiveTab('orders')}
            onProfileUpdated={(updated) => {
              setProfile(updated)
              const defAddr = updated.addresses[0]
              if (defAddr) {
                setSelectedAddress([defAddr.address_line, defAddr.landmark, defAddr.city].filter(Boolean).join(', '))
              }
            }}
            onLogout={handleLogout}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <div className="mx-auto min-h-screen w-full max-w-md bg-white pb-28 shadow-sm sm:max-w-lg sm:border-x sm:border-slate-200">
        <header className="sticky top-0 z-30 bg-white px-4 pt-3 pb-2">
          <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0f6b3a]" />
              <span className="truncate font-medium text-slate-800">
                {selectedAddress || profile?.user.full_name || 'QuickBite'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-700 hover:bg-purple-200"
              aria-label="Open Profile"
            >
              <User className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex flex-1 items-center rounded-full bg-slate-100 px-3.5 py-2.5">
              <Search className="mr-2 h-4 w-4 shrink-0 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); if (activeRestaurant) setActiveRestaurant(null) }}
                placeholder="Search 'dosa', 'biryani', 'pizza'..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
              />
              <Mic className="ml-2 h-4 w-4 shrink-0 text-slate-500" />
            </div>

            <div className="flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-1.5">
              <button type="button" onClick={() => { setActiveRestaurant(null); setActiveTab('orders') }} className="rounded-full p-1.5 text-slate-700 hover:bg-white" aria-label="Orders">
                <ClipboardList className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setActiveTab('restaurants')} className="rounded-full p-1.5 text-slate-700 hover:bg-white" aria-label="Favorites">
                <Heart className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!activeRestaurant && activeTab !== 'orders' && (
            <div className="mt-3 flex gap-1.5 overflow-x-auto border-b border-slate-100 pb-0">
              {categoryTabs.map((cat) => {
                const isActive = selectedCategory === cat.key
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`flex min-w-[70px] flex-col items-center gap-1 rounded-t-xl px-1.5 pt-1.5 pb-2 transition ${isActive ? 'border-b-[3px] border-[#0f6b3a] bg-emerald-50/60' : 'border-b-[3px] border-transparent hover:bg-slate-50'}`}
                  >
                    <img src={cat.imageUrl} alt={cat.label} className={`h-10 w-10 rounded-xl object-cover shadow-xs ${isActive ? 'ring-2 ring-[#0f6b3a]' : 'ring-1 ring-slate-200/80'}`} />
                    <span className={`whitespace-nowrap text-[11px] font-semibold ${isActive ? 'text-[#0f6b3a]' : 'text-slate-700'}`}>{cat.label}</span>
                  </button>
                )
              })}
            </div>
          )}
        </header>

        {error && <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}

        {activeRestaurant ? (
          <main className="px-4 py-4">
            <button type="button" onClick={() => setActiveRestaurant(null)} className="mb-3 text-xs font-semibold text-[#0f6b3a]">← Back to QuickBite</button>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {activeRestaurant.image_url && <img src={activeRestaurant.image_url} alt={activeRestaurant.name} className="h-44 w-full object-cover" />}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900">{activeRestaurant.name}</h1>
                    <p className="text-xs text-slate-500">{activeRestaurant.cuisine} · {activeRestaurant.area}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#0f6b3a] px-2 py-1 text-xs font-bold text-white"><Star className="h-3 w-3 fill-current" />{activeRestaurant.rating}</span>
                </div>
                <div className="mt-2 flex items-center gap-3 text-xs font-medium text-slate-700">
                  <span className="inline-flex items-center gap-1 text-[#0f6b3a]"><Zap className="h-3.5 w-3.5 fill-current" />{activeRestaurant.delivery_time_mins} mins</span>
                  {activeRestaurant.offer_text && <span className="rounded bg-yellow-300 px-2 py-0.5 text-[11px] font-bold text-slate-900">{activeRestaurant.offer_text}</span>}
                </div>
              </div>
            </div>
            <h2 className="mt-5 mb-3 text-base font-bold text-slate-900">Menu</h2>
            {menuLoading ? (
              <p className="text-xs text-slate-500">Loading menu...</p>
            ) : (
              <div className="space-y-3">
                {activeMenu.map((item) => {
                  const qty = cart[item.id]?.qty ?? 0
                  return (
                    <div key={item.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`flex h-4 w-4 items-center justify-center rounded-sm border ${item.is_veg ? 'border-emerald-600' : 'border-rose-600'}`}>
                            <span className={`h-2 w-2 rounded-full ${item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                          </span>
                          {item.is_recommended && <span className="rounded bg-yellow-300 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">TOP PICK</span>}
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{item.name}</h3>
                        <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">₹{item.price_inr}</p>
                      </div>
                      <div className="shrink-0">
                        {qty === 0 ? (
                          <button type="button" onClick={() => addItemToCart(activeRestaurant, item, 1)} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0f6b3a] text-white shadow-sm hover:bg-emerald-800" aria-label={`Add ${item.name}`}><Plus className="h-5 w-5" /></button>
                        ) : (
                          <div className="inline-flex items-center rounded-full bg-[#0f6b3a] text-white shadow-sm">
                            <button type="button" onClick={() => addItemToCart(activeRestaurant, item, -1)} className="p-2"><Minus className="h-3.5 w-3.5" /></button>
                            <span className="min-w-[18px] text-center text-xs font-bold">{qty}</span>
                            <button type="button" onClick={() => addItemToCart(activeRestaurant, item, 1)} className="p-2"><Plus className="h-3.5 w-3.5" /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </main>
        ) : activeTab === 'home' ? (
          <main className="px-4 py-3">
            <div className="mb-5 rounded-2xl bg-emerald-50 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-[#0f6b3a]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Private WebRTC calling built into every QuickBite order
              </div>
              <button type="button" onClick={() => setActiveTab('restaurants')} className="w-full rounded-xl bg-white py-2.5 text-center text-sm font-bold text-[#0f6b3a] shadow-sm hover:bg-emerald-50/50">
                View all restaurants
              </button>
            </div>

            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">Top picks</h2>
              <button type="button" onClick={() => setActiveTab('restaurants')} className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-700"><ChevronRight className="h-4 w-4" /></button>
            </div>

            <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
              {topPickCards.map(({ rest, item }) => {
                const qty = cart[item.id]?.qty ?? 0
                const liked = favorites.includes(item.id)
                return (
                  <div key={item.id} className="w-[140px] shrink-0 sm:w-[152px]">
                    <div className="relative h-32 w-full overflow-hidden rounded-2xl bg-slate-100">
                      {rest.image_url && <img src={rest.image_url} alt={item.name} onClick={() => openRestaurant(rest)} className="h-full w-full cursor-pointer object-cover" />}
                      <span className={`absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-sm border bg-white/95 ${item.is_veg ? 'border-emerald-600' : 'border-rose-600'}`}>
                        <span className={`h-2 w-2 rounded-full ${item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                      </span>
                      <button type="button" onClick={() => toggleFavorite(item.id)} className="absolute bottom-2 left-2 rounded-full bg-white/80 p-1 text-slate-600" aria-label="Favorite">
                        <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                      {qty === 0 ? (
                        <button type="button" onClick={() => addItemToCart(rest, { ...item, description: '', category: 'Top Pick', is_recommended: true }, 1)} className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#0f6b3a] text-white shadow-md hover:bg-emerald-800" aria-label={`Add ${item.name}`}><Plus className="h-5 w-5" /></button>
                      ) : (
                        <div className="absolute bottom-2 right-2 inline-flex items-center rounded-full bg-[#0f6b3a] text-white shadow-md">
                          <button type="button" onClick={() => addItemToCart(rest, { ...item, description: '', category: 'Top Pick', is_recommended: true }, -1)} className="p-1.5"><Minus className="h-3 w-3" /></button>
                          <span className="min-w-[14px] text-center text-xs font-bold">{qty}</span>
                          <button type="button" onClick={() => addItemToCart(rest, { ...item, description: '', category: 'Top Pick', is_recommended: true }, 1)} className="p-1.5"><Plus className="h-3 w-3" /></button>
                        </div>
                      )}
                    </div>
                    <div className="mt-2 truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-center text-[11px] font-medium text-slate-700">{rest.name}</div>
                    {rest.offer_text && <div className="mt-1.5 inline-block rounded bg-yellow-300 px-1.5 py-0.5 text-[10px] font-bold text-slate-900">OFFER</div>}
                    <p className="mt-1 text-sm font-bold text-slate-900">₹{item.price_inr}</p>
                    <p className="line-clamp-2 text-xs font-medium leading-snug text-slate-800">{item.name}</p>
                    <p className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0f6b3a]"><Zap className="h-3 w-3 fill-current" />{rest.delivery_time_mins} mins</p>
                  </div>
                )
              })}
            </div>

            <h2 className="mt-6 mb-3 text-lg font-bold tracking-tight text-slate-900">Popular restaurants</h2>
            <p className="mb-2 text-[11px] text-slate-400">Sample restaurant catalog stored in PostgreSQL</p>
            <div className="space-y-3">
              {filteredRestaurants.map((rest) => (
                <button key={rest.id} type="button" onClick={() => openRestaurant(rest)} className="flex w-full gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 text-left transition hover:border-emerald-300">
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                    {rest.image_url && <img src={rest.image_url} alt={rest.name} className="h-full w-full object-cover" />}
                    {rest.offer_text && <span className="absolute bottom-1 left-1 right-1 truncate rounded bg-[#0f6b3a]/90 px-1 py-0.5 text-center text-[9px] font-bold text-white">{rest.offer_text}</span>}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-slate-900">{rest.name}</h3>
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-[#0f6b3a]"><Star className="h-3 w-3 fill-current" />{rest.rating}</span>
                      </div>
                      <p className="truncate text-xs text-slate-500">{rest.cuisine}</p>
                      <p className="text-[11px] text-slate-400">{rest.area}</p>
                    </div>
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f6b3a]"><Zap className="h-3.5 w-3.5 fill-current" />{rest.delivery_time_mins} mins</p>
                  </div>
                </button>
              ))}
            </div>
          </main>
        ) : activeTab === 'restaurants' ? (
          <main className="px-4 py-4">
            <h1 className="mb-3 text-lg font-bold text-slate-900">All Restaurants</h1>
            <div className="space-y-3">
              {filteredRestaurants.map((rest) => (
                <button key={rest.id} type="button" onClick={() => openRestaurant(rest)} className="flex w-full gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-emerald-300">
                  {rest.image_url && <img src={rest.image_url} alt={rest.name} className="h-20 w-20 rounded-xl object-cover" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-slate-900">{rest.name}</h3>
                      <span className="text-xs font-bold text-[#0f6b3a]">★ {rest.rating}</span>
                    </div>
                    <p className="truncate text-xs text-slate-500">{rest.cuisine}</p>
                    <p className="mt-1 text-xs font-semibold text-[#0f6b3a]">⚡ {rest.delivery_time_mins} mins · {rest.area}</p>
                  </div>
                </button>
              ))}
            </div>
          </main>
        ) : (
          <main className="space-y-4 px-4 py-4">
            <h1 className="text-lg font-bold text-slate-900">Orders & Live Tracking</h1>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                <ShoppingBag className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-900">No orders yet</p>
                <p className="mt-1 text-xs text-slate-500">Place an order to track delivery and call your rider privately.</p>
                <button type="button" onClick={() => setActiveTab('home')} className="mt-4 rounded-xl bg-[#0f6b3a] px-4 py-2 text-xs font-bold text-white">Browse Food</button>
              </div>
            ) : (
              orders.map((order) => {
                const comm = order.comm_session
                const canCall = Boolean(order.delivery_partner) && Boolean(comm) && comm?.status === 'active'
                return (
                  <div key={order.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div>
                        <p className="font-mono text-xs font-bold text-slate-900">{order.order_code}</p>
                        <p className="text-xs text-slate-500">{order.restaurant?.name} · ₹{order.total_inr}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${order.status === 'delivered' ? 'bg-emerald-100 text-[#0f6b3a]' : 'bg-yellow-200 text-slate-900'}`}>
                        {orderStatusLabel(order.status)}
                      </span>
                    </div>

                    <div className="space-y-3 p-4">
                      <ul className="space-y-0.5 text-xs text-slate-600">
                        {order.items.map((it) => (
                          <li key={it.id} className="flex justify-between">
                            <span>{it.quantity} × {it.name}</span>
                            <span>₹{it.quantity * it.unit_price_inr}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-[#0f6b3a]">
                        <MapPin className="h-4 w-4 shrink-0" />
                        <span className="truncate">{order.delivery_address}</span>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setTrackedOrderId(order.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          Track Order
                        </button>
                        {canCall && (
                          <button
                            type="button"
                            onClick={() => startCallForOrder(order)}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0f6b3a] px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                            Call Partner
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </main>
        )}

        {cartCount > 0 && (
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-[#063d1e] px-4 py-2.5 text-white shadow-xl transition hover:bg-[#0f6b3a] sm:right-[calc(50%-240px)]"
          >
            <ShoppingBag className="h-4 w-4 text-emerald-300" />
            <span className="text-sm font-bold">{cartCount}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}

        <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center justify-around border-t border-slate-200 bg-white px-2 py-2 sm:max-w-lg">
          {[
            { key: 'home', label: 'Home', icon: Home },
            { key: 'restaurants', label: 'Categories', icon: LayoutGrid },
            { key: 'orders', label: 'Orders', icon: ClipboardList },
            { key: 'profile', label: 'Profile', icon: User },
          ].map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.key && !activeRestaurant
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => { setActiveRestaurant(null); setActiveTab(tab.key as 'home' | 'restaurants' | 'orders' | 'profile') }}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 transition ${isActive ? 'bg-emerald-50 text-[#0f6b3a]' : 'text-slate-600'}`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-semibold">{tab.label}</span>
              </button>
            )
          })}
        </nav>

        {incomingAlert && !activeCall && (
          <div className="fixed inset-x-4 top-4 z-50 mx-auto max-w-md rounded-2xl border border-emerald-700 bg-emerald-950 p-4 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-emerald-300">Incoming Private Call</p>
                <p className="text-sm font-bold">{incomingAlert.from_name}</p>
                <p className="font-mono text-[10px] text-emerald-400">{incomingAlert.from_comm_id} · {incomingAlert.session_code}</p>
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
                <button type="button" onClick={() => setIncomingAlert(null)} className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-500">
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
            myLang={profile?.user.preferred_language ?? 'en'}
            mode={activeCall.mode}
            initialCustomerConsent={activeCall.customerConsent}
            initialDeliveryConsent={activeCall.deliveryConsent}
            myRole="customer"
            onClose={() => { setActiveCall(null); refreshOrders() }}
            onSummarySaved={refreshOrders}
          />
        )}
      </div>
    </div>
  )
}