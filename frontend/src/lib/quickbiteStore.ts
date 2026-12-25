export interface QuickBiteProduct {
  id: string
  name: string
  category: 'Fresh' | 'Dairy' | 'Meals' | 'Snacks' | 'Drinks' | 'Essentials'
  unit: string
  priceInr: number
  etaTag: string
  prepTime: string
}

export interface CartItem {
  product: QuickBiteProduct
  qty: number
}

export type QuickBiteOrderStatus =
  | 'placed'
  | 'accepted'
  | 'picked_up'
  | 'out_for_delivery'
  | 'arrived'
  | 'delivered'

export interface QuickBiteOrder {
  orderCode: string
  sessionCode: string
  customerCommId: string
  deliveryCommId: string
  customerName: string
  customerPhoneMasked: string
  customerAddress: string
  customerLang: string
  deliveryName: string | null
  deliveryPhoneMasked: string | null
  deliveryLang: string
  items: Array<{ name: string; unit: string; qty: number; priceInr: number }>
  itemTotalInr: number
  deliveryFeeInr: number
  grandTotalInr: number
  deliveryNote: string
  status: QuickBiteOrderStatus
  sessionActive: boolean
  createdAt: string
}

export interface CustomerProfile {
  name: string
  phone: string
  address: string
  language: string
}

export interface RiderProfile {
  name: string
  phone: string
  vehicle: string
  language: string
  online: boolean
}

export const QUICKBITE_KEYS = {
  customer: 'qb_customer_profile',
  rider: 'qb_rider_profile',
  orders: 'qb_orders',
} as const

// Storefront catalog items so users can browse & place a real order
export const quickbiteCatalog: QuickBiteProduct[] = [
  { id: 'p1', name: 'Farm Fresh Milk (Full Cream)', category: 'Dairy', unit: '500 ml', priceInr: 34, etaTag: '10 mins', prepTime: 'Chilled' },
  { id: 'p2', name: 'Brown Bread Loaf', category: 'Dairy', unit: '400 g', priceInr: 48, etaTag: '10 mins', prepTime: 'Freshly baked' },
  { id: 'p3', name: 'Fresh Robusta Bananas', category: 'Fresh', unit: '500 g', priceInr: 39, etaTag: '10 mins', prepTime: 'Picked today' },
  { id: 'p4', name: 'Hybrid Red Tomatoes', category: 'Fresh', unit: '500 g', priceInr: 28, etaTag: '10 mins', prepTime: 'Farm grade' },
  { id: 'p5', name: 'Crispy Masala Dosa Combo', category: 'Meals', unit: '1 plate', priceInr: 129, etaTag: '12 mins', prepTime: 'Hot kitchen' },
  { id: 'p6', name: 'Classic Veg Biryani Bowl', category: 'Meals', unit: '380 g', priceInr: 189, etaTag: '15 mins', prepTime: 'Freshly packed' },
  { id: 'p7', name: 'Salted Potato Chips', category: 'Snacks', unit: '90 g', priceInr: 40, etaTag: '10 mins', prepTime: 'Family pack' },
  { id: 'p8', name: 'Roasted Almond Trail Mix', category: 'Snacks', unit: '150 g', priceInr: 145, etaTag: '10 mins', prepTime: 'Sealed pouch' },
  { id: 'p9', name: 'Iced Cold Coffee Can', category: 'Drinks', unit: '250 ml', priceInr: 75, etaTag: '10 mins', prepTime: 'Chilled' },
  { id: 'p10', name: 'Tender Coconut Water', category: 'Drinks', unit: '200 ml', priceInr: 45, etaTag: '10 mins', prepTime: 'No added sugar' },
  { id: 'p11', name: 'Dishwash Liquid Gel', category: 'Essentials', unit: '500 ml', priceInr: 115, etaTag: '10 mins', prepTime: 'Lemon fresh' },
  { id: 'p12', name: 'Soft Tissue Box', category: 'Essentials', unit: '100 pulls', priceInr: 89, etaTag: '10 mins', prepTime: '2-ply' },
]

export function generateSecureCode(prefix: string): string {
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
  return `${prefix}-${hex}`
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 4) return '****'
  return `${'*'.repeat(Math.max(digits.length - 4, 6))}${digits.slice(-4)}`
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadOrders(): QuickBiteOrder[] {
  return readJson<QuickBiteOrder[]>(QUICKBITE_KEYS.orders, [])
}

export function saveOrders(orders: QuickBiteOrder[]): void {
  writeJson(QUICKBITE_KEYS.orders, orders)
  // Notify other tabs immediately
  window.dispatchEvent(new Event('qb-orders-updated'))
}

export function orderStatusLabel(status: QuickBiteOrderStatus): string {
  switch (status) {
    case 'placed':
      return 'Order placed'
    case 'accepted':
      return 'Partner assigned'
    case 'picked_up':
      return 'Picked up from store'
    case 'out_for_delivery':
      return 'Out for delivery'
    case 'arrived':
      return 'Arrived at gate'
    case 'delivered':
      return 'Delivered · Session expired'
  }
}