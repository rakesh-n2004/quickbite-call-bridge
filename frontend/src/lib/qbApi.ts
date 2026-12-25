export type QBRole = 'customer' | 'delivery_partner'
export type SupportedLang = 'en' | 'kn' | 'hi' | 'ta' | 'te' | 'ml'

export interface AddressItem {
  id: string
  label: string
  address_line: string
  landmark: string | null
  city: string
  pincode: string | null
  is_default: boolean
  created_at: string
}

export interface PartnerProfileData {
  vehicle_type: string
  vehicle_number: string | null
  is_online: boolean
  total_completed: number
  total_earnings_inr: number
}

export interface QBUserData {
  id: string
  role: QBRole
  full_name: string
  email: string
  phone_masked: string
  preferred_language: SupportedLang
  is_phone_verified: boolean
  is_active: boolean
  created_at: string
}

export interface QBProfileResponse {
  user: QBUserData
  addresses: AddressItem[]
  partner_profile: PartnerProfileData | null
}

export interface QBAuthResponse {
  access_token: string
  token_type: string
  profile: QBProfileResponse
  verification_note: string | null
  dev_otp_code: string | null
}

export const QB_TOKEN_KEY = 'qb_jwt_token'

export function getApiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_URL as string | undefined
  if (fromEnv && fromEnv.trim()) {
    return fromEnv.trim().replace(/\/+$/, '')
  }
  // Empty string = same origin (routed automatically through Vite /api proxy)
  return ''
}

export function getStoredToken(): string | null {
  return localStorage.getItem(QB_TOKEN_KEY)
}

export function setStoredToken(token: string): void {
  localStorage.setItem(QB_TOKEN_KEY, token)
}

export function clearStoredToken(): void {
  localStorage.removeItem(QB_TOKEN_KEY)
}

function extractErrorMessage(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string; loc?: Array<string | number> }
      if (first?.msg) {
        const field = first.loc?.[first.loc.length - 1]
        return field ? `${String(field)}: ${first.msg}` : first.msg
      }
    }
  }
  return `Request failed (HTTP ${status}).`
}

export async function qbFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  })

  if (res.status === 204) {
    return undefined as T
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(extractErrorMessage(data, res.status))
  }
  return data as T
}