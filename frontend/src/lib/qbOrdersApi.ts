import { getApiBaseUrl } from './qbApi'

export interface RestaurantSummary {
  id: string
  name: string
  cuisine: string
  rating: number
  delivery_time_mins: number
  area: string
  offer_text: string | null
  is_veg_only: boolean
  image_url: string | null
  is_sample_catalog: boolean
  recommended_items: Array<{
    id: string
    name: string
    price_inr: number
    is_veg: boolean
  }>
}

export interface MenuItemData {
  id: string
  name: string
  description: string
  category: string
  price_inr: number
  is_veg: boolean
  is_recommended: boolean
}

export interface AiSummaryData {
  id: string
  summary_text: string
  delivery_instructions: string[]
  customer_requests: string[]
  issues_identified: string[]
  provider_mode: string
  created_at: string
}

export interface CommSessionData {
  session_code: string
  customer_comm_id: string
  delivery_comm_id: string
  status: 'active' | 'expired' | 'closed'
  recording_enabled: boolean
  transcription_enabled: boolean
  translation_enabled: boolean
  customer_consent: boolean
  delivery_consent: boolean
  expires_at: string
  ai_summaries: AiSummaryData[]
}

export interface QBOrderData {
  id: string
  order_code: string
  status:
    | 'placed'
    | 'partner_assigned'
    | 'reached_restaurant'
    | 'picked_up'
    | 'on_the_way'
    | 'reached_customer'
    | 'delivered'
    | 'cancelled'
  payment_method: string
  payment_status: string
  delivery_address: string
  delivery_note: string
  item_total_inr: number
  tax_inr: number
  delivery_fee_inr: number
  total_inr: number
  delivery_payout_inr: number
  distance_km: number
  created_at: string
  updated_at: string
  restaurant: {
    id: string
    name: string
    area: string
    cuisine: string
    delivery_time_mins: number
  } | null
  customer: {
    id: string
    name: string
    phone_masked: string
    preferred_language: string
  } | null
  delivery_partner: {
    id: string
    name: string
    phone_masked: string
    preferred_language: string
    vehicle_type: string
    vehicle_number: string | null
  } | null
  items: Array<{
    id: string
    name: string
    unit_price_inr: number
    quantity: number
  }>
  comm_session: CommSessionData | null
}

export interface CallTokenResponse {
  call_token: string
  session_code: string
  my_comm_id: string
  peer_comm_id: string
  expires_at: string
}

export interface IceConfigResponse {
  ice_servers: RTCIceServer[]
  turn_configured: boolean
}

export interface IncomingCallAlert {
  session_code: string
  from_comm_id: string
  from_name: string
  from_role: string
  from_lang: string
}

export function getWsBaseUrl(): string {
  const apiBase = getApiBaseUrl()
  if (apiBase) {
    if (apiBase.startsWith('https://')) {
      return apiBase.replace(/^https:\/\//, 'wss://')
    }
    return apiBase.replace(/^http:\/\//, 'ws://')
  }
  // Empty API base = same origin (routed automatically through Vite /ws proxy)
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${wsProto}//${window.location.host}`
}

export function orderStatusLabel(status: QBOrderData['status']): string {
  switch (status) {
    case 'placed':
      return 'Order confirmed'
    case 'partner_assigned':
      return 'Delivery partner assigned'
    case 'reached_restaurant':
      return 'Partner reached restaurant'
    case 'picked_up':
      return 'Order picked up'
    case 'on_the_way':
      return 'Out for delivery'
    case 'reached_customer':
      return 'Partner approaching gate'
    case 'delivered':
      return 'Order delivered'
    case 'cancelled':
      return 'Cancelled'
  }
}