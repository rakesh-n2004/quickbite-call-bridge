import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react'
import {
  qbFetch,
  setStoredToken,
  type QBAuthResponse,
  type QBProfileResponse,
  type QBRole,
  type SupportedLang,
} from '../lib/qbApi'

const languageOptions: Array<{ code: SupportedLang; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'Kannada' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
]

export function QuickBiteEntryPage() {
  const navigate = useNavigate()
  const [role, setRole] = useState<QBRole>('customer')
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [language, setLanguage] = useState<SupportedLang>('en')

  const [addressLine, setAddressLine] = useState('')
  const [landmark, setLandmark] = useState('')
  const [city, setCity] = useState('Bengaluru')

  const [vehicleType, setVehicleType] = useState('Scooter / Bike')
  const [vehicleNumber, setVehicleNumber] = useState('')

  const [pendingProfile, setPendingProfile] = useState<QBProfileResponse | null>(null)
  const [otpCode, setOtpCode] = useState('')
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null)
  const [verificationNote, setVerificationNote] = useState<string | null>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function redirectForRole(profile: QBProfileResponse) {
    if (profile.user.role === 'customer') {
      navigate('/customer-app')
    } else {
      navigate('/delivery-app')
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      let res: QBAuthResponse

      if (authMode === 'login') {
        res = await qbFetch<QBAuthResponse>('/api/v1/auth/login/quickbite', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            password,
            expected_role: role,
          }),
        })
      } else if (role === 'customer') {
        res = await qbFetch<QBAuthResponse>('/api/v1/auth/register/customer', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            preferred_language: language,
            initial_address: addressLine.trim()
              ? {
                  label: 'Home',
                  address_line: addressLine.trim(),
                  landmark: landmark.trim() || null,
                  city: city.trim() || 'Bengaluru',
                  is_default: true,
                }
              : null,
          }),
        })
      } else {
        res = await qbFetch<QBAuthResponse>('/api/v1/auth/register/partner', {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
            preferred_language: language,
            vehicle_type: vehicleType,
            vehicle_number: vehicleNumber.trim() || null,
          }),
        })
      }

      setStoredToken(res.access_token)

      if (!res.profile.user.is_phone_verified && authMode === 'register') {
        setPendingProfile(res.profile)
        setDevOtpHint(res.dev_otp_code)
        setVerificationNote(res.verification_note)
      } else {
        redirectForRole(res.profile)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not connect to QuickBite backend on port 8000.'
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const updated = await qbFetch<QBProfileResponse>('/api/v1/auth/verify-phone', {
        method: 'POST',
        body: JSON.stringify({ otp_code: otpCode.trim() }),
      })
      redirectForRole(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResendOtp() {
    setError(null)
    try {
      const res = await qbFetch<{ message: string; dev_otp_code: string | null }>(
        '/api/v1/auth/resend-otp',
        { method: 'POST' }
      )
      setVerificationNote(res.message)
      setDevOtpHint(res.dev_otp_code)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.')
    }
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight text-slate-900">QuickBite</p>
            <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
              <Clock className="h-3 w-3" />
              Express food delivery · Private internet calling enabled
            </p>
          </div>
        </div>

        {pendingProfile ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              <h1 className="text-lg font-bold text-slate-900">Verify your mobile number</h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Account created in PostgreSQL for{' '}
              <strong className="text-slate-800">{pendingProfile.user.full_name}</strong>{' '}
              ({pendingProfile.user.phone_masked}). Enter the 6-digit code to verify.
            </p>

            {verificationNote && (
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p>{verificationNote}</p>
                {devOtpHint && (
                  <p className="mt-1 font-mono text-sm font-bold tracking-widest text-slate-900">
                    DEV OTP: {devOtpHint}
                  </p>
                )}
              </div>
            )}

            <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-center font-mono text-lg tracking-widest focus:border-emerald-500 focus:outline-none"
              />
              {error && (
                <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </form>

            <div className="mt-3 flex items-center justify-between text-xs">
              <button type="button" onClick={handleResendOtp} className="font-medium text-blue-600 hover:underline">
                Resend code
              </button>
              <button type="button" onClick={() => redirectForRole(pendingProfile)} className="text-slate-500 hover:text-slate-800">
                Verify later →
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to QuickBite</h1>
              <p className="mt-1 text-sm text-slate-500">
                Select Customer or Delivery Partner. Personal mobile numbers are never exposed between participants.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setRole('customer')
                  setLanguage('en')
                  setError(null)
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  role === 'customer'
                    ? 'border-orange-500 bg-orange-50/70 ring-2 ring-orange-200'
                    : 'border-slate-200 bg-white hover:border-orange-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                    <User className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-orange-600" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">Customer Login</p>
                <p className="mt-0.5 text-xs text-slate-500">Browse restaurants, order food, track & call rider privately.</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('delivery_partner')
                  setLanguage('kn')
                  setError(null)
                }}
                className={`rounded-2xl border p-4 text-left transition ${
                  role === 'delivery_partner'
                    ? 'border-slate-900 bg-slate-900 text-white ring-2 ring-slate-300'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      role === 'delivery_partner'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-slate-900 text-white'
                    }`}
                  >
                    <Bike className="h-5 w-5" />
                  </div>
                  <ArrowRight className={`h-4 w-4 ${role === 'delivery_partner' ? 'text-emerald-400' : 'text-slate-600'}`} />
                </div>
                <p className={`mt-3 text-sm font-semibold ${role === 'delivery_partner' ? 'text-white' : 'text-slate-900'}`}>
                  Delivery Partner Login
                </p>
                <p className={`mt-0.5 text-xs ${role === 'delivery_partner' ? 'text-slate-300' : 'text-slate-500'}`}>
                  Go online, accept deliveries & call customers privately.
                </p>
              </button>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login')
                    setError(null)
                  }}
                  className={`flex-1 rounded-md py-1.5 font-semibold transition ${
                    authMode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register')
                    setError(null)
                  }}
                  className={`flex-1 rounded-md py-1.5 font-semibold transition ${
                    authMode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Full Name</label>
                      <input type="text" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Enter full name" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Mobile Number</label>
                      <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 XXXXX XXXXX" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Email Address</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.in" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Password</label>
                    <input type="password" required minLength={authMode === 'register' ? 8 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={authMode === 'register' ? 'Min 8 characters' : 'Your password'} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                  </div>
                </div>

                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">Preferred Language (for AI Translation)</label>
                      <select value={language} onChange={(e) => setLanguage(e.target.value as SupportedLang)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-orange-500 focus:outline-none">
                        {languageOptions.map((l) => (
                          <option key={l.code} value={l.code}>{l.label}</option>
                        ))}
                      </select>
                    </div>

                    {role === 'customer' ? (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs font-medium text-slate-600">Delivery Address</label>
                          <input type="text" required value={addressLine} onChange={(e) => setAddressLine(e.target.value)} placeholder="Flat, building, street" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">City</label>
                          <input type="text" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs font-medium text-slate-600">Landmark (optional)</label>
                          <input type="text" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near metro, park, etc." className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none" />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">Vehicle Type</label>
                          <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none">
                            <option>Scooter / Bike</option>
                            <option>Electric EV Scooter</option>
                            <option>Bicycle</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-600">Vehicle Number (optional)</label>
                          <input type="text" value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder="KA-01-XX-0000" className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-emerald-500 focus:outline-none" />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {error && (
                  <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60 ${
                    role === 'customer' ? 'bg-orange-600 hover:bg-orange-700' : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {loading
                    ? 'Connecting to QuickBite...'
                    : authMode === 'login'
                      ? `Sign In as ${role === 'customer' ? 'Customer' : 'Partner'}`
                      : `Register as ${role === 'customer' ? 'Customer' : 'Partner'}`}
                </button>
              </form>

              <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Secured with bcrypt passwords, JWT sessions & masked phone numbers in PostgreSQL.</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}