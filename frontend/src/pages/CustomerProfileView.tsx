import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  Globe,
  Heart,
  HelpCircle,
  LogOut,
  MapPin,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  Wallet,
} from 'lucide-react'
import { qbFetch, type QBProfileResponse, type SupportedLang } from '../lib/qbApi'

interface CustomerProfileViewProps {
  profile: QBProfileResponse
  favoritesCount: number
  onBack: () => void
  onOpenOrders: () => void
  onProfileUpdated: (updated: QBProfileResponse) => void
  onLogout: () => void
}

const langLabels: Array<{ code: SupportedLang; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'Kannada' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
]

export function CustomerProfileView({
  profile,
  favoritesCount,
  onBack,
  onOpenOrders,
  onProfileUpdated,
  onLogout,
}: CustomerProfileViewProps) {
  const [subView, setSubView] = useState<'main' | 'addresses' | 'language' | 'support' | 'refunds'>('main')
  const [label, setLabel] = useState('Home')
  const [addressLine, setAddressLine] = useState('')
  const [landmark, setLandmark] = useState('')
  const [city, setCity] = useState('Bengaluru')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function refreshProfile() {
    const fresh = await qbFetch<QBProfileResponse>('/api/v1/profile/me')
    onProfileUpdated(fresh)
  }

  async function handleAddAddress(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      await qbFetch('/api/v1/customer/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim() || 'Home',
          address_line: addressLine.trim(),
          landmark: landmark.trim() || null,
          city: city.trim() || 'Bengaluru',
          is_default: profile.addresses.length === 0,
        }),
      })
      setAddressLine('')
      setLandmark('')
      await refreshProfile()
      setMessage('Address saved to PostgreSQL.')
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save address.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteAddress(id: string) {
    try {
      await qbFetch(`/api/v1/customer/addresses/${id}`, { method: 'DELETE' })
      await refreshProfile()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to remove address.')
    }
  }

  async function handleLanguageChange(lang: SupportedLang) {
    setSaving(true)
    setMessage(null)
    try {
      const updated = await qbFetch<QBProfileResponse>('/api/v1/profile/me', {
        method: 'PUT',
        body: JSON.stringify({ preferred_language: lang }),
      })
      onProfileUpdated(updated)
      setMessage(`Preferred language updated to ${lang.toUpperCase()}.`)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to update language.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7]">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => (subView === 'main' ? onBack() : setSubView('main'))}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-base font-bold text-slate-900">
          {subView === 'main' ? 'Profile' : subView === 'addresses' ? 'Saved Addresses' : subView === 'language' ? 'Preferred Language' : subView === 'refunds' ? 'Your Refunds' : 'Help & Support'}
        </h1>
      </header>

      <div className="space-y-5 p-4">
        {message && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {message}
          </p>
        )}

        {subView === 'main' && (
          <>
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-700">
                <User className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg font-bold text-slate-900">{profile.user.full_name}</p>
                <p className="font-mono text-xs text-slate-500">{profile.user.phone_masked}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {profile.user.is_phone_verified ? 'Verified · Number masked' : 'Pending OTP · Number masked'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenOrders}
                className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-4 text-center shadow-xs hover:bg-slate-50"
              >
                <ShoppingBag className="h-5 w-5 text-slate-800" />
                <span className="mt-2 text-xs font-semibold text-slate-800">Your Orders</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('support')}
                className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-4 text-center shadow-xs hover:bg-slate-50"
              >
                <HelpCircle className="h-5 w-5 text-slate-800" />
                <span className="mt-2 text-xs font-semibold text-slate-800">Help & Support</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-4 text-center shadow-xs hover:bg-slate-50"
              >
                <Heart className="h-5 w-5 text-slate-800" />
                <span className="mt-2 text-xs font-semibold text-slate-800">Wishlist ({favoritesCount})</span>
              </button>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-bold text-slate-900">Money Center</h2>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Wallet className="h-5 w-5 text-slate-700" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">QuickBite Wallet & Credits</p>
                      <p className="text-[11px] text-slate-500">Simulated balance (demo checkout)</p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-slate-900">₹0</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="h-5 w-5 text-slate-700" />
                    <div>
                      <p className="text-sm font-medium text-slate-900">Payment Mode</p>
                      <p className="text-[11px] text-slate-500">Simulated UPI / Card / COD</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Active</span>
                </div>
              </div>
            </div>

            <div>
              <h2 className="mb-2 text-sm font-bold text-slate-900">Your Information</h2>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setSubView('addresses')}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <MapPin className="h-5 w-5 text-slate-700" />
                    Saved Addresses ({profile.addresses.length})
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('language')}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <Globe className="h-5 w-5 text-slate-700" />
                    Preferred Language ({profile.user.preferred_language.toUpperCase()})
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('refunds')}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <RotateCcw className="h-5 w-5 text-slate-700" />
                    Your Refunds
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('support')}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <HelpCircle className="h-5 w-5 text-slate-700" />
                    Help & Support
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white py-3 text-sm font-semibold text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </>
        )}

        {subView === 'addresses' && (
          <div className="space-y-4">
            <form onSubmit={handleAddAddress} className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-bold text-slate-900">Add New Address</p>
              <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (Home, Work, Other)" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              <input type="text" required minLength={5} value={addressLine} onChange={(e) => setAddressLine(e.target.value)} placeholder="Flat, building, street" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Landmark" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs" />
              </div>
              <button type="submit" disabled={saving} className="w-full rounded-xl bg-[#0f6b3a] py-2.5 text-xs font-bold text-white disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Address'}
              </button>
            </form>

            <div className="space-y-2">
              {profile.addresses.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  No saved addresses yet.
                </p>
              ) : (
                profile.addresses.map((addr) => (
                  <div key={addr.id} className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-3.5">
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">{addr.label}</p>
                      <p className="text-slate-600">{[addr.address_line, addr.landmark, addr.city].filter(Boolean).join(', ')}</p>
                    </div>
                    <button type="button" onClick={() => handleDeleteAddress(addr.id)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="Delete address">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {subView === 'language' && (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {langLabels.map((lang) => (
              <button
                key={lang.code}
                type="button"
                disabled={saving}
                onClick={() => handleLanguageChange(lang.code)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-sm hover:bg-slate-50"
              >
                <span className="font-medium text-slate-900">{lang.label}</span>
                {profile.user.preferred_language === lang.code && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#0f6b3a]">Selected</span>
                )}
              </button>
            ))}
          </div>
        )}

        {subView === 'refunds' && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No refunds recorded. Demo checkout orders are not billed.
          </div>
        )}

        {subView === 'support' && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
            <p className="text-sm font-bold text-slate-900">Privacy & Calling Help</p>
            <p>QuickBite uses encrypted WebRTC internet audio to connect you with your assigned delivery partner. Your personal mobile number is never shared.</p>
            <p>Temporary call IDs are created only after a partner accepts your order and automatically expire when the order is delivered.</p>
          </div>
        )}
      </div>
    </div>
  )
}